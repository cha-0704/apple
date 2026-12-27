// Gemini API(REST) 호출 — 브라우저, 안드로이드 앱(WebView), Node 18+ 어디서나 동작
// 안정성: 호출마다 시간 제한(응답 본문을 다 받을 때까지), 일시적 오류(429·5xx·네트워크·시간 초과)는
// 지수 백오프로 재시도, 재시도를 다 쓰면 다음 모델로 넘어감. 같은 Gemini 키 하나로 도는 모델끼리만 넘어간다.
export const DEFAULT_MODEL = 'gemini-2.5-flash';
// 기본 대체 순서: 고른 모델 → 이 목록 (중복은 자동 제거)
export const FALLBACK_MODELS = ['gemini-2.5-flash', 'gemini-2.5-flash-lite'];
export const IMAGE_MODEL = 'gemini-2.5-flash-image';

const RETRYABLE = new Set([429, 500, 502, 503, 504, 529]);

export class LLMError extends Error {
  constructor(message, { status = 0, retryable = false, nextModel = false, retryAfterMs = null } = {}) {
    super(message);
    this.name = 'LLMError';
    this.status = status;
    this.retryable = retryable; // 같은 모델로 다시 해 볼 만한가
    this.nextModel = nextModel; // 재시도는 소용없지만 다른 모델은 될 수 있는가
    this.retryAfterMs = retryAfterMs;
  }
}

// retry-after: 초 단위 숫자 또는 HTTP 날짜
function parseRetryAfter(value, now = Date.now()) {
  if (!value) return null;
  const sec = Number(value);
  if (Number.isFinite(sec)) return Math.max(0, sec * 1000);
  const at = Date.parse(value);
  return Number.isFinite(at) ? Math.max(0, at - now) : null;
}

// Gemini 429 본문의 "retryDelay": "12s" (브라우저에서는 retry-after 헤더가 안 보이는 경우가 많아서)
function parseRetryDelay(msg) {
  const m = String(msg || '').match(/retryDelay"?\s*:\s*"?(\d+(?:\.\d+)?)s/i);
  return m ? Math.round(parseFloat(m[1]) * 1000) : null;
}

// 1초, 2초, 4초 … (최대 20초) + 무작위 지터. 서버가 기다릴 시간을 알려 주면 그 값을 따름(0.5~60초)
export function backoffMs(attempt, retryAfterMs, random = Math.random) {
  if (retryAfterMs != null) return Math.min(Math.max(retryAfterMs, 500), 60000);
  const base = Math.min(1000 * 2 ** attempt, 20000);
  return Math.round(base / 2 + random() * (base / 2));
}

const defaultSleep = (ms) => new Promise((r) => setTimeout(r, ms));

// 모델 하나에 요청 1번. 성공하면 응답 JSON(data)을 돌려줌
async function postOnce({ apiKey, model, body, timeoutMs, fetchImpl }) {
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`;
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    let res;
    try {
      res = await fetchImpl(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-goog-api-key': apiKey },
        body: JSON.stringify(body),
        signal: ctrl.signal,
      });
    } catch (e) {
      throw networkError(e, timeoutMs);
    }
    // 본문을 받는 동안에도 시간 제한이 걸려 있도록 타이머는 finally 에서 해제
    let data = {};
    try {
      data = await res.json();
    } catch (e) {
      if (e?.name === 'AbortError') throw networkError(e, timeoutMs);
    }
    if (!res.ok) {
      const msg = data.error?.message || `Gemini 요청 실패 (HTTP ${res.status})`;
      if (RETRYABLE.has(res.status)) {
        const retryAfterMs = parseRetryAfter(res.headers?.get?.('retry-after')) ?? parseRetryDelay(JSON.stringify(data));
        throw new LLMError(msg, { status: res.status, retryable: true, retryAfterMs });
      }
      // 404 = 이 모델 이름이 없거나 종료됨 → 다른 모델로. 400·401·403은 키·요청 문제라 다른 모델도 똑같이 실패
      throw new LLMError(msg, { status: res.status, nextModel: res.status === 404 });
    }
    return data;
  } finally {
    clearTimeout(timer);
  }
}

function networkError(e, timeoutMs) {
  const timedOut = e?.name === 'AbortError';
  return new LLMError(timedOut ? `시간 초과 (${Math.round(timeoutMs / 1000)}초)` : `네트워크 오류: ${e?.message || e}`, {
    retryable: true,
  });
}

/**
 * 모델 목록을 차례로 시도하는 공통 엔진. attempt(model) 은 결과를 돌려주거나 LLMError 를 던짐.
 * 그 밖의 오류(validate 가 던진 일반 Error 등)는 '이 모델 결과는 못 씀'으로 보고 다음 모델로 넘어감.
 */
export async function withModels(models, attempt, { maxRetries = 3, onEvent = defaultLog, sleep = defaultSleep, random = Math.random } = {}) {
  const list = [...new Set(models.filter(Boolean))];
  if (!list.length) throw new Error('시도할 모델이 없습니다.');
  let lastErr;
  for (const [mi, m] of list.entries()) {
    for (let n = 0; n <= maxRetries; n++) {
      try {
        const out = await attempt(m);
        onEvent({ type: 'success', model: m, attempt: n, fellBack: mi > 0 });
        return out;
      } catch (err) {
        const e = err instanceof LLMError ? err : new LLMError(err?.message || String(err), { nextModel: true });
        lastErr = e;
        if (e.retryable && n < maxRetries) {
          const wait = backoffMs(n, e.retryAfterMs, random);
          onEvent({ type: 'retry', model: m, attempt: n + 1, status: e.status, reason: e.message, waitMs: wait });
          await sleep(wait);
          continue;
        }
        if (!e.retryable && !e.nextModel) throw e; // 키 오류·잘못된 요청: 바로 알림
        break; // 이 모델은 포기 → 다음 모델
      }
    }
    if (mi < list.length - 1) {
      onEvent({ type: 'fallback', from: m, to: list[mi + 1], status: lastErr?.status, reason: lastErr?.message });
    }
  }
  throw new LLMError(`모든 모델이 실패했습니다 (${list.join(' → ')}). 마지막 오류: ${lastErr?.message}`, {
    status: lastErr?.status,
  });
}

/**
 * 구조화된 JSON 응답 생성. 기존 호출 방식 그대로 쓰면 되고, 아래 옵션은 모두 선택.
 * @param {object} o
 * @param {string}   [o.system]          시스템 지시문 (역할·말투)
 * @param {(out:any)=>any} [o.validate]  결과 검사. 던지면 그 결과를 버리고 다음 모델로, 값을 돌려주면 그 값을 사용
 * @param {string[]} [o.fallbackModels]  model 다음에 시도할 모델들 (기본 FALLBACK_MODELS, []면 대체 안 함)
 * @param {number}   [o.timeoutMs=60000] 요청 1번의 시간 제한
 * @param {number}   [o.maxRetries=3]    모델 하나당 재시도 횟수 (첫 시도 제외)
 * @param {(e:object)=>void} [o.onEvent] 진행 기록: {type:'retry'|'fallback'|'success', model, ...}
 */
export async function generateJSON({
  apiKey,
  model = DEFAULT_MODEL,
  prompt,
  schema,
  system,
  validate,
  temperature = 0.9,
  fallbackModels = FALLBACK_MODELS,
  timeoutMs = 60000,
  fetchImpl = (...a) => fetch(...a),
  ...retry
}) {
  if (!apiKey) throw new Error('Gemini API 키가 필요합니다. (AI Studio → Get API key)');
  const body = {
    contents: [{ role: 'user', parts: [{ text: prompt }] }],
    generationConfig: { temperature, responseMimeType: 'application/json', responseSchema: schema },
    ...(system ? { systemInstruction: { parts: [{ text: system }] } } : {}),
  };
  return withModels(
    [model, ...fallbackModels],
    async (m) => {
      const data = await postOnce({ apiKey, model: m, body, timeoutMs, fetchImpl });
      const text = data.candidates?.[0]?.content?.parts?.map((p) => p.text || '').join('');
      if (!text) {
        const reason = data.candidates?.[0]?.finishReason || data.promptFeedback?.blockReason || '알 수 없음';
        throw new LLMError(`응답이 비어 있습니다. (사유: ${reason})`, { nextModel: true });
      }
      let out;
      try {
        out = JSON.parse(text);
      } catch {
        // 응답이 길이 제한에 잘리는 등 JSON이 깨짐 → 다른 모델로
        throw new LLMError('응답 JSON이 깨졌습니다.', { nextModel: true });
      }
      return validate ? validate(out) : out;
    },
    retry,
  );
}

/**
 * 이미지 1장 생성 → "data:image/png;base64,..." 문자열.
 * 이미지 모델은 그림체·요금이 모델마다 달라서 기본은 대체 없이 재시도만 해요.
 */
export async function generateImage({
  apiKey,
  prompt,
  aspectRatio = '9:16',
  models = [IMAGE_MODEL],
  timeoutMs = 90000,
  fetchImpl = (...a) => fetch(...a),
  ...retry
}) {
  if (!apiKey) throw new Error('Gemini API 키가 필요합니다. (AI Studio → Get API key)');
  const body = {
    contents: [{ role: 'user', parts: [{ text: prompt }] }],
    generationConfig: { responseModalities: ['IMAGE'], imageConfig: { aspectRatio } },
  };
  return withModels(
    models,
    async (m) => {
      const data = await postOnce({ apiKey, model: m, body, timeoutMs, fetchImpl });
      for (const p of data.candidates?.[0]?.content?.parts || []) {
        const inline = p.inlineData || p.inline_data;
        if (inline?.data) return `data:${inline.mimeType || inline.mime_type || 'image/png'};base64,${inline.data}`;
      }
      throw new LLMError('이미지가 오지 않았어요. 프롬프트를 조금 바꿔 보세요.', { nextModel: true });
    },
    retry,
  );
}

// 키나 프롬프트는 남기지 않고 모델·이유만 기록
function defaultLog(e) {
  if (e.type === 'retry') console.warn(`[gemini] ${e.model} 재시도 ${e.attempt}회 (${e.status || '네트워크'}: ${e.reason}) ${Math.round(e.waitMs / 100) / 10}초 후`);
  else if (e.type === 'fallback') console.warn(`[gemini] ${e.from} 실패 → ${e.to} 로 전환 (${e.reason})`);
  else if (e.type === 'success' && e.fellBack) console.info(`[gemini] ${e.model} 가 대신 응답했습니다`);
}

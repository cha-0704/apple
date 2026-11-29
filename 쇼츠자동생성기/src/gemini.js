// Gemini API(REST) 호출 — 브라우저와 Node 18+ 양쪽에서 동작
// 안정성: 호출마다 시간 제한, 일시적 오류(429·5xx·네트워크·시간 초과)는 지수 백오프로 재시도,
// 재시도를 다 쓰면 다음 모델로 넘어감. 같은 Gemini 키 하나로 도는 모델끼리만 넘어간다(다른 회사 키 불필요).
export const DEFAULT_MODEL = 'gemini-2.5-flash';
// 기본 대체 순서: 고른 모델 → 이 목록 (중복은 자동 제거)
export const FALLBACK_MODELS = ['gemini-2.5-flash', 'gemini-2.5-flash-lite'];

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

// 1초, 2초, 4초 … (최대 20초) + 무작위 지터. retry-after가 있으면 그 값을 따름
export function backoffMs(attempt, retryAfterMs, random = Math.random) {
  if (retryAfterMs != null) return Math.min(retryAfterMs, 60000);
  const base = Math.min(1000 * 2 ** attempt, 20000);
  return Math.round(base / 2 + random() * (base / 2));
}

const defaultSleep = (ms) => new Promise((r) => setTimeout(r, ms));

// 모델 하나에 요청 1번
async function callOnce({ apiKey, model, prompt, schema, temperature, timeoutMs, fetchImpl }) {
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`;
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  let res;
  try {
    res = await fetchImpl(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': apiKey },
      body: JSON.stringify({
        contents: [{ role: 'user', parts: [{ text: prompt }] }],
        generationConfig: { temperature, responseMimeType: 'application/json', responseSchema: schema },
      }),
      signal: ctrl.signal,
    });
  } catch (e) {
    const timedOut = e?.name === 'AbortError';
    throw new LLMError(timedOut ? `시간 초과 (${Math.round(timeoutMs / 1000)}초)` : `네트워크 오류: ${e?.message || e}`, {
      retryable: true,
    });
  } finally {
    clearTimeout(timer);
  }

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const msg = data.error?.message || `Gemini 요청 실패 (HTTP ${res.status})`;
    if (RETRYABLE.has(res.status)) {
      throw new LLMError(msg, { status: res.status, retryable: true, retryAfterMs: parseRetryAfter(res.headers?.get?.('retry-after')) });
    }
    // 404 = 이 모델 이름이 없거나 종료됨 → 다른 모델로. 400·401·403은 키·요청 문제라 다른 모델도 똑같이 실패
    throw new LLMError(msg, { status: res.status, nextModel: res.status === 404 });
  }

  const text = data.candidates?.[0]?.content?.parts?.map((p) => p.text || '').join('');
  if (!text) {
    const reason = data.candidates?.[0]?.finishReason || data.promptFeedback?.blockReason || '알 수 없음';
    throw new LLMError(`응답이 비어 있습니다. (사유: ${reason})`, { nextModel: true });
  }
  try {
    return JSON.parse(text);
  } catch {
    // 응답이 길이 제한에 잘리는 등 JSON이 깨짐 → 다른 모델로
    throw new LLMError('응답 JSON이 깨졌습니다.', { nextModel: true });
  }
}

/**
 * 구조화된 JSON 응답 생성. 기존 호출 방식 그대로 쓰면 되고, 아래 옵션은 모두 선택.
 * @param {object} o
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
  temperature = 0.9,
  fallbackModels = FALLBACK_MODELS,
  timeoutMs = 60000,
  maxRetries = 3,
  onEvent = defaultLog,
  fetchImpl = (...a) => fetch(...a),
  sleep = defaultSleep,
  random = Math.random,
}) {
  if (!apiKey) throw new Error('Gemini API 키가 필요합니다. (AI Studio → Get API key)');

  const models = [...new Set([model, ...fallbackModels].filter(Boolean))];
  let lastErr;
  for (const [mi, m] of models.entries()) {
    for (let attempt = 0; attempt <= maxRetries; attempt++) {
      try {
        const out = await callOnce({ apiKey, model: m, prompt, schema, temperature, timeoutMs, fetchImpl });
        onEvent({ type: 'success', model: m, attempt, fellBack: mi > 0 });
        return out;
      } catch (e) {
        if (!(e instanceof LLMError)) throw e;
        lastErr = e;
        if (e.retryable && attempt < maxRetries) {
          const wait = backoffMs(attempt, e.retryAfterMs, random);
          onEvent({ type: 'retry', model: m, attempt: attempt + 1, status: e.status, reason: e.message, waitMs: wait });
          await sleep(wait);
          continue;
        }
        if (!e.retryable && !e.nextModel) throw e; // 키 오류·잘못된 요청: 바로 알림
        break; // 이 모델은 포기 → 다음 모델
      }
    }
    if (mi < models.length - 1) {
      onEvent({ type: 'fallback', from: m, to: models[mi + 1], status: lastErr?.status, reason: lastErr?.message });
    }
  }
  throw new LLMError(`모든 모델이 실패했습니다 (${models.join(' → ')}). 마지막 오류: ${lastErr?.message}`, {
    status: lastErr?.status,
  });
}

// 키나 프롬프트는 남기지 않고 모델·이유만 기록
function defaultLog(e) {
  if (e.type === 'retry') console.warn(`[gemini] ${e.model} 재시도 ${e.attempt}회 (${e.status || '네트워크'}: ${e.reason}) ${Math.round(e.waitMs / 100) / 10}초 후`);
  else if (e.type === 'fallback') console.warn(`[gemini] ${e.from} 실패 → ${e.to} 로 전환 (${e.reason})`);
  else if (e.type === 'success' && e.fellBack) console.info(`[gemini] ${e.model} 가 대신 응답했습니다`);
}

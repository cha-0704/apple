// Gemini 호출 안정화: 호출마다 시간 제한, 일시적 오류는 지수 백오프로 재시도, 재시도를 다 쓰면 다음 모델로.
// 같은 GEMINI_API_KEY 하나로 도는 모델끼리만 넘어가요 (다른 회사 계정 불필요).
// 모델 순서는 환경 변수로 바꿀 수 있어요: GEMINI_TEXT_MODELS, GEMINI_IMAGE_MODELS (쉼표로 구분)

// 함수로 둔 이유: server.ts 의 import 가 dotenv.config() 보다 먼저 실행돼서, 상수로 두면 .env 값을 못 읽어요
export const textModels = () =>
  modelList(process.env.GEMINI_TEXT_MODELS, ['gemini-3.5-flash', 'gemini-2.5-flash', 'gemini-2.5-flash-lite']);
// 이미지 모델은 품질·요금이 모델마다 크게 달라서 기본은 하나만 (재시도만). 대체 모델은 환경 변수로 추가
export const imageModels = () => modelList(process.env.GEMINI_IMAGE_MODELS, ['gemini-2.5-flash-image']);

const RETRYABLE = new Set([408, 429, 500, 502, 503, 504, 529]);

function modelList(env: string | undefined, fallback: string[]): string[] {
  const list = (env || '').split(',').map((s) => s.trim()).filter(Boolean);
  return list.length ? list : fallback;
}

export type LLMEvent =
  | { type: 'retry'; model: string; attempt: number; status?: number; reason: string; waitMs: number }
  | { type: 'fallback'; from: string; to: string; status?: number; reason: string }
  | { type: 'success'; model: string; attempt: number; fellBack: boolean };

export interface RetryOptions {
  maxRetries?: number; // 모델 하나당 재시도 횟수 (첫 시도 제외)
  timeoutMs?: number; // 요청 1번의 시간 제한
  onEvent?: (e: LLMEvent) => void;
  sleep?: (ms: number) => Promise<void>;
  random?: () => number;
}

/** 이 모델로는 결과가 쓸모없을 때 (빈 응답, 이미지 없음 등) 던지면 다음 모델로 넘어가요 */
export class UnusableResponse extends Error {}

interface Classified {
  retryable: boolean; // 같은 모델로 다시 해 볼 만한가
  nextModel: boolean; // 재시도는 소용없지만 다른 모델은 될 수 있는가
  status?: number;
  retryAfterMs: number | null;
}

// @google/genai 의 ApiError 는 status(숫자)를 가지고, 네트워크 오류는 TypeError, 시간 초과는 AbortError
export function classify(err: any): Classified {
  if (err instanceof UnusableResponse) return { retryable: false, nextModel: true, retryAfterMs: null };
  const status = typeof err?.status === 'number' ? err.status : typeof err?.code === 'number' ? err.code : undefined;
  const msg = String(err?.message || '');
  if (status !== undefined) {
    if (RETRYABLE.has(status)) return { retryable: true, nextModel: true, status, retryAfterMs: parseRetryDelay(msg) };
    // 404 = 이 모델 이름이 없거나 종료됨 → 다른 모델로. 400·401·403 = 키·요청 문제 → 다른 모델도 똑같이 실패
    return { retryable: false, nextModel: status === 404, status, retryAfterMs: null };
  }
  const name = String(err?.name || '');
  if (name === 'AbortError' || name === 'TimeoutError' || /abort|timed? ?out/i.test(msg)) {
    return { retryable: true, nextModel: true, retryAfterMs: null };
  }
  if (name === 'TypeError' || /fetch failed|ECONNRESET|ETIMEDOUT|ENOTFOUND|EAI_AGAIN|socket hang up|network/i.test(msg)) {
    return { retryable: true, nextModel: true, retryAfterMs: null };
  }
  // SyntaxError(깨진 JSON) 등 그 밖의 오류는 다른 모델로
  return { retryable: false, nextModel: name === 'SyntaxError', retryAfterMs: null };
}

// Gemini 429 응답은 본문에 "retryDelay": "12s" 또는 "Please retry in 12.3s" 를 담아 보냄
export function parseRetryDelay(msg: string): number | null {
  const m = msg.match(/retryDelay"?\s*:\s*"?(\d+(?:\.\d+)?)s/i) || msg.match(/retry in (\d+(?:\.\d+)?)\s*s/i);
  return m ? Math.round(parseFloat(m[1]) * 1000) : null;
}

// 1초, 2초, 4초 … 최대 20초. 절반은 고정, 절반은 무작위(지터). 서버가 알려 준 대기 시간이 있으면 그걸 따름(최대 60초)
export function backoffMs(attempt: number, retryAfterMs: number | null, random: () => number = Math.random): number {
  if (retryAfterMs != null) return Math.min(Math.max(retryAfterMs, 500), 60000);
  const base = Math.min(1000 * 2 ** attempt, 20000);
  return Math.round(base / 2 + random() * (base / 2));
}

const defaultSleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

// 키나 프롬프트는 남기지 않고 모델·이유만 기록
function defaultLog(e: LLMEvent) {
  if (e.type === 'retry') console.warn(`[gemini] ${e.model} 재시도 ${e.attempt}회 (${e.status ?? '네트워크'}: ${e.reason.slice(0, 160)}) ${(e.waitMs / 1000).toFixed(1)}초 후`);
  else if (e.type === 'fallback') console.warn(`[gemini] ${e.from} 실패 → ${e.to} 로 전환 (${e.status ?? ''} ${e.reason.slice(0, 160)})`);
  else if (e.fellBack) console.info(`[gemini] ${e.model} 가 대신 응답했어요`);
}

/**
 * models 를 순서대로 시도. run(model, timeoutMs) 은 실제 호출을 하고 쓸 수 있는 결과를 돌려주거나 던짐.
 * 모든 모델이 실패하면 마지막 오류를 그대로 던짐 (status, message 유지 → 기존 할당량 안내가 그대로 동작)
 */
export async function withFallback<T>(
  models: string[],
  run: (model: string, timeoutMs: number) => Promise<T>,
  { maxRetries = 3, timeoutMs = 60000, onEvent = defaultLog, sleep = defaultSleep, random = Math.random }: RetryOptions = {},
): Promise<T> {
  const list = [...new Set(models.filter(Boolean))];
  if (!list.length) throw new Error('시도할 모델이 없어요.');
  let lastErr: any;
  for (const [mi, model] of list.entries()) {
    let c: Classified | undefined;
    for (let attempt = 0; attempt <= maxRetries; attempt++) {
      try {
        const out = await run(model, timeoutMs);
        onEvent({ type: 'success', model, attempt, fellBack: mi > 0 });
        return out;
      } catch (err) {
        lastErr = err;
        c = classify(err);
        if (c.retryable && attempt < maxRetries) {
          const waitMs = backoffMs(attempt, c.retryAfterMs, random);
          onEvent({ type: 'retry', model, attempt: attempt + 1, status: c.status, reason: String((err as any)?.message || err), waitMs });
          await sleep(waitMs);
          continue;
        }
        break;
      }
    }
    if (!c?.nextModel) throw lastErr; // 키 오류·잘못된 요청: 다른 모델로 넘어가도 소용없음
    if (mi < list.length - 1) {
      onEvent({ type: 'fallback', from: model, to: list[mi + 1], status: c.status, reason: String(lastErr?.message || lastErr) });
    }
  }
  throw lastErr;
}

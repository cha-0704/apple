// npm test — 실제 API를 부르지 않고 가짜 호출로 재시도·대체 순서를 확인
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { withFallback, classify, backoffMs, parseRetryDelay, UnusableResponse, textModels } from '../server/llm.ts';

const apiErr = (status: number, message = `HTTP ${status}`) => Object.assign(new Error(message), { status });
const quiet = { sleep: async () => {}, onEvent: () => {} };

// 정해 둔 결과를 차례로 돌려주는 가짜 모델 호출
function fake(...results: any[]) {
  const calls: string[] = [];
  const run = async (model: string) => {
    calls.push(model);
    const r = results.shift();
    if (r instanceof Error) throw r;
    return r;
  };
  return { run, calls };
}

test('429 두 번 뒤 성공하면 같은 모델로 재시도한다', async () => {
  const f = fake(apiErr(429), apiErr(429), 'ok');
  assert.equal(await withFallback(['a', 'b'], f.run, quiet), 'ok');
  assert.deepEqual(f.calls, ['a', 'a', 'a']);
});

test('5xx로 재시도를 다 쓰면 다음 모델로 넘어간다', async () => {
  const f = fake(apiErr(503), apiErr(500), 'ok');
  const events: string[] = [];
  await withFallback(['a', 'b'], f.run, { ...quiet, maxRetries: 1, onEvent: (e) => events.push(e.type) });
  assert.deepEqual(f.calls, ['a', 'a', 'b']);
  assert.deepEqual(events, ['retry', 'fallback', 'success']);
});

test('시간 초과·네트워크 오류는 재시도한다', async () => {
  const abort = Object.assign(new Error('This operation was aborted'), { name: 'AbortError' });
  const f = fake(abort, new TypeError('fetch failed'), 'ok');
  assert.equal(await withFallback(['a'], f.run, quiet), 'ok');
  assert.deepEqual(f.calls, ['a', 'a', 'a']);
});

test('400·401·403은 재시도도 대체도 하지 않고 원래 오류를 던진다', async () => {
  for (const s of [400, 401, 403]) {
    const f = fake(apiErr(s), 'ok');
    await assert.rejects(withFallback(['a', 'b'], f.run, quiet), (e: any) => e.status === s);
    assert.deepEqual(f.calls, ['a']);
  }
});

test('404·빈 응답·깨진 JSON은 재시도 없이 다음 모델로', async () => {
  for (const err of [apiErr(404), new UnusableResponse('empty'), new SyntaxError('Unexpected token')]) {
    const f = fake(err, 'ok');
    assert.equal(await withFallback(['a', 'b'], f.run, quiet), 'ok');
    assert.deepEqual(f.calls, ['a', 'b']);
  }
});

test('모든 모델이 실패하면 정해진 횟수에서 멈추고 마지막 오류(status 유지)를 던진다', async () => {
  const f = fake(...Array(20).fill(0).map(() => apiErr(429, 'RESOURCE_EXHAUSTED quota')));
  await assert.rejects(withFallback(['a', 'b'], f.run, { ...quiet, maxRetries: 2 }), (e: any) => e.status === 429);
  assert.deepEqual(f.calls, ['a', 'a', 'a', 'b', 'b', 'b']);
});

test('Gemini가 알려 준 대기 시간(retryDelay)을 따른다', async () => {
  const waits: number[] = [];
  const f = fake(apiErr(429, '{"error":{"details":[{"retryDelay":"7s"}]}}'), 'ok');
  await withFallback(['a'], f.run, { onEvent: () => {}, sleep: async (ms) => { waits.push(ms); } });
  assert.deepEqual(waits, [7000]);
  assert.equal(parseRetryDelay('Please retry in 12.5s.'), 12500);
});

test('백오프는 지수로 늘고 상한이 있다', () => {
  assert.equal(backoffMs(0, null, () => 1), 1000);
  assert.equal(backoffMs(2, null, () => 1), 4000);
  assert.equal(backoffMs(10, null, () => 1), 20000);
  assert.equal(backoffMs(0, 0), 500); // 0초라고 해도 최소 0.5초는 쉼
  assert.equal(backoffMs(0, 999999), 60000);
});

test('중복 모델은 한 번만, 빈 목록은 바로 오류', async () => {
  const f = fake(apiErr(404), apiErr(404));
  await assert.rejects(withFallback(['a', 'a', 'b'], f.run, quiet));
  assert.deepEqual(f.calls, ['a', 'b']);
  await assert.rejects(withFallback([], f.run, quiet), /모델이 없어요/);
});

test('모델 순서는 환경 변수로 바꿀 수 있다', () => {
  process.env.GEMINI_TEXT_MODELS = ' x , y ,';
  assert.deepEqual(textModels(), ['x', 'y']);
  delete process.env.GEMINI_TEXT_MODELS;
  assert.equal(textModels()[0], 'gemini-3.5-flash');
});

test('분류: 알 수 없는 오류는 바로 던진다', () => {
  assert.deepEqual(classify(new Error('weird')), { retryable: false, nextModel: false, retryAfterMs: null });
});

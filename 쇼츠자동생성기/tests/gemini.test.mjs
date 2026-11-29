// node --test tests/  — 실제 API를 부르지 않고 가짜 fetch로 재시도·대체 순서를 확인
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { generateJSON, backoffMs } from '../src/gemini.js';

const ok = (obj) => ({ ok: true, status: 200, headers: new Map(), json: async () => ({ candidates: [{ content: { parts: [{ text: JSON.stringify(obj) }] } }] }) });
const err = (status, headers = {}) => ({ ok: false, status, headers: new Map(Object.entries(headers)), json: async () => ({ error: { message: `HTTP ${status}` } }) });

// 응답 목록을 차례로 돌려주고, 어떤 모델이 불렸는지 기록
function fake(...responses) {
  const calls = [];
  const fetchImpl = async (url, init) => {
    calls.push(decodeURIComponent(url.match(/models\/([^:]+)/)[1]));
    const r = responses.shift();
    if (r === 'timeout') return new Promise((_, rej) => init.signal.addEventListener('abort', () => rej(Object.assign(new Error('aborted'), { name: 'AbortError' }))));
    if (r instanceof Error) throw r;
    return r;
  };
  return { fetchImpl, calls };
}
const base = (f, extra = {}) => ({ apiKey: 'k', prompt: 'p', schema: {}, fetchImpl: f.fetchImpl, sleep: async () => {}, onEvent: () => {}, ...extra });

test('429 두 번 뒤 성공하면 같은 모델로 재시도한다', async () => {
  const f = fake(err(429), err(429), ok({ a: 1 }));
  assert.deepEqual(await generateJSON(base(f, { model: 'm1', fallbackModels: ['m2'] })), { a: 1 });
  assert.deepEqual(f.calls, ['m1', 'm1', 'm1']);
});

test('5xx로 재시도를 다 쓰면 다음 모델로 넘어간다', async () => {
  const f = fake(err(503), err(500), ok({ b: 2 }));
  const events = [];
  const out = await generateJSON(base(f, { model: 'm1', fallbackModels: ['m2'], maxRetries: 1, onEvent: (e) => events.push(e.type) }));
  assert.deepEqual(out, { b: 2 });
  assert.deepEqual(f.calls, ['m1', 'm1', 'm2']);
  assert.deepEqual(events, ['retry', 'fallback', 'success']);
});

test('시간 초과도 재시도 대상이다', async () => {
  const f = fake('timeout', ok({ c: 3 }));
  assert.deepEqual(await generateJSON(base(f, { model: 'm1', fallbackModels: [], timeoutMs: 20 })), { c: 3 });
  assert.deepEqual(f.calls, ['m1', 'm1']);
});

test('네트워크 오류도 재시도한다', async () => {
  const f = fake(new TypeError('fetch failed'), ok({ d: 4 }));
  assert.deepEqual(await generateJSON(base(f, { model: 'm1', fallbackModels: [] })), { d: 4 });
});

test('400·401·403은 재시도도 대체도 하지 않는다', async () => {
  for (const s of [400, 401, 403]) {
    const f = fake(err(s), ok({}));
    await assert.rejects(generateJSON(base(f, { model: 'm1', fallbackModels: ['m2'] })), (e) => e.status === s);
    assert.deepEqual(f.calls, ['m1']);
  }
});

test('404(없는 모델)는 재시도 없이 다음 모델로', async () => {
  const f = fake(err(404), ok({ e: 5 }));
  assert.deepEqual(await generateJSON(base(f, { model: 'old', fallbackModels: ['m2'] })), { e: 5 });
  assert.deepEqual(f.calls, ['old', 'm2']);
});

test('모든 모델이 실패하면 정해진 횟수에서 멈춘다', async () => {
  const f = fake(...Array(10).fill(0).map(() => err(503)));
  await assert.rejects(generateJSON(base(f, { model: 'm1', fallbackModels: ['m2'], maxRetries: 2 })), /모든 모델이 실패/);
  assert.deepEqual(f.calls, ['m1', 'm1', 'm1', 'm2', 'm2', 'm2']);
});

test('retry-after 헤더를 따른다', async () => {
  const waits = [];
  const f = fake(err(429, { 'retry-after': '7' }), ok({}));
  await generateJSON(base(f, { model: 'm1', fallbackModels: [], sleep: async (ms) => waits.push(ms) }));
  assert.deepEqual(waits, [7000]);
});

test('백오프는 지수로 늘고 상한이 있다', () => {
  assert.equal(backoffMs(0, null, () => 1), 1000);
  assert.equal(backoffMs(2, null, () => 1), 4000);
  assert.equal(backoffMs(10, null, () => 1), 20000);
  assert.ok(backoffMs(1, null, () => 0) >= 1000);
});

test('중복 모델은 한 번만 시도한다', async () => {
  const f = fake(err(404), err(404));
  await assert.rejects(generateJSON(base(f, { model: 'gemini-2.5-flash', fallbackModels: ['gemini-2.5-flash', 'x'] })));
  assert.deepEqual(f.calls, ['gemini-2.5-flash', 'x']);
});

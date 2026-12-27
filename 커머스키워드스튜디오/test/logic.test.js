import test from 'node:test';
import assert from 'node:assert/strict';
import { evaluate, rank, sampleRows } from '../src/lib/gates.js';
import { rewardOf, stageOf } from '../src/lib/reward.js';
import { toCSV } from '../src/lib/csv.js';

const base = { keyword: '캠핑의자', pc: 1000, mobile: 4000, pcClicks: 10, mobileClicks: 40, competition: '낮음', docs: 5000 };

test('모든 관문을 통과하는 키워드', () => {
  const r = evaluate(base);
  assert.equal(r.passed, true);
  assert.equal(r.passedCount, 5);
  assert.ok(r.score > 60 && r.score <= 100, `score ${r.score}`);
});

test('경쟁도 높음은 3관문 탈락', () => {
  const r = evaluate({ ...base, competition: '높음' });
  assert.equal(r.passed, false);
  assert.deepEqual(r.failedReasons, ['경쟁도']);
});

test('포화도 데이터가 없으면 탈락이 아니라 확인 불가', () => {
  const r = evaluate({ ...base, docs: null });
  assert.equal(r.checks.find((c) => c.id === 'saturation').pass, null);
  assert.equal(r.passed, true);
});

test('검색량 상한 초과는 레드오션 탈락', () => {
  const r = evaluate({ ...base, pc: 40000, mobile: 40000, docs: 100000 });
  assert.ok(r.failedReasons.includes('레드오션 상한'));
});

test('통과 키워드가 먼저, 점수순 정렬', () => {
  const rows = rank([{ ...base, competition: '높음' }, base]);
  assert.equal(rows[0].passed, true);
});

test('샘플 데이터는 결정적', () => {
  assert.deepEqual(sampleRows(['a'], true), sampleRows(['a'], true));
  assert.equal(sampleRows(['a', 'b'], false).length, 2);
});

test('보상: 목표치 그대로면 0, 미달이면 음수', () => {
  assert.equal(rewardOf({ views: 1000, ctr: 5, conversion: 1 }), 0);
  assert.ok(rewardOf({ views: 100, ctr: 1, conversion: 0 }) < 0);
  assert.equal(rewardOf({ views: 100 }), null);
});

test('24시간 단계', () => {
  const now = Date.parse('2026-01-02T12:00:00Z');
  assert.equal(stageOf({ uploadedAt: '2026-01-02T00:00:00Z' }, now), 'waiting');
  assert.equal(stageOf({ uploadedAt: '2026-01-01T00:00:00Z' }, now), 'due');
});

test('CSV는 쉼표·따옴표를 이스케이프하고 BOM을 붙인다', () => {
  const csv = toCSV([{ a: '가,나', b: 'say "hi"' }], [['a', 'A'], ['b', 'B']]);
  assert.equal(csv, '\uFEFFA,B\r\n"가,나","say ""hi"""');
});

// 성과 피드백(RL): 업로드 24시간 지표를 목표치와 비교해 보상/벌점을 매깁니다.
export const DEFAULT_TARGETS = { views: 1000, ctr: 5, conversion: 1 };
const WEIGHTS = { views: 0.4, ctr: 0.35, conversion: 0.25 };
const DAY_MS = 24 * 60 * 60 * 1000;

export function rewardOf(entry, targets = DEFAULT_TARGETS) {
  if (!hasMetrics(entry)) return null;
  const t = { ...DEFAULT_TARGETS, ...targets };
  const part = (v, target) => Math.max(-1, Math.min(2, v / Math.max(target, 1e-9) - 1));
  const r =
    WEIGHTS.views * part(entry.views, t.views) +
    WEIGHTS.ctr * part(entry.ctr, t.ctr) +
    WEIGHTS.conversion * part(entry.conversion, t.conversion);
  return Math.round(r * 100) / 100;
}

export function hasMetrics(e) {
  return [e.views, e.ctr, e.conversion].every((v) => typeof v === 'number' && Number.isFinite(v));
}

// 'waiting' 24시간 전 | 'due' 기록할 차례 | 'done' 기록 완료
export function stageOf(entry, now = Date.now()) {
  if (hasMetrics(entry)) return 'done';
  return now - new Date(entry.uploadedAt).getTime() >= DAY_MS ? 'due' : 'waiting';
}

export function hoursLeft(entry, now = Date.now()) {
  return Math.max(0, Math.ceil((new Date(entry.uploadedAt).getTime() + DAY_MS - now) / 3600000));
}

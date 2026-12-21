// 가벼운 SVG 차트 두 가지: 0 기준 막대(보상/벌점), 단일 선(추이). 툴팁 하나를 공유합니다.
const NS = 'http://www.w3.org/2000/svg';
const el = (tag, attrs = {}) => {
  const n = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, v);
  return n;
};

let tip;
function tooltip() {
  if (!tip) {
    tip = document.createElement('div');
    tip.className = 'chart-tip';
    tip.setAttribute('role', 'status');
    document.body.append(tip);
  }
  return tip;
}
function showTip(evt, lines) {
  const t = tooltip();
  t.replaceChildren(
    ...lines.map(([value, label], i) => {
      const row = document.createElement('div');
      const b = document.createElement(i === 0 ? 'strong' : 'span');
      b.textContent = value;
      row.append(b);
      if (label) row.append(document.createTextNode(' ' + label));
      return row;
    }),
  );
  t.style.display = 'block';
  const r = evt.target.getBoundingClientRect?.() || { left: evt.clientX, top: evt.clientY, width: 0 };
  const x = Math.min(window.innerWidth - t.offsetWidth - 8, Math.max(8, r.left + r.width / 2 - t.offsetWidth / 2));
  t.style.left = `${x}px`;
  t.style.top = `${Math.max(8, r.top - t.offsetHeight - 8) + window.scrollY}px`;
}
const hideTip = () => tip && (tip.style.display = 'none');

const fmt = (v, d = 2) => (v > 0 ? '+' : '') + v.toFixed(d);

// rows: [{label, value, sub}] — value 양수면 보상(파랑), 음수면 벌점(빨강)
export function divergingBars(container, rows, { height = 220 } = {}) {
  container.replaceChildren();
  const width = Math.max(container.clientWidth || 600, 280);
  const pad = { t: 16, r: 12, b: 28, l: 40 };
  const max = Math.max(0.5, ...rows.map((r) => Math.abs(r.value)));
  const svg = el('svg', { viewBox: `0 0 ${width} ${height}`, width: '100%', height, role: 'img' });
  svg.setAttribute('aria-label', '영상별 보상 점수 막대 차트');
  const y = (v) => pad.t + ((max - v) / (2 * max)) * (height - pad.t - pad.b);
  for (const v of [max, max / 2, 0, -max / 2, -max]) {
    svg.append(el('line', { x1: pad.l, x2: width - pad.r, y1: y(v), y2: y(v), class: v === 0 ? 'axis-zero' : 'grid' }));
    const t = el('text', { x: pad.l - 6, y: y(v) + 4, class: 'tick', 'text-anchor': 'end' });
    t.textContent = fmt(v, 1);
    svg.append(t);
  }
  const slot = (width - pad.l - pad.r) / Math.max(rows.length, 1);
  const bw = Math.max(4, Math.min(36, slot - 2));
  rows.forEach((r, i) => {
    const x = pad.l + i * slot + (slot - bw) / 2;
    const y0 = y(0);
    const y1 = y(r.value);
    const h = Math.max(1, Math.abs(y1 - y0));
    const top = Math.min(y0, y1);
    const rad = Math.min(4, bw / 2, h);
    // 데이터 끝만 둥글게, 기준선 쪽은 각지게
    const d =
      r.value >= 0
        ? `M${x},${y0} V${top + rad} Q${x},${top} ${x + rad},${top} H${x + bw - rad} Q${x + bw},${top} ${x + bw},${top + rad} V${y0} Z`
        : `M${x},${y0} V${top + h - rad} Q${x},${top + h} ${x + rad},${top + h} H${x + bw - rad} Q${x + bw},${top + h} ${x + bw},${top + h - rad} V${y0} Z`;
    svg.append(el('path', { d, class: r.value >= 0 ? 'bar-pos' : 'bar-neg' }));
    const hit = el('rect', { x: pad.l + i * slot, y: pad.t, width: slot, height: height - pad.t - pad.b, class: 'hit', tabindex: 0 });
    const lines = [[fmt(r.value), r.value >= 0 ? '보상' : '벌점'], [r.label], ...(r.sub ? [[r.sub]] : [])];
    hit.addEventListener('pointermove', (e) => showTip(e, lines));
    hit.addEventListener('focus', (e) => showTip(e, lines));
    hit.addEventListener('pointerleave', hideTip);
    hit.addEventListener('blur', hideTip);
    svg.append(hit);
  });
  container.append(svg);
}

// points: [{label, value}] 한 줄. target이 있으면 점선 목표선.
export function lineChart(container, points, { height = 220, unit = '', target } = {}) {
  container.replaceChildren();
  const width = Math.max(container.clientWidth || 600, 280);
  const pad = { t: 16, r: 16, b: 28, l: 40 };
  const max = Math.max(target ?? 0, ...points.map((p) => p.value), 1) * 1.15;
  const svg = el('svg', { viewBox: `0 0 ${width} ${height}`, width: '100%', height, role: 'img' });
  svg.setAttribute('aria-label', '클릭률 추이 선 차트');
  const y = (v) => pad.t + (1 - v / max) * (height - pad.t - pad.b);
  const x = (i) => pad.l + (points.length < 2 ? (width - pad.l - pad.r) / 2 : (i * (width - pad.l - pad.r)) / (points.length - 1));
  for (let k = 0; k <= 4; k++) {
    const v = (max * k) / 4;
    svg.append(el('line', { x1: pad.l, x2: width - pad.r, y1: y(v), y2: y(v), class: k === 0 ? 'axis-zero' : 'grid' }));
    const t = el('text', { x: pad.l - 6, y: y(v) + 4, class: 'tick', 'text-anchor': 'end' });
    t.textContent = v.toFixed(v < 10 ? 1 : 0) + unit;
    svg.append(t);
  }
  if (target != null) {
    svg.append(el('line', { x1: pad.l, x2: width - pad.r, y1: y(target), y2: y(target), class: 'target' }));
    const t = el('text', { x: pad.l + 6, y: y(target) - 6, class: 'tick', 'text-anchor': 'start' });
    t.textContent = `목표 ${target}${unit}`;
    svg.append(t);
  }
  if (points.length) {
    svg.append(el('path', { d: points.map((p, i) => `${i ? 'L' : 'M'}${x(i)},${y(p.value)}`).join(' '), class: 'line' }));
    points.forEach((p, i) => svg.append(el('circle', { cx: x(i), cy: y(p.value), r: 4, class: 'dot' })));
    const cross = el('line', { y1: pad.t, y2: height - pad.b, class: 'crosshair', visibility: 'hidden' });
    svg.append(cross);
    const overlay = el('rect', { x: pad.l, y: pad.t, width: width - pad.l - pad.r, height: height - pad.t - pad.b, class: 'hit' });
    overlay.addEventListener('pointermove', (e) => {
      const box = svg.getBoundingClientRect();
      const px = ((e.clientX - box.left) / box.width) * width;
      let i = 0;
      points.forEach((_, j) => Math.abs(x(j) - px) < Math.abs(x(i) - px) && (i = j));
      cross.setAttribute('x1', x(i));
      cross.setAttribute('x2', x(i));
      cross.setAttribute('visibility', 'visible');
      const dot = svg.querySelectorAll('circle')[i];
      showTip({ target: dot }, [[points[i].value.toFixed(1) + unit, '클릭률'], [points[i].label]]);
    });
    overlay.addEventListener('pointerleave', () => {
      cross.setAttribute('visibility', 'hidden');
      hideTip();
    });
    svg.append(overlay);
  }
  container.append(svg);
}

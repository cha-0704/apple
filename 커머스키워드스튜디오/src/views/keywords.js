import { parse } from 'yaml';
import { DEFAULT_GATES, rank, sampleRows } from '../lib/gates.js';
import { toCSV, download } from '../lib/csv.js';
import { load, save } from '../lib/store.js';
import { esc, num, header, stat, toast, busy } from './ui.js';

const EXAMPLE = `# 시드 키워드를 넣고 [분석]을 누르세요
seeds:
  - 캠핑의자
  - 무선 청소기
  - 에어프라이어
  - 텀블러
expand: true   # 연관 키워드까지 넓혀서 보기
gates:
  minVolume: 1000      # 1관문 월 검색량 하한
  maxVolume: 50000     # 2관문 레드오션 상한
  maxCompetition: 중간  # 3관문 허용 경쟁도 (낮음/중간/높음)
  maxSaturation: 3     # 4관문 블로그 문서 수 ÷ 검색량
  minClicks: 20        # 5관문 월평균 광고 클릭 (구매 의도)
`;

function parseInput(text) {
  const doc = parse(text);
  const seeds = Array.isArray(doc) ? doc : doc?.seeds;
  if (!Array.isArray(seeds) || !seeds.length) throw new Error('YAML에 seeds 목록이 없습니다.');
  return {
    seeds: [...new Set(seeds.map(String).map((s) => s.trim()).filter(Boolean))],
    expand: Boolean(doc?.expand),
    gates: { ...DEFAULT_GATES, ...(doc?.gates || {}) },
  };
}

const COLUMNS = [
  ['passed', '판정', (r) => (r.passed ? '통과' : '탈락')],
  ['keyword', '키워드'],
  ['score', '점수'],
  ['volume', '월 검색량'],
  ['pc', 'PC'],
  ['mobile', '모바일'],
  ['competition', '경쟁도'],
  ['saturation', '포화도', (r) => (r.saturation == null ? '' : r.saturation.toFixed(2))],
  ['docs', '블로그 문서 수'],
  ['clicks', '월평균 클릭'],
  ['failedReasons', '탈락 사유', (r) => r.failedReasons.join(' / ')],
];

export default function keywords(root, { naverStatus }) {
  let state = load('keywords', { input: EXAMPLE, rows: [], source: null, filter: 'all', at: null });

  root.innerHTML = `
    ${header('황금키워드 5관문 분석기', '시드 키워드를 넣으면 검색량 · 경쟁도 · 포화도로 걸러 통과 키워드만 남깁니다.')}
    <section class="grid-2">
      <div class="panel">
        <div class="panel-head"><h2>시드 키워드 (YAML)</h2><button class="btn ghost sm" id="reset">예시로 되돌리기</button></div>
        <textarea id="yaml" class="code" spellcheck="false"></textarea>
        <div class="row">
          <button class="btn primary" id="run">▶ 분석</button>
          <span class="muted" id="mode"></span>
        </div>
      </div>
      <div class="panel">
        <div class="panel-head"><h2>5관문 기준</h2></div>
        <ol class="gates">
          <li><b>검색량</b> 월 검색량이 하한 이상 — 찾는 사람이 있는가</li>
          <li><b>레드오션 상한</b> 너무 큰 키워드는 대형 채널 몫</li>
          <li><b>경쟁도</b> 네이버 검색광고 경쟁 지수가 허용 범위 안</li>
          <li><b>포화도</b> 블로그 문서 수 ÷ 검색량 — 콘텐츠가 이미 넘치는가</li>
          <li><b>구매 의도</b> 광고 클릭이 일어나는 키워드인가</li>
        </ol>
        <p class="hint">점수(100점) = 검색량 30 + 경쟁도 25 + 포화도 25 + 구매 의도 20. 포화도 데이터가 없으면 그 관문은 '확인 불가'로 두고 탈락시키지 않습니다.</p>
      </div>
    </section>
    <section id="out"></section>`;

  const ta = root.querySelector('#yaml');
  ta.value = state.input;
  const persist = () => save('keywords', state);
  root.querySelector('#mode').textContent = naverStatus.searchAd ? '● 네이버 실데이터 모드' : '○ 네이버 키 없음 → 샘플 데이터로 미리보기';

  root.querySelector('#reset').addEventListener('click', () => (ta.value = EXAMPLE));
  root.querySelector('#run').addEventListener('click', (e) =>
    busy(e.currentTarget, async () => {
      const input = parseInput(ta.value);
      let raw;
      let source;
      if (naverStatus.searchAd) {
        const res = await fetch('/.netlify/functions/naver-keywords', {
          method: 'POST',
          body: JSON.stringify({ seeds: input.seeds, expand: input.expand }),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || '네이버 조회 실패');
        raw = data.rows;
        source = data.blogSearch ? 'naver' : 'naver-no-docs';
      } else {
        raw = sampleRows(input.seeds, input.expand);
        source = 'sample';
      }
      state = { ...state, input: ta.value, rows: rank(raw, input.gates), source, at: new Date().toISOString() };
      persist();
      render();
    }),
  );

  function render() {
    const out = root.querySelector('#out');
    const rows = state.rows;
    if (!rows.length) {
      out.innerHTML = `<div class="panel empty">아직 분석 결과가 없어요. 왼쪽 위 YAML을 확인하고 <b>▶ 분석</b>을 눌러 주세요.</div>`;
      return;
    }
    const passed = rows.filter((r) => r.passed);
    const avg = Math.round(rows.reduce((s, r) => s + r.score, 0) / rows.length);
    const shown = state.filter === 'pass' ? passed : state.filter === 'fail' ? rows.filter((r) => !r.passed) : rows;
    const banner =
      state.source === 'sample'
        ? `<div class="banner warn">⚠ 샘플 데이터입니다. 실제 검색량이 아니라 화면 확인용으로 만든 숫자예요. 네이버 키를 연결하면 실데이터로 바뀝니다.</div>`
        : state.source === 'naver-no-docs'
          ? `<div class="banner">네이버 검색광고 실데이터 · 블로그 검색 키가 없어 포화도는 '확인 불가'로 표시됩니다.</div>`
          : `<div class="banner ok">네이버 실데이터 · ${new Date(state.at).toLocaleString('ko-KR')} 조회</div>`;

    out.innerHTML = `
      ${banner}
      <div class="stats">
        ${stat('분석 키워드', num(rows.length))}
        ${stat('5관문 통과', num(passed.length), `${Math.round((passed.length / rows.length) * 100)}%`)}
        ${stat('평균 점수', avg)}
        ${stat('최고 점수', rows[0].score, rows[0].keyword)}
      </div>
      <div class="panel">
        <div class="panel-head">
          <div class="seg" role="tablist">
            ${[['all', '전체'], ['pass', '통과'], ['fail', '탈락']]
              .map(([k, l]) => `<button data-f="${k}" class="${state.filter === k ? 'on' : ''}">${l}</button>`)
              .join('')}
          </div>
          <div class="row">
            <button class="btn ghost sm" id="to-trends" ${passed.length ? '' : 'disabled'}>→ 통과 키워드로 기획하기</button>
            <button class="btn sm" id="csv">⬇ CSV 다운로드</button>
          </div>
        </div>
        <div class="table-wrap">
          <table class="data">
            <thead><tr>
              <th>판정</th><th>키워드</th><th class="r">월 검색량</th><th>경쟁도</th><th class="r">포화도</th><th class="r">월 클릭</th><th>관문</th><th class="score-col">점수</th>
            </tr></thead>
            <tbody>
              ${shown
                .map(
                  (r) => `<tr>
                <td>${r.passed ? '<span class="badge good">✓ 통과</span>' : '<span class="badge bad">✕ 탈락</span>'}</td>
                <td class="kw"><b>${esc(r.keyword)}</b>${r.isSeed ? ' <span class="tag">시드</span>' : ''}${r.failedReasons.length ? `<div class="muted xs">${esc(r.failedReasons.join(' · '))}</div>` : ''}</td>
                <td class="r mono">${num(r.volume)}</td>
                <td>${esc(r.competition)}</td>
                <td class="r mono">${r.saturation == null ? '<span class="muted">확인 불가</span>' : r.saturation.toFixed(2)}</td>
                <td class="r mono">${num(r.clicks)}</td>
                <td><span class="gatebar">${r.checks
                  .map((c) => `<i class="${c.pass === true ? 'p' : c.pass === false ? 'f' : 'u'}" title="${esc(c.label)}: ${c.pass === true ? '통과' : c.pass === false ? '탈락' : '확인 불가'}"></i>`)
                  .join('')}</span></td>
                <td class="score-col"><span class="scorebar"><i style="width:${r.score}%"></i></span><b class="mono">${r.score}</b></td>
              </tr>`,
                )
                .join('')}
            </tbody>
          </table>
        </div>
        <p class="hint">관문 칸: 채운 칸 = 통과, 빈 칸(테두리) = 탈락, 줄무늬 = 확인 불가. 칸에 마우스를 올리면 관문 이름이 보여요.</p>
      </div>`;

    out.querySelectorAll('[data-f]').forEach((b) =>
      b.addEventListener('click', () => {
        state.filter = b.dataset.f;
        persist();
        render();
      }),
    );
    out.querySelector('#csv').addEventListener('click', () => {
      const day = new Date().toISOString().slice(0, 10);
      download(`황금키워드_${day}${state.source === 'sample' ? '_샘플' : ''}.csv`, toCSV(shown, COLUMNS.map(([k, l, f]) => [f || k, l])));
    });
    out.querySelector('#to-trends').addEventListener('click', () => {
      save('handoff', passed.slice(0, 10).map((r) => r.keyword));
      toast(`통과 키워드 ${Math.min(passed.length, 10)}개를 기획 화면으로 보냈어요`);
      location.hash = 'trends';
    });
  }
  render();
}

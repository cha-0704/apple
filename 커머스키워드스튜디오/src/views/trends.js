import { generateJSON, generateText, groundedResearch, isQuotaError } from '../lib/gemini.js';
import { load, save, settings } from '../lib/store.js';
import { rewardOf } from '../lib/reward.js';
import { esc, header, busy, copyButtons } from './ui.js';

const S = (type, extra = {}) => ({ type, ...extra });
const PLAN_SCHEMA = S('OBJECT', {
  properties: {
    products: S('ARRAY', {
      items: S('OBJECT', {
        properties: {
          name: S('STRING'),
          category: S('STRING'),
          priceRange: S('STRING'),
          whyTrending: S('STRING'),
          evidence: S('STRING', { description: '조사 결과에서 근거가 된 사실. 근거가 없으면 "근거 약함"' }),
        },
        required: ['name', 'category', 'whyTrending', 'evidence'],
      }),
    }),
    plans: S('ARRAY', {
      items: S('OBJECT', {
        properties: {
          product: S('STRING'),
          format: S('STRING', { enum: ['쇼츠', '롱폼'] }),
          angle: S('STRING'),
          hook: S('STRING', { description: '첫 3초 대사' }),
          titles: S('ARRAY', {
            items: S('OBJECT', {
              properties: { text: S('STRING'), ctrScore: S('INTEGER', { description: '1-10 AI 추정 CTR 매력도' }), why: S('STRING') },
              required: ['text', 'ctrScore'],
            }),
          }),
          thumbnailText: S('STRING'),
          outline: S('ARRAY', { items: S('STRING') }),
          tags: S('ARRAY', { items: S('STRING') }),
          description: S('STRING'),
        },
        required: ['product', 'format', 'hook', 'titles', 'tags', 'description', 'outline'],
      }),
    }),
  },
  required: ['products', 'plans'],
});

function lessonsBrief() {
  const entries = load('feedback', []).filter((e) => e.lesson && rewardOf(e) != null);
  const good = entries.filter((e) => rewardOf(e) >= 0).slice(-5);
  const bad = entries.filter((e) => rewardOf(e) < 0).slice(-5);
  if (!good.length && !bad.length) return '';
  const line = (e) => `- "${e.title}" (보상 ${rewardOf(e)}): ${e.lesson}`;
  return `\n\n[지난 성과에서 배운 점 — 반드시 반영]\n성공 패턴:\n${good.map(line).join('\n') || '- 없음'}\n실패 패턴(피할 것):\n${bad.map(line).join('\n') || '- 없음'}`;
}

export default function trends(root) {
  let state = load('trends', { category: '', keywords: '', format: '둘 다', result: null, research: null });
  const handoff = load('handoff', null);
  if (handoff?.length) {
    state.keywords = handoff.join(', ');
    save('handoff', null);
  }

  root.innerHTML = `
    ${header('커머스 트렌드 & 기획', '지금 실제로 팔리는 상품을 검색으로 조사하고, CTR 높은 쇼츠·롱폼 기획안을 만듭니다.')}
    <section class="panel">
      <div class="form-grid">
        <label>카테고리 <input id="category" placeholder="예: 캠핑, 주방가전, 뷰티 (비우면 전체)" /></label>
        <label>황금키워드 <input id="kw" placeholder="쉼표로 구분 — 1번 화면에서 보내면 자동으로 채워져요" /></label>
        <label>포맷
          <select id="format"><option>둘 다</option><option>쇼츠</option><option>롱폼</option></select>
        </label>
      </div>
      <div class="row">
        <button class="btn primary" id="run">🔎 트렌드 조사 + 기획안 생성</button>
        <span class="muted xs">1단계: Google 검색으로 판매 순위·뉴스 조사 → 2단계: 기획안 작성. 성과 피드백 화면의 교훈도 함께 반영해요.</span>
      </div>
    </section>
    <section id="out"></section>`;

  const $ = (id) => root.querySelector(id);
  $('#category').value = state.category;
  $('#kw').value = state.keywords;
  $('#format').value = state.format;

  $('#run').addEventListener('click', (e) =>
    busy(e.currentTarget, async () => {
      const s = settings.get();
      state.category = $('#category').value.trim();
      state.keywords = $('#kw').value.trim();
      state.format = $('#format').value;
      const scope = state.category || '전 카테고리';
      const today = new Date().toLocaleDateString('ko-KR');

      const researchPrompt = `오늘은 ${today}입니다. 한국 온라인 쇼핑(쿠팡, 네이버쇼핑, 11번가, 올리브영 등)에서 최근 2~4주 사이 실제로 많이 팔리거나 급상승한 ${scope} 상품을 조사해 주세요.
${state.keywords ? `특히 다음 키워드와 관련된 상품을 우선 보세요: ${state.keywords}` : ''}
상품 8개 이내로, 각각 상품명·가격대·인기 이유·근거(어느 사이트의 어떤 순위나 기사인지)를 적어 주세요. 확인되지 않은 내용은 추측이라고 표시하세요.`;
      let research;
      try {
        research = await groundedResearch({ apiKey: s.geminiKey, model: s.textModel, prompt: researchPrompt });
      } catch (err) {
        if (!isQuotaError(err)) throw err;
        // 검색 연동을 못 쓰는 키: 모델이 알고 있는 지식으로만 조사하고, 화면에 분명히 표시합니다.
        const text = await generateText({
          apiKey: s.geminiKey,
          model: s.textModel,
          prompt: `${researchPrompt}\n\n주의: 지금은 웹 검색을 할 수 없습니다. 학습한 지식만으로 답하고, 최신 순위나 판매량은 알 수 없다고 밝히세요. 근거 칸에는 "검색 없음 · 일반 지식"이라고 적으세요.`,
        });
        research = { text, sources: [], ungrounded: true, reason: err.message };
      }

      const result = await generateJSON({
        apiKey: s.geminiKey,
        model: s.textModel,
        prompt: `너는 유튜브 커머스 채널 프로듀서야. 아래 조사 결과만 근거로 써서 JSON을 만들어.
조사 결과에 없는 판매 수치나 순위를 지어내지 마.

[조사 결과]
${research.text}

[요청]
- products: 조사에서 확인된 상품 최대 6개
- plans: 상위 상품으로 기획안 ${state.format === '둘 다' ? '쇼츠 3개 + 롱폼 2개' : `${state.format} 4개`}
- 제목은 기획안마다 5개, 한국어, 숫자·대비·호기심 갭을 활용해 클릭률이 높게. 과장 광고·허위 표현 금지.
- ctrScore는 AI의 추정치(1~10)이고 실제 CTR이 아님.
- 쇼츠 outline은 0~3초 훅부터 초 단위 4~6줄, 롱폼은 챕터 5~8줄.
- tags 10~15개, description은 첫 2줄에 핵심 + 쿠팡 파트너스 등 제휴 고지 문구 자리 포함.
${state.keywords ? `- 제목·태그에 황금키워드를 자연스럽게 넣어: ${state.keywords}` : ''}${lessonsBrief()}`,
        schema: PLAN_SCHEMA,
      });
      state.research = research;
      state.result = result;
      state.at = new Date().toISOString();
      save('trends', state);
      render();
    }),
  );

  function render() {
    const out = $('#out');
    const r = state.result;
    if (!r) {
      out.innerHTML = `<div class="panel empty">${
        settings.get().geminiKey ? '카테고리나 키워드를 넣고 생성 버튼을 눌러 주세요.' : '⚙️ API 설정에서 Gemini 키를 넣으면 시작할 수 있어요.'
      }</div>`;
      return;
    }
    const src = state.research?.sources || [];
    out.innerHTML = `
      <div class="panel">
        ${
          state.research?.ungrounded
            ? '<div class="banner warn">⚠ 이 키로는 Google 검색 연동을 쓸 수 없어서(무료 등급 한도 0), AI가 알고 있는 일반 지식으로만 조사했어요. 최신 판매 순위가 아니니 상품은 쿠팡·네이버쇼핑에서 직접 확인하세요. AI Studio에서 결제를 켜면 실제 검색 근거로 바뀝니다.</div>'
            : ''
        }
        <div class="panel-head"><h2>${state.research?.ungrounded ? '인기 상품 후보 (검색 없음)' : '지금 팔리는 상품'}</h2><span class="muted xs">${new Date(state.at).toLocaleString('ko-KR')} 조사</span></div>
        <div class="cards-3">
          ${r.products
            .map(
              (p) => `<article class="card">
              <div class="card-top"><span class="tag">${esc(p.category)}</span>${p.priceRange ? `<span class="mono muted xs">${esc(p.priceRange)}</span>` : ''}</div>
              <h3>${esc(p.name)}</h3>
              <p>${esc(p.whyTrending)}</p>
              <p class="evidence">근거 · ${esc(p.evidence)}</p>
            </article>`,
            )
            .join('')}
        </div>
        ${
          src.length
            ? `<details class="sources"><summary>검색 출처 ${src.length}곳</summary><ul>${src
                .map((s) => `<li><a href="${esc(s.uri)}" target="_blank" rel="noopener">${esc(s.title)}</a></li>`)
                .join('')}</ul></details>`
            : state.research?.ungrounded
              ? ''
              : '<p class="hint">검색 출처가 응답에 없었어요. 상품 정보는 반드시 직접 확인하세요.</p>'
        }
      </div>
      <h2 class="section-title">기획안</h2>
      <div class="plans">
        ${r.plans.map(planCard).join('')}
      </div>`;
    copyButtons(out);
    out.querySelectorAll('[data-veo]').forEach((b) =>
      b.addEventListener('click', () => {
        save('veo-handoff', b.dataset.veo);
        location.hash = 'veo';
      }),
    );
  }

  function planCard(p) {
    const titles = [...p.titles].sort((a, b) => b.ctrScore - a.ctrScore);
    const tags = p.tags.map((t) => (t.startsWith('#') ? t : `#${t}`)).join(' ');
    const veoPrompt = `${p.format === '쇼츠' ? 'Vertical 9:16' : 'Cinematic 16:9'} product video of ${p.product}. ${p.hook}. Clean studio lighting, smooth camera move, photorealistic, commercial look.`;
    return `<article class="panel plan">
      <div class="panel-head">
        <div><span class="badge ${p.format === '쇼츠' ? 'short' : 'long'}">${esc(p.format)}</span> <b>${esc(p.product)}</b>${p.angle ? ` <span class="muted">· ${esc(p.angle)}</span>` : ''}</div>
        <button class="btn ghost sm" data-veo="${esc(veoPrompt)}">🎬 Veo로 보내기</button>
      </div>
      <p class="hook">“${esc(p.hook)}”</p>
      <table class="data compact">
        <thead><tr><th>제목 후보</th><th class="r">CTR 추정</th><th></th></tr></thead>
        <tbody>${titles
          .map(
            (t) => `<tr><td>${esc(t.text)}${t.why ? `<div class="muted xs">${esc(t.why)}</div>` : ''}</td>
            <td class="r"><span class="scorebar sm"><i style="width:${t.ctrScore * 10}%"></i></span><b class="mono">${t.ctrScore}</b></td>
            <td><button class="btn ghost xs" data-copy="${esc(t.text)}">복사</button></td></tr>`,
          )
          .join('')}</tbody>
      </table>
      ${p.thumbnailText ? `<p><b>썸네일 문구</b> ${esc(p.thumbnailText)}</p>` : ''}
      <details><summary>구성안 ${p.outline.length}줄</summary><ol>${p.outline.map((o) => `<li>${esc(o)}</li>`).join('')}</ol></details>
      <div class="copy-block"><div class="row between"><b>태그</b><button class="btn ghost xs" data-copy="${esc(tags)}">복사</button></div><p class="mono xs">${esc(tags)}</p></div>
      <div class="copy-block"><div class="row between"><b>설명</b><button class="btn ghost xs" data-copy="${esc(p.description)}">복사</button></div><p class="pre">${esc(p.description)}</p></div>
    </article>`;
  }
  render();
}

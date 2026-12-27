import { DEFAULT_TARGETS, rewardOf, stageOf, hoursLeft } from '../lib/reward.js';
import { divergingBars, lineChart } from '../lib/charts.js';
import { generateJSON } from '../lib/gemini.js';
import { load, save, settings, uid } from '../lib/store.js';
import { download } from '../lib/csv.js';
import { esc, num, header, stat, toast, busy } from './ui.js';

const LESSON_SCHEMA = {
  type: 'OBJECT',
  properties: { lesson: { type: 'STRING' }, nextAction: { type: 'STRING' } },
  required: ['lesson', 'nextAction'],
};

function sampleEntries() {
  const now = Date.now();
  const d = (h) => new Date(now - h * 3600000).toISOString();
  return [
    ['캠핑의자 3초 접이 비교', '캠핑의자', '쇼츠', 4200, 8.1, 2.4, '첫 3초에 접는 장면을 바로 보여준 게 먹힘'],
    ['에어프라이어 전기세 실측', '에어프라이어', '롱폼', 900, 3.2, 0.6, '썸네일에 숫자가 작아 안 보였음'],
    ['텀블러 7종 보온 테스트', '텀블러', '쇼츠', 2600, 6.4, 1.3, ''],
    ['무선청소기 흡입력 순위', '무선 청소기', '롱폼', 500, 2.1, 0.3, '제목이 너무 일반적'],
    ['캠핑 랜턴 1만원대 추천', '캠핑 랜턴', '쇼츠', 1800, 5.6, 1.1, ''],
  ].map(([title, keyword, format, views, ctr, conversion, lesson], i) => ({
    id: uid() + i,
    title,
    keyword,
    format,
    uploadedAt: d(30 + (4 - i) * 48),
    views,
    ctr,
    conversion,
    lesson,
    sample: true,
  }));
}

export default function feedback(root) {
  let entries = load('feedback', []);
  let targets = { ...DEFAULT_TARGETS, ...load('targets', {}) };
  let showTable = false;
  const persist = () => save('feedback', entries);

  root.innerHTML = `
    ${header('성과 피드백 · RL 대시보드', '업로드 24시간 뒤 성과를 기록하면 보상(Reward)과 벌점(Punishment)을 매기고, 교훈을 다음 기획에 반영합니다.')}
    <section class="grid-2">
      <form class="panel" id="add">
        <div class="panel-head"><h2>업로드 등록</h2></div>
        <div class="form-grid">
          <label class="span-2">영상 제목 <input name="title" required /></label>
          <label>키워드 <input name="keyword" /></label>
          <label>포맷 <select name="format"><option>쇼츠</option><option>롱폼</option></select></label>
          <label class="span-2">업로드 시각 <input name="uploadedAt" type="datetime-local" required /></label>
        </div>
        <button class="btn primary">＋ 등록 (24시간 뒤 기록 알림)</button>
      </form>
      <form class="panel" id="targets">
        <div class="panel-head"><h2>목표치 (24시간 기준)</h2></div>
        <div class="form-grid three">
          <label>조회수 <input name="views" type="number" min="1" step="1" /></label>
          <label>클릭률 % <input name="ctr" type="number" min="0.1" step="0.1" /></label>
          <label>전환율 % <input name="conversion" type="number" min="0.1" step="0.1" /></label>
        </div>
        <p class="hint">보상 = 조회수 40% + 클릭률 35% + 전환율 25%로, 각 지표가 목표 대비 얼마나 넘었는지(−1 ~ +2)를 더한 값이에요. 0보다 크면 보상, 작으면 벌점.</p>
        <div class="row">
          <button class="btn sm">목표 저장</button>
          <button type="button" class="btn ghost sm" id="sample">샘플 데이터 넣기</button>
          <button type="button" class="btn ghost sm" id="export">⬇ 백업(JSON)</button>
          <label class="btn ghost sm file">⬆ 복원<input type="file" accept="application/json" id="import" hidden /></label>
        </div>
      </form>
    </section>
    <section id="due"></section>
    <section id="dash"></section>
    <section id="notes"></section>`;

  const $ = (s) => root.querySelector(s);
  const addForm = $('#add');
  const now = new Date();
  addForm.uploadedAt.value = new Date(now.getTime() - now.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
  const tForm = $('#targets');
  for (const k of ['views', 'ctr', 'conversion']) tForm[k].value = targets[k];

  addForm.addEventListener('submit', (e) => {
    e.preventDefault();
    const f = addForm;
    entries.push({
      id: uid(),
      title: f.title.value.trim(),
      keyword: f.keyword.value.trim(),
      format: f.format.value,
      uploadedAt: new Date(f.uploadedAt.value).toISOString(),
      lesson: '',
    });
    persist();
    f.title.value = '';
    f.keyword.value = '';
    toast('등록했어요. 24시간이 지나면 위쪽에 기록 카드가 나타나요.');
    render();
  });
  tForm.addEventListener('submit', (e) => {
    e.preventDefault();
    targets = { views: +tForm.views.value, ctr: +tForm.ctr.value, conversion: +tForm.conversion.value };
    save('targets', targets);
    toast('목표치를 저장했어요');
    render();
  });
  $('#sample').addEventListener('click', () => {
    entries = entries.filter((e) => !e.sample).concat(sampleEntries());
    persist();
    render();
  });
  $('#export').addEventListener('click', () => download('성과피드백_백업.json', JSON.stringify({ entries, targets }, null, 2), 'application/json'));
  $('#import').addEventListener('change', async (e) => {
    try {
      const data = JSON.parse(await e.target.files[0].text());
      if (!Array.isArray(data.entries)) throw new Error('형식이 맞지 않아요');
      entries = data.entries;
      if (data.targets) targets = data.targets;
      persist();
      save('targets', targets);
      render();
      toast('복원했어요');
    } catch (err) {
      toast(`복원 실패: ${err.message}`, 'error');
    }
  });

  function render() {
    renderDue();
    renderDash();
    renderNotes();
  }

  function renderDue() {
    const pending = entries.filter((e) => stageOf(e) !== 'done');
    const box = $('#due');
    if (!pending.length) {
      box.innerHTML = '';
      return;
    }
    box.innerHTML = `<div class="panel"><div class="panel-head"><h2>기록 대기</h2></div><div class="due-list">${pending
      .map((e) => {
        const due = stageOf(e) === 'due';
        return `<form class="due ${due ? 'ready' : ''}" data-id="${e.id}">
          <div><b>${esc(e.title)}</b><div class="muted xs">${esc(e.format)} · ${new Date(e.uploadedAt).toLocaleString('ko-KR')}</div></div>
          ${
            due
              ? `<div class="due-inputs">
                  <input name="views" type="number" min="0" placeholder="조회수" required />
                  <input name="ctr" type="number" min="0" step="0.1" placeholder="클릭률 %" required />
                  <input name="conversion" type="number" min="0" step="0.01" placeholder="전환율 %" required />
                  <button class="btn primary sm">기록</button></div>`
              : `<span class="badge run">⏳ ${hoursLeft(e)}시간 남음</span>`
          }
          <button type="button" class="btn ghost xs" data-del="${e.id}">삭제</button>
        </form>`;
      })
      .join('')}</div></div>`;
    box.querySelectorAll('form.due').forEach((f) =>
      f.addEventListener('submit', (ev) => {
        ev.preventDefault();
        const e = entries.find((x) => x.id === f.dataset.id);
        Object.assign(e, { views: +f.views.value, ctr: +f.ctr.value, conversion: +f.conversion.value, recordedAt: new Date().toISOString() });
        persist();
        render();
      }),
    );
    bindDelete(box);
  }

  function bindDelete(box) {
    box.querySelectorAll('[data-del]').forEach((b) =>
      b.addEventListener('click', () => {
        if (!confirm('이 기록을 삭제할까요?')) return;
        entries = entries.filter((e) => e.id !== b.dataset.del);
        persist();
        render();
      }),
    );
  }

  function scored() {
    return entries
      .filter((e) => stageOf(e) === 'done')
      .map((e) => ({ ...e, reward: rewardOf(e, targets) }))
      .sort((a, b) => new Date(a.uploadedAt) - new Date(b.uploadedAt));
  }

  function renderDash() {
    const done = scored();
    const box = $('#dash');
    if (!done.length) {
      box.innerHTML = `<div class="panel empty">기록된 성과가 아직 없어요. 업로드를 등록하고 24시간 뒤 숫자를 넣거나, <b>샘플 데이터 넣기</b>로 화면을 먼저 볼 수 있어요.</div>`;
      return;
    }
    const avg = (k) => done.reduce((s, e) => s + e[k], 0) / done.length;
    const wins = done.filter((e) => e.reward >= 0).length;
    const hasSample = done.some((e) => e.sample);
    box.innerHTML = `
      ${hasSample ? '<div class="banner warn">⚠ 샘플 데이터가 섞여 있어요. 실제 성과가 아니라 화면 확인용 숫자입니다. 카드의 삭제 버튼으로 지울 수 있어요.</div>' : ''}
      <div class="stats">
        ${stat('기록된 영상', num(done.length))}
        ${stat('평균 보상', (avg('reward') > 0 ? '+' : '') + avg('reward').toFixed(2))}
        ${stat('평균 클릭률', avg('ctr').toFixed(1) + '%', `목표 ${targets.ctr}%`)}
        ${stat('성공률', Math.round((wins / done.length) * 100) + '%', `${wins}승 ${done.length - wins}패`)}
      </div>
      <div class="grid-2">
        <div class="panel">
          <div class="panel-head"><h2>영상별 보상</h2>
            <div class="legend"><span><i class="sw pos"></i>보상</span><span><i class="sw neg"></i>벌점</span></div>
          </div>
          <div id="bars" class="chart"></div>
        </div>
        <div class="panel">
          <div class="panel-head"><h2>클릭률 추이</h2><button class="btn ghost xs" id="toggle-table">${showTable ? '차트로 보기' : '표로 보기'}</button></div>
          <div id="line" class="chart"></div>
        </div>
      </div>
      ${
        showTable
          ? `<div class="panel"><div class="table-wrap"><table class="data"><thead><tr><th>업로드</th><th>제목</th><th class="r">조회수</th><th class="r">클릭률</th><th class="r">전환율</th><th class="r">보상</th></tr></thead><tbody>${done
              .map(
                (e) =>
                  `<tr><td class="mono xs">${new Date(e.uploadedAt).toLocaleDateString('ko-KR')}</td><td>${esc(e.title)}</td><td class="r mono">${num(e.views)}</td><td class="r mono">${e.ctr}%</td><td class="r mono">${e.conversion}%</td><td class="r mono">${e.reward > 0 ? '+' : ''}${e.reward}</td></tr>`,
              )
              .join('')}</tbody></table></div></div>`
          : ''
      }`;
    const short = (s) => (s.length > 14 ? s.slice(0, 13) + '…' : s);
    divergingBars(
      box.querySelector('#bars'),
      done.map((e) => ({ label: e.title, value: e.reward, sub: `조회 ${num(e.views)} · CTR ${e.ctr}% · 전환 ${e.conversion}%` })),
    );
    lineChart(
      box.querySelector('#line'),
      done.map((e) => ({ label: short(e.title), value: e.ctr })),
      { unit: '%', target: targets.ctr },
    );
    box.querySelector('#toggle-table').addEventListener('click', () => {
      showTable = !showTable;
      renderDash();
    });
  }

  function renderNotes() {
    const done = scored().reverse();
    const box = $('#notes');
    if (!done.length) {
      box.innerHTML = '';
      return;
    }
    const card = (e) => `<article class="note ${e.reward >= 0 ? 'win' : 'loss'}">
      <div class="row between"><span class="badge ${e.reward >= 0 ? 'good' : 'bad'}">${e.reward >= 0 ? '▲ 보상' : '▼ 벌점'} ${e.reward > 0 ? '+' : ''}${e.reward}</span><span class="muted xs">${esc(e.format)}${e.keyword ? ' · ' + esc(e.keyword) : ''}</span></div>
      <h3>${esc(e.title)}</h3>
      <div class="metrics mono xs"><span>조회 ${num(e.views)}</span><span>CTR ${e.ctr}%</span><span>전환 ${e.conversion}%</span></div>
      <textarea data-lesson="${e.id}" rows="2" placeholder="${e.reward >= 0 ? '왜 잘 됐나? 다음에도 반복할 점' : '왜 안 됐나? 다음엔 피할 점'}">${esc(e.lesson || '')}</textarea>
      ${e.nextAction ? `<p class="xs"><b>다음 행동</b> ${esc(e.nextAction)}</p>` : ''}
      <div class="row between"><button class="btn ghost xs" data-ai="${e.id}">✨ AI 원인 분석</button><button class="btn ghost xs" data-del="${e.id}">삭제</button></div>
    </article>`;
    const wins = done.filter((e) => e.reward >= 0);
    const losses = done.filter((e) => e.reward < 0);
    box.innerHTML = `<div class="grid-2 notes">
      <div><h2 class="section-title">성공 노트 <small class="muted">Reward · ${wins.length}</small></h2>${wins.map(card).join('') || '<p class="muted">아직 없어요</p>'}</div>
      <div><h2 class="section-title">오답 노트 <small class="muted">Punishment · ${losses.length}</small></h2>${losses.map(card).join('') || '<p class="muted">아직 없어요</p>'}</div>
    </div>
    <p class="hint">여기 적은 교훈은 2번 기획 화면에서 기획안을 만들 때 "반복할 점 / 피할 점"으로 함께 들어가요.</p>`;
    box.querySelectorAll('[data-lesson]').forEach((t) =>
      t.addEventListener('change', () => {
        entries.find((e) => e.id === t.dataset.lesson).lesson = t.value.trim();
        persist();
      }),
    );
    box.querySelectorAll('[data-ai]').forEach((b) =>
      b.addEventListener('click', () =>
        busy(b, async () => {
          const s = settings.get();
          const e = scored().find((x) => x.id === b.dataset.ai);
          const r = await generateJSON({
            apiKey: s.geminiKey,
            model: s.textModel,
            temperature: 0.4,
            schema: LESSON_SCHEMA,
            prompt: `유튜브 커머스 영상의 업로드 24시간 성과야. 목표 대비 결과를 보고 원인을 짧게 분석해.
제목: ${e.title} / 포맷: ${e.format} / 키워드: ${e.keyword || '없음'}
조회수 ${e.views} (목표 ${targets.views}), 클릭률 ${e.ctr}% (목표 ${targets.ctr}%), 전환율 ${e.conversion}% (목표 ${targets.conversion}%)
보상 점수 ${e.reward} (${e.reward >= 0 ? '성공' : '실패'})
${e.lesson ? `제작자 메모: ${e.lesson}` : ''}
lesson: 원인 가설 1~2문장 (데이터로 확인되지 않은 건 "가설"이라고 표시), nextAction: 다음 영상에서 바꿀 구체적 행동 1가지.`,
          });
          const target = entries.find((x) => x.id === e.id);
          target.lesson = [target.lesson, r.lesson].filter(Boolean).join(' / ');
          target.nextAction = r.nextAction;
          persist();
          renderNotes();
        }),
      ),
    );
    bindDelete(box);
  }

  render();
  // 입력 중인 칸이 지워지지 않게, 24시간이 지나 상태가 바뀐 경우에만 다시 그립니다.
  let sig = entries.map(stageOf).join();
  const tick = setInterval(() => {
    const next = entries.map(stageOf).join();
    if (next !== sig) {
      sig = next;
      renderDue();
    }
  }, 60000);
  return () => clearInterval(tick);
}

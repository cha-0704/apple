// 👹 야담 콘티 + 장면 그림
import { generateJSON, generateImage } from '../../../쇼츠자동생성기/src/gemini.js';
import { checkStoryboard } from '../../../야담크리에이터스튜디오/server/storyboard.ts';
import { ALLOWED_CATEGORIES, RANDOM_THEMES, YADAM_SCHEMA, YADAM_SYSTEM, buildYadamPrompt, cleanYadamInput, yadamToText } from '../yadamPrompt.js';
import { $, store, esc, setStatus, apiConfig, progress, copyText, shareText, shareImage, busy, copyBtn } from '../lib.js';

export const desc = '조선 야담·설화 4컷 콘티와 장면 그림';

const state = {
  topic: store.get('y.topic', ''),
  category: store.get('y.category', '지혜/반전'),
  last: store.get('y.last', null),
  images: {}, // 그림은 용량이 커서 저장하지 않아요
};

export function render(root) {
  root.innerHTML = `
    <section class="card">
      <h2>주제</h2>
      <textarea id="yTopic" rows="2" maxlength="200" placeholder="예: 도깨비를 만나 감투를 얻고 온 사나이">${esc(state.topic)}</textarea>
      <button id="yRandom" class="ghost small" type="button">🎲 랜덤 주제</button>
      <h2>장르</h2>
      <div class="segmented" id="yCats">${ALLOWED_CATEGORIES.map((c) => `<button type="button" data-id="${c}" class="${c === state.category ? 'active' : ''}">${c}</button>`).join('')}</div>
      <button id="yGo" class="primary" type="button">📜 콘티 만들기</button>
    </section>
    <div id="yOut"></div>`;
  if (state.last) renderResult(state.last);

  $('yTopic').oninput = () => store.set('y.topic', (state.topic = $('yTopic').value));
  $('yRandom').onclick = () => {
    const t = RANDOM_THEMES[Math.floor(Math.random() * RANDOM_THEMES.length)];
    $('yTopic').value = state.topic = t.topic;
    store.set('y.topic', t.topic);
    selectCat(t.category);
  };
  $('yCats').onclick = (e) => {
    const b = e.target.closest('button[data-id]');
    if (b) selectCat(b.dataset.id);
  };
  $('yGo').onclick = () =>
    busy($('yGo'), '📜 야담 콘티를 쓰는 중… (20~60초)', async () => {
      const input = cleanYadamInput($('yTopic').value, state.category);
      const cfg = apiConfig();
      const series = await generateJSON({
        ...cfg,
        model: store.get('model', '') || 'gemini-3.5-flash', // 야담 스튜디오와 같은 기본 모델
        prompt: buildYadamPrompt(input),
        system: YADAM_SYSTEM,
        schema: YADAM_SCHEMA,
        temperature: 1.0,
        validate: checkStoryboard, // 씬 4개·필드 검사. 어긋나면 다음 모델로
        onEvent: progress('콘티'),
      });
      state.last = series;
      state.images = {};
      store.set('y.last', series);
      renderResult(series);
      setStatus('✅ 콘티 완성! 장면마다 🎨 그림도 만들 수 있어요.');
      $('yOut').scrollIntoView({ behavior: 'smooth' });
    });
}

function selectCat(c) {
  state.category = c;
  store.set('y.category', c);
  document.querySelectorAll('#yCats button').forEach((x) => x.classList.toggle('active', x.dataset.id === c));
}

function renderResult(s) {
  $('yOut').innerHTML = `
    <section class="card result">
      <h2>${esc(s.title)}</h2>
      <p class="hook">${esc(s.tagline)}</p>
      <p><small>${esc(s.category)}</small> · ${esc(s.summary)}</p>
      <div class="row">
        <button type="button" class="primary small" id="yShare">📤 보내기</button>
        <button type="button" class="ghost small" id="yCopyAll">📋 전체 복사</button>
      </div>
      ${s.scenes
        .map(
          (sc, i) => `<div class="scene">
        <b>씬 ${sc.sceneNumber}. ${esc(sc.title)}</b>
        <p>${esc(sc.narration)}</p>
        <p><small>🎞️ ${esc(sc.visualDescription)}</small></p>
        <details><summary>이미지 프롬프트 · 편집</summary>
          <pre id="yImg${i}">${esc(sc.imagePrompt)}</pre>${copyBtn(`yImg${i}`, '📋 프롬프트')}
          <p><small>✂️ ${esc(sc.editingGuide)}</small></p></details>
        <div class="pic" id="yPic${i}">${state.images[i] ? `<img src="${state.images[i]}" alt="씬 ${i + 1} 그림">` : ''}</div>
        <div class="row">
          <button type="button" class="ghost small" data-draw="${i}">🎨 ${state.images[i] ? '다시 그리기' : '그림 만들기'}</button>
          <button type="button" class="ghost small" data-save="${i}" ${state.images[i] ? '' : 'hidden'}>📤 그림 저장·보내기</button>
        </div>
      </div>`,
        )
        .join('')}
    </section>`;
  $('yOut').onclick = (e) => {
    const c = e.target.closest('[data-copy]');
    if (c) return copyText($(c.dataset.copy).textContent);
    const d = e.target.closest('[data-draw]');
    if (d) return draw(d, Number(d.dataset.draw));
    const sv = e.target.closest('[data-save]');
    if (sv) {
      const i = Number(sv.dataset.save);
      busy(sv, '📤 그림을 준비하는 중…', async () => {
        await shareImage(state.images[i], `${state.last.title}_씬${i + 1}`);
        setStatus('');
      });
    }
  };
  $('yCopyAll').onclick = () => copyText(yadamToText(s));
  $('yShare').onclick = () => shareText(s.title, yadamToText(s));
}

function draw(btn, i) {
  const sc = state.last.scenes[i];
  busy(btn, `🎨 씬 ${i + 1} 그림을 그리는 중… (30초쯤)`, async () => {
    const { apiKey } = apiConfig();
    const prompt = sc.imagePrompt.replace(/--ar\s+\d+:\d+/gi, '').trim(); // 비율은 설정으로 따로 줘요
    try {
      state.images[i] = await generateImage({ apiKey, prompt, aspectRatio: '9:16', onEvent: progress(`씬 ${i + 1} 그림`) });
    } catch (e) {
      if (e?.status === 429) throw new Error('오늘 무료 이미지 생성 한도를 다 쓴 것 같아요. 내일 다시 하거나 프롬프트를 복사해 다른 도구에서 그려 보세요.');
      throw e;
    }
    $(`yPic${i}`).innerHTML = `<img src="${state.images[i]}" alt="씬 ${i + 1} 그림">`;
    btn.textContent = '🎨 다시 그리기';
    document.querySelector(`[data-save="${i}"]`).hidden = false;
    setStatus(`✅ 씬 ${i + 1} 그림 완성! 📤 버튼으로 갤러리·카톡에 저장할 수 있어요.`);
  });
}

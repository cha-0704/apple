// 🏭 3D 단면 쇼츠: 쇼츠자동생성기의 채널·프롬프트를 그대로 써요
import { CHANNELS, FORMATS } from '../../../쇼츠자동생성기/src/channels.js';
import { SCRIPT_SCHEMA, TOPICS_SCHEMA, buildScriptPrompt, buildTopicsPrompt, toMarkdown } from '../../../쇼츠자동생성기/src/prompts.js';
import { generateJSON } from '../../../쇼츠자동생성기/src/gemini.js';
import { $, store, esc, setStatus, apiConfig, progress, copyText, shareText, busy, copyBtn } from '../lib.js';

export const desc = '피지컬 AI·일상 물리를 3D 단면으로 보여 주는 대본';

const state = {
  channelId: store.get('f.channel', 'machine'),
  formatId: store.get('f.format', 'shorts'),
  topic: store.get('f.topic', ''),
  last: store.get('f.last', null), // { meta, result }
};

export function render(root) {
  root.innerHTML = `
    <section class="card">
      <h2>채널</h2>
      <div class="segmented" id="fChannels">${Object.values(CHANNELS)
        .map((c) => `<button type="button" data-id="${c.id}" class="${c.id === state.channelId ? 'active' : ''}">${c.emoji} ${esc(c.name)}</button>`)
        .join('')}</div>
      <h2>길이</h2>
      <div class="segmented" id="fFormats">${Object.values(FORMATS)
        .map((f) => `<button type="button" data-id="${f.id}" class="${f.id === state.formatId ? 'active' : ''}">${esc(f.label)}</button>`)
        .join('')}</div>
      <h2>주제</h2>
      <textarea id="fTopic" rows="2" placeholder="예: 테슬라 옵티머스 손가락은 왜 22개 관절일까">${esc(state.topic)}</textarea>
      <div class="chips" id="fChips"></div>
      <div class="row">
        <button id="fSuggest" class="ghost" type="button">💡 주제 추천</button>
        <button id="fGo" class="primary" type="button">🚀 대본 만들기</button>
      </div>
    </section>
    <div id="fOut"></div>`;

  renderChips(CHANNELS[state.channelId].sampleTopics.map((topic) => ({ topic })));
  if (state.last) renderResult(state.last);

  $('fChannels').onclick = (e) => pick(e, 'channelId', 'f.channel');
  $('fFormats').onclick = (e) => pick(e, 'formatId', 'f.format');
  $('fTopic').oninput = () => store.set('f.topic', (state.topic = $('fTopic').value));
  $('fChips').onclick = (e) => {
    const b = e.target.closest('[data-topic]');
    if (b) {
      $('fTopic').value = state.topic = b.dataset.topic;
      store.set('f.topic', state.topic);
    }
  };
  $('fSuggest').onclick = () =>
    busy($('fSuggest'), '💡 주제를 뽑는 중…', async () => {
      const { topics } = await generateJSON({
        ...apiConfig(),
        prompt: buildTopicsPrompt({ channelId: state.channelId, seed: $('fTopic').value.trim() }),
        schema: TOPICS_SCHEMA,
        temperature: 1.1,
        onEvent: progress('주제 추천'),
      });
      renderChips(topics);
      setStatus(`💡 ${topics.length}개 추천했어요. 눌러서 고르세요.`);
    });
  $('fGo').onclick = () => {
    const topic = $('fTopic').value.trim();
    if (!topic) return setStatus('주제를 입력하거나 추천 칩을 눌러 주세요.', true);
    busy($('fGo'), '🏭 대본·프롬프트·썸네일을 만드는 중… (20~60초)', async () => {
      const meta = { channelId: state.channelId, formatId: state.formatId, topic, createdAt: new Date().toLocaleString('ko-KR') };
      const result = await generateJSON({ ...apiConfig(), prompt: buildScriptPrompt(meta), schema: SCRIPT_SCHEMA, onEvent: progress('대본') });
      state.last = { meta, result };
      store.set('f.last', state.last);
      renderResult(state.last);
      setStatus('✅ 완성! 아래에서 복사하거나 보내세요.');
      $('fOut').scrollIntoView({ behavior: 'smooth' });
    });
  };
}

function pick(e, key, storeKey) {
  const b = e.target.closest('button[data-id]');
  if (!b) return;
  state[key] = b.dataset.id;
  store.set(storeKey, b.dataset.id);
  b.parentElement.querySelectorAll('button').forEach((x) => x.classList.toggle('active', x === b));
  if (key === 'channelId') renderChips(CHANNELS[state.channelId].sampleTopics.map((topic) => ({ topic })));
}

function renderChips(items) {
  $('fChips').innerHTML = items.map((t) => `<button type="button" class="chip" data-topic="${esc(t.topic)}">${esc(t.topic)}</button>`).join('');
}

function renderResult({ meta, result: r }) {
  const md = toMarkdown(r, meta);
  $('fOut').innerHTML = `
    <section class="card result">
      <div class="row between"><h2>${esc(meta.topic)}</h2></div>
      <div class="row">
        <button type="button" class="primary small" id="fShare">📤 보내기</button>
        <button type="button" class="ghost small" id="fCopyAll">📋 전체 복사</button>
      </div>
      <h3>훅</h3><p class="hook">${esc(r.hook)}</p>
      <h3>제목 후보</h3><ol>${r.titles.map((t) => `<li>${esc(t)}</li>`).join('')}</ol>
      <h3>썸네일</h3>${r.thumbnails
        .map((t, i) => `<div class="mini"><b>${esc(t.main)}</b> <small>${esc(t.sub)}</small><br><small>${esc(t.highlight)}</small>
          <pre id="fThumb${i}">${esc(t.imagePrompt)}</pre>${copyBtn(`fThumb${i}`, '📋 배경 프롬프트')}</div>`)
        .join('')}
      <h3>장면</h3>${r.scenes
        .map((s, i) => `<div class="scene"><div class="row between"><b>${i + 1}. ${esc(s.caption)}</b><small>${esc(s.time)}</small></div>
          <p>${esc(s.narration)}</p>
          <details><summary>이미지·모션 프롬프트</summary><pre id="fImg${i}">${esc(s.imagePrompt)}</pre>${copyBtn(`fImg${i}`, '📋 이미지')}
          <pre id="fMot${i}">${esc(s.motionPrompt)}</pre>${copyBtn(`fMot${i}`, '📋 모션')}<p><small>🔊 ${esc(s.sfx)}</small></p></details></div>`)
        .join('')}
      <h3>설명란</h3><pre id="fDesc">${esc(r.description)}\n\n${esc(r.hashtags.join(' '))}</pre>${copyBtn('fDesc')}
      <h3>✅ 올리기 전에 직접 확인</h3><ul>${r.factCheck.map((f) => `<li>${esc(f)}</li>`).join('')}</ul>
    </section>`;
  $('fOut').onclick = (e) => {
    const b = e.target.closest('[data-copy]');
    if (b) copyText($(b.dataset.copy).textContent);
  };
  $('fCopyAll').onclick = () => copyText(md);
  $('fShare').onclick = () => shareText(meta.topic, md);
}

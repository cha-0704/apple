// 🇯🇵 일본어 쇼츠: 휴대폰에서 대본 → PC로 보내서 VOICEVOX 음성·영상
import { generateJSON } from '../../../쇼츠자동생성기/src/gemini.js';
import { JAPAN_SCHEMA, JAPAN_SYSTEM, SAMPLE_TOPICS, buildJapanPrompt, checkJapan, toPhoneScript } from '../japanPrompt.js';
import { $, store, esc, setStatus, apiConfig, progress, copyText, shareText, busy } from '../lib.js';

export const desc = '일본어 쇼츠 대본 → PC로 보내 VOICEVOX 영상';

const state = {
  topic: store.get('j.topic', ''),
  seconds: store.get('j.seconds', 45),
  last: store.get('j.last', null), // { topic, script }
};

export function render(root) {
  root.innerHTML = `
    <section class="card">
      <h2>주제 (한국어로 써도 돼요)</h2>
      <textarea id="jTopic" rows="2" maxlength="200" placeholder="예: 사람이 결정을 미루는 진짜 이유">${esc(state.topic)}</textarea>
      <div class="chips" id="jChips">${SAMPLE_TOPICS.map((t) => `<button type="button" class="chip" data-topic="${esc(t)}">${esc(t)}</button>`).join('')}</div>
      <h2>길이</h2>
      <div class="segmented" id="jSec">${[30, 45, 60].map((s) => `<button type="button" data-id="${s}" class="${s === state.seconds ? 'active' : ''}">${s}초</button>`).join('')}</div>
      <button id="jGo" class="primary" type="button">🇯🇵 일본어 대본 만들기</button>
      <details class="howto"><summary>PC에서 영상으로 만드는 법</summary>
        <ol>
          <li>대본을 만들고 <b>📤 PC로 보내기</b> → 카카오톡 '나와의 채팅'이나 메일로 보내요.</li>
          <li>PC에서 받은 글을 <code>로컬쇼츠파이프라인</code> 폴더에 <code>대본.txt</code>로 저장해요.</li>
          <li>VOICEVOX를 켜고 <code>python auto_shorts.py --script 대본.txt</code> (LM Studio는 필요 없어요)</li>
          <li><code>output</code> 폴더에 영상·자막·<code>upload.txt</code>가 생겨요.</li>
        </ol></details>
    </section>
    <div id="jOut"></div>`;
  if (state.last) renderResult(state.last);

  $('jTopic').oninput = () => store.set('j.topic', (state.topic = $('jTopic').value));
  $('jChips').onclick = (e) => {
    const b = e.target.closest('[data-topic]');
    if (b) {
      $('jTopic').value = state.topic = b.dataset.topic;
      store.set('j.topic', state.topic);
    }
  };
  $('jSec').onclick = (e) => {
    const b = e.target.closest('button[data-id]');
    if (!b) return;
    state.seconds = Number(b.dataset.id);
    store.set('j.seconds', state.seconds);
    document.querySelectorAll('#jSec button').forEach((x) => x.classList.toggle('active', x === b));
  };
  $('jGo').onclick = () => {
    const topic = $('jTopic').value.trim();
    if (!topic) return setStatus('주제를 입력하거나 예시를 눌러 주세요.', true);
    busy($('jGo'), '🇯🇵 일본어 대본을 쓰는 중… (10~30초)', async () => {
      const script = await generateJSON({
        ...apiConfig(),
        prompt: buildJapanPrompt(topic, state.seconds),
        system: JAPAN_SYSTEM,
        schema: JAPAN_SCHEMA,
        temperature: 0.8,
        validate: checkJapan, // 가나 없는 줄·한국어 줄·중복 줄 제거, 5줄 미만이면 다음 모델로
        onEvent: progress('일본어 대본'),
      });
      state.last = { topic, script };
      store.set('j.last', state.last);
      renderResult(state.last);
      setStatus('✅ 대본 완성! 📤 PC로 보내서 영상으로 만드세요.');
      $('jOut').scrollIntoView({ behavior: 'smooth' });
    });
  };
}

function renderResult({ topic, script: s }) {
  const file = toPhoneScript(topic, s);
  $('jOut').innerHTML = `
    <section class="card result">
      <h2>${esc(s.title)}</h2>
      <p>${esc(s.description)}</p>
      <p class="tags">${esc(s.hashtags.join(' '))}</p>
      <div class="row">
        <button type="button" class="primary small" id="jShare">📤 PC로 보내기</button>
        <button type="button" class="ghost small" id="jCopy">📋 복사</button>
      </div>
      <h3>대본 (${s.lines.length}줄 · '/'는 자막이 끊기는 곳)</h3>
      <ol class="jp">${s.lines.map((l) => `<li lang="ja">${esc(l)}</li>`).join('')}</ol>
      <p class="hint">⚠️ VOICEVOX 영상을 올릴 땐 설명란에 <b>VOICEVOX:캐릭터 이름</b> 크레딧이 꼭 있어야 해요. PC가 upload.txt에 자동으로 넣어 줘요.</p>
    </section>`;
  $('jShare').onclick = () => shareText(`일본어 쇼츠 대본 - ${s.title}`, file);
  $('jCopy').onclick = () => copyText(file);
}

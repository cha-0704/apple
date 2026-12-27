import { veoStart, veoPoll, veoDownload } from '../lib/gemini.js';
import { load, save, settings, uid } from '../lib/store.js';
import { esc, header, toast } from './ui.js';

const POLL_MS = 10000;
const EXTENSIONS = 2; // 8초 + 7초 × 2 ≈ 22초

export default function veo(root) {
  let jobs = load('veo-jobs', []);
  let timer = null;
  let alive = true;
  const previews = new Map(); // jobId → blob URL (새로고침하면 사라짐)

  const handoff = load('veo-handoff', null);
  if (handoff) save('veo-handoff', null);

  root.innerHTML = `
    ${header('AI 영상 생성 · Veo 3.1', '프롬프트로 16:9 또는 9:16 영상을 만들고 진행 상태와 미리보기를 확인합니다.')}
    <section class="grid-2 wide-left">
      <div class="panel">
        <div class="panel-head"><h2>프롬프트</h2></div>
        <textarea id="prompt" rows="6" placeholder="예: Slow dolly-in on a minimalist camping chair at golden hour, steam rising from a coffee mug, photorealistic, 35mm"></textarea>
        <div class="form-grid">
          <label>화면 비율
            <div class="seg" id="aspect"><button data-v="16:9" class="on">16:9 롱폼</button><button data-v="9:16">9:16 쇼츠</button></div>
          </label>
          <label>길이
            <div class="seg" id="mode"><button data-v="single" class="on">8초 · 1080p</button><button data-v="long">롱테이크 ≈22초 · 720p</button></div>
          </label>
        </div>
        <div class="row">
          <button class="btn primary" id="go">🎬 생성 시작</button>
          <span class="muted xs" id="cost"></span>
        </div>
        <p class="hint">롱테이크는 8초 영상을 만든 뒤 Veo의 <b>영상 연장</b> 기능으로 7초씩 두 번 이어 붙여 약 22초를 만듭니다. 연장은 720p만 지원돼요. 영상 연장 호출 형식은 아직 실제 키로 검증하지 못했습니다. 실패하면 앞 단계 영상은 그대로 남깁니다.</p>
      </div>
      <div class="panel">
        <div class="panel-head"><h2>미리보기</h2></div>
        <div id="preview" class="preview empty">아직 영상이 없어요</div>
      </div>
    </section>
    <section class="panel">
      <div class="panel-head"><h2>생성 기록</h2><button class="btn ghost sm" id="clear">기록 비우기</button></div>
      <div id="jobs"></div>
    </section>`;

  const $ = (s) => root.querySelector(s);
  if (handoff) $('#prompt').value = handoff;
  const pick = (id) => $(`${id} .on`).dataset.v;
  for (const id of ['#aspect', '#mode']) {
    $(id).addEventListener('click', (e) => {
      const b = e.target.closest('button');
      if (!b) return;
      e.preventDefault();
      $(id).querySelectorAll('button').forEach((x) => x.classList.toggle('on', x === b));
      updateCost();
    });
  }
  function updateCost() {
    $('#cost').textContent = pick('#mode') === 'long' ? 'API 호출 3번 (생성 1 + 연장 2) · 보통 3~8분' : 'API 호출 1번 · 보통 1~3분';
  }
  updateCost();

  const persist = () => save('veo-jobs', jobs.slice(0, 30));

  $('#go').addEventListener('click', async () => {
    const s = settings.get();
    const prompt = $('#prompt').value.trim();
    if (!s.geminiKey) return toast('⚙️ API 설정에서 Gemini 키를 먼저 넣어 주세요.', 'error');
    if (!prompt) return toast('프롬프트를 입력해 주세요.', 'error');
    if (jobs.some((j) => j.status === 'running')) return toast('진행 중인 작업이 끝나면 다시 눌러 주세요.', 'error');
    const long = pick('#mode') === 'long';
    const job = {
      id: uid(),
      prompt,
      aspect: pick('#aspect'),
      resolution: long ? '720p' : '1080p',
      total: long ? 1 + EXTENSIONS : 1,
      step: 0,
      status: 'running',
      op: null,
      uri: null,
      log: [],
      startedAt: Date.now(),
    };
    jobs.unshift(job);
    persist();
    renderJobs();
    advance(job);
  });

  $('#clear').addEventListener('click', () => {
    jobs = jobs.filter((j) => j.status === 'running');
    persist();
    renderJobs();
  });

  const note = (job, msg) => {
    job.log.push({ t: Date.now(), msg });
    persist();
    renderJobs();
  };

  async function advance(job) {
    const s = settings.get();
    try {
      if (!job.op) {
        const isExt = job.step > 0;
        job.op = await veoStart({
          apiKey: s.geminiKey,
          model: s.veoModel,
          prompt: isExt ? `Continue the same shot seamlessly. ${job.prompt}` : job.prompt,
          aspectRatio: job.aspect,
          resolution: job.resolution,
          extendFrom: isExt ? job.uri : undefined,
        });
        note(job, isExt ? `연장 ${job.step}/${job.total - 1} 요청` : '생성 요청 접수');
      }
      poll(job);
    } catch (e) {
      fail(job, e);
    }
  }

  async function poll(job) {
    if (!alive) return;
    const s = settings.get();
    try {
      const r = await veoPoll({ apiKey: s.geminiKey, name: job.op });
      if (!r.done) {
        renderJobs();
        timer = setTimeout(() => poll(job), POLL_MS);
        return;
      }
      job.uri = r.uri;
      job.op = null;
      job.step += 1;
      note(job, job.step === 1 ? '8초 영상 완료' : `연장 ${job.step - 1} 완료 (약 ${8 + 7 * (job.step - 1)}초)`);
      if (job.step < job.total) return advance(job);
      job.status = 'done';
      job.finishedAt = Date.now();
      persist();
      showPreview(job);
    } catch (e) {
      fail(job, e);
    }
  }

  function fail(job, e) {
    job.op = null;
    job.status = job.uri ? 'partial' : 'error';
    job.error = e.message;
    note(job, `오류: ${e.message}`);
    if (job.uri) showPreview(job);
  }

  async function showPreview(job) {
    const box = $('#preview');
    box.className = 'preview';
    box.textContent = '영상 받는 중…';
    try {
      let url = previews.get(job.id);
      if (!url) {
        url = await veoDownload({ apiKey: settings.get().geminiKey, uri: job.uri });
        previews.set(job.id, url);
      }
      box.innerHTML = `<video controls playsinline loop class="${job.aspect === '9:16' ? 'v' : 'h'}" src="${url}"></video>
        <div class="row between"><span class="muted xs">${esc(job.aspect)} · ${esc(job.resolution)}</span><a class="btn sm" href="${url}" download="veo_${job.id}.mp4">⬇ MP4 저장</a></div>`;
    } catch (e) {
      box.className = 'preview empty';
      box.textContent = `미리보기를 불러오지 못했어요: ${e.message}. Veo 결과 파일은 생성 후 2일 동안만 받을 수 있어요.`;
    }
    renderJobs();
  }

  function renderJobs() {
    if (!alive) return;
    const box = $('#jobs');
    if (!jobs.length) {
      box.innerHTML = '<p class="muted">생성 기록이 없어요.</p>';
      return;
    }
    const label = { running: '⏳ 생성 중', done: '✓ 완료', partial: '◐ 일부 완료', error: '✕ 실패' };
    box.innerHTML = jobs
      .map((j) => {
        const elapsed = Math.round(((j.finishedAt || Date.now()) - j.startedAt) / 1000);
        const pct = Math.round(((j.step + (j.status === 'running' ? 0.5 : 0)) / j.total) * 100);
        return `<div class="job">
          <div class="row between">
            <span class="badge ${j.status === 'done' ? 'good' : j.status === 'error' ? 'bad' : 'run'}">${label[j.status]}</span>
            <span class="mono muted xs">${j.aspect} · ${j.resolution} · ${Math.floor(elapsed / 60)}분 ${elapsed % 60}초</span>
          </div>
          <p class="job-prompt">${esc(j.prompt)}</p>
          <div class="steps">${Array.from({ length: j.total }, (_, i) => `<i class="${i < j.step ? 'p' : i === j.step && j.status === 'running' ? 'run' : ''}">${i === 0 ? '8초' : `+7초`}</i>`).join('')}<span class="mono xs">${pct}%</span></div>
          ${j.error ? `<p class="err xs">${esc(j.error)}</p>` : ''}
          ${j.uri ? `<button class="btn ghost xs" data-show="${j.id}">미리보기</button>` : ''}
        </div>`;
      })
      .join('');
    box.querySelectorAll('[data-show]').forEach((b) => b.addEventListener('click', () => showPreview(jobs.find((j) => j.id === b.dataset.show))));
  }

  renderJobs();
  // 다른 화면에 다녀와도 진행 중인 작업을 이어서 확인합니다.
  const running = jobs.find((j) => j.status === 'running');
  if (running) running.op ? poll(running) : advance(running);
  const tick = setInterval(() => jobs.some((j) => j.status === 'running') && renderJobs(), 1000);

  return () => {
    alive = false;
    clearTimeout(timer);
    clearInterval(tick);
    previews.forEach((u) => URL.revokeObjectURL(u));
  };
}

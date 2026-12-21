import './style.css';
import { settings } from './lib/store.js';
import keywords from './views/keywords.js';
import trends from './views/trends.js';
import veo from './views/veo.js';
import feedback from './views/feedback.js';

const routes = { keywords, trends, veo, feedback };
const view = document.getElementById('view');
let cleanup = null;

export const naverStatus = { searchAd: false, blogSearch: false, checked: false };

async function checkNaver() {
  try {
    const res = await fetch('/.netlify/functions/naver-keywords', { method: 'POST', body: JSON.stringify({ ping: true }) });
    if (res.ok) Object.assign(naverStatus, await res.json());
  } catch {
    /* 함수가 없는 정적 미리보기 */
  }
  naverStatus.checked = true;
  renderConn();
}

function renderConn() {
  const s = settings.get();
  const item = (ok, label) => `<div><span class="dot ${ok ? 'on' : ''}"></span>${label}</div>`;
  document.getElementById('conn').innerHTML =
    item(Boolean(s.geminiKey), 'Gemini · Veo') + item(naverStatus.searchAd, '네이버 검색광고') + item(naverStatus.blogSearch, '네이버 블로그 검색');
}

function route() {
  const name = location.hash.slice(1) in routes ? location.hash.slice(1) : 'keywords';
  document.querySelectorAll('nav a').forEach((a) => a.classList.toggle('active', a.dataset.route === name));
  cleanup?.();
  view.replaceChildren();
  view.scrollTop = 0;
  cleanup = routes[name](view, { naverStatus }) || null;
}

const dialog = document.getElementById('settings');
document.getElementById('open-settings').addEventListener('click', () => {
  const s = settings.get();
  for (const k of ['geminiKey', 'textModel', 'veoModel']) dialog.querySelector(`[name=${k}]`).value = s[k];
  dialog.showModal();
});
dialog.addEventListener('close', () => {
  if (dialog.returnValue !== 'save') return;
  const get = (k) => dialog.querySelector(`[name=${k}]`).value.trim();
  settings.set({ geminiKey: get('geminiKey'), textModel: get('textModel') || 'gemini-2.5-flash', veoModel: get('veoModel') || 'veo-3.1-generate-preview' });
  renderConn();
  route();
});

window.addEventListener('hashchange', route);
renderConn();
route();
checkNaver();

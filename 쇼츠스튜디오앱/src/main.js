import { $, store, setStatus } from './lib.js';
import * as factory from './tabs/factory.js';
import * as yadam from './tabs/yadam.js';
import * as japan from './tabs/japan.js';

const TABS = { factory, yadam, japan };
let current = store.get('tab', 'factory');
if (!TABS[current]) current = 'factory';

function show(tab) {
  current = tab;
  store.set('tab', tab);
  setStatus('');
  document.querySelectorAll('#tabs button').forEach((b) => b.classList.toggle('active', b.dataset.tab === tab));
  $('tabDesc').textContent = TABS[tab].desc;
  TABS[tab].render($('view'));
  window.scrollTo(0, 0);
}

// ---------- 설정 ----------
$('apiKey').value = store.get('apiKey', '');
$('model').value = store.get('model', '');
$('apiKey').addEventListener('change', () => store.set('apiKey', $('apiKey').value.trim()));
$('model').addEventListener('change', () => store.set('model', $('model').value.trim()));
$('settingsToggle').onclick = () => ($('settings').hidden = !$('settings').hidden);
$('clearKey').onclick = () => {
  $('apiKey').value = '';
  store.set('apiKey', '');
  setStatus('🗑️ 이 휴대폰에서 키를 지웠어요.');
};
if (!store.get('apiKey', '')) $('settings').hidden = false; // 처음 켰을 때 키부터

$('tabs').addEventListener('click', (e) => {
  const b = e.target.closest('button[data-tab]');
  if (b) show(b.dataset.tab);
});

show(current);

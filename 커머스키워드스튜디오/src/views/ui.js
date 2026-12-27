// 화면들이 같이 쓰는 작은 도우미
export const esc = (s) =>
  String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

export const num = (n) => (n == null ? '—' : Number(n).toLocaleString('ko-KR'));

export function header(title, sub) {
  return `<header class="page-head"><div><h1>${esc(title)}</h1><p>${esc(sub)}</p></div></header>`;
}

export function stat(label, value, note = '') {
  return `<div class="stat"><span>${esc(label)}</span><strong>${value}</strong>${note ? `<small>${esc(note)}</small>` : ''}</div>`;
}

export function toast(msg, kind = '') {
  const t = Object.assign(document.createElement('div'), { className: `toast ${kind}`, textContent: msg });
  // 오류는 읽을 시간이 필요해 더 오래 두고, 눌러서 닫을 수 있게 합니다.
  t.addEventListener('click', () => t.remove());
  document.body.append(t);
  setTimeout(() => t.remove(), kind === 'error' ? 12000 : 3200);
}

export async function busy(button, fn) {
  const label = button.textContent;
  button.disabled = true;
  button.textContent = '⏳ 처리 중…';
  try {
    return await fn();
  } catch (e) {
    toast(e.message, 'error');
  } finally {
    button.disabled = false;
    button.textContent = label;
  }
}

export function copyButtons(root) {
  root.querySelectorAll('[data-copy]').forEach((b) =>
    b.addEventListener('click', async () => {
      try {
        await navigator.clipboard.writeText(b.dataset.copy);
        toast('복사했어요');
      } catch {
        toast('복사하지 못했어요. 직접 선택해 주세요.', 'error');
      }
    }),
  );
}

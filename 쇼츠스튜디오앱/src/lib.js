// 탭들이 같이 쓰는 도구: 저장, 화면 표시, 복사·공유, 설정값
import { Capacitor } from '@capacitor/core';
import { Clipboard } from '@capacitor/clipboard';
import { Share } from '@capacitor/share';
import { Filesystem, Directory } from '@capacitor/filesystem';
import { DEFAULT_MODEL } from '../../쇼츠자동생성기/src/gemini.js';

export const $ = (id) => document.getElementById(id);
export const isApp = () => Capacitor.isNativePlatform();

export const store = {
  get(key, fallback) {
    try {
      const v = localStorage.getItem(key);
      return v === null ? fallback : JSON.parse(v);
    } catch {
      return fallback;
    }
  },
  set(key, value) {
    try {
      localStorage.setItem(key, JSON.stringify(value));
    } catch {
      /* 저장 실패해도 앱은 계속 동작 */
    }
  },
};

export const esc = (s = '') =>
  String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

export function setStatus(msg, isError = false) {
  const el = $('status');
  el.textContent = msg;
  el.classList.toggle('error', isError);
  el.classList.toggle('show', Boolean(msg));
}

export function apiConfig() {
  const apiKey = ($('apiKey').value || '').trim();
  if (!apiKey) {
    $('settings').hidden = false;
    throw new Error('⚙️ 설정에서 Gemini API 키를 먼저 넣어 주세요. (aistudio.google.com → Get API key)');
  }
  return { apiKey, model: ($('model').value || '').trim() || DEFAULT_MODEL };
}

// 재시도·대체 모델 진행 상황을 화면 아래 상태줄에 보여 줌
export const progress = (label) => (e) => {
  if (e.type === 'retry') setStatus(`⏳ ${label}: 잠깐 막혀서 다시 시도 중 (${e.attempt}회, ${Math.ceil(e.waitMs / 1000)}초 후)`);
  else if (e.type === 'fallback') setStatus(`🔁 ${label}: ${e.from} 대신 ${e.to} 로 바꿔서 만드는 중`);
};

export async function copyText(text) {
  try {
    if (isApp()) await Clipboard.write({ string: text });
    else await navigator.clipboard.writeText(text);
    setStatus('📋 복사했어요.');
  } catch {
    setStatus('복사에 실패했어요. 길게 눌러서 직접 복사해 주세요.', true);
  }
}

// 카카오톡·메일·드라이브 등으로 보내기. 앱이 아니면(브라우저) 복사로 대신해요
export async function shareText(title, text) {
  try {
    if (isApp()) {
      await Share.share({ title, text, dialogTitle: title });
      return;
    }
    if (navigator.share) {
      await navigator.share({ title, text });
      return;
    }
  } catch (e) {
    if (String(e?.message || e).match(/cancel/i)) return; // 사용자가 닫은 것
  }
  await copyText(text);
}

// 그림(data URL)을 파일로 만들어 공유 메뉴로 보내기 → 갤러리·드라이브·카톡에 저장할 수 있어요
export async function shareImage(dataUrl, name) {
  const [head, base64] = String(dataUrl).split(',');
  const ext = /jpeg/.test(head) ? 'jpg' : 'png';
  const fileName = `${name.replace(/[^\w가-힣-]+/g, '_')}.${ext}`;
  if (isApp()) {
    const { uri } = await Filesystem.writeFile({ path: fileName, data: base64, directory: Directory.Cache });
    try {
      await Share.share({ title: name, files: [uri], dialogTitle: '그림 저장·보내기' });
    } catch (e) {
      if (!String(e?.message || e).match(/cancel/i)) throw e;
    }
    return;
  }
  const a = document.createElement('a'); // 브라우저에서는 바로 내려받기
  a.href = dataUrl;
  a.download = fileName;
  a.click();
}

// 버튼을 누르는 동안 잠그고, 오류는 상태줄에 보여 줌
export async function busy(btn, label, fn) {
  btn.disabled = true;
  setStatus(label);
  try {
    await fn();
  } catch (e) {
    setStatus(e?.message || String(e), true);
  } finally {
    btn.disabled = false;
  }
}

export const copyBtn = (id, label = '📋 복사') => `<button type="button" class="ghost small" data-copy="${id}">${label}</button>`;

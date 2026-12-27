// localStorage는 시크릿 창 등에서 막힐 수 있어 항상 try/catch로 감쌉니다.
const PREFIX = 'cks:';

export function load(key, fallback) {
  try {
    const raw = localStorage.getItem(PREFIX + key);
    return raw == null ? fallback : JSON.parse(raw);
  } catch {
    return fallback;
  }
}

export function save(key, value) {
  try {
    localStorage.setItem(PREFIX + key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}

export const settings = {
  get: () => ({ geminiKey: '', textModel: 'gemini-2.5-flash', veoModel: 'veo-3.1-generate-preview', ...load('settings', {}) }),
  set: (patch) => save('settings', { ...settings.get(), ...patch }),
};

export function uid() {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
}

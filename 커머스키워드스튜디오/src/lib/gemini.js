// Gemini / Veo REST 호출. 키는 사용자가 설정 창에 넣은 것을 브라우저에서만 씁니다.
const BASE = 'https://generativelanguage.googleapis.com/v1beta';

function need(apiKey) {
  if (!apiKey) throw new Error('⚙️ 설정에서 Gemini API 키를 먼저 넣어 주세요. (AI Studio → Get API key)');
}

async function call(apiKey, path, body) {
  need(apiKey);
  const res = await fetch(`${BASE}/${path}`, {
    method: body ? 'POST' : 'GET',
    headers: { 'Content-Type': 'application/json', 'x-goog-api-key': apiKey },
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error(data.error?.message || `요청 실패 (HTTP ${res.status})`);
    err.status = res.status;
    throw err;
  }
  return data;
}

function textOf(data) {
  const text = data.candidates?.[0]?.content?.parts?.map((p) => p.text || '').join('');
  if (!text) {
    const reason = data.candidates?.[0]?.finishReason || data.promptFeedback?.blockReason || '알 수 없음';
    throw new Error(`응답이 비어 있습니다. (사유: ${reason})`);
  }
  return text;
}

export async function generateJSON({ apiKey, model, prompt, schema, temperature = 0.8 }) {
  const data = await call(apiKey, `models/${encodeURIComponent(model)}:generateContent`, {
    contents: [{ role: 'user', parts: [{ text: prompt }] }],
    generationConfig: { temperature, responseMimeType: 'application/json', responseSchema: schema },
  });
  return JSON.parse(textOf(data));
}

export async function generateText({ apiKey, model, prompt, temperature = 0.4 }) {
  const data = await call(apiKey, `models/${encodeURIComponent(model)}:generateContent`, {
    contents: [{ role: 'user', parts: [{ text: prompt }] }],
    generationConfig: { temperature },
  });
  return textOf(data);
}

// 검색 연동 한도가 없거나(무료 등급 등) 막힌 경우인지
export const isQuotaError = (e) => e?.status === 429 || /quota|rate.?limit|exceeded/i.test(e?.message || '');

// Google 검색 근거(grounding)를 붙인 자유 텍스트 + 출처 목록
export async function groundedResearch({ apiKey, model, prompt }) {
  const data = await call(apiKey, `models/${encodeURIComponent(model)}:generateContent`, {
    contents: [{ role: 'user', parts: [{ text: prompt }] }],
    tools: [{ google_search: {} }],
    generationConfig: { temperature: 0.3 },
  });
  const chunks = data.candidates?.[0]?.groundingMetadata?.groundingChunks || [];
  const seen = new Set();
  const sources = chunks
    .map((c) => c.web)
    .filter((w) => w?.uri && !seen.has(w.uri) && seen.add(w.uri))
    .map((w) => ({ title: w.title || w.uri, uri: w.uri }));
  return { text: textOf(data), sources };
}

// ---- Veo (긴 작업: 시작 → 상태 확인 → 결과 받기) ----
export async function veoStart({ apiKey, model, prompt, aspectRatio, resolution, extendFrom }) {
  const instance = { prompt };
  if (extendFrom) instance.video = { uri: extendFrom };
  const parameters = { aspectRatio, resolution };
  if (!extendFrom) parameters.durationSeconds = 8;
  const op = await call(apiKey, `models/${encodeURIComponent(model)}:predictLongRunning`, {
    instances: [instance],
    parameters,
  });
  if (!op.name) throw new Error('작업 ID를 받지 못했습니다.');
  return op.name;
}

export async function veoPoll({ apiKey, name }) {
  const op = await call(apiKey, name);
  if (!op.done) return { done: false };
  if (op.error) throw new Error(op.error.message || 'Veo 생성 실패');
  const resp = op.response?.generateVideoResponse || op.response || {};
  const sample = resp.generatedSamples?.[0] || resp.generatedVideos?.[0];
  const uri = sample?.video?.uri;
  if (!uri) {
    const why = resp.raiMediaFilteredReasons?.join(', ');
    throw new Error(why ? `안전 필터로 차단됨: ${why}` : '영상 주소가 응답에 없습니다.');
  }
  return { done: true, uri };
}

// 결과 파일은 키가 있어야 받을 수 있어 blob으로 받아 미리보기 주소를 만듭니다.
export async function veoDownload({ apiKey, uri }) {
  const res = await fetch(uri, { headers: { 'x-goog-api-key': apiKey } });
  if (!res.ok) throw new Error(`영상 다운로드 실패 (HTTP ${res.status})`);
  return URL.createObjectURL(await res.blob());
}

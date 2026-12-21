import { UnusableResponse } from "./llm";

// 모델이 돌려준 콘티를 쓰기 전에 기계적으로 검사: 4개 씬, 필드는 모두 글자, 길이 제한.
// 입력 속 지시문 때문에 모델이 엉뚱한 모양을 내놓아도 화면에 그대로 나가지 않게 막아요.
const STORY_FIELDS = ["title", "tagline", "summary", "category"] as const;
const SCENE_FIELDS = ["title", "imagePrompt", "visualDescription", "narration", "editingGuide"] as const;
const MAX_FIELD_LENGTH = 3000;

export function checkStoryboard(data: any) {
  const bad = (why: string) => new UnusableResponse(`콘티 형식이 맞지 않아요: ${why}`);
  if (!data || typeof data !== "object") throw bad("객체가 아님");
  for (const k of STORY_FIELDS) {
    if (typeof data[k] !== "string" || !data[k].trim() || data[k].length > MAX_FIELD_LENGTH) throw bad(k);
  }
  if (!Array.isArray(data.scenes) || data.scenes.length !== 4) throw bad("씬이 4개가 아님");
  const scenes = data.scenes.map((sc: any, i: number) => {
    if (!sc || typeof sc !== "object") throw bad(`씬 ${i + 1}`);
    for (const k of SCENE_FIELDS) {
      if (typeof sc[k] !== "string" || !sc[k].trim() || sc[k].length > MAX_FIELD_LENGTH) throw bad(`씬 ${i + 1}.${k}`);
    }
    return { sceneNumber: i + 1, ...Object.fromEntries(SCENE_FIELDS.map((k) => [k, sc[k]])) };
  });
  // 약속한 필드만 골라서 돌려줌 (모델이 덧붙인 다른 필드는 버림)
  return { ...Object.fromEntries(STORY_FIELDS.map((k) => [k, data[k]])), scenes };
}

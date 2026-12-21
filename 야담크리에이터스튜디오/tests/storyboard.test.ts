import { test } from 'node:test';
import assert from 'node:assert/strict';
import { checkStoryboard } from '../server/storyboard.ts';
import { UnusableResponse } from '../server/llm.ts';

const scene = (n: number) => ({ sceneNumber: n, title: 't', imagePrompt: 'p', visualDescription: 'v', narration: 'n', editingGuide: 'e' });
const good = () => ({ title: '제목', tagline: '후킹', summary: '요약', category: '지혜/반전', scenes: [1, 2, 3, 4].map(scene) });

test('정상 콘티는 통과하고, 약속한 필드만 남긴다', () => {
  const out = checkStoryboard({ ...good(), extra: '<script>', scenes: good().scenes.map((s) => ({ ...s, evil: 1 })) });
  assert.equal((out as any).extra, undefined);
  assert.equal((out.scenes[0] as any).evil, undefined);
  assert.deepEqual(out.scenes.map((s) => s.sceneNumber), [1, 2, 3, 4]);
});

test('모양이 다르면 UnusableResponse 로 거절(→ 다음 모델로)', () => {
  const cases = [
    null,
    { ...good(), scenes: [1, 2, 3].map(scene) },
    { ...good(), title: 42 },
    { ...good(), tagline: '  ' },
    { ...good(), summary: 'x'.repeat(3001) },
    { ...good(), scenes: [scene(1), scene(2), scene(3), { ...scene(4), narration: null }] },
  ];
  for (const c of cases) assert.throws(() => checkStoryboard(c), UnusableResponse);
});

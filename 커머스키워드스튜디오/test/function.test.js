import test from 'node:test';
import assert from 'node:assert/strict';
import { createHmac } from 'node:crypto';
import { handle } from '../netlify/functions/naver-keywords.mjs';

const env = { NAVER_AD_API_KEY: 'k', NAVER_AD_SECRET: 's', NAVER_AD_CUSTOMER_ID: '1', NAVER_CLIENT_ID: 'c', NAVER_CLIENT_SECRET: 'cs' };

function mockFetch(calls) {
  return async (url, opts) => {
    calls.push({ url: String(url), headers: opts?.headers || {} });
    if (String(url).includes('keywordstool')) {
      return Response.json({
        keywordList: [
          { relKeyword: '캠핑의자', monthlyPcQcCnt: 1200, monthlyMobileQcCnt: 8800, monthlyAvePcClkCnt: 12.5, monthlyAveMobileClkCnt: 80.1, compIdx: '중간', plAvgDepth: 15 },
          { relKeyword: '캠핑의자추천', monthlyPcQcCnt: '< 10', monthlyMobileQcCnt: 300, monthlyAvePcClkCnt: 0, monthlyAveMobileClkCnt: 2, compIdx: '낮음', plAvgDepth: 3 },
        ],
      });
    }
    return Response.json({ total: 4321 });
  };
}

test('키 없으면 not_configured', async () => {
  const res = await handle({ seeds: ['a'] }, {});
  assert.equal(res.status, 503);
});

test('ping은 설정 여부만 알려 준다', async () => {
  const res = await handle({ ping: true }, env);
  assert.deepEqual(await res.json(), { searchAd: true, blogSearch: true });
});

test('서명 헤더, 숫자 변환, 시드만 / 확장 모드', async () => {
  const orig = globalThis.fetch;
  const calls = [];
  globalThis.fetch = mockFetch(calls);
  try {
    const only = await (await handle({ seeds: ['캠핑 의자'] }, env)).json();
    assert.equal(only.rows.length, 1);
    assert.equal(only.rows[0].mobile, 8800);
    assert.equal(only.rows[0].docs, 4321);

    const ad = calls.find((c) => c.url.includes('keywordstool'));
    const h = ad.headers;
    const expected = createHmac('sha256', 's').update(`${h['X-Timestamp']}.GET./keywordstool`).digest('base64');
    assert.equal(h['X-Signature'], expected);
    assert.ok(ad.url.includes(encodeURIComponent('캠핑의자')), '공백 제거한 힌트 키워드');

    const wide = await (await handle({ seeds: ['캠핑의자'], expand: true }, env)).json();
    assert.equal(wide.rows.length, 2);
    assert.equal(wide.rows[1].pc, 5, '"< 10"은 5로');
  } finally {
    globalThis.fetch = orig;
  }
});

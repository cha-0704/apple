// 네이버 검색광고 키워드도구 + 블로그 검색 프록시.
// 키는 서버 환경변수에만 두고 브라우저로 보내지 않습니다.
import { createHmac } from 'node:crypto';

const AD_BASE = 'https://api.searchad.naver.com';
const MAX_EXPANDED = 30;

const json = (body, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json; charset=utf-8' } });

// "< 10" 같은 문자열을 숫자로
const toNum = (v) => (typeof v === 'number' ? v : String(v).includes('<') ? 5 : Number(v) || 0);
const norm = (s) => String(s).replace(/\s+/g, '').toLowerCase();

function adHeaders(env, method, uri) {
  const ts = String(Date.now());
  const sig = createHmac('sha256', env.NAVER_AD_SECRET).update(`${ts}.${method}.${uri}`).digest('base64');
  return { 'X-Timestamp': ts, 'X-API-KEY': env.NAVER_AD_API_KEY, 'X-Customer': String(env.NAVER_AD_CUSTOMER_ID), 'X-Signature': sig };
}

async function keywordTool(env, hints) {
  const uri = '/keywordstool';
  const qs = new URLSearchParams({ hintKeywords: hints.map(norm).join(','), showDetail: '1' });
  const res = await fetch(`${AD_BASE}${uri}?${qs}`, { headers: adHeaders(env, 'GET', uri) });
  if (!res.ok) throw new Error(`검색광고 API 오류 (HTTP ${res.status}): ${(await res.text()).slice(0, 200)}`);
  return (await res.json()).keywordList || [];
}

async function blogTotal(env, query) {
  const res = await fetch(`https://openapi.naver.com/v1/search/blog.json?display=1&query=${encodeURIComponent(query)}`, {
    headers: { 'X-Naver-Client-Id': env.NAVER_CLIENT_ID, 'X-Naver-Client-Secret': env.NAVER_CLIENT_SECRET },
  });
  if (!res.ok) return null;
  return (await res.json()).total ?? null;
}

async function mapLimit(items, limit, fn) {
  const out = new Array(items.length);
  let i = 0;
  await Promise.all(
    Array.from({ length: Math.min(limit, items.length) }, async () => {
      while (i < items.length) {
        const idx = i++;
        out[idx] = await fn(items[idx]);
      }
    }),
  );
  return out;
}

export async function handle(body, env) {
  const hasAd = Boolean(env.NAVER_AD_API_KEY && env.NAVER_AD_SECRET && env.NAVER_AD_CUSTOMER_ID);
  const hasSearch = Boolean(env.NAVER_CLIENT_ID && env.NAVER_CLIENT_SECRET);
  if (body.ping) return json({ searchAd: hasAd, blogSearch: hasSearch });
  if (!hasAd) return json({ error: 'NAVER_AD_* 환경변수가 설정되지 않았습니다.', code: 'not_configured' }, 503);

  const seeds = (body.seeds || []).map(String).map((s) => s.trim()).filter(Boolean).slice(0, 50);
  if (!seeds.length) return json({ error: '시드 키워드가 없습니다.' }, 400);

  const list = [];
  for (let i = 0; i < seeds.length; i += 5) list.push(...(await keywordTool(env, seeds.slice(i, i + 5))));

  const seedSet = new Set(seeds.map(norm));
  const byKey = new Map();
  for (const k of list) {
    const key = norm(k.relKeyword);
    if (byKey.has(key)) continue;
    if (!body.expand && !seedSet.has(key)) continue;
    byKey.set(key, {
      keyword: k.relKeyword,
      isSeed: seedSet.has(key),
      pc: toNum(k.monthlyPcQcCnt),
      mobile: toNum(k.monthlyMobileQcCnt),
      pcClicks: toNum(k.monthlyAvePcClkCnt),
      mobileClicks: toNum(k.monthlyAveMobileClkCnt),
      competition: k.compIdx || '중간',
      adDepth: toNum(k.plAvgDepth),
    });
  }

  let rows = [...byKey.values()].sort((a, b) => b.isSeed - a.isSeed || b.pc + b.mobile - (a.pc + a.mobile));
  if (body.expand) rows = rows.slice(0, Math.max(seeds.length, MAX_EXPANDED));

  if (hasSearch) {
    const totals = await mapLimit(rows, 5, (r) => blogTotal(env, r.keyword));
    rows.forEach((r, i) => (r.docs = totals[i]));
  } else {
    rows.forEach((r) => (r.docs = null));
  }
  return json({ rows, blogSearch: hasSearch });
}

export default async (req) => {
  if (req.method !== 'POST') return json({ error: 'POST만 지원합니다.' }, 405);
  try {
    return await handle(await req.json(), process.env);
  } catch (e) {
    return json({ error: e.message }, 502);
  }
};

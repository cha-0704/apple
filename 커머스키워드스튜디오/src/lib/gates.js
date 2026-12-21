// 황금키워드 5관문: 순수 함수라 브라우저와 테스트에서 똑같이 씁니다.
export const DEFAULT_GATES = {
  minVolume: 1000, // 1관문: 월 검색량 하한
  maxVolume: 50000, // 2관문: 레드오션 상한
  maxCompetition: '중간', // 3관문: 허용 경쟁도 (낮음/중간/높음)
  maxSaturation: 3, // 4관문: 블로그 문서 수 ÷ 월 검색량
  minClicks: 20, // 5관문: 월평균 광고 클릭 수 (구매 의도)
};

const COMP_RANK = { 낮음: 0, 중간: 1, 높음: 2 };
const COMP_SCORE = { 낮음: 25, 중간: 15, 높음: 0 };

export function evaluate(row, gates = DEFAULT_GATES) {
  const g = { ...DEFAULT_GATES, ...gates };
  const volume = row.pc + row.mobile;
  const clicks = row.pcClicks + row.mobileClicks;
  const saturation = row.docs == null ? null : row.docs / Math.max(volume, 1);
  const comp = row.competition in COMP_RANK ? row.competition : '중간';

  const checks = [
    { id: 'volume', label: '검색량', pass: volume >= g.minVolume },
    { id: 'ceiling', label: '레드오션 상한', pass: volume <= g.maxVolume },
    { id: 'competition', label: '경쟁도', pass: COMP_RANK[comp] <= (COMP_RANK[g.maxCompetition] ?? 1) },
    { id: 'saturation', label: '포화도', pass: saturation == null ? null : saturation <= g.maxSaturation },
    { id: 'intent', label: '구매 의도', pass: clicks >= g.minClicks },
  ];

  const volumeScore = volume <= 0 ? 0 : Math.min(30, (30 * Math.log10(volume)) / Math.log10(Math.max(g.maxVolume, 10)));
  const satScore = saturation == null ? 12.5 : Math.max(0, 25 * (1 - saturation / (2 * g.maxSaturation)));
  const intentScore = Math.min(20, (20 * clicks) / Math.max(g.minClicks * 5, 1));
  const score = Math.round(volumeScore + COMP_SCORE[comp] + satScore + intentScore);

  const failed = checks.filter((c) => c.pass === false);
  return {
    ...row,
    volume,
    clicks,
    saturation,
    competition: comp,
    checks,
    passedCount: checks.filter((c) => c.pass !== false).length,
    passed: failed.length === 0,
    failedReasons: failed.map((c) => c.label),
    score,
  };
}

export function rank(rows, gates) {
  return rows.map((r) => evaluate(r, gates)).sort((a, b) => b.passed - a.passed || b.score - a.score);
}

// API 키가 없을 때 화면을 미리 보여 주는 샘플 데이터. 실제 수치가 아닙니다.
function hash(s) {
  let h = 2166136261;
  for (const ch of s) h = Math.imul(h ^ ch.codePointAt(0), 16777619);
  return h >>> 0;
}
export function sampleRows(seeds, expand) {
  const suffixes = expand ? ['', ' 추천', ' 후기', ' 가성비', ' 순위'] : [''];
  const rows = [];
  for (const seed of seeds) {
    for (const suf of suffixes) {
      const kw = seed + suf;
      const h = hash(kw);
      const vol = 200 + (h % 60000);
      const mobileShare = 0.6 + ((h >>> 8) % 30) / 100;
      rows.push({
        keyword: kw,
        isSeed: suf === '',
        pc: Math.round(vol * (1 - mobileShare)),
        mobile: Math.round(vol * mobileShare),
        pcClicks: Math.round(((h >>> 4) % 80) * (1 - mobileShare)),
        mobileClicks: Math.round(((h >>> 4) % 80) * mobileShare),
        competition: ['낮음', '중간', '높음'][(h >>> 12) % 3],
        docs: Math.round(vol * (((h >>> 16) % 80) / 10)),
      });
    }
  }
  return rows;
}

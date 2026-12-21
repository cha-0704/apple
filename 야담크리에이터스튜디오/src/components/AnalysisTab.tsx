import React, { useState } from 'react';
import { Sparkles, Image, Mic, Film, Clipboard, Check, HelpCircle } from 'lucide-react';

export default function AnalysisTab() {
  const [copiedText, setCopiedText] = useState<string | null>(null);

  // States for interactive prompt builder
  const [character, setCharacter] = useState('똑똑한 며느리 (Clever young woman)');
  const [action, setAction] = useState('황소 열 마리를 이끌고 당당하게 웃는 모습 (smartly leading ten giant brown cows into the yard)');
  const [mood, setMood] = useState('경쾌하고 유쾌한 극적 반전 분위기 (cheerful and comic dramatic twist, sunny daylight)');
  const [style, setStyle] = useState('Korean historical manhwa style, high detail');

  const triggerCopy = (text: string, id: string) => {
    navigator.clipboard.writeText(text);
    setCopiedText(id);
    setTimeout(() => setCopiedText(null), 2000);
  };

  const builtPrompt = `${style}, ${character}, ${action}, ${mood}, Joseon dynasty setting, cinematic lighting, 8k resolution, vibrant traditional colors --ar 9:16`;

  return (
    <div className="space-y-8" id="analysis-tab-root">
      {/* Overview Analysis */}
      <div className="bg-[#1c1917] border border-amber-900/40 rounded-xl p-6 shadow-xl relative overflow-hidden" id="overview-analysis-card">
        <div className="absolute top-0 right-0 w-32 h-32 bg-amber-500/5 rounded-full blur-2xl"></div>
        <h2 className="text-xl font-semibold text-amber-100 flex items-center gap-2 mb-4">
          <Sparkles className="w-5 h-5 text-amber-500" />
          틱톡 대박 영상 AI 워크플로우 분석
        </h2>
        <p className="text-stone-300 text-sm leading-relaxed mb-6">
          캡처해주신 계정(<span className="text-amber-400 font-medium">earn_100m</span> 및 <span className="text-amber-400 font-medium">야담각</span>)의 인기 숏폼 영상들은 한국의 전통 전설과 기이한 이야기를 다루는 
          <span className="text-white font-medium"> '야담(野談) 채널'</span>의 전형적인 성공 포맷입니다. 
          이 포맷은 화려한 영상 기술 없이도 <span className="text-amber-300">"고품질 일러스트 + 몰입형 목소리 + 긴장감 넘치는 대사"</span>의 삼박자로 엄청난 조회수와 팬을 모으고 있습니다.
        </p>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6" id="ai-stack-grid">
          {/* Step 1: Image Gen */}
          <div className="bg-stone-900/80 border border-stone-800 rounded-lg p-5 space-y-3" id="step-img-gen">
            <div className="flex items-center gap-2 text-amber-400 font-semibold text-sm">
              <span className="p-1.5 bg-amber-500/10 rounded-md text-amber-500">
                <Image className="w-4 h-4" />
              </span>
              1. 이미지 생성 (Image AI)
            </div>
            <p className="text-stone-300 text-xs leading-relaxed">
              <strong>주요 도구:</strong> Midjourney v6 또는 DALL-E 3
            </p>
            <p className="text-stone-400 text-xs leading-relaxed">
              조선 시대를 배경으로 한 한국적이고 개성 있는 만화풍 일러스트를 추출합니다. 단순 평면 일러스트가 아닌 
              <span className="text-stone-200"> 입체감 있는 웹툰식 명암 채색</span>과 주인공의 감정(경악, 기쁨, 공포)을 극대화한 구도가 핵심입니다.
            </p>
            <div className="bg-stone-950 p-2.5 rounded text-[11px] font-mono text-stone-300 border border-stone-900">
              추천 스타일 키워드: <br />
              <span className="text-amber-200/80">"Korean historical manhwa style, webtoon sketch, colored wash art, Joseon dynasty"</span>
            </div>
          </div>

          {/* Step 2: Audio/TTS */}
          <div className="bg-stone-900/80 border border-stone-800 rounded-lg p-5 space-y-3" id="step-audio-tts">
            <div className="flex items-center gap-2 text-amber-400 font-semibold text-sm">
              <span className="p-1.5 bg-amber-500/10 rounded-md text-amber-500">
                <Mic className="w-4 h-4" />
              </span>
              2. 인공지능 목소리 (TTS AI)
            </div>
            <p className="text-stone-300 text-xs leading-relaxed">
              <strong>주요 도구:</strong> Typecast(타입캐스트), ElevenLabs
            </p>
            <p className="text-stone-400 text-xs leading-relaxed">
              한국 야담 영상의 90% 이상은 국내 성우 마켓플레이스인 <span className="text-stone-200">Typecast</span>의 전통 스토리텔러 목소리를 씁니다. 
              특히 구수한 목소리나 판소리 톤의 '덕만', 사극 톤의 '성우' 목소리 등을 활용하여 흡입력을 증폭시킵니다.
            </p>
            <div className="bg-stone-950 p-2.5 rounded text-[11px] font-mono text-stone-300 border border-stone-900">
              배속 추천: <br />
              <span className="text-amber-200/80">배속은 1.1x ~ 1.15x로 약간 빠르게 세팅하여 시청 이탈률을 방지합니다.</span>
            </div>
          </div>

          {/* Step 3: CapCut Editing */}
          <div className="bg-stone-900/80 border border-stone-800 rounded-lg p-5 space-y-3" id="step-capcut-edit">
            <div className="flex items-center gap-2 text-amber-400 font-semibold text-sm">
              <span className="p-1.5 bg-amber-500/10 rounded-md text-amber-500">
                <Film className="w-4 h-4" />
              </span>
              3. 영상 컷 편집 & 효과음
            </div>
            <p className="text-stone-300 text-xs leading-relaxed">
              <strong>주요 도구:</strong> CapCut (캡컷 - 모바일/PC)
            </p>
            <p className="text-stone-400 text-xs leading-relaxed">
              사용자 스크롤을 멈추게 하는 <span className="text-stone-200">초당 미세 모션 자막</span>과 씬 전환 시 서서히 커지는 <span className="text-stone-200">키프레임 줌인 효과</span>를 사용합니다. 
              긴장감이 극에 달할 때 들어가는 한국 전통 "쿵!" 타악기 소리가 시청자의 몰입을 끝까지 쥡니다.
            </p>
            <div className="bg-stone-950 p-2.5 rounded text-[11px] font-mono text-stone-300 border border-stone-900">
              핵심 자막 스타일: <br />
              <span className="text-amber-200/80">검은 테두리가 굵게 들어간 노란색 또는 흰색 고대비 폰트(마포대교체, 조선일보체 등)</span>
            </div>
          </div>
        </div>
      </div>

      {/* Interactive Prompt Practice Builder */}
      <div className="bg-[#1c1917] border border-amber-900/40 rounded-xl p-6 shadow-xl" id="interactive-builder-card">
        <h3 className="text-lg font-semibold text-amber-100 flex items-center gap-2 mb-4">
          <Sparkles className="w-5 h-5 text-amber-400 animate-pulse" />
          나만의 전통 야담 일러스트 프롬프트 빌더
        </h3>
        <p className="text-xs text-stone-400 mb-6 leading-relaxed">
          아래 구성 요소를 선택하거나 직접 수정하여 미드저니, DALL-E 3 등에 복사해 넣을 수 있는 최적의 프롬프트를 조합해 보세요.
        </p>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-6" id="builder-inputs">
          {/* Inputs */}
          <div className="space-y-4" id="inputs-left">
            <div>
              <label className="block text-xs font-medium text-stone-300 mb-1.5">그림 스타일</label>
              <select 
                value={style}
                onChange={(e) => setStyle(e.target.value)}
                className="w-full bg-stone-900 border border-stone-800 rounded-lg px-3 py-2 text-stone-200 text-xs focus:outline-none focus:ring-1 focus:ring-amber-500"
              >
                <option value="Korean historical manhwa style, high detail">전통 만화풍 웹툰 일러스트 (Korean historical manhwa)</option>
                <option value="Traditional Korean ink wash and colored painting, high detail">수묵 담채화 일러스트 (Ink wash & color wash)</option>
                <option value="Dark Korean folklore horror webtoon illustration">음산한 전통 고딕 호러풍 웹툰 (Dark folklore horror)</option>
                <option value="Funny colorful Korean caricature animation style">익살스럽고 다채로운 캐리커처 애니메이션 (Funny caricature)</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-stone-300 mb-1.5 font-sans">등장인물</label>
              <input 
                type="text" 
                value={character}
                onChange={(e) => setCharacter(e.target.value)}
                className="w-full bg-stone-900 border border-stone-800 rounded-lg px-3 py-2 text-stone-200 text-xs focus:outline-none focus:ring-1 focus:ring-amber-500"
                placeholder="예: 욕심쟁이 시아버지"
              />
              <div className="flex flex-wrap gap-1 mt-1.5">
                {['지혜로운 며느리', '가난한 선비', '돈밖에 모르는 시아버지', '착한 나무꾼'].map((char) => (
                  <button
                    key={char}
                    onClick={() => {
                      if (char === '지혜로운 며느리') setCharacter('똑똑한 며느리 (Clever young woman)');
                      if (char === '가난한 선비') setCharacter('가난한 선비 (Poor traditional Korean scholar with white gat)');
                      if (char === '돈밖에 모르는 시아버지') setCharacter('욕심 많고 지독한 구두쇠 시아버지 (Greedy angry old man)');
                      if (char === '착한 나무꾼') setCharacter('착하고 순박한 나무꾼 (Humble young woodcutter with straw hat)');
                    }}
                    className="text-[10px] bg-stone-800 hover:bg-amber-500/10 hover:text-amber-300 text-stone-400 px-2 py-0.5 rounded transition"
                  >
                    {char}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-stone-300 mb-1.5">인물 행동 및 상황</label>
              <textarea 
                rows={2}
                value={action}
                onChange={(e) => setAction(e.target.value)}
                className="w-full bg-stone-900 border border-stone-800 rounded-lg px-3 py-2 text-stone-200 text-xs focus:outline-none focus:ring-1 focus:ring-amber-500"
                placeholder="예: 마당에 들어서며 경악하는 모습"
              />
              <div className="flex flex-wrap gap-1 mt-1">
                {['소 열마리 이끌고 오기', '거대 지네 그림자 보고 놀라기', '염라대왕 앞에서 능청떨기'].map((act) => (
                  <button
                    key={act}
                    onClick={() => {
                      if (act === '소 열마리 이끌고 오기') setAction('황소 열 마리를 이끌고 당당하게 웃는 모습 (smartly leading ten giant brown cows into the yard)');
                      if (act === '거대 지네 그림자 보고 놀라기') setAction('문풍지 뒤 거대 지네 그림자를 보고 소스라치게 놀라 횃불을 든 선비 (terrified young scholar looking at a giant centipede shadow on paper sliding door)');
                      if (act === '염라대왕 앞에서 능청떨기') setAction('무서운 염라대왕 앞에서 익살맞게 항아리를 안고 춤추는 모습 (cheeky merchant gesturing funny pot-selling dance in front of huge angry King of Hell)');
                    }}
                    className="text-[10px] bg-stone-800 hover:bg-amber-500/10 hover:text-amber-300 text-stone-400 px-2 py-0.5 rounded transition"
                  >
                    {act}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-stone-300 mb-1.5">분위기 및 조명</label>
              <input 
                type="text" 
                value={mood}
                onChange={(e) => setMood(e.target.value)}
                className="w-full bg-stone-900 border border-stone-800 rounded-lg px-3 py-2 text-stone-200 text-xs focus:outline-none focus:ring-1 focus:ring-amber-500"
                placeholder="예: 경쾌하고 유쾌한 분위기"
              />
            </div>
          </div>

          {/* Prompt Preview */}
          <div className="bg-stone-950 border border-stone-850 rounded-lg p-5 flex flex-col justify-between" id="prompt-preview-card">
            <div className="space-y-4">
              <span className="text-[10px] tracking-wider uppercase text-amber-500 font-bold bg-amber-500/10 px-2 py-0.5 rounded">
                생성된 최종 영문 프롬프트
              </span>
              <div className="text-stone-300 font-mono text-xs leading-relaxed max-h-48 overflow-y-auto bg-stone-900/40 p-3 rounded border border-stone-900">
                {builtPrompt}
              </div>
            </div>

            <div className="pt-4 border-t border-stone-900 flex justify-between items-center">
              <div className="text-[11px] text-stone-400 flex items-center gap-1">
                <HelpCircle className="w-3.5 h-3.5 text-stone-500" />
                이 프롬프트를 복사하여 미드저니/DALL-E에 붙여넣으세요.
              </div>
              <button
                onClick={() => triggerCopy(builtPrompt, 'builder')}
                className="bg-amber-600 hover:bg-amber-500 text-stone-950 text-xs font-semibold px-4 py-2 rounded-lg transition flex items-center gap-1.5 cursor-pointer"
                id="copy-built-prompt-button"
              >
                {copiedText === 'builder' ? (
                  <>
                    <Check className="w-4 h-4 stroke-[2.5]" />
                    복사 완료!
                  </>
                ) : (
                  <>
                    <Clipboard className="w-4 h-4" />
                    프롬프트 복사
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

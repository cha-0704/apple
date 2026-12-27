import React, { useState } from 'react';
import { StoryboardSeries, Scene } from '../types';
import { Sparkles, Play, Clipboard, Check, RotateCcw, Download, HelpCircle, Film, BookOpen, AlertCircle, Copy, Image as ImageIcon, Loader2, RefreshCw } from 'lucide-react';

const randomThemes = [
  { topic: "도깨비를 만나 감투를 얻고 온 사나이", category: "지혜/반전" },
  { topic: "은혜를 갚기 위해 거대한 구렁이와 싸우는 멧돼지", category: "교훈/감동" },
  { topic: "밤만 되면 사람의 혼을 빼가는 둔갑 여우를 이긴 선비", category: "공포/괴담" },
  { topic: "호랑이 입 속에 걸린 금비녀를 빼 준 나무꾼의 큰 복", category: "교훈/감동" },
  { topic: "삼대째 내려온 가마솥의 비급을 들고 하인에게 사기 친 영감", category: "지혜/반전" },
  { topic: "우물 속에서 밤마다 우는 처녀의 정체", category: "공포/괴담" }
];

export default function GeneratorTab() {
  const [topic, setTopic] = useState('');
  const [category, setCategory] = useState('지혜/반전');
  const [loading, setLoading] = useState(false);
  const [loadingStep, setLoadingStep] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [generatedSeries, setGeneratedSeries] = useState<StoryboardSeries | null>(null);
  const [copiedText, setCopiedText] = useState<string | null>(null);

  // Image Generation States per scene (indexed by `scene-${sceneNumber}`)
  const [generatedImages, setGeneratedImages] = useState<Record<string, string>>({});
  const [loadingImages, setLoadingImages] = useState<Record<string, boolean>>({});
  const [imageErrors, setImageErrors] = useState<Record<string, string>>({});
  const [quotaExceededScenes, setQuotaExceededScenes] = useState<Record<string, boolean>>({});

  const handleRandomTheme = () => {
    const randomIndex = Math.floor(Math.random() * randomThemes.length);
    const item = randomThemes[randomIndex];
    setTopic(item.topic);
    setCategory(item.category);
  };

  const startLoadingSteps = () => {
    setLoadingStep(0);
    const steps = [
      "조선 시대 고문헌을 뒤져 신비로운 야담을 탐색 중입니다...",
      "틱톡 조회수를 사로잡을 극적인 반전 포인트를 연출하고 있습니다...",
      "미드저니/DALL-E용 초정밀 한국형 만화 일러스트 영문 프롬프트를 번역 중입니다...",
      "AI 성우가 낭독했을 때 귀에 쏙쏙 박힐 야담 스토리 대사를 세부 다듬고 있습니다...",
      "캡컷(CapCut) 전용 배경음 및 전통 효과음 가이드를 완성하는 중입니다..."
    ];

    const interval = setInterval(() => {
      setLoadingStep((prev) => {
        if (prev >= steps.length - 1) {
          clearInterval(interval);
          return prev;
        }
        return prev + 1;
      });
    }, 2500);

    return {
      steps,
      clear: () => clearInterval(interval)
    };
  };

  const handleGenerate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!topic.trim()) return;

    setLoading(true);
    setError(null);
    setGeneratedSeries(null);
    setGeneratedImages({});
    setLoadingImages({});
    setImageErrors({});
    setQuotaExceededScenes({});

    const loader = startLoadingSteps();

    try {
      const response = await fetch('/api/generate-storyboard', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ topic, category }),
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || errorData.details || '서버 통신 중 알 수 없는 에러가 발생했습니다.');
      }

      const data = await response.json();
      setGeneratedSeries(data);
    } catch (err: any) {
      console.error(err);
      setError(err.message || '콘티 생성에 실패했습니다. API 키 구성을 확인해 주세요.');
    } finally {
      loader.clear();
      setLoading(false);
    }
  };

  const handleGenerateImage = async (sceneKey: string, prompt: string) => {
    setLoadingImages(prev => ({ ...prev, [sceneKey]: true }));
    setImageErrors(prev => ({ ...prev, [sceneKey]: '' }));
    setQuotaExceededScenes(prev => ({ ...prev, [sceneKey]: false }));
    try {
      const response = await fetch('/api/generate-image', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ prompt }),
      });

      if (!response.ok) {
        const errData = await response.json();
        if (response.status === 429 || errData.quotaExceeded) {
          setQuotaExceededScenes(prev => ({ ...prev, [sceneKey]: true }));
        }
        throw new Error(errData.error || errData.details || '이미지 생성에 실패했습니다.');
      }

      const data = await response.json();
      setGeneratedImages(prev => ({ ...prev, [sceneKey]: data.imageUrl }));
    } catch (err: any) {
      console.error(err);
      setImageErrors(prev => ({ ...prev, [sceneKey]: err.message || '네트워크 혹은 API 키 오류가 발생했습니다.' }));
    } finally {
      setLoadingImages(prev => ({ ...prev, [sceneKey]: false }));
    }
  };

  const triggerCopy = (text: string, id: string) => {
    navigator.clipboard.writeText(text);
    setCopiedText(id);
    setTimeout(() => setCopiedText(null), 2000);
  };

  const downloadAsText = () => {
    if (!generatedSeries) return;

    let content = `[AI 야담 크리에이터 스튜디오 - 생성된 콘티]\n`;
    content += `==========================================\n`;
    content += `제목: ${generatedSeries.title}\n`;
    content += `태그라인 (후킹용): ${generatedSeries.tagline}\n`;
    content += `카테고리: ${generatedSeries.category}\n`;
    content += `줄거리 요약: ${generatedSeries.summary}\n`;
    content += `==========================================\n\n`;

    generatedSeries.scenes.forEach((scene) => {
      content += `[씬 #${scene.sceneNumber}] ${scene.title}\n`;
      content += `- 화면 구도 및 비주얼: ${scene.visualDescription}\n`;
      content += `- 미드저니/DALL-E 프롬프트: ${scene.imagePrompt}\n`;
      content += `- 더빙용 내레이션 스크립트:\n  "${scene.narration}"\n`;
      content += `- 캡컷 편집 가이드: ${scene.editingGuide}\n`;
      content += `------------------------------------------\n\n`;
    });

    const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${generatedSeries.title.replace(/\s+/g, '_')}_콘티.txt`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const loadingMessages = [
    "조선 시대 고문헌을 뒤져 신비로운 야담을 탐색 중입니다...",
    "틱톡 조회수를 사로잡을 극적인 반전 포인트를 연출하고 있습니다...",
    "미드저니/DALL-E용 초정밀 한국형 만화 일러스트 영문 프롬프트를 번역 중입니다...",
    "AI 성우가 낭독했을 때 귀에 쏙쏙 박힐 야담 스토리 대사를 세부 다듬고 있습니다...",
    "캡컷(CapCut) 전용 배경음 및 전통 효과음 가이드를 완성하는 중입니다..."
  ];

  return (
    <div className="space-y-8" id="generator-tab-root">
      {/* Generator Input Section */}
      <div className="bg-[#1c1917] border border-stone-850 rounded-xl p-6 shadow-xl" id="generator-input-card">
        <h2 className="text-lg font-semibold text-amber-100 flex items-center gap-2 mb-2">
          <Sparkles className="w-5 h-5 text-amber-500" />
          AI 기반 맞춤형 야담 콘티 생성
        </h2>
        <p className="text-xs text-stone-400 mb-6 leading-relaxed">
          어떤 키워드든 입력만 하시면 조선 시대 기이한 야담 구조로 재편성하여 완벽한 9:16 비디오 콘티를 만들어 드립니다.
        </p>

        <form onSubmit={handleGenerate} className="space-y-5">
          <div className="grid grid-cols-1 md:grid-cols-12 gap-5">
            {/* Topic Input */}
            <div className="md:col-span-8 space-y-2">
              <label className="block text-xs font-semibold text-stone-300">
                원하는 스토리 주제 또는 키워드 입력
              </label>
              <div className="relative">
                <input 
                  type="text" 
                  value={topic}
                  onChange={(e) => setTopic(e.target.value)}
                  placeholder="예: 지혜로운 며느리가 호랑이를 속여 황소를 구한 이야기"
                  className="w-full bg-stone-900 border border-stone-800 rounded-lg pl-3 pr-24 py-3 text-stone-200 text-xs focus:outline-none focus:ring-1 focus:ring-amber-500 placeholder-stone-600 font-sans"
                  disabled={loading}
                />
                <button
                  type="button"
                  onClick={handleRandomTheme}
                  className="absolute right-2 top-1.5 bg-stone-800 hover:bg-stone-750 text-amber-400 hover:text-amber-300 text-[10px] font-semibold px-2.5 py-1.5 rounded border border-stone-700 transition cursor-pointer"
                  disabled={loading}
                >
                  랜덤 주제 추천
                </button>
              </div>
            </div>

            {/* Category Select */}
            <div className="md:col-span-4 space-y-2">
              <label className="block text-xs font-semibold text-stone-300">
                장르 분위기 선택
              </label>
              <div className="flex gap-1 flex-wrap">
                {['지혜/반전', '공포/괴담', '교훈/감동', '해학/코믹'].map((cat) => (
                  <button
                    type="button"
                    key={cat}
                    onClick={() => setCategory(cat)}
                    className={`text-xs px-3 py-2 rounded-lg border transition font-medium cursor-pointer ${
                      category === cat
                        ? 'bg-amber-600/20 border-amber-500/80 text-amber-300'
                        : 'bg-stone-900 border-stone-800 hover:border-stone-700 text-stone-400'
                    }`}
                    disabled={loading}
                  >
                    {cat}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Submit Button */}
          <div className="flex justify-end pt-2">
            <button
              type="submit"
              disabled={loading || !topic.trim()}
              className={`w-full md:w-auto bg-amber-600 hover:bg-amber-500 text-stone-950 font-bold px-8 py-3 rounded-xl transition shadow-lg flex items-center justify-center gap-2 cursor-pointer ${
                (!topic.trim() || loading) && 'opacity-50 cursor-not-allowed'
              }`}
              id="submit-generate-button"
            >
              <Play className="w-4 h-4 fill-current" />
              AI 콘티 즉시 생성하기
            </button>
          </div>
        </form>
      </div>

      {/* Loading Screen */}
      {loading && (
        <div className="bg-[#1c1917] border border-amber-900/20 rounded-xl p-12 text-center shadow-2xl relative overflow-hidden" id="generator-loading">
          <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,rgba(217,119,6,0.03),transparent_70%)]"></div>
          <div className="max-w-md mx-auto space-y-6 relative">
            {/* Spinning Loader */}
            <div className="relative w-16 h-16 mx-auto">
              <div className="absolute inset-0 rounded-full border-4 border-amber-500/10"></div>
              <div className="absolute inset-0 rounded-full border-4 border-t-amber-500 animate-spin"></div>
            </div>
            
            <div className="space-y-2">
              <h3 className="text-amber-100 font-bold text-base">야담록 편찬 중...</h3>
              <p className="text-amber-400 text-xs font-medium animate-pulse">
                {loadingMessages[loadingStep]}
              </p>
            </div>
            <p className="text-stone-500 text-[11px] leading-relaxed">
              본 엔진은 고품질 수묵 만화 프롬프트와 감칠맛 나는 구연어 대사를 완벽 매칭하도록 기획되어 약 10~15초 정도 소요됩니다.
            </p>
          </div>
        </div>
      )}

      {/* Error Card */}
      {error && (
        <div className="bg-red-950/20 border border-red-900/50 rounded-xl p-5 flex gap-3 text-red-300 text-xs" id="generator-error">
          <AlertCircle className="w-5 h-5 text-red-500 shrink-0 mt-0.5" />
          <div className="space-y-1">
            <strong className="text-red-200">생성 오류 발생:</strong>
            <p>{error}</p>
            <p className="text-stone-500 text-[10px]">AI Studio의 Settings &gt; Secrets 패널에 올바른 GEMINI_API_KEY가 등록되어 있는지 다시 확인해 주시기 바랍니다.</p>
          </div>
        </div>
      )}

      {/* Generated Result Output */}
      {generatedSeries && (
        <div className="bg-[#1c1917] border border-amber-900/40 rounded-xl p-6 shadow-xl space-y-6 animate-fade-in" id="generator-result">
          {/* Header Action Row */}
          <div className="border-b border-stone-800/80 pb-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4" id="result-header">
            <div>
              <div className="flex items-center gap-2 mb-1.5">
                <span className="text-[10px] font-bold tracking-wider text-amber-400 uppercase bg-amber-500/10 px-2.5 py-0.5 rounded">
                  생성 완료 (4부작 완결)
                </span>
                <span className="text-stone-500 text-xs">| {generatedSeries.category}</span>
              </div>
              <h2 className="text-xl font-bold text-stone-100">{generatedSeries.title}</h2>
            </div>

            <div className="flex gap-2">
              <button
                onClick={downloadAsText}
                className="bg-stone-800 hover:bg-stone-750 text-stone-200 text-xs font-semibold px-4 py-2 rounded-lg border border-stone-700 transition flex items-center gap-1.5 cursor-pointer"
              >
                <Download className="w-4 h-4" />
                텍스트 파일로 저장
              </button>
            </div>
          </div>

          {/* Tagline Box */}
          <div className="bg-stone-950 border border-amber-950/40 rounded-xl p-4 flex gap-3 items-start" id="result-tagline">
            <span className="p-1.5 bg-amber-500/10 text-amber-500 rounded-lg text-xs font-semibold shrink-0">숏폼 최적화 제목</span>
            <div className="space-y-1">
              <p className="text-amber-300 font-bold text-sm md:text-base leading-snug">
                &ldquo;{generatedSeries.tagline}&rdquo;
              </p>
              <p className="text-stone-400 text-xs">{generatedSeries.summary}</p>
            </div>
          </div>

          {/* Dynamic Scenes */}
          <div className="space-y-6" id="result-scenes-section">
            <h3 className="text-sm font-semibold text-stone-300 flex items-center gap-1.5 border-b border-stone-900 pb-2">
              <BookOpen className="w-4 h-4 text-amber-500" />
              생성된 야담 4부작 상세 기승전결 콘티 & 일러스트 생성
            </h3>

            <div className="space-y-6" id="result-scenes-loop">
              {generatedSeries.scenes.map((scene) => {
                const sceneKey = `generated-${scene.sceneNumber}`;
                const generatedUrl = generatedImages[sceneKey];
                const isLoading = loadingImages[sceneKey];
                const imgError = imageErrors[sceneKey];

                return (
                  <div 
                    key={scene.sceneNumber} 
                    className="bg-stone-900/60 border border-stone-850 rounded-xl p-5 grid grid-cols-1 md:grid-cols-12 gap-5"
                    id={`generated-scene-${scene.sceneNumber}`}
                  >
                    {/* Visual Left */}
                    <div className="md:col-span-5 space-y-4 flex flex-col justify-between" id={`gen-scene-visual-${scene.sceneNumber}`}>
                      <div>
                        <div className="flex items-center gap-2 mb-2">
                          <span className="text-xs bg-amber-500/15 text-amber-400 font-bold px-2 py-0.5 rounded">
                            씬 #{scene.sceneNumber}
                          </span>
                          <h4 className="font-semibold text-stone-200 text-sm line-clamp-1">{scene.title}</h4>
                        </div>
                        <p className="text-xs text-stone-400 leading-relaxed bg-stone-950 p-3 rounded border border-stone-900/50 mb-3">
                          <span className="text-[10px] text-amber-500/80 font-semibold block mb-1">🖼️ 화면 구도 및 일러스트 설명</span>
                          {scene.visualDescription}
                        </p>
                      </div>

                      {/* Image Generation Canvas */}
                      <div className="bg-stone-950 rounded-xl p-4 border border-stone-900 flex flex-col items-center justify-center min-h-[220px] relative overflow-hidden">
                        {isLoading ? (
                          <div className="text-center py-6 space-y-3">
                            <Loader2 className="w-8 h-8 text-amber-500 animate-spin mx-auto" />
                            <p className="text-amber-400 font-medium text-xs">수묵 채색화 그리는 중...</p>
                            <p className="text-stone-500 text-[10px]">Gemini 2.5가 동양풍 그림 화풍을 정교하게 생성 중입니다.</p>
                          </div>
                        ) : generatedUrl ? (
                          <div className="w-full space-y-3 flex flex-col items-center">
                            {/* Image render */}
                            <div className="relative w-full max-w-[150px] aspect-[9/16] rounded-lg overflow-hidden border border-amber-900/30 shadow-lg group">
                              <img 
                                src={generatedUrl} 
                                alt={scene.title} 
                                referrerPolicy="no-referrer"
                                className="w-full h-full object-cover"
                              />
                              <div className="absolute inset-0 bg-black/60 opacity-0 group-hover:opacity-100 transition duration-200 flex items-center justify-center">
                                <a 
                                  href={generatedUrl} 
                                  download={`${generatedSeries.title}_씬_${scene.sceneNumber}.png`}
                                  className="bg-amber-600 hover:bg-amber-500 text-stone-950 p-2 rounded-full font-bold shadow transition"
                                  title="이미지 크게 보기"
                                  target="_blank" 
                                  rel="noreferrer"
                                >
                                  <Download className="w-4 h-4" />
                                </a>
                              </div>
                            </div>

                            {/* Action Buttons under generated image */}
                            <div className="flex gap-1.5 w-full justify-center">
                              <a 
                                href={generatedUrl} 
                                download={`${generatedSeries.title}_씬_${scene.sceneNumber}.png`}
                                className="bg-stone-900 hover:bg-stone-800 text-stone-300 text-[10px] px-2.5 py-1.5 rounded border border-stone-800 transition flex items-center gap-1 cursor-pointer"
                              >
                                <Download className="w-3 h-3" />
                                다운로드
                              </a>
                              <button
                                onClick={() => handleGenerateImage(sceneKey, scene.imagePrompt)}
                                className="bg-stone-900 hover:bg-stone-800 text-amber-400 hover:text-amber-300 text-[10px] px-2.5 py-1.5 rounded border border-stone-800 transition flex items-center gap-1 cursor-pointer"
                              >
                                <RefreshCw className="w-3 h-3" />
                                다시 그리기
                              </button>
                            </div>
                          </div>
                        ) : quotaExceededScenes[sceneKey] ? (
                          <div className="w-full space-y-3 text-center p-2">
                            <div className="text-[10px] font-bold text-amber-400 uppercase tracking-wider bg-amber-500/10 py-1 rounded px-2">
                              ⚠️ Gemini 이미지 할당량 초과
                            </div>
                            
                            {/* Beautiful Backup Oriental Placeholder and Landscape */}
                            <div className="relative w-full max-w-[110px] aspect-[9/16] rounded-lg overflow-hidden border border-amber-900/30 mx-auto group shadow-md">
                              <img 
                                src="https://images.unsplash.com/photo-1542382156909-9ae37b3f56fd?auto=format&fit=crop&w=300&q=80" 
                                alt="전통 동양화 풍경" 
                                referrerPolicy="no-referrer"
                                className="w-full h-full object-cover grayscale opacity-60 contrast-125"
                              />
                              <div className="absolute inset-0 bg-gradient-to-t from-stone-950 via-stone-950/40 to-transparent flex flex-col justify-end p-2">
                                <span className="text-[9px] text-stone-300 font-medium">대체 수묵화</span>
                              </div>
                            </div>

                            <p className="text-stone-400 text-[10px] leading-relaxed max-w-[190px] mx-auto">
                              Gemini API의 무료 일러스트 일일 할당량을 소진했습니다. <span className="text-emerald-400 font-semibold">1분 뒤에 다시 그리거나</span>, 아래 영문 프롬프트를 복사하여 Midjourney/DALL-E 등 외부 툴에 입력해 멋지게 뽑아보세요!
                            </p>
                            
                            <button
                              onClick={() => handleGenerateImage(sceneKey, scene.imagePrompt)}
                              className="bg-stone-900 hover:bg-stone-800 text-amber-400 font-semibold text-[10px] px-3 py-1.5 rounded border border-stone-800 transition cursor-pointer"
                            >
                              🔄 1분 뒤 재시도하기
                            </button>
                          </div>
                        ) : (
                          <div className="text-center space-y-4 py-4">
                            <div className="w-12 h-12 rounded-full bg-amber-500/5 flex items-center justify-center border border-amber-500/15 mx-auto">
                              <ImageIcon className="w-5 h-5 text-amber-500/80" />
                            </div>
                            <div>
                              <p className="text-stone-300 font-semibold text-xs">일러스트 미생성</p>
                              <p className="text-stone-500 text-[10px] mt-1 max-w-[160px] mx-auto leading-relaxed">
                                9:16 최적화 사극 일러스트를 한 번에 자동 추출해 보세요.
                              </p>
                            </div>
                            <button
                              onClick={() => handleGenerateImage(sceneKey, scene.imagePrompt)}
                              className="bg-amber-600/20 hover:bg-amber-600 text-amber-300 hover:text-stone-950 font-bold text-xs px-4 py-2 rounded-lg border border-amber-500/40 transition flex items-center gap-1.5 mx-auto cursor-pointer"
                            >
                              <Sparkles className="w-3.5 h-3.5" />
                              AI 이미지 생성하기
                            </button>
                          </div>
                        )}

                        {imgError && !quotaExceededScenes[sceneKey] && (
                          <div className="absolute inset-0 bg-stone-950/95 flex flex-col justify-center items-center p-4 text-center space-y-3">
                            <AlertCircle className="w-5 h-5 text-red-500" />
                            <div className="space-y-1">
                              <p className="text-red-400 font-semibold text-xs">생성 실패</p>
                              <p className="text-stone-500 text-[9px] line-clamp-3 leading-relaxed">{imgError}</p>
                            </div>
                            <button
                              onClick={() => handleGenerateImage(sceneKey, scene.imagePrompt)}
                              className="bg-stone-900 hover:bg-stone-800 text-stone-200 text-[10px] px-2.5 py-1.5 rounded border border-stone-850 transition cursor-pointer"
                            >
                              다시 시도
                            </button>
                          </div>
                        )}
                      </div>

                      {/* Image Prompt Copy Card */}
                      <div className="bg-stone-950/80 p-3 rounded-lg border border-stone-900 text-[11px] space-y-2 mt-2">
                        <div className="flex justify-between items-center">
                          <span className="text-stone-500 font-semibold flex items-center gap-1">
                            <Sparkles className="w-3 h-3 text-amber-500" /> English Image Prompt
                          </span>
                          <button
                            onClick={() => triggerCopy(scene.imagePrompt, `gen-scene-${scene.sceneNumber}`)}
                            className="text-[10px] text-amber-400 hover:text-amber-300 flex items-center gap-0.5 transition cursor-pointer"
                          >
                            {copiedText === `gen-scene-${scene.sceneNumber}` ? (
                              <>
                                <Check className="w-3 h-3 stroke-[2.5]" /> 복사됨
                              </>
                            ) : (
                              <>
                                <Copy className="w-3 h-3" /> 복사
                              </>
                            )}
                          </button>
                        </div>
                        <div className="text-stone-400 font-mono text-[10px] leading-relaxed line-clamp-2 overflow-y-auto max-h-12">
                          {scene.imagePrompt}
                        </div>
                      </div>
                    </div>

                    {/* Script & Audio Right */}
                    <div className="md:col-span-7 space-y-4 flex flex-col justify-between" id={`gen-scene-script-${scene.sceneNumber}`}>
                      {/* Narration */}
                      <div className="bg-[#1f1c1a]/80 border border-amber-950/30 p-4 rounded-lg relative">
                        <div className="absolute top-3 right-3 text-[10px] text-amber-500/60 font-semibold tracking-wide uppercase">
                          내레이션 스크립트 (더빙용)
                        </div>
                        <p className="text-amber-100 font-serif text-sm leading-relaxed pt-2">
                          &ldquo;{scene.narration}&rdquo;
                        </p>
                        <div className="flex justify-end mt-2">
                          <button
                            onClick={() => triggerCopy(scene.narration, `gen-nar-${scene.sceneNumber}`)}
                            className="text-[10px] text-stone-500 hover:text-amber-400 flex items-center gap-0.5 transition cursor-pointer"
                          >
                            {copiedText === `gen-nar-${scene.sceneNumber}` ? (
                              <>
                                <Check className="w-3 h-3 stroke-[2.5]" /> 대사 복사완료
                              </>
                            ) : (
                              <>
                                <Copy className="w-3 h-3" /> 대사 복사
                              </>
                            )}
                          </button>
                        </div>
                      </div>

                      {/* Editing Guide */}
                      <div className="bg-stone-950/40 p-3 rounded-lg border border-stone-900 flex items-start gap-2.5 text-xs">
                        <Film className="w-4 h-4 text-emerald-500 shrink-0 mt-0.5" />
                        <div>
                          <span className="text-emerald-400 font-semibold block mb-0.5">🎬 CapCut 캡컷 편집 및 연출 가이드</span>
                          <p className="text-stone-400 text-[11px] leading-relaxed">{scene.editingGuide}</p>
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

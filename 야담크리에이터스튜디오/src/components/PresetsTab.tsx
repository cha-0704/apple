import React, { useState } from 'react';
import { presetSeries } from '../data/presets';
import { StoryboardSeries, Scene } from '../types';
import { BookOpen, Copy, Check, Film, Sparkles, AlertCircle, Image as ImageIcon, Download, Loader2, RefreshCw } from 'lucide-react';

export default function PresetsTab() {
  const [selectedSeries, setSelectedSeries] = useState<StoryboardSeries>(presetSeries[0]);
  const [copiedText, setCopiedText] = useState<string | null>(null);

  // Image Generation States per scene (indexed by `${seriesId}-${sceneNumber}`)
  const [generatedImages, setGeneratedImages] = useState<Record<string, string>>({});
  const [loadingImages, setLoadingImages] = useState<Record<string, boolean>>({});
  const [imageErrors, setImageErrors] = useState<Record<string, string>>({});
  const [quotaExceededScenes, setQuotaExceededScenes] = useState<Record<string, boolean>>({});

  const triggerCopy = (text: string, id: string) => {
    navigator.clipboard.writeText(text);
    setCopiedText(id);
    setTimeout(() => setCopiedText(null), 2000);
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

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6" id="presets-tab-root">
      {/* Series Selection List - Left 4 Columns */}
      <div className="lg:col-span-4 space-y-4" id="presets-sidebar">
        <h3 className="text-sm font-semibold text-stone-400 uppercase tracking-wider mb-2">추천 야담 시리즈 리스트</h3>
        <div className="space-y-3" id="presets-list">
          {presetSeries.map((series) => {
            const isSelected = selectedSeries.id === series.id;
            return (
              <button
                key={series.id}
                onClick={() => setSelectedSeries(series)}
                className={`w-full text-left p-4 rounded-xl border transition-all duration-200 cursor-pointer ${
                  isSelected
                    ? 'bg-amber-950/40 border-amber-800/80 shadow-md shadow-amber-950/10'
                    : 'bg-[#1c1917]/80 border-stone-800 hover:border-stone-700 hover:bg-[#1f1c1a]'
                }`}
              >
                <div className="flex justify-between items-start mb-2">
                  <span className={`text-[10px] font-semibold px-2 py-0.5 rounded ${
                    series.category === '지혜/반전' ? 'bg-emerald-500/10 text-emerald-400' :
                    series.category === '공포/괴담' ? 'bg-rose-500/10 text-rose-400' :
                    'bg-sky-500/10 text-sky-400'
                  }`}>
                    {series.category}
                  </span>
                  <span className="text-stone-500 text-xs font-mono">4부작 완결</span>
                </div>
                <h4 className="font-semibold text-stone-100 text-sm mb-1">{series.title}</h4>
                <p className="text-stone-400 text-xs line-clamp-2 leading-relaxed">{series.tagline}</p>
              </button>
            );
          })}
        </div>

        {/* Tip banner */}
        <div className="bg-stone-900/50 border border-stone-850 rounded-xl p-4 flex gap-3 text-stone-400 text-xs leading-relaxed" id="presets-tip">
          <AlertCircle className="w-5 h-5 text-amber-500 shrink-0 mt-0.5" />
          <div>
            <strong className="text-stone-300">팁:</strong> 우측 씬의 <span className="text-amber-400">"AI 이미지 생성"</span> 버튼을 클릭하면, Gemini가 조선시대 일러스트를 직접 그립니다! 생성된 이미지를 다운로드하여 숏폼 영상 제작에 활용하세요.
          </div>
        </div>
      </div>

      {/* Storyboard Detail Viewer - Right 8 Columns */}
      <div className="lg:col-span-8 bg-[#1c1917] border border-stone-800 rounded-xl p-6 shadow-xl space-y-6" id="presets-detail-panel">
        {/* Header */}
        <div className="border-b border-stone-800/80 pb-4 flex flex-col md:flex-row md:items-center justify-between gap-4" id="detail-header">
          <div>
            <div className="flex items-center gap-2 mb-1.5">
              <span className="text-[10px] font-bold tracking-wider text-amber-500 uppercase bg-amber-500/10 px-2 py-0.5 rounded">
                Yadam Series Preset
              </span>
              <span className="text-stone-500 text-xs">| {selectedSeries.category}</span>
            </div>
            <h2 className="text-xl font-bold text-stone-100">{selectedSeries.title}</h2>
          </div>
          <div className="bg-stone-900 px-3 py-1.5 rounded-lg border border-stone-850 shrink-0 text-center">
            <span className="block text-[9px] text-stone-500 uppercase tracking-wider font-semibold">숏폼 최적 비율</span>
            <span className="text-amber-400 font-mono text-xs font-semibold">9:16 vertical video</span>
          </div>
        </div>

        {/* Dynamic clickbait / thumbnail title card */}
        <div className="bg-stone-950 border border-amber-900/10 rounded-xl p-4 flex gap-3 items-start relative overflow-hidden" id="tagline-card">
          <div className="absolute top-0 right-0 w-24 h-24 bg-amber-500/5 rounded-full blur-xl"></div>
          <span className="p-1.5 bg-amber-500/10 text-amber-500 rounded-lg text-xs font-semibold shrink-0">숏폼 후킹 썸네일 제목</span>
          <div className="space-y-1">
            <p className="text-amber-300 font-bold text-sm md:text-base leading-snug">
              &ldquo;{selectedSeries.tagline}&rdquo;
            </p>
            <p className="text-stone-400 text-xs">{selectedSeries.summary}</p>
          </div>
        </div>

        {/* Scenes List - 4부작 기승전결 */}
        <div className="space-y-6" id="presets-scenes">
          <h3 className="text-sm font-semibold text-stone-300 flex items-center gap-1.5 border-b border-stone-900 pb-2">
            <BookOpen className="w-4 h-4 text-amber-500" />
            기승전결 4단 씬별 상세 콘티 & 일러스트 생성
          </h3>

          <div className="space-y-6" id="scenes-loop">
            {selectedSeries.scenes.map((scene) => {
              const sceneKey = `${selectedSeries.id}-${scene.sceneNumber}`;
              const generatedUrl = generatedImages[sceneKey];
              const isLoading = loadingImages[sceneKey];
              const imgError = imageErrors[sceneKey];

              return (
                <div 
                  key={scene.sceneNumber} 
                  className="bg-stone-900/60 border border-stone-850 hover:border-stone-800 transition rounded-xl p-5 grid grid-cols-1 md:grid-cols-12 gap-5"
                  id={`preset-scene-${scene.sceneNumber}`}
                >
                  {/* Visual Section - Left 5 Columns */}
                  <div className="md:col-span-5 space-y-4 flex flex-col justify-between" id={`preset-scene-visual-${scene.sceneNumber}`}>
                    <div>
                      <div className="flex items-center gap-2 mb-2">
                        <span className="text-xs bg-amber-500/15 text-amber-400 font-bold px-2 py-0.5 rounded">
                          씬 #{scene.sceneNumber}
                        </span>
                        <h4 className="font-semibold text-stone-200 text-sm line-clamp-1">{scene.title}</h4>
                      </div>
                      <p className="text-xs text-stone-400 leading-relaxed bg-stone-950 p-3 rounded border border-stone-900/50 mb-3">
                        <span className="text-[10px] text-amber-500/80 font-semibold block mb-1">🖼️ 화면 구도 & 일러스트 설명</span>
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
                                download={`${selectedSeries.title}_씬_${scene.sceneNumber}.png`}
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
                              download={`${selectedSeries.title}_씬_${scene.sceneNumber}.png`}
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
                          onClick={() => triggerCopy(scene.imagePrompt, `scene-${scene.sceneNumber}`)}
                          className="text-[10px] text-amber-400 hover:text-amber-300 flex items-center gap-0.5 transition cursor-pointer"
                        >
                          {copiedText === `scene-${scene.sceneNumber}` ? (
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

                  {/* Script & Audio Section - Right 7 Columns */}
                  <div className="md:col-span-7 space-y-4 flex flex-col justify-between" id={`preset-scene-script-${scene.sceneNumber}`}>
                    {/* Narration Script */}
                    <div className="bg-[#1f1c1a]/80 border border-amber-950/30 p-4 rounded-lg relative">
                      <div className="absolute top-3 right-3 text-[10px] text-amber-500/60 font-semibold tracking-wide uppercase">
                        내레이션 스크립트 (더빙용)
                      </div>
                      <p className="text-amber-100 font-serif text-sm leading-relaxed pt-2">
                        &ldquo;{scene.narration}&rdquo;
                      </p>
                      <div className="flex justify-end mt-2">
                        <button
                          onClick={() => triggerCopy(scene.narration, `nar-${scene.sceneNumber}`)}
                          className="text-[10px] text-stone-500 hover:text-amber-400 flex items-center gap-0.5 transition cursor-pointer"
                        >
                          {copiedText === `nar-${scene.sceneNumber}` ? (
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

                    {/* CapCut Editing Guide */}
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
    </div>
  );
}

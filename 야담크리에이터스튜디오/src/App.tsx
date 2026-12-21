import React, { useState } from 'react';
import { BookOpen, Sparkles, Film, Compass, Info, Heart, AlertCircle } from 'lucide-react';
import AnalysisTab from './components/AnalysisTab';
import PresetsTab from './components/PresetsTab';
import GeneratorTab from './components/GeneratorTab';

export default function App() {
  const [activeTab, setActiveTab] = useState<'analysis' | 'presets' | 'generator'>('analysis');

  return (
    <div className="min-h-screen bg-[#0c0a09] text-stone-100 font-sans flex flex-col selection:bg-amber-600/30 selection:text-amber-100" id="app-root">
      {/* Decorative top gold line */}
      <div className="h-1 bg-gradient-to-r from-amber-800 via-amber-500 to-amber-800 w-full" id="top-decorator"></div>

      {/* Main Header / Hero Area */}
      <header className="border-b border-stone-900 bg-[#120f0d]/90 backdrop-blur sticky top-0 z-50 py-4 px-6 md:px-12" id="app-header">
        <div className="max-w-7xl mx-auto flex flex-col md:flex-row items-center justify-between gap-4">
          
          {/* Logo / Brand */}
          <div className="flex items-center gap-3" id="brand-logo">
            <div className="bg-gradient-to-br from-amber-600 to-amber-800 p-2.5 rounded-xl shadow-lg border border-amber-500/20">
              <BookOpen className="w-6 h-6 text-stone-950 stroke-[2.5]" />
            </div>
            <div>
              <div className="flex items-center gap-1.5">
                <h1 className="text-lg font-bold tracking-tight text-stone-100 font-sans">
                  AI 야담 크리에이터 스튜디오
                </h1>
                <span className="text-[10px] bg-amber-500/10 text-amber-400 border border-amber-500/20 px-1.5 py-0.5 rounded-md font-semibold tracking-wider uppercase">
                  Creator Edition
                </span>
              </div>
              <p className="text-[11px] text-stone-400 font-medium">
                전통 설화·야담 숏폼 4부작 기승전결 콘티 자동 제안 및 AI 워크플로우 분석기
              </p>
            </div>
          </div>

          {/* Navigation Tabs */}
          <nav className="flex bg-stone-950 border border-stone-850 p-1 rounded-xl" id="main-navigation">
            <button
              onClick={() => setActiveTab('analysis')}
              className={`flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-lg transition-all cursor-pointer ${
                activeTab === 'analysis'
                  ? 'bg-amber-600 text-stone-950 shadow'
                  : 'text-stone-400 hover:text-stone-200'
              }`}
            >
              <Info className="w-3.5 h-3.5" />
              AI 분석 & 워크플로우
            </button>
            <button
              onClick={() => setActiveTab('presets')}
              className={`flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-lg transition-all cursor-pointer ${
                activeTab === 'presets'
                  ? 'bg-amber-600 text-stone-950 shadow'
                  : 'text-stone-400 hover:text-stone-200'
              }`}
            >
              <Compass className="w-3.5 h-3.5" />
              추천 시리즈 콘티
            </button>
            <button
              onClick={() => setActiveTab('generator')}
              className={`flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-lg transition-all cursor-pointer ${
                activeTab === 'generator'
                  ? 'bg-amber-600 text-stone-950 shadow'
                  : 'text-stone-400 hover:text-stone-200'
              }`}
            >
              <Sparkles className="w-3.5 h-3.5" />
              AI 맞춤형 콘티 생성기
            </button>
          </nav>

        </div>
      </header>

      {/* Main Content Area */}
      <main className="flex-grow max-w-7xl w-full mx-auto px-4 md:px-12 py-8" id="app-main">
        {/* Dynamic content rendering based on active tab */}
        {activeTab === 'analysis' && <AnalysisTab />}
        {activeTab === 'presets' && <PresetsTab />}
        {activeTab === 'generator' && <GeneratorTab />}
      </main>

      {/* Decorative footer */}
      <footer className="border-t border-stone-900 bg-[#120f0d] py-6 px-6 text-center text-xs text-stone-500" id="app-footer">
        <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-4">
          <p className="flex items-center gap-1 justify-center">
            전통 야담 숏폼 기획을 위한 최고의 툴킷 <Heart className="w-3 h-3 text-red-500 fill-current" /> AI Yadam Creator Studio.
          </p>
          <p className="text-[10px] text-stone-600">
            AI Studio • Powered by Gemini 3.5-flash
          </p>
        </div>
      </footer>
    </div>
  );
}

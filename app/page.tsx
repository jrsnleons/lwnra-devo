'use client';

import { useState, useEffect } from 'react';
import { 
  BookOpen, 
  BookText, 
  HelpCircle, 
  Sparkles, 
  ExternalLink, 
  Sun, 
  Moon, 
  ChevronLeft, 
  ChevronRight,
  AlertTriangle
} from 'lucide-react';

interface DevotionalItem {
  id: string;
  createdTime: string | Date;
  permalinkUrl: string;
  scripture: string;
  title: string;
  content: string;
  verses: string[];
  reflectionQuestions: string[];
  prayer: string;
}

export default function DashboardPage() {
  const [devotionals, setDevotionals] = useState<DevotionalItem[]>([]);
  const [tokenStatus, setTokenStatus] = useState<string>('ACTIVE');
  const [currentIndex, setCurrentIndex] = useState<number>(0);
  const [isDarkMode, setIsDarkMode] = useState<boolean>(true);
  const [isLoading, setIsLoading] = useState<boolean>(true);

  useEffect(() => {
    async function fetchDevotionals() {
      try {
        const response = await fetch('/api/devotionals-raw');
        if (response.ok) {
          const data = await response.json();
          // Map our split object properties correctly into local state hooks
          setDevotionals(data.devotionals || []);
          setTokenStatus(data.tokenStatus || 'ACTIVE');
        }
      } catch (err) {
        console.error(err);
      } finally {
        setIsLoading(false);
      }
    }
    fetchDevotionals();
  }, []);

  if (isLoading) {
    return (
      <div className={`min-h-screen flex items-center justify-center font-sans tracking-wider text-xs font-bold uppercase ${isDarkMode ? 'bg-[#0B111E] text-slate-400' : 'bg-slate-50 text-slate-500'}`}>
        Loading Devotional Stream...
      </div>
    );
  }

  if (devotionals.length === 0) {
    return (
      <div className={`min-h-screen flex items-center justify-center p-6 ${isDarkMode ? 'bg-[#0B111E] text-slate-100' : 'bg-slate-50 text-slate-900'}`}>
        <div className={`text-center p-8 max-w-md rounded-2xl border ${isDarkMode ? 'bg-slate-900/40 border-slate-800' : 'bg-white border-slate-200'} shadow-xl`}>
          <p className="font-semibold text-sm">No devotionals stored in Neon yet.</p>
        </div>
      </div>
    );
  }

  const currentDev = devotionals[currentIndex];
  const formattedDate = new Date(currentDev.createdTime).toLocaleDateString(undefined, { 
    weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' 
  });

  return (
    <main className={`min-h-screen transition-colors duration-300 px-4 py-6 sm:p-8 font-sans ${
      isDarkMode 
        ? 'bg-[#0B111E] text-slate-100 bg-[radial-gradient(ellipse_at_top,_var(--tw-gradient-stops))] from-slate-900 via-[#0B111E] to-[#0A0E17]' 
        : 'bg-slate-50 text-slate-900'
    }`}>
      <div className="max-w-2xl mx-auto">
        
        {/* APP TOP BAR */}
        <header className="flex justify-between items-center mb-8 border-b pb-4 border-slate-800/40">
          <h1 className={`text-xl font-black tracking-tight ${isDarkMode ? 'bg-gradient-to-r from-white to-brand bg-clip-text text-transparent' : 'text-slate-900'}`}>
            LWNRA Devotionals
          </h1>
          
          <button
            onClick={() => setIsDarkMode(!isDarkMode)}
            className={`p-2 rounded-xl border transition-all duration-200 shadow-sm cursor-pointer ${
              isDarkMode 
                ? 'bg-slate-900 border-slate-800 text-brand hover:border-brand/40 shadow-[0_0_12px_rgba(2,231,220,0.05)]' 
                : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-100'
            }`}
          >
            {isDarkMode ? <Sun className="w-4 h-4 text-brand" /> : <Moon className="w-4 h-4 text-slate-700" />}
          </button>
        </header>

        {/* CONDITIONALLY RENDERED SAFEGUARD WARNING BANNER */}
        {tokenStatus === 'EXPIRED' && (
          <div className="mb-6 p-4 bg-rose-950/30 border border-rose-500/30 text-rose-300 rounded-xl text-xs font-bold tracking-wider uppercase flex items-center justify-center space-x-2 animate-pulse">
            <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0" />
            <span>System Attention: Facebook Token Expired. Sync is currently Offline.</span>
          </div>
        )}

        {/* TOP TIMELINE ACCESS CONTROLS */}
        <section className={`flex justify-between items-center mb-6 p-2 rounded-2xl border ${
          isDarkMode ? 'bg-slate-900/30 border-slate-800/60' : 'bg-slate-100/80 border-slate-200'
        }`}>
          <button
            onClick={() => setCurrentIndex((prev) => Math.min(prev + 1, devotionals.length - 1))}
            disabled={currentIndex === devotionals.length - 1}
            className={`p-2 rounded-xl border transition-all ${
              currentIndex === devotionals.length - 1
                ? 'opacity-20 cursor-not-allowed border-transparent text-slate-500'
                : isDarkMode ? 'bg-slate-900 border-slate-800 text-slate-300 hover:border-slate-700 cursor-pointer' : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50 cursor-pointer'
            }`}
          >
            <ChevronLeft className="w-4 h-4" />
          </button>

          <div className="text-center">
            <p className={`text-[10px] font-bold uppercase tracking-widest ${isDarkMode ? 'text-brand' : 'text-blue-600'}`}>
              Entry {currentIndex + 1} of {devotionals.length}
            </p>
            <h2 className={`text-xs sm:text-sm font-extrabold mt-0.5 tracking-tight ${isDarkMode ? 'text-slate-200' : 'text-slate-800'}`}>
              {formattedDate}
            </h2>
          </div>

          <button
            onClick={() => setCurrentIndex((prev) => Math.max(prev - 1, 0))}
            disabled={currentIndex === 0}
            className={`p-2 rounded-xl border transition-all ${
              currentIndex === 0
                ? 'opacity-20 cursor-not-allowed border-transparent text-slate-500'
                : isDarkMode ? 'bg-slate-900 border-slate-800 text-slate-300 hover:border-slate-700 cursor-pointer' : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50 cursor-pointer'
            }`}
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </section>

        {/* PRIMARY ACTIVE CONTENT CARD */}
        <article className={`p-5 sm:p-8 rounded-2xl border transition-all duration-300 relative overflow-hidden shadow-xl ${
          isDarkMode ? 'bg-slate-900/50 backdrop-blur-md border-slate-800/80' : 'bg-white border-slate-100'
        }`}>
          {isDarkMode && (
            <div className="absolute top-0 left-0 right-0 h-[2px] bg-gradient-to-r from-transparent via-brand/40 to-transparent"></div>
          )}

          <div className="flex justify-between items-center mb-6 pb-4 border-b border-dashed border-slate-800/40">
            <h3 className="text-xl sm:text-2xl font-black tracking-tight">{currentDev.scripture}</h3>
            <a 
              href={currentDev.permalinkUrl} 
              target="_blank" 
              rel="noopener noreferrer" 
              className={`p-2 rounded-lg border transition-colors cursor-pointer ${
                isDarkMode ? 'bg-slate-900 border-slate-800 text-slate-400 hover:text-brand' : 'bg-slate-50 border-slate-200 text-slate-500 hover:text-blue-600'
              }`}
              title="View Original Post"
            >
              <ExternalLink className="w-4 h-4" />
            </a>
          </div>

          {currentDev.verses.length > 0 && (
            <section className={`mb-6 p-4 rounded-xl border ${isDarkMode ? 'bg-[#121A2C]/60 border-slate-800/50' : 'bg-slate-50 border-slate-100'}`}>
              <div className="flex items-center space-x-2 text-slate-400 mb-3">
                <BookOpen className={`w-4 h-4 ${isDarkMode ? 'text-brand' : 'text-blue-600'}`} />
                <h4 className="text-[10px] font-bold uppercase tracking-widest">Scripture Readings</h4>
              </div>
              <div className="space-y-2">
                {currentDev.verses.map((v, idx) => (
                  <p key={idx} className={`text-sm leading-relaxed font-serif pl-3 border-l ${isDarkMode ? 'text-slate-300 border-slate-700' : 'text-slate-700 border-slate-300'}`}>
                    {v}
                  </p>
                ))}
              </div>
            </section>
          )}

          {currentDev.reflectionQuestions.length > 0 && (
            <section className="mb-6">
              <div className="flex items-center space-x-2 text-slate-400 mb-3">
                <HelpCircle className={`w-4 h-4 ${isDarkMode ? 'text-brand' : 'text-blue-600'}`} />
                <h4 className="text-[10px] font-bold uppercase tracking-widest">Reflect & Apply</h4>
              </div>
              <ul className="space-y-3 pl-1 list-none">
                {currentDev.reflectionQuestions.map((q, idx) => (
                  <li key={idx} className={`text-sm leading-relaxed relative pl-4 before:content-[''] before:absolute before:left-0 before:top-[8px] before:w-1.5 before:h-1.5 before:rounded-full ${isDarkMode ? 'text-slate-300 before:bg-brand/60' : 'text-slate-700 before:bg-blue-500'}`}>
                    {q}
                  </li>
                ))}
              </ul>
            </section>
          )}

          <section className={`mb-6 border-t border-b pb-6 pt-4 my-4 ${isDarkMode ? 'border-slate-800/60' : 'border-slate-100'}`}>
            <div className="flex items-center space-x-2 text-slate-400 mb-2">
              <BookText className={`w-4 h-4 ${isDarkMode ? 'text-brand' : 'text-blue-600'}`} />
              <h4 className="text-[10px] font-bold uppercase tracking-widest">Daily Exposition</h4>
            </div>
            <h5 className="text-base font-extrabold tracking-tight mb-4 uppercase text-transparent bg-clip-text bg-gradient-to-r from-cyan-400 to-brand">
              {currentDev.title || "Untitled Reflection"}
            </h5>
            <div className={`text-sm sm:text-base whitespace-pre-line leading-relaxed space-y-4 font-normal font-sans ${isDarkMode ? 'text-slate-300' : 'text-slate-700'}`}>
              {currentDev.content}
            </div>
          </section>

          <section className={`p-4 rounded-xl italic font-serif border relative before:content-[''] before:absolute before:left-0 before:top-4 before:bottom-4 before:w-1 ${
            isDarkMode ? 'bg-slate-900/80 border-slate-800 text-slate-300 before:bg-brand' : 'bg-amber-50/40 border-amber-100 text-slate-700 before:bg-amber-400'
          }`}>
            <div className="flex items-center space-x-2 text-slate-400 mb-2 pl-2">
              <Sparkles className={`w-3.5 h-3.5 ${isDarkMode ? 'text-brand' : 'text-amber-500'}`} />
              <h5 className="text-[10px] font-bold uppercase tracking-widest not-italic font-sans">Prayer</h5>
            </div>
            <p className="text-sm leading-relaxed pl-2">"{currentDev.prayer}"</p>
          </section>

        </article>

      </div>
    </main>
  );
}

"use client";

import React, { useEffect, useRef } from 'react';
import { SentenceTimestamp } from './AudioPlayerProvider';

interface SentenceScrollerProps {
  sentences: SentenceTimestamp[];
  currentSentenceIndex: number;
  currentTime: number;
  onSentenceClick?: (time: number) => void;
}

export default function SentenceScroller({
  sentences,
  currentSentenceIndex,
  currentTime,
  onSentenceClick,
}: SentenceScrollerProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const sentenceRefs = useRef<(HTMLButtonElement | null)[]>([]);

  useEffect(() => {
    // Scroll active sentence into center of container
    const activeRef = sentenceRefs.current[currentSentenceIndex];
    if (activeRef && containerRef.current) {
      const container = containerRef.current;
      const element = activeRef;
      
      const containerHeight = container.clientHeight;
      const elementHeight = element.clientHeight;
      const elementTop = element.offsetTop;
      
      // Calculate top scroll offset to center element
      const targetScrollTop = elementTop - containerHeight / 2 + elementHeight / 2;
      
      container.scrollTo({
        top: targetScrollTop,
        behavior: 'smooth',
      });
    }
  }, [currentSentenceIndex, sentences]);

  if (!sentences || sentences.length === 0) {
    return (
      <div className="flex-1 flex items-center justify-center text-neutral-500 font-sans text-xs italic">
        No script alignment text available for sync.
      </div>
    );
  }

  return (
    <div
      ref={containerRef}
      className="flex-1 relative overflow-y-auto px-6 scrollbar-none mask-image-fade"
      style={{
        // Custom vertical mask fade to dim out sentences near the top and bottom edges
        maskImage: 'linear-gradient(to bottom, transparent, white 25%, white 75%, transparent)',
        WebkitMaskImage: 'linear-gradient(to bottom, transparent, white 25%, white 75%, transparent)',
      }}
    >
      {/* Top Spacer to allow the first sentence to scroll to center */}
      <div className="h-[35vh]" />

      <div className="space-y-6">
        {sentences.map((sent, index) => {
          const isActive = index === currentSentenceIndex;
          const isPast = index < currentSentenceIndex;
          
          return (
            <button
              key={index}
              ref={(el) => {
                sentenceRefs.current[index] = el;
              }}
              onClick={() => onSentenceClick && onSentenceClick(sent.startTime)}
              className={`w-full text-center transition-all duration-500 ease-out select-none border-none bg-transparent block focus:outline-none cursor-pointer font-serif text-lg sm:text-xl ${
                isActive
                  ? 'text-[#c9a96e] opacity-100'
                  : isPast
                  ? 'text-neutral-500 opacity-40'
                  : 'text-neutral-400 opacity-60'
              }`}
              style={{
                lineHeight: '1.7',
              }}
            >
              {isActive && sent.words && sent.words.length > 0 ? (
                (() => {
                  const tokens = sent.text.split(/([a-zA-Z0-9'\u2019-]+)/);
                  let wordIndex = 0;
                  return tokens.map((token, tokenIdx) => {
                    const isWord = /[a-zA-Z0-9'\u2019-]/.test(token);
                    if (isWord) {
                      const wordTiming = sent.words?.[wordIndex];
                      wordIndex++;
                      if (wordTiming) {
                        const isWordActive =
                          currentTime >= wordTiming.startTime &&
                          currentTime <= wordTiming.endTime;
                        const isWordPast = currentTime > wordTiming.endTime;
                        // Reflow-free highlight: box-shadow spread pads the pill
                        // beyond the glyphs without touching the box model, and we
                        // never change font-weight — so no word ever reflows.
                        return (
                          <span
                            key={tokenIdx}
                            className={`transition-colors duration-150 rounded-[4px] ${
                              isWordActive
                                ? 'text-[#2a2520] dark:text-[#fdfbf7]'
                                : isWordPast
                                ? 'text-[#c9a96e]'
                                : 'text-[#c9a96e]/40'
                            }`}
                            style={
                              isWordActive
                                ? {
                                    backgroundColor: 'rgba(201,169,110,0.30)',
                                    boxShadow: '0 0 0 3px rgba(201,169,110,0.30)',
                                  }
                                : undefined
                            }
                          >
                            {token}
                          </span>
                        );
                      }
                      return <span key={tokenIdx}>{token}</span>;
                    }
                    return (
                      <span key={tokenIdx} className="text-[#c9a96e]/70">
                        {token}
                      </span>
                    );
                  });
                })()
              ) : (
                sent.text
              )}
            </button>
          );
        })}
      </div>

      {/* Bottom Spacer to allow the last sentence to scroll to center */}
      <div className="h-[35vh]" />
    </div>
  );
}

"use client";

import { useState, useEffect } from "react"; // 🔄 Add useEffect here

interface CronLog {
  id: string;
  status: string;
  triggeredAt: Date;
  postsSynced: number;
  errorMessage: string | null;
}

export default function ExecutionHistory({ logs }: { logs: CronLog[] }) {
  const [expandedLogId, setExpandedLogId] = useState<string | null>(null);
  
  // 🛡️ THE FIX: Guard hydration timing discrepancies
  const [isMounted, setIsMounted] = useState(false);

  useEffect(() => {
    setIsMounted(true);
  }, []);

  const toggleRow = (id: string) => {
    setExpandedLogId(expandedLogId === id ? null : id);
  };

  return (
    <div className="border border-[#2a2520] rounded-sm overflow-hidden mt-4">
      {/* Table Header */}
      <div className="grid grid-cols-[80px_1fr_auto] gap-4 px-5 py-3 bg-[#0f0e0c] border-b border-[#2a2520]">
        <span className="text-[9px] tracking-[0.2em] uppercase font-sans text-[#4a4540]">Status</span>
        <span className="text-[9px] tracking-[0.2em] uppercase font-sans text-[#4a4540]">Timestamp</span>
        <span className="text-[9px] tracking-[0.2em] uppercase font-sans text-[#4a4540] text-right">Detail</span>
      </div>

      <div className="divide-y divide-[#1e1c18] max-h-[500px] overflow-y-auto">
        {logs.length === 0 ? (
          <div className="px-5 py-10 text-center">
            <p className="text-[#3a3530] font-sans text-sm italic">No execution records found.</p>
          </div>
        ) : (
          logs.map((log) => {
            const isExpanded = expandedLogId === log.id;
            const hasError = log.status !== 'SUCCESS' && log.errorMessage;

            return (
              <div key={log.id} className="flex flex-col hover:bg-[#151310]/40 transition-colors duration-150">
                {/* Main Row */}
                <div 
                  onClick={() => hasError && toggleRow(log.id)}
                  className={`grid grid-cols-[80px_1fr_auto] gap-4 px-5 py-3.5 items-center group ${
                    hasError ? 'cursor-pointer' : ''
                  }`}
                >
                  {/* Status badge */}
                  <span className={`inline-flex items-center gap-1.5 text-[10px] tracking-wider font-sans font-medium w-fit px-2 py-0.5 rounded-sm
                    ${log.status === 'SUCCESS'
                      ? 'bg-[#7dbf8e]/10 text-[#7dbf8e] border border-[#7dbf8e]/20'
                      : 'bg-[#c46b6b]/10 text-[#c46b6b] border border-[#c46b6b]/20'}`}>
                    <span className={`w-1 h-1 rounded-full ${log.status === 'SUCCESS' ? 'bg-[#7dbf8e]' : 'bg-[#c46b6b]'}`} />
                    {log.status}
                  </span>

                  {/* Timestamp - 🛡️ WRAPPED WITH HYDRATION GUARD */}
                  <span className="text-xs font-sans text-[#5a5550] group-hover:text-[#7a7570] transition-colors">
                    {isMounted 
                      ? new Date(log.triggeredAt).toLocaleString('en-PH', {
                          month: 'short', day: 'numeric', year: 'numeric',
                          hour: '2-digit', minute: '2-digit', hour12: true
                        })
                      : "Loading timeline..."} 
                  </span>

                  {/* Detail Summary */}
                  <div className="flex items-center gap-2 text-right justify-end">
                    <span className={`text-[11px] font-sans transition-colors max-w-[200px] truncate ${
                      isExpanded ? 'text-[#8a8580]' : 'text-[#4a4540] group-hover:text-[#5a5550]'
                    }`}>
                      {log.status === 'SUCCESS'
                        ? `+${log.postsSynced} synced`
                        : log.errorMessage ?? 'Unknown error'}
                    </span>
                    
                    {hasError && (
                      <svg 
                        width="8" 
                        height="8" 
                        viewBox="0 0 8 8" 
                        fill="none" 
                        className={`opacity-40 transition-transform duration-200 ${isExpanded ? 'rotate-180 text-[#c46b6b]' : 'text-[#5a5550]'}`}
                      >
                        <path d="M1 2.5L4 5.5L7 2.5" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" strokeLinejoin="round"/>
                      </svg>
                    )}
                  </div>
                </div>

                {/* Dropdown Panel */}
                {isExpanded && hasError && (
                  <div className="bg-[#0b0a09] border-t border-b border-[#1e1c18] px-5 py-4 font-mono text-[11px] text-[#c46b6b]/90 leading-relaxed break-words whitespace-pre-wrap">
                    <div className="text-[9px] tracking-widest uppercase font-sans text-[#5a5550] mb-1.5 font-bold">
                      Complete Exception Payload:
                    </div>
                    {log.errorMessage}
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}

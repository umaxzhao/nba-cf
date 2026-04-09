import React, { useState, useEffect } from 'react';

interface SessionSummary {
  id: string;
  title: string;
  messageCount: number;
  agent: string;
  sourceIds: string[];
  updatedAt: string;
}

interface SessionSelectorProps {
  currentSessionId: string | null;
  onSelectSession: (sessionId: string) => void;
  onNewSession: () => void;
}

const agentLabels: Record<string, string> = {
  analyst: '分析师',
  hupu: '虎扑',
  creative: '创意',
  media: '媒体',
};

const SessionSelector: React.FC<SessionSelectorProps> = ({
  currentSessionId,
  onSelectSession,
  onNewSession,
}) => {
  const [sessions, setSessions] = useState<SessionSummary[]>([]);
  const [open, setOpen] = useState(false);

  const fetchSessions = async () => {
    try {
      const res = await fetch('/api/chat-sessions');
      const data = await res.json();
      setSessions(data.sessions || []);
    } catch {
      // ignore
    }
  };

  useEffect(() => {
    fetchSessions();
  }, []);

  const formatTime = (iso: string) => {
    const d = new Date(iso);
    const now = new Date();
    const diff = now.getTime() - d.getTime();
    if (diff < 60000) return '刚刚';
    if (diff < 3600000) return `${Math.floor(diff / 60000)}分钟前`;
    if (diff < 86400000) return `${Math.floor(diff / 3600000)}小时前`;
    return `${d.getMonth() + 1}/${d.getDate()}`;
  };

  return (
    <div className="relative">
      <button
        onClick={() => setOpen(!open)}
        className="flex items-center gap-1.5 px-2 py-1 rounded-lg bg-[#1A1A1A] text-[#A0A0A0] hover:text-white hover:bg-[#202020] transition-all text-[10px]"
      >
        <i className="ri-history-line text-xs"></i>
        <span>历史</span>
        {sessions.length > 0 && (
          <span className="text-[8px] bg-[#333333] px-1 rounded-full">{sessions.length}</span>
        )}
      </button>

      {open && (
        <>
          <div className="fixed inset-0 z-40" onClick={() => setOpen(false)}></div>
          <div className="absolute top-full left-0 mt-1 w-72 bg-[#1A1A1A] rounded-xl border border-white/10 shadow-2xl z-50 overflow-hidden">
            {/* Header */}
            <div className="flex items-center justify-between p-2 border-b border-white/5">
              <span className="text-[10px] text-[#666666] font-medium">对话历史</span>
              <button
                onClick={() => { onNewSession(); setOpen(false); }}
                className="text-[9px] px-2 py-0.5 rounded-lg bg-[#6680FF]/10 text-[#6680FF] hover:bg-[#6680FF]/20 transition-all"
              >
                + 新对话
              </button>
            </div>

            {/* Session List */}
            <div className="max-h-80 overflow-y-auto custom-scrollbar">
              {sessions.length === 0 ? (
                <div className="py-8 text-center text-[10px] text-[#666666]">
                  暂无历史对话
                </div>
              ) : (
                sessions.map(session => (
                  <div
                    key={session.id}
                    onClick={() => { onSelectSession(session.id); setOpen(false); }}
                    className={`px-3 py-2.5 border-b border-white/5 cursor-pointer hover:bg-[#202020] transition-colors ${
                      session.id === currentSessionId ? 'bg-[#6680FF]/5 border-l-2 border-l-[#6680FF]' : ''
                    }`}
                  >
                    <div className="flex items-center justify-between mb-1">
                      <span className="text-[11px] text-white font-medium line-clamp-1">{session.title}</span>
                      <span className="text-[8px] text-[#666666] ml-2 shrink-0">{formatTime(session.updatedAt)}</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="text-[8px] text-[#666666]">{session.messageCount} 条消息</span>
                      {session.agent && (
                        <span className="text-[7px] px-1 py-0.5 rounded-full bg-[#333333] text-[#A0A0A0]">
                          {agentLabels[session.agent] || session.agent}
                        </span>
                      )}
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </>
      )}
    </div>
  );
};

export default SessionSelector;

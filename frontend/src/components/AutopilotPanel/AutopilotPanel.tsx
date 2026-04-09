import React, { useState, useEffect, useCallback } from 'react';
import PixelWorkspace from '../PixelWorkspace';
import AgentSelector from '../AgentSelector';

interface Topic {
  id: string;
  title: string;
  description: string;
  sourceIds: string[];
  status: 'pending' | 'generating' | 'completed' | 'failed';
  agent: string;
  outputType: string;
  createdAt: string;
  result?: {
    title: string;
    content: string;
    highlights: string[];
  };
}

interface AutopilotPanelProps {
  onTopicGenerated?: (topic: Topic) => void;
}

const statusConfig: Record<string, { icon: string; color: string; label: string }> = {
  pending: { icon: 'ri-time-line', color: '#666666', label: '等待中' },
  generating: { icon: 'ri-loader-4-line', color: '#6680FF', label: '生成中' },
  completed: { icon: 'ri-check-line', color: '#10B981', label: '已完成' },
  failed: { icon: 'ri-error-warning-line', color: '#FF6B35', label: '失败' },
};

const agentConfig: Record<string, { label: string; color: string }> = {
  analyst: { label: '分析师', color: '#6680FF' },
  hupu: { label: '虎扑', color: '#FF6B35' },
  creative: { label: '创意', color: '#A78BFA' },
  media: { label: '媒体', color: '#10B981' }
};

const AutopilotPanel: React.FC<AutopilotPanelProps> = ({ onTopicGenerated }) => {
  const [topics, setTopics] = useState<Topic[]>([]);
  const [loading, setLoading] = useState(false);
  const [processing, setProcessing] = useState(false);

  const fetchTopics = useCallback(() => {
    fetch('/api/autopilot')
      .then(res => res.json())
      .then(data => setTopics(data.topics || []))
      .catch(() => {});
  }, []);

  useEffect(() => {
    fetchTopics();
    const interval = setInterval(fetchTopics, 5000); // Poll every 5s
    return () => clearInterval(interval);
  }, [fetchTopics]);

  const handleDiscover = async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/autopilot/discover');
      const data = await res.json();
      setTopics(prev => [...(data.topics || []), ...prev]);
    } catch (e) {
      console.error(e);
    }
    setLoading(false);
  };

  const handleProcessAll = async () => {
    setProcessing(true);
    try {
      const res = await fetch('/api/autopilot/process-all', { method: 'POST' });
      const data = await res.json();
      setTopics(data.topics || []);
      if (data.topics) {
        data.topics.forEach((t: Topic) => onTopicGenerated?.(t));
      }
    } catch (e) {
      console.error(e);
    }
    setProcessing(false);
  };

  const handleProcessOne = async (id: string) => {
    try {
      const res = await fetch(`/api/autopilot/process/${id}`, { method: 'POST' });
      const data = await res.json();
      if (data.topic) {
        setTopics(prev => prev.map(t => t.id === id ? data.topic : t));
        onTopicGenerated?.(data.topic);
      }
    } catch (e) {
      console.error(e);
    }
  };

  const getAgentState = (agentName: string) => {
    return topics.some(t => t.agent === agentName && t.status === 'generating') ? 'working' : 'idle';
  };

  const agentStates = [
    { type: 'analyst', state: getAgentState('analyst') },
    { type: 'hupu', state: getAgentState('hupu') },
    { type: 'creative', state: getAgentState('creative') },
    { type: 'media', state: getAgentState('media') }
  ];

  return (
    <div className="flex flex-col h-full relative overflow-hidden">
      {/* Background Pixel Workspace */}
      <PixelWorkspace agentStates={agentStates} />

      {/* Foreground Content */}
      <div className="relative z-20 flex flex-col h-full bg-[#141414]/60 backdrop-blur-sm">
        {/* Header */}
        <div className="p-4 border-b border-white/5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-xs font-semibold text-white flex items-center gap-2">
              <i className="ri-robot-2-line text-[#6680FF]"></i>
              自动化编辑部
            </h2>
            <span className="text-[10px] text-[#666666]">{topics.length} 个选题</span>
          </div>

          <div className="bg-black/20 p-2 rounded-2xl border border-white/5">
            <div className="text-[9px] text-[#666666] mb-2 px-1 flex items-center gap-1.5">
              <span className="w-1 h-1 rounded-full bg-[#6680FF] animate-pulse"></span>
              活跃中的 AI 编辑成员
            </div>
            <AgentSelector agentStates={agentStates} readonly />
          </div>

          <div className="flex gap-2">
            <button
              onClick={handleDiscover}
              disabled={loading}
              className="flex-1 py-1.5 px-3 bg-[#6680FF]/10 rounded-xl text-[11px] text-[#6680FF] border border-[#6680FF]/20 hover:bg-[#6680FF]/20 transition-all disabled:opacity-50"
            >
              {loading ? '发现中...' : '发现选题'}
            </button>
            <button
              onClick={handleProcessAll}
              disabled={processing || topics.filter(t => t.status === 'pending').length === 0}
              className="flex-1 py-1.5 px-3 bg-white rounded-xl text-[11px] text-[#0A0A0A] hover:bg-[#E8E8E8] transition-all disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {processing ? '生成中...' : '一键生成'}
            </button>
          </div>
        </div>

        {/* Topic List */}
        <div className="flex-1 overflow-y-auto p-3 space-y-2 custom-scrollbar">
          {topics.length === 0 ? (
            <div className="text-center py-8">
              <i className="ri-robot-line text-3xl text-[#333333] mb-3"></i>
              <p className="text-[11px] text-[#666666]">点击"发现选题"自动获取热点话题</p>
            </div>
          ) : (
            topics.map(topic => {
              const status = statusConfig[topic.status];
              const agentInfo = agentConfig[topic.agent] || { label: topic.agent, color: '#666666' };

              return (
                <div
                  key={topic.id}
                  className="p-3 rounded-xl bg-[#1A1A1A]/80 backdrop-blur-md hover:bg-[#202020] transition-colors shadow-lg border border-white/5"
                >
                  <div className="flex items-center justify-between mb-2">
                    <div className="flex items-center gap-2">
                      <span
                        className="text-[9px] px-2 py-0.5 rounded-full font-medium"
                        style={{ backgroundColor: `${agentInfo.color}20`, color: agentInfo.color }}
                      >
                        {agentInfo.label}
                      </span>
                      <span className="text-[9px] px-2 py-0.5 rounded-full bg-[#333333] text-[#A0A0A0]">
                        {topic.outputType}
                      </span>
                    </div>
                    <div className="flex items-center gap-1">
                      {topic.status === 'generating' && (
                        <i className={`${status.icon} animate-spin text-xs`} style={{ color: status.color }}></i>
                      )}
                      {topic.status !== 'generating' && (
                        <i className={status.icon} style={{ color: status.color, fontSize: '12px' }}></i>
                      )}
                      <span className="text-[9px]" style={{ color: status.color }}>{status.label}</span>
                    </div>
                  </div>

                  <h3 className="text-[11px] text-white font-medium mb-1">{topic.title}</h3>
                  <p className="text-[10px] text-[#666666] line-clamp-2">{topic.description}</p>

                  {topic.status === 'pending' && (
                    <button
                      onClick={() => handleProcessOne(topic.id)}
                      className="mt-2 w-full py-1.5 bg-[#6680FF]/10 rounded-lg text-[10px] text-[#6680FF] hover:bg-[#6680FF]/20 transition-all"
                    >
                      生成
                    </button>
                  )}

                  {topic.result && topic.status === 'completed' && (
                    <div className="mt-2 p-2 bg-[#141414] rounded-lg">
                      <div className="text-[10px] text-[#10B981] mb-1">
                        <i className="ri-check-line"></i> {topic.result.title}
                      </div>
                      {topic.result.highlights.length > 0 && (
                        <div className="text-[9px] text-[#666666] line-clamp-2">
                          {topic.result.highlights.slice(0, 2).join(' · ')}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
};

export default AutopilotPanel;

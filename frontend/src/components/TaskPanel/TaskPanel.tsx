import React from 'react';
import { Topic } from '../../types';

interface TaskPanelProps {
  topics: Topic[];
  loading: boolean;
  processing: boolean;
  onDiscover: () => void;
  onProcessAll: () => void;
  onProcessOne: (id: string) => void;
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

const TaskPanel: React.FC<TaskPanelProps> = ({ 
  topics, 
  loading, 
  processing, 
  onDiscover, 
  onProcessAll, 
  onProcessOne 
}) => {
  return (
    <aside className="w-[320px] flex flex-col bg-[#141414] rounded-2xl overflow-hidden shrink-0 border border-white/10">
      <div className="p-4 border-b border-white/5 flex items-center justify-between">
        <h2 className="text-xs font-semibold text-white flex items-center gap-2">
          <i className="ri-list-check-2 text-[#6680FF]"></i>
          任务队列
        </h2>
        <span className="text-[10px] text-[#666666]">{topics.length} 个任务</span>
      </div>

      <div className="p-3 border-b border-white/5 bg-black/20 space-y-2">
        <div className="flex gap-2">
          <button
            onClick={onDiscover}
            disabled={loading}
            className="flex-1 py-1.5 px-3 bg-[#6680FF]/10 rounded-xl text-[10px] text-[#6680FF] border border-[#6680FF]/20 hover:bg-[#6680FF]/20 transition-all disabled:opacity-50"
          >
            {loading ? '发现中...' : '发现选题'}
          </button>
          <button
            onClick={onProcessAll}
            disabled={processing || topics.filter(t => t.status === 'pending').length === 0}
            className="flex-1 py-1.5 px-3 bg-white rounded-xl text-[10px] text-[#0A0A0A] hover:bg-[#E8E8E8] transition-all disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {processing ? '生成中...' : '一键生成'}
          </button>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto p-3 space-y-2 custom-scrollbar">
        {topics.length === 0 ? (
          <div className="text-center py-12">
            <i className="ri-clipboard-line text-3xl text-[#333333] mb-3"></i>
            <p className="text-[11px] text-[#666666]">暂无任务，请点击“发现选题”</p>
          </div>
        ) : (
          topics.map(topic => {
            const status = statusConfig[topic.status];
            const agentInfo = agentConfig[topic.agent] || { label: topic.agent, color: '#666666' };

            return (
              <div
                key={topic.id}
                className="p-3 rounded-xl bg-[#1A1A1A] hover:bg-[#202020] transition-colors border border-white/5"
              >
                <div className="flex items-center justify-between mb-2">
                  <div className="flex items-center gap-2">
                    <span
                      className="text-[8px] px-1.5 py-0.5 rounded-full font-medium"
                      style={{ backgroundColor: `${agentInfo.color}20`, color: agentInfo.color }}
                    >
                      {agentInfo.label}
                    </span>
                    <span className="text-[8px] px-1.5 py-0.5 rounded-full bg-[#333333] text-[#A0A0A0]">
                      {topic.outputType}
                    </span>
                  </div>
                  <div className="flex items-center gap-1">
                    {topic.status === 'generating' && (
                      <i className={`${status.icon} animate-spin text-[10px]`} style={{ color: status.color }}></i>
                    )}
                    <span className="text-[8px]" style={{ color: status.color }}>{status.label}</span>
                  </div>
                </div>

                <h3 className="text-[11px] text-white font-medium mb-1 line-clamp-1">{topic.title}</h3>
                
                {topic.status === 'pending' && (
                  <button
                    onClick={() => onProcessOne(topic.id)}
                    className="mt-2 w-full py-1 bg-[#6680FF]/10 rounded-lg text-[9px] text-[#6680FF] hover:bg-[#6680FF]/20 transition-all border border-[#6680FF]/10"
                  >
                    开始处理
                  </button>
                )}

                {topic.result && topic.status === 'completed' && (
                  <div className="mt-2 p-1.5 bg-black/40 rounded-lg border border-white/5">
                    <div className="text-[9px] text-[#10B981] flex items-center gap-1">
                      <i className="ri-article-line"></i> 生成结果已就绪
                    </div>
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>
    </aside>
  );
};

export default TaskPanel;

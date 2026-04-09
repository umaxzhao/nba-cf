import React, { useState } from 'react';
import { Topic } from '../../types';

interface TaskPanelProps {
  topics: Topic[];
  loading: boolean;
  processing: boolean;
  onDiscover: () => void;
  onProcessAll: () => void;
  onProcessOne: (id: string) => void;
  onQueueTopic: (topic: { title: string; sourceIds: string[]; agent: string; outputType: string }) => void;
  onPublish?: (topicId: string) => void;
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
  onProcessOne,
  onQueueTopic,
  onPublish
}) => {
  const [showQueueForm, setShowQueueForm] = useState(false);
  const [queueTitle, setQueueTitle] = useState('');
  const [queueOutputType, setQueueOutputType] = useState<'article' | 'poster'>('article');
  const [queueAgent, setQueueAgent] = useState<'analyst' | 'hupu' | 'creative'>('analyst');
  return (
    <aside className="w-[320px] flex flex-col bg-[#141414] rounded-2xl overflow-hidden shrink-0 border border-white/10">
      <div className="p-4 border-b border-white/5 flex items-center justify-between">
        <h2 className="text-xs font-semibold text-white flex items-center gap-2 uppercase tracking-wider">
          <i className="ri-list-check-2 text-[#6680FF]"></i>
          Task Queue
        </h2>
        <span className="text-[10px] text-[#444] font-medium tracking-tight uppercase">{topics.length} Tasks</span>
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
        <button
          onClick={() => setShowQueueForm(!showQueueForm)}
          className="w-full py-1.5 px-3 rounded-xl text-[10px] text-[#A0A0A0] border border-white/10 hover:bg-[#1A1A1A] transition-all"
        >
          {showQueueForm ? '取消手动' : '+ 手动添加任务'}
        </button>
      </div>

      {showQueueForm && (
        <div className="p-3 border-b border-white/5 bg-[#141414] space-y-2">
          <input
            type="text"
            placeholder="任务标题"
            value={queueTitle}
            onChange={e => setQueueTitle(e.target.value)}
            className="w-full bg-[#1A1A1A] rounded-xl px-3 py-2 text-[11px] text-white outline-none placeholder:text-[#666666] border border-white/5"
          />
          <div className="text-[9px] text-[#666666]">输出类型</div>
          <div className="grid grid-cols-2 gap-1.5">
            {[
              { id: 'article' as const, label: '文章', icon: 'ri-article-line' },
              { id: 'poster' as const, label: '海报', icon: 'ri-image-line' },
            ].map(t => (
              <button
                key={t.id}
                onClick={() => setQueueOutputType(t.id)}
                className={`py-1.5 px-2 rounded-lg text-[10px] font-medium flex items-center gap-1.5 justify-center transition-all ${
                  queueOutputType === t.id
                    ? 'bg-white text-[#0A0A0A]'
                    : 'bg-[#1A1A1A] text-[#A0A0A0] hover:text-white'
                }`}
              >
                <i className={`${t.icon} text-xs`}></i>
                {t.label}
              </button>
            ))}
          </div>
          <div className="text-[9px] text-[#666666]">Agent 角色</div>
          <div className="grid grid-cols-3 gap-1.5">
            {[
              { id: 'analyst' as const, label: '分析师', color: '#6680FF' },
              { id: 'hupu' as const, label: '虎扑', color: '#FF6B35' },
              { id: 'creative' as const, label: '创意', color: '#A78BFA' },
            ].map(a => (
              <button
                key={a.id}
                onClick={() => setQueueAgent(a.id)}
                className={`py-1.5 px-2 rounded-lg text-[10px] font-medium transition-all ${
                  queueAgent === a.id
                    ? 'bg-white text-[#0A0A0A]'
                    : 'bg-[#1A1A1A] text-[#A0A0A0] hover:text-white'
                }`}
              >
                {a.label}
              </button>
            ))}
          </div>
          <button
            onClick={() => {
              if (!queueTitle.trim()) return;
              onQueueTopic({
                title: queueTitle,
                sourceIds: [],
                agent: queueAgent,
                outputType: queueOutputType,
              });
              setQueueTitle('');
              setShowQueueForm(false);
            }}
            className="w-full py-2 bg-[#6680FF] rounded-xl text-[10px] text-white font-medium hover:bg-[#5570EE] transition-all"
          >
            加入队列
          </button>
        </div>
      )}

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
                    {topic.result.posterDataUrl ? (
                      <div>
                        <div className="text-[9px] text-[#FF6B35] flex items-center gap-1 mb-1">
                          <i className="ri-image-line"></i> 海报已生成
                        </div>
                        <img
                          src={topic.result.posterDataUrl}
                          alt="海报预览"
                          className="w-full rounded-lg max-h-24 object-cover"
                        />
                      </div>
                    ) : (
                      <div className="text-[9px] text-[#10B981] flex items-center gap-1">
                        <i className="ri-article-line"></i> 文章已生成
                      </div>
                    )}
                  </div>
                )}

                {topic.status === 'completed' && !topic.publishedAt && onPublish && (
                  <button
                    onClick={() => onPublish(topic.id)}
                    className="mt-2 w-full py-1.5 bg-[#10B981] rounded-lg text-[9px] text-white font-medium hover:bg-[#0D9668] transition-all flex items-center justify-center gap-1"
                  >
                    <i className="ri-upload-cloud-2-line text-xs"></i>
                    一键发布
                  </button>
                )}

                {topic.publishedAt && (
                  <div className="mt-2 text-[9px] text-[#10B981] flex items-center gap-1">
                    <i className="ri-check-double-line"></i> 已发布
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

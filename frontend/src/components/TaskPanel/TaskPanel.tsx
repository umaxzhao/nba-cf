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
  const [queueOutputType, setQueueOutputType] = useState<'article' | 'poster' | 'video' | 'podcast'>('article');
  const [queueAgent, setQueueAgent] = useState<'analyst' | 'hupu' | 'creative' | 'media'>('analyst');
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
          <div className="grid grid-cols-4 gap-1.5">
            {[
              { id: 'article' as const, label: '文章', icon: 'ri-article-line' },
              { id: 'poster' as const, label: '海报', icon: 'ri-image-line' },
              { id: 'video' as const, label: '视频', icon: 'ri-video-line' },
              { id: 'podcast' as const, label: '播客', icon: 'ri-mic-line' },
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
          <div className="grid grid-cols-4 gap-1.5">
            {[
              { id: 'analyst' as const, label: '分析师', color: '#6680FF' },
              { id: 'hupu' as const, label: '虎扑', color: '#FF6B35' },
              { id: 'creative' as const, label: '创意', color: '#A78BFA' },
              { id: 'media' as const, label: '媒体', color: '#10B981' },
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
                  <div className="mt-3 overflow-hidden rounded-xl bg-black/40 border border-white/5 group/content">
                    {(topic.outputType === 'image' || topic.outputType === 'poster') && topic.result.imageDataUrl ? (
                      <div className="relative">
                        <img
                          src={topic.result.imageDataUrl}
                          alt="Image"
                          className="w-full h-auto object-cover max-h-48"
                        />
                        <div className="absolute top-2 right-2 opacity-0 group-hover/content:opacity-100 transition-opacity">
                          {!topic.publishedAt && onPublish && (
                            <button
                              onClick={() => onPublish(topic.id)}
                              className="w-8 h-8 rounded-full bg-white text-black flex items-center justify-center hover:bg-[#E8E8E8] shadow-lg active:scale-90 transition-all"
                              title="一键发布"
                            >
                              <i className="ri-send-plane-fill text-sm"></i>
                            </button>
                          )}
                        </div>
                      </div>
                    ) : topic.outputType === 'article' ? (
                      <div className="relative">
                        <div className="aspect-video bg-[#1A1A1A] flex items-center justify-center overflow-hidden">
                          {(topic.result as any)?.coverUrl ? (
                            <img src={(topic.result as any).coverUrl} className="w-full h-full object-cover" alt="Article Cover" />
                          ) : (
                            <i className="ri-article-line text-4xl text-white/5"></i>
                          )}
                          <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-transparent p-3 flex flex-col justify-end">
                            <h4 className="text-[11px] font-bold text-white line-clamp-2 leading-tight">
                              {topic.title}
                            </h4>
                          </div>
                        </div>
                        <div className="absolute top-2 right-2 opacity-0 group-hover/content:opacity-100 transition-opacity">
                          {!topic.publishedAt && onPublish && (
                            <button
                              onClick={() => onPublish(topic.id)}
                              className="w-8 h-8 rounded-full bg-white text-black flex items-center justify-center hover:bg-[#E8E8E8] shadow-lg active:scale-90 transition-all"
                            >
                              <i className="ri-send-plane-fill text-sm"></i>
                            </button>
                          )}
                        </div>
                      </div>
                    ) : topic.outputType === 'podcast' ? (
                      <div className="flex p-2 items-center gap-3">
                        <div className="w-14 h-14 rounded-lg bg-[#222] shrink-0 overflow-hidden relative group/play">
                          {(topic.result as any)?.coverUrl ? (
                            <img src={(topic.result as any).coverUrl} className="w-full h-full object-cover" alt="Podcast Cover" />
                          ) : (
                            <div className="w-full h-full flex items-center justify-center bg-[#222]">
                              <i className="ri-mic-line text-white/20"></i>
                            </div>
                          )}
                          <div className="absolute inset-0 flex items-center justify-center bg-black/40 group-hover/play:bg-black/60 transition-all cursor-pointer">
                            <i className="ri-play-mini-fill text-white text-xl"></i>
                          </div>
                        </div>
                        <div className="min-w-0 flex-1">
                          <h4 className="text-[10px] font-bold text-white line-clamp-1 truncate">{topic.title}</h4>
                          <p className="text-[8px] text-[#666] mt-0.5">Ready to stream</p>
                        </div>
                        {!topic.publishedAt && onPublish && (
                          <button
                            onClick={() => onPublish(topic.id)}
                            className="w-7 h-7 rounded-lg bg-white/5 text-white/40 flex items-center justify-center hover:bg-white/10 hover:text-white transition-all active:scale-90"
                          >
                            <i className="ri-send-plane-line text-sm"></i>
                          </button>
                        )}
                      </div>
                    ) : (
                      <div className="p-3">
                        <h4 className="text-[11px] font-bold text-white">{topic.title}</h4>
                        <div className="mt-2 text-[9px] text-[#A0A0A0]">{(topic.result as any)?.summary || 'Generation complete'}</div>
                      </div>
                    )}
                  </div>
                )}

                {topic.publishedAt && (
                  <div className="mt-2 px-1 text-[8px] text-[#10B981] flex items-center gap-1 font-medium tracking-tight uppercase">
                    <i className="ri-check-double-line"></i> Published Successfully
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

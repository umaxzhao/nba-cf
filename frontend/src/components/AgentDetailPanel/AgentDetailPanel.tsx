import React, { useState, useEffect, useRef } from 'react';
import PixelAvatar from '../PixelAvatar';
import { AGENTS } from '../../constants/agents';

interface AgentDetailPanelProps {
  agentId: string;
  onClose: () => void;
  onQueueTopic?: (topic: { title: string; sourceIds: string[]; agent: string; outputType: string }) => Promise<void>;
}

const SKILL_MARKET = [
  { id: 'web-search', name: '全网搜索', desc: '获取最新 NBA 资讯和深度背景', icon: 'ri-search-line' },
  { id: 'data-viz', name: '数据可视化', desc: '生成专业统计图表与雷达图', icon: 'ri-bar-chart-line' },
  { id: 'social-trend', name: '社交趋势分析', desc: '监测社交媒体热门话题与情绪', icon: 'ri-pulse-line' },
  { id: 'image-gen', name: '创意配图', desc: '自动为文章生成高质量视觉内容', icon: 'ri-image-line' },
  { id: 'video-edit', name: '自动化剪辑', desc: '智能捕捉精彩镜头生成特写集锦', icon: 'ri-movie-line' },
];

const AgentDetailPanel: React.FC<AgentDetailPanelProps> = ({ agentId, onClose, onQueueTopic }) => {
  const [activeTab, setActiveTab] = useState<'workspace' | 'skills' | 'identity'>('workspace');
  const [config, setConfig] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [chatInput, setChatInput] = useState('');
  const [chatHistory, setChatHistory] = useState<{role: 'user' | 'agent', content: string}[]>([
    { role: 'agent', content: '您好。我是您的 AI 助理，已准备好协助您处理内容任务。您可以直接下达指令。' }
  ]);
  const [saveFeedback, setSaveFeedback] = useState<'idle' | 'saving' | 'saved'>('idle');
  const chatEndRef = useRef<HTMLDivElement>(null);

  const agentMeta = Object.values(AGENTS).find(a =>
    (a.id === 'analyst' && agentId === 'crawler') ||
    (a.id === 'hupu' && agentId === 'podcastScripter') ||
    (a.id === 'creative' && agentId === 'posterDesigner') ||
    (a.id === 'media' && agentId === 'editor')
  );

  // Auto-scroll chat to bottom when new messages arrive
  useEffect(() => {
    if (activeTab === 'workspace') {
      chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [chatHistory, activeTab]);

  useEffect(() => {
    const fetchConfig = async () => {
      setLoading(true);
      try {
        const res = await fetch(`/api/agents/memory/${agentId}`);
        const data = await res.json();
        if (data.soul) setConfig(data.soul);
      } catch { /* ignore */ }
      setLoading(false);
    };
    fetchConfig();
  }, [agentId]);

  const handleSendMessage = (e: React.FormEvent) => {
    e.preventDefault();
    if (!chatInput.trim()) return;

    setChatHistory(prev => [...prev, { role: 'user', content: chatInput }]);
    const input = chatInput;
    setChatInput('');

    setTimeout(async () => {
      const isTask = input.includes('分析') || input.includes('写');
      
      if (isTask && onQueueTopic) {
        let outputType = 'article';
        if (input.includes('海报')) outputType = 'poster';
        if (input.includes('视频')) outputType = 'video';
        if (input.includes('播客')) outputType = 'podcast';

        await onQueueTopic({
          title: input,
          sourceIds: [],
          agent: agentMeta?.name || 'analyst',
          outputType
        });

        setChatHistory(prev => [...prev, { 
          role: 'agent', 
          content: `指令已确认。任务 "${input}" 已提交至队列。您可以在任务面板跟踪实时进度。` 
        }]);
      } else {
        setChatHistory(prev => [...prev, { 
          role: 'agent', 
          content: '指令已接收。如有特定的内容创作需求（如分析或撰写），请直接说明，我将立即为您安排自动化任务。' 
        }]);
      }
    }, 1000);
  };

  const handleSaveIdentity = async () => {
    setSaveFeedback('saving');
    try {
      await fetch(`/api/agents/memory/${agentId}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(config),
      });
      setSaveFeedback('saved');
      setTimeout(() => setSaveFeedback('idle'), 2000);
    } catch {
      setSaveFeedback('idle');
    }
  };

  const handleInstallSkill = async (skillName: string) => {
    const newSkills = [...(config?.skills || []), skillName];
    const updatedConfig = { ...config, skills: newSkills };
    setConfig(updatedConfig);
    try {
      await fetch(`/api/agents/memory/${agentId}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(updatedConfig),
      });
    } catch { /* ignore */ }
  };

  const handleRemoveSkill = async (skillName: string) => {
    const newSkills = config.skills.filter((s: string) => s !== skillName);
    const updatedConfig = { ...config, skills: newSkills };
    setConfig(updatedConfig);
    try {
      await fetch(`/api/agents/memory/${agentId}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(updatedConfig),
      });
    } catch { /* ignore */ }
  };

  if (loading) return (
    <div className="flex-1 flex items-center justify-center">
      <div className="text-[10px] text-[#444] tracking-widest uppercase">Initializing...</div>
    </div>
  );

  return (
    <div className="flex-1 flex flex-col bg-[#141414] animate-slide-up">
      {/* Header */}
      <div className="h-14 flex items-center justify-between px-4 border-b border-white/5">
        <button
          onClick={onClose}
          className="flex items-center gap-2 text-[#666] hover:text-[#A0A0A0] transition-colors text-xs"
        >
          <i className="ri-arrow-left-line text-base"></i>
          返回
        </button>
        <div className="flex items-center gap-2">
          <span className="w-1.5 h-1.5 rounded-full bg-green-500 shadow-[0_0_8px_rgba(34,197,94,0.4)]" />
          <span className="text-[10px] font-medium text-white/40 uppercase tracking-tight">Active</span>
        </div>
      </div>

      {/* Profile Header */}
      <div className="p-6 pb-4 border-b border-white/5 bg-gradient-to-b from-white/[0.02] to-transparent">
        <div className="flex items-center gap-4">
          <div className="relative shrink-0">
            <PixelAvatar agentType={agentMeta?.id as any || 'analyst'} state="idle" size={56} />
          </div>
          <div className="min-w-0">
            <h2 className="text-base font-semibold text-white truncate">{agentMeta?.nameCn || agentId}</h2>
            <p className="text-[10px] text-[#666] mt-0.5 uppercase tracking-wider font-medium">
              {agentMeta?.id} Processor
            </p>
          </div>
        </div>
        
        {/* Compact Tab Switcher */}
        <div className="flex bg-black/40 rounded-xl p-1 mt-6 border border-white/5">
          {[
            { id: 'workspace', icon: 'ri-command-line', label: '任务' },
            { id: 'skills', icon: 'ri-plug-2-line', label: '技能' },
            { id: 'identity', icon: 'ri-mind-map', label: '配置' },
          ].map(tab => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id as any)}
              className={`flex-1 flex items-center justify-center gap-1.5 py-1.5 rounded-lg text-[11px] font-medium transition-all ${
                activeTab === tab.id 
                  ? 'bg-[#222] text-white shadow-sm' 
                  : 'text-[#666] hover:text-white/60'
              }`}
            >
              <i className={`${tab.icon} ${activeTab === tab.id ? 'text-[#6680FF]' : ''}`}></i>
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* Content Area */}
      <div className="flex-1 overflow-y-auto custom-scrollbar">
        {activeTab === 'workspace' && (
          <div className="p-5 space-y-4 pb-2">
            {chatHistory.map((msg, i) => (
              <div key={i} className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'} animate-fade-in`}>
                <div className={`max-w-[90%] p-3.5 rounded-2xl text-[12px] leading-relaxed ${
                  msg.role === 'user'
                    ? 'bg-[#6680FF] text-white font-medium'
                    : 'bg-[#1A1A1A] text-white/80 border border-white/5'
                }`}>
                  {msg.content}
                </div>
              </div>
            ))}
            <div ref={chatEndRef} />
          </div>
        )}

        {activeTab === 'skills' && (
          <div className="p-5 space-y-6">
            <div>
              <div className="text-[10px] font-semibold text-[#444] uppercase tracking-widest mb-3">已安装技能</div>
              <div className="space-y-2">
                {config?.skills?.length > 0 ? (
                  config.skills.map((skill: string) => (
                    <div key={skill} className="p-3 rounded-xl bg-[#1A1A1A] border border-white/5 flex items-center justify-between group h-12">
                      <div className="flex items-center gap-3">
                        <i className="ri-checkbox-circle-fill text-[#6680FF] text-sm"></i>
                        <span className="text-[12px] text-white/80 font-medium">{skill}</span>
                      </div>
                      <button 
                        onClick={() => handleRemoveSkill(skill)}
                        className="text-[#444] hover:text-red-400 opacity-0 group-hover:opacity-100 transition-all"
                      >
                        <i className="ri-delete-bin-line"></i>
                      </button>
                    </div>
                  ))
                ) : (
                  <div className="text-center py-4 border border-dashed border-white/5 rounded-xl text-[10px] text-[#444]">
                    暂无已安装技能
                  </div>
                )}
              </div>
            </div>

            <div>
              <div className="text-[10px] font-semibold text-[#444] uppercase tracking-widest mb-3">能力扩展</div>
              <div className="space-y-2">
                {SKILL_MARKET.map(skill => {
                  const isInstalled = config?.skills?.includes(skill.name);
                  return (
                    <div key={skill.id} className="p-4 rounded-2xl bg-[#1A1A1A] border border-white/5 hover:border-white/10 transition-all">
                      <div className="flex justify-between items-start mb-2">
                        <div className="flex items-center gap-2">
                          <i className={`${skill.icon} text-[#6680FF]`}></i>
                          <h4 className="text-[12px] font-semibold text-white">{skill.name}</h4>
                        </div>
                        {!isInstalled && (
                          <button 
                            onClick={() => handleInstallSkill(skill.name)}
                            className="text-[10px] text-[#6680FF] font-semibold hover:underline"
                          >
                            安装
                          </button>
                        )}
                      </div>
                      <p className="text-[11px] text-[#666] leading-snug">{skill.desc}</p>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {activeTab === 'identity' && (
          <div className="p-5 space-y-6">
            <div className="space-y-4">
              <div>
                <label className="text-[10px] font-semibold text-[#444] uppercase tracking-widest mb-2 block">身份描述 (Identity)</label>
                <textarea
                  rows={4}
                  value={config?.behaviorRules}
                  onChange={e => setConfig({ ...config, behaviorRules: e.target.value })}
                  className="w-full bg-[#1A1A1A] border border-white/5 rounded-xl p-3 text-[12px] text-white/80 outline-none focus:border-[#6680FF]/30 transition-all resize-none font-sans"
                  placeholder="定义角色的核心性格与行为模型..."
                />
              </div>
              <div>
                <label className="text-[10px] font-semibold text-[#444] uppercase tracking-widest mb-2 block">核心指令 (Directives)</label>
                <textarea
                  rows={6}
                  value={config?.customPrompt}
                  onChange={e => setConfig({ ...config, customPrompt: e.target.value })}
                  className="w-full bg-[#1A1A1A] border border-white/5 rounded-xl p-3 text-[12px] text-white/80 outline-none focus:border-[#6680FF]/30 transition-all resize-none font-mono"
                  placeholder="注入底层 Prompt 指令集..."
                />
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Fixed Footer */}
      <div className="p-4 border-t border-white/5 bg-black/20">
        {activeTab === 'workspace' ? (
          <form onSubmit={handleSendMessage} className="relative">
            <input
              type="text"
              value={chatInput}
              onChange={e => setChatInput(e.target.value)}
              placeholder="发送指令..."
              className="w-full bg-[#1A1A1A] border border-white/10 rounded-xl px-4 py-3 pr-10 text-[12px] text-white outline-none focus:border-[#6680FF]/50 transition-all"
            />
            <button 
              type="submit"
              className="absolute right-2 top-1/2 -translate-y-1/2 w-7 h-7 flex items-center justify-center text-[#6680FF] hover:text-[#7A93FF] transition-all"
            >
              <i className="ri-send-plane-2-fill text-lg"></i>
            </button>
          </form>
        ) : activeTab === 'identity' ? (
          <button
            onClick={handleSaveIdentity}
            disabled={saveFeedback === 'saving'}
            className={`w-full py-3 rounded-xl font-semibold text-[12px] transition-all flex items-center justify-center gap-2 ${
              saveFeedback === 'saved'
                ? 'bg-[#10B981] text-white'
                : 'bg-white text-black hover:bg-[#E8E8E8] disabled:opacity-60'
            }`}
          >
            {saveFeedback === 'saving' && <i className="ri-loader-4-line animate-spin" />}
            {saveFeedback === 'saved' && <i className="ri-check-line" />}
            {saveFeedback === 'idle' ? '保存配置变更' : saveFeedback === 'saving' ? '保存中...' : '已保存'}
          </button>
        ) : (
          <div className="text-center text-[10px] text-[#444] py-1 font-medium tracking-tighter">
            AGENT CAPABILITIES PERSISTED TO MEMORY
          </div>
        )}
      </div>
    </div>
  );
};

export default AgentDetailPanel;

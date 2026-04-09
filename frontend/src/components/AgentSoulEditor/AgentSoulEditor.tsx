import React, { useState, useEffect, useCallback } from 'react';
import PixelAvatar from '../PixelAvatar';

interface SoulConfig {
  taskScope: string[];
  skills: string[];
  behaviorRules: string;
  customPrompt: string;
  enabled: boolean;
  intervalMs: number;
}

const TASK_OPTIONS = [
  { value: 'article', label: '文章' },
  { value: 'poster', label: '海报' },
  { value: 'podcast', label: '播客' },
  { value: 'video', label: '视频' },
];

const SKILL_PRESETS = ['数据分析', '虎扑文风', '小红书文案', '短视频脚本', '深度报道', '战术解读', '数据可视化', '爆款标题', '口语播报'];

const AGENT_META: Record<string, { agentType: 'analyst' | 'hupu' | 'creative' | 'media'; nameCn: string; color: string; desc: string }> = {
  crawler: { agentType: 'analyst', nameCn: '爬虫', color: '#6680FF', desc: '自动发现新闻热点，创建内容选题' },
  editor: { agentType: 'media', nameCn: '编辑', color: '#10B981', desc: '基于选题自动撰写深度文章' },
  posterDesigner: { agentType: 'creative', nameCn: '设计狮', color: '#A78BFA', desc: '自动生成社交媒体海报' },
  podcastScripter: { agentType: 'hupu', nameCn: '播客', color: '#FF6B35', desc: '自动生成播客/视频脚本' },
};

interface AgentSoulEditorProps {
  agentId: string;
  onClose: () => void;
  onSave?: () => void;
}

const AgentSoulEditor: React.FC<AgentSoulEditorProps> = ({ agentId, onClose, onSave }) => {
  const meta = AGENT_META[agentId];
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [config, setConfig] = useState<SoulConfig>({
    taskScope: [],
    skills: [],
    behaviorRules: '',
    customPrompt: '',
    enabled: true,
    intervalMs: 0,
  });
  const [newSkill, setNewSkill] = useState('');

  const fetchConfig = useCallback(async () => {
    try {
      const res = await fetch(`/api/agents/memory/${agentId}`);
      const data = await res.json();
      if (data.soul) setConfig(data.soul);
    } catch { /* use defaults */ }
    setLoading(false);
  }, [agentId]);

  useEffect(() => { fetchConfig(); }, [fetchConfig]);

  const handleSave = async () => {
    setSaving(true);
    try {
      await fetch(`/api/agents/memory/${agentId}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(config),
      });
      onSave?.();
      onClose();
    } catch { /* ignore */ }
    setSaving(false);
  };

  const toggleTask = (value: string) => {
    setConfig(prev => ({
      ...prev,
      taskScope: prev.taskScope.includes(value)
        ? prev.taskScope.filter(t => t !== value)
        : [...prev.taskScope, value],
    }));
  };

  const addSkill = (skill: string) => {
    if (skill && !config.skills.includes(skill)) {
      setConfig(prev => ({ ...prev, skills: [...prev.skills, skill] }));
      setNewSkill('');
    }
  };

  const removeSkill = (skill: string) => {
    setConfig(prev => ({ ...prev, skills: prev.skills.filter(s => s !== skill) }));
  };

  const intervalLabel = config.intervalMs > 0
    ? `${config.intervalMs / 60000} 分钟`
    : agentId === 'crawler' ? '5 分钟' : agentId === 'editor' ? '1 分钟' : '2 分钟';

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center" onClick={onClose}>
      {/* Backdrop */}
      <div className="absolute inset-0 bg-black/50 backdrop-blur-sm" />

      {/* Panel */}
      <div
        className="relative w-[480px] max-h-[85vh] bg-[#141414] border border-white/10 rounded-2xl shadow-2xl overflow-hidden animate-slide-up"
        onClick={e => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center gap-3 p-4 border-b border-white/5">
          {meta && <PixelAvatar agentType={meta.agentType} state="idle" size={36} />}
          <div className="flex-1">
            <h3 className="text-sm font-semibold text-white">{meta?.nameCn ?? agentId} — Soul 配置</h3>
            <p className="text-[10px] text-[#666666]">{meta?.desc}</p>
          </div>
          <button onClick={onClose} className="w-7 h-7 rounded-full bg-white/5 flex items-center justify-center text-[#666666] hover:text-white transition-colors">
            <i className="ri-close-line text-sm"></i>
          </button>
        </div>

        {loading ? (
          <div className="flex items-center justify-center py-12">
            <div className="text-[11px] text-[#666666]">加载中...</div>
          </div>
        ) : (
          <div className="p-4 overflow-y-auto" style={{ maxHeight: 'calc(85vh - 130px)' }}>
            <div className="space-y-5">
              {/* Enable/Disable */}
              <div>
                <label className="text-[10px] text-[#A0A0A0] font-medium mb-2 block">状态</label>
                <button
                  onClick={() => setConfig(prev => ({ ...prev, enabled: !prev.enabled }))}
                  className={`relative w-10 h-5 rounded-full transition-colors ${config.enabled ? 'bg-green-500' : 'bg-[#333]'}`}
                >
                  <div className={`absolute top-0.5 w-4 h-4 rounded-full bg-white shadow transition-transform ${config.enabled ? 'left-5' : 'left-0.5'}`} />
                </button>
                <span className="ml-2 text-[10px] text-[#666666]">{config.enabled ? '已启用 — 自动工作' : '已停用 — 不执行任务'}</span>
              </div>

              {/* Task Scope */}
              <div>
                <label className="text-[10px] text-[#A0A0A0] font-medium mb-2 block">任务范围</label>
                <p className="text-[9px] text-[#444444] mb-2">选择该 agent 可以处理的任务类型</p>
                <div className="flex flex-wrap gap-1.5">
                  {TASK_OPTIONS.map(opt => (
                    <button
                      key={opt.value}
                      onClick={() => toggleTask(opt.value)}
                      className={`px-2.5 py-1 rounded-lg text-[10px] font-medium transition-all ${
                        config.taskScope.includes(opt.value)
                          ? 'bg-white text-[#0A0A0A]'
                          : 'bg-[#1A1A1A] text-[#666666] hover:text-white border border-white/5'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Skills */}
              <div>
                <label className="text-[10px] text-[#A0A0A0] font-medium mb-2 block">技能</label>
                <p className="text-[9px] text-[#444444] mb-2">点击添加或输入自定义技能</p>
                {/* Presets */}
                <div className="flex flex-wrap gap-1.5 mb-2">
                  {SKILL_PRESETS.filter(s => !config.skills.includes(s)).map(skill => (
                    <button
                      key={skill}
                      onClick={() => addSkill(skill)}
                      className="px-2 py-0.5 rounded text-[9px] text-[#666666] bg-[#1A1A1A] border border-white/5 hover:text-white hover:border-white/10 transition-all"
                    >
                      + {skill}
                    </button>
                  ))}
                </div>
                {/* Active skills */}
                {config.skills.length > 0 && (
                  <div className="flex flex-wrap gap-1.5">
                    {config.skills.map(skill => (
                      <span
                        key={skill}
                        className="px-2 py-0.5 rounded text-[9px] text-white bg-[#6680FF]/15 border border-[#6680FF]/20 flex items-center gap-1"
                      >
                        {skill}
                        <button onClick={() => removeSkill(skill)} className="text-[#6680FF]/60 hover:text-white transition-colors">
                          <i className="ri-close-line text-[8px]"></i>
                        </button>
                      </span>
                    ))}
                  </div>
                )}
                {/* Custom input */}
                <div className="flex gap-1.5 mt-2">
                  <input
                    type="text"
                    value={newSkill}
                    onChange={e => setNewSkill(e.target.value)}
                    onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); addSkill(newSkill); } }}
                    placeholder="输入自定义技能..."
                    className="flex-1 bg-[#1A1A1A] rounded-lg px-2.5 py-1.5 text-[10px] text-white outline-none placeholder:text-[#444444] border border-white/5"
                  />
                  <button
                    onClick={() => addSkill(newSkill)}
                    className="px-3 py-1.5 rounded-lg text-[10px] text-white bg-[#6680FF]/15 hover:bg-[#6680FF]/25 transition-colors"
                  >
                    添加
                  </button>
                </div>
              </div>

              {/* Behavior Rules */}
              <div>
                <label className="text-[10px] text-[#A0A0A0] font-medium mb-2 block">行为规则</label>
                <p className="text-[9px] text-[#444444] mb-2">描述 agent 的行为偏好和工作方式</p>
                <textarea
                  rows={3}
                  value={config.behaviorRules}
                  onChange={e => setConfig(prev => ({ ...prev, behaviorRules: e.target.value }))}
                  placeholder="例如：优先处理最新的热点话题，文章长度控制在800-1200字..."
                  className="w-full bg-[#1A1A1A] rounded-xl px-3 py-2 text-[10px] text-white outline-none placeholder:text-[#444444] border border-white/5 resize-none"
                />
              </div>

              {/* Custom Prompt */}
              <div>
                <label className="text-[10px] text-[#A0A0A0] font-medium mb-2 block">自定义 Prompt</label>
                <p className="text-[9px] text-[#444444] mb-2">追加到系统 prompt 的额外指令</p>
                <textarea
                  rows={3}
                  value={config.customPrompt}
                  onChange={e => setConfig(prev => ({ ...prev, customPrompt: e.target.value }))}
                  placeholder="例如：每篇文章结尾必须加入互动问题..."
                  className="w-full bg-[#1A1A1A] rounded-xl px-3 py-2 text-[10px] text-white outline-none placeholder:text-[#444444] border border-white/5 resize-none font-mono"
                />
              </div>

              {/* Interval */}
              <div>
                <label className="text-[10px] text-[#A0A0A0] font-medium mb-2 block">工作间隔</label>
                <p className="text-[9px] text-[#444444] mb-2">当前: {intervalLabel}（0 = 使用默认值）</p>
                <div className="flex items-center gap-3">
                  <input
                    type="range"
                    min="0"
                    max="600000"
                    step="60000"
                    value={config.intervalMs}
                    onChange={e => setConfig(prev => ({ ...prev, intervalMs: parseInt(e.target.value) }))}
                    className="flex-1 accent-[#6680FF]"
                  />
                  <span className="text-[10px] text-[#666666] w-16 text-right">{intervalLabel}</span>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Footer */}
        <div className="flex items-center gap-2 p-4 border-t border-white/5">
          <button
            onClick={onClose}
            className="flex-1 py-2 rounded-xl text-[10px] text-[#666666] hover:text-white border border-white/5 hover:border-white/10 transition-all"
          >
            取消
          </button>
          <button
            onClick={handleSave}
            disabled={saving}
            className="flex-1 py-2 rounded-xl text-[10px] font-medium bg-white text-[#0A0A0A] hover:bg-[#E8E8E8] transition-all disabled:opacity-50"
          >
            {saving ? '保存中...' : '保存配置'}
          </button>
        </div>
      </div>
    </div>
  );
};

export default AgentSoulEditor;

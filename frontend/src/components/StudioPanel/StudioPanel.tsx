import React, { useState, DragEvent, useEffect } from 'react';
import { Output, GenerativeCard } from '../../types';

interface StudioPanelProps {
  selectedSourceCount: number;
  onGenerate: (type: string, config: GenerateConfig) => void;
  outputs: Output[];
  generating: boolean;
  onDropCard?: (card: GenerativeCard) => void;
  onRegenerate?: (output: Output, config: GenerateConfig) => void;
}

interface GenerateConfig {
  style?: string;
  team?: string;
  voiceStyle?: string;
  duration?: string;
  voiceA?: string;
  voiceB?: string;
  language?: string;
  additionalInstructions?: string;
}

interface GeneratorModalProps {
  type: string;
  title: string;
  onClose: () => void;
  onGenerate: (config: GenerateConfig) => void;
  generating: boolean;
  selectedSourceCount: number;
}

const GeneratorModal: React.FC<GeneratorModalProps> = ({
  type,
  title,
  onClose,
  onGenerate,
  generating,
  selectedSourceCount
}) => {
  const [format, setFormat] = useState('deep_dive');
  const [language, setLanguage] = useState('English');
  const [duration, setDuration] = useState('default');
  const [instructions, setInstructions] = useState('');

  // Podcast-specific state
  const [podcastFormat, _setPodcastFormat] = useState('debate');
  const [voiceA, setVoiceA] = useState('Chelsie');
  const [voiceB, setVoiceB] = useState('Ethan');

  const formats = [
    { id: 'deep_dive', title: '深入探究', desc: '两位主持人之间生动有趣的对话，旨在解读和关联来源中的主题' },
    { id: 'summary', title: '摘要', desc: '简短概要，旨在帮助您快速了解来源的核心思想' },
    { id: 'review', title: '评论', desc: '对来源的专家评价，旨在提供建设性反馈，帮助您改进内容' },
    { id: 'debate', title: '辩论', desc: '两位主持人之间思维缜密的辩论，旨在阐明对来源的不同观点' },
  ];

  const suggestionTags = ['球迷文化解析', '产品价值分析', '用户场景模拟'];

  const handleGenerate = () => {
    const config: GenerateConfig = {
      style: type === 'podcast' ? podcastFormat : format,
      language: language,
      duration: duration,
      additionalInstructions: instructions,
    };
    if (type === 'podcast') {
      config.voiceA = voiceA;
      config.voiceB = voiceB;
    }
    onGenerate(config);
    onClose();
  };

  return (
    <div className="fixed inset-0 bg-black/80 flex items-center justify-center z-[100]" onClick={onClose}>
      <div
        className="bg-[#0D0D0D] rounded-[32px] w-[880px] overflow-hidden border border-white/5 shadow-2xl animate-modal-zoom"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between p-8 pb-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#6680FF]/10 flex items-center justify-center text-[#6680FF]">
              <i className="ri-waveform-line text-xl"></i>
            </div>
            <h3 className="text-xl font-medium text-white">自定义{title}</h3>
          </div>
          <button
            onClick={onClose}
            className="w-12 h-12 flex items-center justify-center rounded-full bg-white/5 text-white/40 hover:text-white hover:bg-white/10 transition-all border border-white/5"
          >
            <i className="ri-close-line text-2xl"></i>
          </button>
        </div>

        <div className="px-8 pb-8 space-y-8">
          {/* Formats Grid */}
          <div>
            <div className="text-[14px] font-medium text-white/40 mb-4">格式</div>
            <div className="grid grid-cols-4 gap-4">
              {formats.map(f => (
                <div
                  key={f.id}
                  onClick={() => setFormat(f.id)}
                  className={`relative p-5 rounded-2xl cursor-pointer transition-all border-[1.5px] h-[160px] flex flex-col justify-between ${
                    format === f.id
                      ? 'bg-[#1A1C26] border-[#6680FF] shadow-[0_0_20px_rgba(102,128,255,0.15)]'
                      : 'bg-[#141414] border-transparent hover:border-white/10'
                  }`}
                >
                  <div>
                    <div className="flex justify-between items-start mb-2">
                      <div className={`text-[15px] font-medium ${format === f.id ? 'text-white' : 'text-white/60'}`}>{f.title}</div>
                      {format === f.id && (
                        <div className="w-5 h-5 rounded-full bg-[#6680FF] flex items-center justify-center">
                          <i className="ri-check-line text-white text-[12px] font-bold"></i>
                        </div>
                      )}
                    </div>
                    <div className="text-[12px] leading-[1.6] text-white/30 line-clamp-3">
                      {f.desc}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="flex gap-12">
            {/* Language Select */}
            <div className="flex-1">
              <div className="text-[14px] font-medium text-white/40 mb-3">选择语言</div>
              <div className="relative group">
                <select
                  value={language}
                  onChange={(e) => setLanguage(e.target.value)}
                  className="w-full bg-[#141414] border border-white/5 rounded-2xl px-5 py-4 text-white/80 appearance-none focus:outline-none focus:border-[#6680FF]/50 transition-all cursor-pointer"
                >
                  <option>English</option>
                  <option>中文</option>
                  <option>日本語</option>
                  <option>Français</option>
                </select>
                <div className="absolute right-5 top-1/2 -translate-y-1/2 pointer-events-none text-white/20">
                  <i className="ri-arrow-down-s-line text-xl"></i>
                </div>
              </div>
            </div>

            {/* Duration Segmented Control */}
            <div className="flex-1">
              <div className="text-[14px] font-medium text-white/40 mb-3">时长</div>
              <div className="flex bg-[#141414] rounded-full p-1 border border-white/5 h-[62px]">
                {['short', 'default', 'long'].map((d) => (
                  <button
                    key={d}
                    onClick={() => setDuration(d)}
                    className={`flex-1 rounded-full text-[14px] font-medium transition-all ${
                      duration === d
                        ? 'bg-[#262626] text-white shadow-lg'
                        : 'text-white/30 hover:text-white/50'
                    }`}
                  >
                    {d === 'short' ? '短' : d === 'default' ? '默认' : '长'}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Podcast Voice Selector */}
          {type === 'podcast' && (
            <div>
              <div className="text-[14px] font-medium text-white/40 mb-4">主持人声音</div>
              <div className="flex gap-12">
                <div className="flex-1">
                  <div className="text-[11px] text-white/30 mb-2">主持人 A</div>
                  <div className="grid grid-cols-2 gap-2">
                    {[
                      { id: 'Chelsie', label: 'Chelsie（女）', desc: '温暖知性' },
                      { id: 'Cherry', label: 'Cherry（女）', desc: '活泼可爱' },
                    ].map(v => (
                      <button
                        key={v.id}
                        onClick={() => setVoiceA(v.id)}
                        className={`py-3 px-4 rounded-xl text-[12px] transition-all border ${
                          voiceA === v.id
                            ? 'bg-[#6680FF]/15 border-[#6680FF] text-white'
                            : 'bg-[#141414] border-white/5 text-[#A0A0A0] hover:text-white'
                        }`}
                      >
                        <div className="font-medium">{v.label}</div>
                        <div className="text-[9px] opacity-60">{v.desc}</div>
                      </button>
                    ))}
                  </div>
                </div>
                <div className="flex-1">
                  <div className="text-[11px] text-white/30 mb-2">主持人 B</div>
                  <div className="grid grid-cols-2 gap-2">
                    {[
                      { id: 'Ethan', label: 'Ethan（男）', desc: '沉稳专业' },
                      { id: 'Derek', label: 'Derek（男）', desc: '激情解说' },
                    ].map(v => (
                      <button
                        key={v.id}
                        onClick={() => setVoiceB(v.id)}
                        className={`py-3 px-4 rounded-xl text-[12px] transition-all border ${
                          voiceB === v.id
                            ? 'bg-[#6680FF]/15 border-[#6680FF] text-white'
                            : 'bg-[#141414] border-white/5 text-[#A0A0A0] hover:text-white'
                        }`}
                      >
                        <div className="font-medium">{v.label}</div>
                        <div className="text-[9px] opacity-60">{v.desc}</div>
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* AI Workspace */}
          <div>
            <div className="text-[14px] font-medium text-white/40 mb-4">AI 主持人在本集节目中应着重于哪些方面？</div>
            <div className="bg-[#141414] border border-white/5 rounded-[24px] overflow-hidden focus-within:border-[#6680FF]/30 transition-all shadow-inner">
              <textarea
                value={instructions}
                onChange={(e) => setInstructions(e.target.value)}
                placeholder="深入讲解虎扑梗与网络表情包的流行背景及用法。"
                className="w-full h-[180px] bg-transparent p-6 text-white/80 placeholder:text-white/10 outline-none resize-none text-[15px] leading-relaxed"
              ></textarea>
              <div className="px-6 pb-6 flex flex-wrap gap-2">
                {suggestionTags.map(tag => (
                  <button
                    key={tag}
                    onClick={() => setInstructions(prev => prev + (prev ? ' ' : '') + tag)}
                    className="px-3 py-1.5 rounded-lg border border-white/10 text-[12px] text-white/40 hover:bg-white/5 hover:text-white/60 transition-all"
                  >
                    + {tag}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="flex items-center justify-end p-8 pt-0">
          <button
            onClick={handleGenerate}
            disabled={generating || selectedSourceCount === 0}
            className="px-10 py-4 bg-white hover:bg-[#E8E8E8] active:scale-95 disabled:opacity-50 disabled:scale-100 rounded-full text-[#0A0A0A] font-semibold transition-all flex items-center gap-2"
          >
            {generating ? '正在构思...' : '生成'}
          </button>
        </div>
      </div>
    </div>
  );
};

const StudioPanel: React.FC<StudioPanelProps> = ({
  selectedSourceCount,
  onGenerate,
  outputs,
  generating,
  onDropCard,
  onRegenerate
}) => {
  const [modalType, setModalType] = useState<string | null>(null);
  const [isDragOver, setIsDragOver] = useState(false);
  const [editingOutput, setEditingOutput] = useState<Output | null>(null);
  const [regenStyle, setRegenStyle] = useState('default');
  const [seoTitles, setSeoTitles] = useState<{ platform: string; titles: string[] }[]>([]);
  const [seoLoading, setSeoLoading] = useState(false);

  const fetchSeoTitles = async () => {
    setSeoLoading(true);
    try {
      const res = await fetch('/api/seo-titles/generate-all', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ title: editingOutput?.title, content: editingOutput?.content || '' }),
      });
      const data = await res.json();
      if (data.results) {
        setSeoTitles(data.results);
      }
    } catch { /* ignore */ }
    setSeoLoading(false);
  };

  const handleDragOver = (e: DragEvent) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'copy';
    setIsDragOver(true);
  };

  const handleDragLeave = () => {
    setIsDragOver(false);
  };

  const handleDrop = (e: DragEvent) => {
    e.preventDefault();
    setIsDragOver(false);

    const data = e.dataTransfer.getData('application/x-generative-card');
    if (data && onDropCard) {
      try {
        const card = JSON.parse(data) as GenerativeCard;
        onDropCard(card);
      } catch { /* ignore invalid data */ }
    }
  };

  // Reset SEO titles when editing output changes
  useEffect(() => {
    setSeoTitles([]);
    setSeoLoading(false);
  }, [editingOutput]);

  const generators = [
    { id: 'article', title: '文章', icon: 'ri-article-line', color: '#6680FF', bgColor: 'rgba(102, 128, 255, 0.12)' },
    { id: 'poster', title: '海报', icon: 'ri-image-line', color: '#FF6B35', bgColor: 'rgba(255, 107, 53, 0.12)' },
    { id: 'video', title: '视频', icon: 'ri-video-line', color: '#A78BFA', bgColor: 'rgba(167, 139, 250, 0.12)' },
    { id: 'podcast', title: '播客', icon: 'ri-mic-line', color: '#10B981', bgColor: 'rgba(16, 185, 129, 0.12)' },
  ];

  const getIcon = (type: string) => {
    switch (type) {
      case 'article': return 'ri-article-line';
      case 'poster': return 'ri-image-line';
      case 'video': return 'ri-video-line';
      case 'podcast': return 'ri-mic-line';
      default: return 'ri-file-line';
    }
  };

  const getIconColor = (type: string) => {
    switch (type) {
      case 'article': return '#6680FF';
      case 'poster': return '#FF6B35';
      case 'video': return '#A78BFA';
      case 'podcast': return '#10B981';
      default: return '#A0A0A0';
    }
  };

  return (
    <>
      <aside className="w-[320px] flex flex-col bg-[#141414] rounded-2xl overflow-hidden shrink-0 border border-white/10">
        <div className="p-4 border-b border-white/5">
          <h2 className="text-xs font-semibold text-white">Studio</h2>
        </div>

        <div className="flex-1 overflow-y-auto px-3 pb-3 custom-scrollbar">
          <div className="p-2 grid grid-cols-2 gap-2">
            {generators.map(gen => (
              <div
                key={gen.id}
                onClick={() => setModalType(gen.id)}
                className="group relative h-[84px] rounded-2xl cursor-pointer transition-all border border-transparent hover:border-white/10 flex flex-col justify-between p-3"
                style={{ backgroundColor: gen.bgColor }}
              >
                <div className="flex justify-between items-start w-full">
                  <i className={`${gen.icon} text-lg opacity-80`} style={{ color: gen.color }}></i>
                  <div className="w-6 h-6 rounded-full bg-white/5 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity">
                    <i className="ri-arrow-right-s-line text-sm text-white/40"></i>
                  </div>
                </div>
                <div className="text-[11px] font-medium leading-tight opacity-90" style={{ color: gen.color }}>
                  {gen.title}
                </div>
              </div>
            ))}
          </div>

          <div className="px-1 py-4">
            <div className="h-px bg-white/5 mb-4"></div>
            
            <div
              onDragOver={handleDragOver}
              onDragLeave={handleDragLeave}
              onDrop={handleDrop}
              className={`rounded-xl transition-all p-2 ${
                isDragOver ? 'bg-[#6680FF]/10 border border-[#6680FF]/30 border-dashed' : ''
              }`}
            >
              {isDragOver && (
                <div className="text-center py-3 text-[11px] text-[#6680FF]">
                  <i className="ri-download-line text-lg mb-1 block"></i>
                  拖放卡片到此处
                </div>
              )}
              
              <div className="text-[10px] text-[#666666] font-medium px-1 mb-2">
                产出 ({outputs.length})
              </div>
              
              <div className="space-y-1.5">
                {outputs.length === 0 ? (
                  <div className="text-center py-6 text-[#666666] text-[11px]">
                    暂无产出
                  </div>
                ) : (
                  outputs.map(output => (
                    <div
                      key={output.id}
                      onClick={() => setEditingOutput(output)}
                      className="p-3 rounded-xl bg-[#1A1A1A] hover:bg-[#202020] transition-colors cursor-pointer border border-white/5 group"
                    >
                      <div className="flex items-center gap-2">
                        <i className={`${getIcon(output.type)} text-sm`} style={{ color: getIconColor(output.type) }}></i>
                        <div className="flex-1 min-w-0">
                          <div className="text-[11px] text-[#A0A0A0] line-clamp-1">{output.title}</div>
                          <div className="text-[9px] text-[#666666] mt-0.5">{output.time}</div>
                        </div>
                        {output.url && (
                          <a
                            href={output.url}
                            download={`${output.title}.png`}
                            onClick={(e) => e.stopPropagation()}
                            className="opacity-0 group-hover:opacity-100 transition-opacity p-1 rounded hover:bg-[#2A2A2A]"
                          >
                            <i className="ri-download-2-line text-[#6680FF] text-xs"></i>
                          </a>
                        )}
                        <i className="ri-settings-3-line text-[#666666] group-hover:text-white transition-colors text-xs"></i>
                      </div>
                      {output.content && output.type !== 'podcast' && (
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            navigator.clipboard.writeText(output.content || '');
                          }}
                          className="mt-2 w-full py-1 text-[9px] rounded-lg bg-[#1A1A1A] text-[#666666] hover:text-white hover:bg-[#202020] transition-colors border border-white/5"
                        >
                          <i className="ri-file-copy-line mr-1"></i>复制全文
                        </button>
                      )}
                      {output.type === 'podcast' && output.url && (
                        <audio
                          src={output.url}
                          controls
                          className="mt-2 w-full h-8 rounded-lg"
                          onClick={(e) => e.stopPropagation()}
                        />
                      )}
                      {output.type === 'video' && output.url && (
                        <video
                          src={output.url}
                          controls
                          className="mt-2 w-full rounded-lg bg-black"
                          onClick={(e) => e.stopPropagation()}
                        />
                      )}
                      {output.type === 'podcast' && !output.url && output.content && (
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            navigator.clipboard.writeText(output.content || '');
                          }}
                          className="mt-2 w-full py-1 text-[9px] rounded-lg bg-[#1A1A1A] text-[#666666] hover:text-white hover:bg-[#202020] transition-colors border border-white/5"
                        >
                          <i className="ri-file-copy-line mr-1"></i>复制脚本
                        </button>
                      )}
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        </div>

        <div className="p-4 border-t border-white/5 bg-black/20">
          <div className="text-center text-[10px] text-[#666666]">
            {selectedSourceCount} 个来源已选择
          </div>
        </div>
      </aside>

      {modalType && (
        <GeneratorModal
          type={modalType}
          title={generators.find(g => g.id === modalType)?.title || ''}
          onClose={() => setModalType(null)}
          onGenerate={(config) => onGenerate(modalType, config)}
          generating={generating}
          selectedSourceCount={selectedSourceCount}
        />
      )}

      {/* Regenerate Modal */}
      {editingOutput && (
        <div
          className="fixed inset-0 bg-black/60 flex items-center justify-center z-50"
          onClick={() => setEditingOutput(null)}
        >
          <div
            className="bg-[#141414] rounded-2xl p-6 w-[340px] animate-slide-up"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between mb-5">
              <div>
                <h3 className="text-sm font-semibold text-white">重新生成</h3>
                <p className="text-[10px] text-[#666666] mt-1">{editingOutput.title}</p>
              </div>
              <button
                onClick={() => setEditingOutput(null)}
                className="w-8 h-8 flex items-center justify-center rounded-lg text-[#666666] hover:text-white hover:bg-[#1A1A1A] transition-all"
              >
                <i className="ri-close-line text-lg"></i>
              </button>
            </div>

            {editingOutput.type === 'article' && (
              <>
                <div className="text-[11px] text-[#666666] mb-2">文章风格</div>
                <div className="grid grid-cols-2 gap-2 mb-4">
                  {[
                    { id: 'default', label: '专业分析' },
                    { id: 'hupu', label: '虎扑风格' },
                    { id: 'espn', label: 'ESPN深度' },
                    { id: 'viral', label: '爆款文案' },
                  ].map(s => (
                    <button
                      key={s.id}
                      onClick={() => setRegenStyle(s.id)}
                      className={`py-2.5 px-3 rounded-xl text-[11px] font-medium text-left transition-all ${
                        regenStyle === s.id
                          ? 'bg-white text-[#0A0A0A]'
                          : 'bg-[#1A1A1A] text-[#A0A0A0] hover:text-white'
                      }`}
                    >
                      {s.label}
                    </button>
                  ))}
                </div>
              </>
            )}

            {editingOutput.type === 'poster' && (
              <>
                <div className="text-[11px] text-[#666666] mb-2">发布平台</div>
                <div className="grid grid-cols-2 gap-2 mb-4">
                  {[
                    { id: 'xiaohongshu', label: '小红书', ratio: '3:4' },
                    { id: 'x', label: 'X/Twitter', ratio: '16:9' },
                    { id: 'douyin', label: '抖音', ratio: '9:16' },
                    { id: 'weibo', label: '微博', ratio: '1:1' },
                  ].map(s => (
                    <button
                      key={s.id}
                      onClick={() => setRegenStyle(s.id)}
                      className={`py-2.5 px-3 rounded-xl text-[11px] font-medium text-left transition-all ${
                        regenStyle === s.id
                          ? 'bg-white text-[#0A0A0A]'
                          : 'bg-[#1A1A1A] text-[#A0A0A0] hover:text-white'
                      }`}
                    >
                      <div>{s.label}</div>
                      <div className="text-[9px] opacity-60">{s.ratio}</div>
                    </button>
                  ))}
                </div>
              </>
            )}

            {/* SEO Title Suggestions */}
            {(editingOutput.type === 'article' || editingOutput.type === 'poster') && (
              <div className="border-t border-white/5 pt-3 mb-3">
                <div className="flex items-center justify-between mb-2">
                  <div className="text-[11px] text-[#666666]">爆款标题推荐</div>
                  <button
                    onClick={fetchSeoTitles}
                    disabled={seoLoading}
                    className="text-[9px] px-2 py-1 rounded-lg bg-[#6680FF]/10 text-[#6680FF] hover:bg-[#6680FF]/20 transition-all disabled:opacity-50 flex items-center gap-1"
                  >
                    <i className="ri-magic-line"></i>
                    {seoLoading ? '生成中...' : 'AI 优化'}
                  </button>
                </div>
                {seoTitles.length > 0 && (
                  <div className="space-y-1.5 max-h-48 overflow-y-auto custom-scrollbar">
                    {seoTitles.map((platformResult, idx) => (
                      <div key={idx} className="text-[9px] text-[#A0A0A0]">
                        <div className="text-[#666666] mb-0.5">
                          {platformResult.platform === 'xiaohongshu' ? '小红书' :
                           platformResult.platform === 'x' ? 'X/Twitter' :
                           platformResult.platform === 'douyin' ? '抖音' : '微博'}
                        </div>
                        <div className="space-y-0.5">
                          {platformResult.titles?.slice(0, 3).map((t: string, ti: number) => (
                            <div
                              key={ti}
                              className="px-2 py-1 bg-[#1A1A1A] rounded-lg hover:bg-[#202020] cursor-pointer truncate transition-colors"
                              onClick={() => {
                                setEditingOutput(prev => prev ? { ...prev, title: t } : null);
                              }}
                            >
                              {t}
                            </div>
                          ))}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            <button
              onClick={() => {
                const config: GenerateConfig = {};
                if (editingOutput.type === 'article') config.style = regenStyle;
                else if (editingOutput.type === 'poster') config.style = regenStyle;
                onRegenerate?.(editingOutput, config);
                setEditingOutput(null);
              }}
              disabled={generating}
              className="w-full py-3 bg-white text-[#0A0A0A] rounded-xl text-xs font-semibold hover:opacity-90 transition-opacity disabled:opacity-50"
            >
              {generating ? '重新生成中...' : '重新生成'}
            </button>
          </div>
        </div>
      )}
    </>
  );
};

export default StudioPanel;
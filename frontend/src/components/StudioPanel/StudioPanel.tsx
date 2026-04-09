import React, { useState, DragEvent, useEffect } from 'react';
import { Output, GenerativeCard } from '../../types';

interface StudioPanelProps {
  selectedSourceCount: number;
  onGenerate: (type: 'article' | 'poster' | 'video' | 'podcast', config: GenerateConfig) => void;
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
}

interface GeneratorModalProps {
  type: 'article' | 'poster' | 'video' | 'podcast';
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
  const [articleStyle, setArticleStyle] = useState('default');
  const [posterStyle, setPosterStyle] = useState('milestone');
  const [videoDuration, setVideoDuration] = useState('15s');
  const [podcastVoice, setPodcastVoice] = useState('analyst');

  const handleGenerate = () => {
    switch (type) {
      case 'article':
        onGenerate({ style: articleStyle });
        break;
      case 'poster':
        onGenerate({ style: posterStyle });
        break;
      case 'video':
        onGenerate({ duration: videoDuration });
        break;
      case 'podcast':
        onGenerate({ voiceStyle: podcastVoice });
        break;
    }
    onClose();
  };

  return (
    <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-50" onClick={onClose}>
      <div
        className="bg-[#141414] rounded-2xl p-6 w-[320px] animate-slide-up"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between mb-5">
          <h3 className="text-sm font-semibold text-white">{title}</h3>
          <button
            onClick={onClose}
            className="w-8 h-8 flex items-center justify-center rounded-lg text-[#666666] hover:text-white hover:bg-[#1A1A1A] transition-all"
          >
            <i className="ri-close-line text-lg"></i>
          </button>
        </div>

        {type === 'article' && (
          <>
            <div className="text-[11px] text-[#666666] mb-2">文章风格</div>
            <div className="grid grid-cols-2 gap-2 mb-5">
              {[
                { id: 'default', label: '专业分析' },
                { id: 'hupu', label: '虎扑风格' },
                { id: 'espn', label: 'ESPN深度' },
                { id: 'viral', label: '爆款文案' },
              ].map(s => (
                <button
                  key={s.id}
                  onClick={() => setArticleStyle(s.id)}
                  className={`py-2.5 px-3 rounded-xl text-[11px] font-medium text-left transition-all ${
                    articleStyle === s.id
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

        {type === 'poster' && (
          <>
            <div className="text-[11px] text-[#666666] mb-2">发布平台</div>
            <div className="grid grid-cols-2 gap-2 mb-5">
              {[
                { id: 'xiaohongshu', label: '小红书', ratio: '3:4' },
                { id: 'x', label: 'X/Twitter', ratio: '16:9' },
                { id: 'douyin', label: '抖音', ratio: '9:16' },
                { id: 'weibo', label: '微博', ratio: '1:1' },
              ].map(s => (
                <button
                  key={s.id}
                  onClick={() => setPosterStyle(s.id)}
                  className={`py-2.5 px-3 rounded-xl text-[11px] font-medium text-left transition-all ${
                    posterStyle === s.id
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

        {type === 'video' && (
          <>
            <div className="text-[11px] text-[#666666] mb-2">视频时长</div>
            <div className="flex gap-2 mb-5">
              {['15s', '30s', '60s'].map(d => (
                <button
                  key={d}
                  onClick={() => setVideoDuration(d)}
                  className={`flex-1 py-2.5 rounded-xl text-[11px] font-medium transition-all ${
                    videoDuration === d
                      ? 'bg-white text-[#0A0A0A]'
                      : 'bg-[#1A1A1A] text-[#A0A0A0] hover:text-white'
                  }`}
                >
                  {d}
                </button>
              ))}
            </div>
          </>
        )}

        {type === 'podcast' && (
          <>
            <div className="text-[11px] text-[#666666] mb-2">配音风格</div>
            <div className="flex gap-2 mb-5">
              {[
                { id: 'analyst', label: '分析师' },
                { id: 'commentator', label: '解说员' },
                { id: 'passionate', label: '激情' },
              ].map(v => (
                <button
                  key={v.id}
                  onClick={() => setPodcastVoice(v.id)}
                  className={`flex-1 py-2.5 rounded-xl text-[11px] font-medium transition-all ${
                    podcastVoice === v.id
                      ? 'bg-white text-[#0A0A0A]'
                      : 'bg-[#1A1A1A] text-[#A0A0A0] hover:text-white'
                  }`}
                >
                  {v.label}
                </button>
              ))}
            </div>
          </>
        )}

        <button
          onClick={handleGenerate}
          disabled={generating || selectedSourceCount === 0}
          className="w-full py-3 btn-accent rounded-xl text-xs font-medium"
        >
          {generating ? '生成中...' : selectedSourceCount === 0 ? '请先选择来源' : '开始生成'}
        </button>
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
  const [modalType, setModalType] = useState<'article' | 'poster' | 'video' | 'podcast' | null>(null);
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
    { id: 'article' as const, title: '文章', icon: 'ri-article-line', color: '#6680FF', bgColor: 'bg-[#6680FF]/10' },
    { id: 'poster' as const, title: '海报', icon: 'ri-image-line', color: '#FF6B35', bgColor: 'bg-[#FF6B35]/10' },
    { id: 'video' as const, title: '视频', icon: 'ri-video-line', color: '#A78BFA', bgColor: 'bg-[#A78BFA]/10' },
    { id: 'podcast' as const, title: '播客', icon: 'ri-mic-line', color: '#10B981', bgColor: 'bg-[#10B981]/10' },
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
          <div className="p-3 grid grid-cols-2 gap-2">
            {generators.map(gen => (
              <div
                key={gen.id}
                onClick={() => setModalType(gen.id)}
                className={`p-4 rounded-xl cursor-pointer transition-all ${gen.bgColor} hover:bg-opacity-20`}
              >
                <div className="flex flex-col items-center text-center gap-2">
                  <i className={`${gen.icon} text-xl`} style={{ color: gen.color }}></i>
                  <div className="text-[12px] font-medium" style={{ color: gen.color }}>{gen.title}</div>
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
                        <i className="ri-settings-3-line text-[#666666] group-hover:text-white transition-colors text-xs"></i>
                      </div>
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
                    className="text-[9px] px-2 py-1 rounded-lg bg-[#6680FF]/10 text-[#6680FF] hover:bg-[#6680FF]/20 transition-all disabled:opacity-50"
                  >
                    {seoLoading ? '生成中...' : '✨ AI 优化'}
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
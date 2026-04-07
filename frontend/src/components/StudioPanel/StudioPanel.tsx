import React, { useState } from 'react';
import { Output } from '../../types';

interface StudioPanelProps {
  selectedSourceCount: number;
  onGenerate: (type: 'article' | 'poster' | 'video' | 'podcast', config: GenerateConfig) => void;
  outputs: Output[];
  generating: boolean;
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
            <div className="text-[11px] text-[#666666] mb-2">海报风格</div>
            <div className="grid grid-cols-2 gap-2 mb-5">
              {[
                { id: 'milestone', label: '里程碑纪念' },
                { id: 'player', label: '球员致敬' },
                { id: 'data', label: '数据可视化' },
                { id: 'game', label: '战报海报' },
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
                  {s.label}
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
  generating
}) => {
  const [modalType, setModalType] = useState<'article' | 'poster' | 'video' | 'podcast' | null>(null);

  const generators = [
    { id: 'article' as const, title: '文章', icon: 'ri-article-line', color: '#60A5FA', bgColor: 'bg-[#60A5FA]/10' },
    { id: 'poster' as const, title: '海报', icon: 'ri-image-line', color: '#F472B6', bgColor: 'bg-[#F472B6]/10' },
    { id: 'video' as const, title: '视频', icon: 'ri-video-line', color: '#A78BFA', bgColor: 'bg-[#A78BFA]/10' },
    { id: 'podcast' as const, title: '播客', icon: 'ri-mic-line', color: '#22D3EE', bgColor: 'bg-[#22D3EE]/10' },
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
      case 'article': return '#60A5FA';
      case 'poster': return '#F472B6';
      case 'video': return '#A78BFA';
      case 'podcast': return '#22D3EE';
      default: return '#A0A0A0';
    }
  };

  return (
    <>
      <aside className="w-[320px] flex flex-col bg-[#141414] rounded-2xl overflow-hidden shrink-0 border border-white/10">
        {/* Header */}
        <div className="p-4">
          <h2 className="text-xs font-semibold text-white">Studio</h2>
        </div>

        <div className="flex-1 overflow-y-auto px-3 pb-3 custom-scrollbar">
          {/* Generator Cards - 2 per row */}
          <div className="grid grid-cols-2 gap-2 mb-4">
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

          {/* Divider */}
          <div className="py-2">
            <div className="h-px bg-[#1A1A1A]"></div>
          </div>

          {/* Outputs */}
          <div className="text-[10px] text-[#666666] font-medium px-1">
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
                  className="p-3 rounded-xl bg-[#1A1A1A] hover:bg-[#202020] transition-colors cursor-pointer"
                >
                  <div className="flex items-center gap-2">
                    <i className={`${getIcon(output.type)} text-sm`} style={{ color: getIconColor(output.type) }}></i>
                    <div className="flex-1 min-w-0">
                      <div className="text-[11px] text-[#A0A0A0] line-clamp-1">{output.title}</div>
                      <div className="text-[9px] text-[#666666] mt-0.5">{output.time}</div>
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        {/* Footer */}
        <div className="p-3 border-t border-[#1A1A1A]">
          <div className="text-center text-[10px] text-[#666666] py-2">
            {selectedSourceCount} 个来源已选择
          </div>
        </div>
      </aside>

      {/* Modal */}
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
    </>
  );
};

export default StudioPanel;
import React from 'react';
import { ArticleSource, ImageSource, VideoSource, DataSource } from '../../types';

interface SourceDetailProps {
  source: ArticleSource | ImageSource | VideoSource | DataSource;
  type: 'article' | 'image' | 'video' | 'data';
  onClose: () => void;
  onSelect: () => void;
  isSelected: boolean;
}

const SourceDetail: React.FC<SourceDetailProps> = ({
  source,
  type,
  onClose,
  onSelect,
  isSelected
}) => {
  const getTypeInfo = () => {
    switch (type) {
      case 'article':
        return { icon: 'ri-article-line', label: '文章' };
      case 'image':
        return { icon: 'ri-image-line', label: '图片' };
      case 'video':
        return { icon: 'ri-video-line', label: '视频' };
      case 'data':
        return { icon: 'ri-bar-chart-box-line', label: '数据' };
    }
  };

  const typeInfo = getTypeInfo();

  return (
    <aside className="w-[340px] flex flex-col bg-[#141414] rounded-2xl overflow-hidden animate-slide-up shrink-0">
      {/* Header */}
      <div className="h-12 flex items-center justify-between px-4">
        <button
          onClick={onClose}
          className="flex items-center gap-2 text-[#666666] hover:text-[#A0A0A0] transition-colors text-xs"
        >
          <i className="ri-arrow-left-line text-base"></i>
          返回
        </button>
        <div className="flex gap-1">
          <button className="w-8 h-8 flex items-center justify-center rounded-lg text-[#666666] hover:text-[#A0A0A0] hover:bg-[#1A1A1A] transition-all">
            <i className="ri-bookmark-line text-base"></i>
          </button>
          <button className="w-8 h-8 flex items-center justify-center rounded-lg text-[#666666] hover:text-[#A0A0A0] hover:bg-[#1A1A1A] transition-all">
            <i className="ri-share-forward-line text-base"></i>
          </button>
        </div>
      </div>

      {/* Content */}
      <div className="flex-1 overflow-y-auto custom-scrollbar">
        {/* Type Badge */}
        <div className="px-4 py-3">
          <div className="flex items-center gap-2">
            <i className={`${typeInfo.icon} text-[#6680FF]`}></i>
            <span className="text-[11px] font-medium text-[#6680FF]">{source.platform} · {typeInfo.label}</span>
            <span className="text-[10px] text-[#666666] ml-auto">{source.time}</span>
          </div>
        </div>

        {/* Details */}
        <div className="px-4 space-y-4">
          <h1 className="text-sm font-semibold text-white leading-snug">
            {source.title}
          </h1>

          {/* Author */}
          {'author' in source && (
            <div className="flex items-center gap-2 text-xs">
              <i className="ri-user-line text-[#666666]"></i>
              <span className="text-[#A0A0A0]">{source.author}</span>
            </div>
          )}

          {/* Content */}
          {'content' in source && (
            <p className="text-[13px] text-[#A0A0A0] leading-relaxed">
              {source.content}
            </p>
          )}

          {/* Image */}
          {type === 'image' && 'imageUrl' in source && (
            <div className="rounded-xl overflow-hidden bg-[#1A1A1A]">
              <img src={source.imageUrl} alt={source.title} className="w-full" />
            </div>
          )}

          {/* Video */}
          {type === 'video' && 'thumbnailUrl' in source && (
            <div className="aspect-video rounded-xl overflow-hidden bg-[#1A1A1A] relative">
              <img src={source.thumbnailUrl} alt={source.title} className="w-full h-full object-cover" />
              <div className="absolute inset-0 flex items-center justify-center bg-black/30">
                <div className="w-12 h-12 rounded-full bg-white/10 flex items-center justify-center">
                  <i className="ri-play-fill text-xl text-white"></i>
                </div>
              </div>
              {'duration' in source && (
                <div className="absolute bottom-2 right-2 bg-black/80 text-white text-[10px] px-2 py-1 rounded-lg font-mono">
                  {source.duration}
                </div>
              )}
            </div>
          )}

          {/* Description */}
          {'description' in source && source.description && (
            <p className="text-[13px] text-[#A0A0A0]">{source.description}</p>
          )}

          {/* Tags */}
          {'tags' in source && source.tags && (
            <div className="flex flex-wrap gap-2 pb-4">
              {source.tags.map(tag => (
                <span key={tag} className="px-3 py-1 bg-[#1A1A1A] text-[10px] text-[#666666] rounded-lg">
                  #{tag}
                </span>
              ))}
            </div>
          )}

          {/* Data Metrics */}
          {type === 'data' && 'metrics' in source && (
            <div className="grid grid-cols-2 gap-3 pb-4">
              {source.metrics.map((metric, idx) => (
                <div key={idx} className="p-3 bg-[#1A1A1A] rounded-xl">
                  <div className="text-[10px] text-[#666666] mb-1">{metric.label}</div>
                  <div className="text-sm font-medium text-white">{metric.value}</div>
                </div>
              ))}
            </div>
          )}

          {/* Category */}
          {'category' in source && (
            <div className="flex items-center gap-2 text-xs pb-4">
              <i className="ri-folder-line text-[#666666]"></i>
              <span className="text-[#A0A0A0]">{source.category}</span>
            </div>
          )}
        </div>
      </div>

      {/* Footer */}
      <div className="p-4">
        <button
          onClick={onSelect}
          className={`w-full py-3 rounded-xl text-xs font-medium transition-all ${
            isSelected
              ? 'bg-[#1A1A1A] text-[#666666]'
              : 'btn-accent'
          }`}
        >
          {isSelected ? '已选择' : '选择并使用'}
        </button>
      </div>
    </aside>
  );
};

export default SourceDetail;
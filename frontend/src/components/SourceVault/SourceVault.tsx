import React, { useState } from 'react';
import { ArticleSource, ImageSource, VideoSource, DataSource, SourceType } from '../../types';
import SourceDetail from '../SourceDetail';

interface SourceVaultProps {
  sources: {
    articles: ArticleSource[];
    images: ImageSource[];
    videos: VideoSource[];
    data: DataSource[];
  };
  selectedSourceIds: number[];
  onSourceSelect: (id: number, type: SourceType) => void;
  onSourceDrag: (source: ArticleSource | ImageSource | VideoSource | DataSource, type: SourceType) => void;
}

const SourceVault: React.FC<SourceVaultProps> = ({
  sources,
  selectedSourceIds,
  onSourceSelect,
  onSourceDrag
}) => {
  const [activeTab, setActiveTab] = useState<SourceType>('article');
  const [searchQuery, setSearchQuery] = useState('');
  const [platformFilter, setPlatformFilter] = useState<string>('All');
  const [detailSource, setDetailSource] = useState<{
    source: ArticleSource | ImageSource | VideoSource | DataSource;
    type: SourceType;
  } | null>(null);

  const tabs = [
    { id: 'article' as SourceType, label: '文章', count: sources.articles.length },
    { id: 'image' as SourceType, label: '图片', count: sources.images.length },
    { id: 'video' as SourceType, label: '视频', count: sources.videos.length },
    { id: 'data' as SourceType, label: '数据', count: sources.data.length },
  ];

  const getPlatforms = () => {
    switch (activeTab) {
      case 'article':
        return ['All', 'ESPN', 'X', 'Ins', 'BR'];
      case 'image':
        return ['All', 'Getty', 'AP', 'NBA'];
      case 'video':
        return ['All', 'NBA', 'YouTube', 'X'];
      case 'data':
        return ['All', 'NBA Stats', 'ESPN Stats', 'BR Data'];
    }
  };

  const handleDragStart = (e: React.DragEvent, source: ArticleSource | ImageSource | VideoSource | DataSource, type: SourceType) => {
    e.dataTransfer.setData('source', JSON.stringify({ ...source, sourceType: type }));
    onSourceDrag(source, type);
  };

  const getFilteredSources = () => {
    let list: (ArticleSource | ImageSource | VideoSource | DataSource)[] = [];

    switch (activeTab) {
      case 'article':
        list = sources.articles;
        break;
      case 'image':
        list = sources.images;
        break;
      case 'video':
        list = sources.videos;
        break;
      case 'data':
        list = sources.data;
        break;
    }

    if (searchQuery) {
      list = list.filter(s => s.title.toLowerCase().includes(searchQuery.toLowerCase()));
    }

    if (platformFilter !== 'All') {
      list = list.filter(s => s.platform.toLowerCase().includes(platformFilter.toLowerCase()));
    }

    return list;
  };

  const handleDetailSelect = () => {
    if (detailSource) {
      onSourceSelect(detailSource.source.id, detailSource.type);
      setDetailSource(null);
    }
  };

  const currentSources = getFilteredSources();

  return (
    <div className="flex shrink-0 gap-[5px]">
      {/* Source List - Floating Panel */}
      <aside className="w-[320px] flex flex-col bg-[#141414] rounded-2xl overflow-hidden shrink-0 border border-white/10">
        {/* Header */}
        <div className="p-4 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-xs font-semibold text-white">内容库</h2>
            <button className="w-7 h-7 flex items-center justify-center rounded-lg bg-[#1A1A1A] text-[#666666] hover:text-[#A0A0A0] transition-colors">
              <i className="ri-add-line text-sm"></i>
            </button>
          </div>

          {/* Tabs */}
          <div className="flex gap-1 bg-[#1A1A1A] rounded-lg p-1">
            {tabs.map(tab => (
              <button
                key={tab.id}
                onClick={() => {
                  setActiveTab(tab.id);
                  setPlatformFilter('All');
                  setDetailSource(null);
                }}
                className={`flex-1 py-1.5 text-[10px] font-medium rounded-md transition-all ${
                  activeTab === tab.id
                    ? 'bg-white text-[#0A0A0A]'
                    : 'text-[#666666] hover:text-[#A0A0A0]'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {/* Search */}
          <div className="relative">
            <i className="ri-search-line absolute left-3 top-1/2 -translate-y-1/2 text-[#666666] text-sm"></i>
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="搜索..."
              className="w-full bg-[#1A1A1A] rounded-lg py-2 pl-8 pr-3 text-xs placeholder-[#666666]"
            />
          </div>

          {/* Platform Filter */}
          <div className="flex gap-1.5 overflow-x-auto no-scrollbar">
            {getPlatforms().map(p => (
              <button
                key={p}
                onClick={() => setPlatformFilter(p)}
                className={`px-2.5 py-1 text-[10px] font-medium rounded-lg transition-all whitespace-nowrap ${
                  platformFilter === p
                    ? 'bg-white text-[#0A0A0A]'
                    : 'bg-[#1A1A1A] text-[#666666] hover:text-[#A0A0A0]'
                }`}
              >
                {p}
              </button>
            ))}
          </div>
        </div>

        {/* Source List */}
        <div className="flex-1 overflow-y-auto px-3 pb-3 space-y-1 custom-scrollbar">
          {activeTab === 'article' && currentSources.map(source => (
            <div
              key={source.id}
              draggable
              onDragStart={(e) => handleDragStart(e, source as ArticleSource, 'article')}
              className={`p-2.5 rounded-xl cursor-pointer group transition-all relative ${
                selectedSourceIds.includes(source.id)
                  ? 'bg-white/10'
                  : detailSource?.source.id === source.id
                    ? 'bg-[#202020]'
                    : 'hover:bg-[#1A1A1A]'
              }`}
            >
              <div 
                className="flex items-start gap-2.5"
                onClick={(e) => {
                  e.stopPropagation();
                  setDetailSource({ source: source as ArticleSource, type: 'article' });
                }}
              >
                <div 
                  className={`w-4 h-4 rounded border mt-0.5 flex items-center justify-center transition-colors shrink-0 ${
                    selectedSourceIds.includes(source.id)
                      ? 'bg-[#6680FF] border-[#6680FF]'
                      : 'border-[#333333] group-hover:border-[#444444]'
                  }`}
                  onClick={(e) => {
                    e.stopPropagation();
                    onSourceSelect(source.id, 'article');
                  }}
                >
                  {selectedSourceIds.includes(source.id) && (
                    <i className="ri-check-line text-white text-[10px]"></i>
                  )}
                </div>
                <i className={`${(source as ArticleSource).iconClass} text-sm text-[#666666] mt-0.5`}></i>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between mb-0.5">
                    <span className="text-[10px] font-medium text-[#6680FF]">{source.platform}</span>
                    <span className="text-[9px] text-[#666666]">{source.time}</span>
                  </div>
                  <h3 className="text-[11px] text-[#A0A0A0] line-clamp-2 leading-snug group-hover:text-white transition-colors">
                    {source.title}
                  </h3>
                </div>
              </div>
            </div>
          ))}

          {activeTab === 'image' && currentSources.map(source => (
            <div
              key={source.id}
              draggable
              onDragStart={(e) => handleDragStart(e, source as ImageSource, 'image')}
              className={`p-2 rounded-xl cursor-pointer group transition-all relative ${
                selectedSourceIds.includes(source.id)
                  ? 'bg-white/10'
                  : detailSource?.source.id === source.id
                    ? 'bg-[#202020]'
                    : 'hover:bg-[#1A1A1A]'
              }`}
            >
              <div 
                className={`absolute top-3 left-3 z-10 w-4 h-4 rounded border flex items-center justify-center transition-colors ${
                  selectedSourceIds.includes(source.id)
                    ? 'bg-[#6680FF] border-[#6680FF]'
                    : 'border-white/20 bg-black/40 group-hover:border-white/40'
                }`}
                onClick={(e) => {
                  e.stopPropagation();
                  onSourceSelect(source.id, 'image');
                }}
              >
                {selectedSourceIds.includes(source.id) && (
                  <i className="ri-check-line text-white text-[10px]"></i>
                )}
              </div>
              <div 
                onClick={() => setDetailSource({ source: source as ImageSource, type: 'image' })}
              >
                <div className="aspect-video rounded-lg overflow-hidden mb-1.5 bg-[#1A1A1A]">
                  <img src={(source as ImageSource).thumbnailUrl} alt={source.title} className="w-full h-full object-cover" />
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-[10px] font-medium text-[#6680FF]">{source.platform}</span>
                  <span className="text-[9px] text-[#666666]">{source.time}</span>
                </div>
                <h3 className="text-[11px] text-[#A0A0A0] line-clamp-1 mt-0.5 group-hover:text-white transition-colors">
                  {source.title}
                </h3>
              </div>
            </div>
          ))}

          {activeTab === 'video' && currentSources.map(source => (
            <div
              key={source.id}
              draggable
              onDragStart={(e) => handleDragStart(e, source as VideoSource, 'video')}
              className={`p-2 rounded-xl cursor-pointer group transition-all relative ${
                selectedSourceIds.includes(source.id)
                  ? 'bg-white/10'
                  : detailSource?.source.id === source.id
                    ? 'bg-[#202020]'
                    : 'hover:bg-[#1A1A1A]'
              }`}
            >
              <div 
                className={`absolute top-3 left-3 z-10 w-4 h-4 rounded border flex items-center justify-center transition-colors ${
                  selectedSourceIds.includes(source.id)
                    ? 'bg-[#6680FF] border-[#6680FF]'
                    : 'border-white/20 bg-black/40 group-hover:border-white/40'
                }`}
                onClick={(e) => {
                  e.stopPropagation();
                  onSourceSelect(source.id, 'video');
                }}
              >
                {selectedSourceIds.includes(source.id) && (
                  <i className="ri-check-line text-white text-[10px]"></i>
                )}
              </div>
              <div 
                onClick={() => setDetailSource({ source: source as VideoSource, type: 'video' })}
              >
                <div className="aspect-video rounded-lg overflow-hidden mb-1.5 bg-[#1A1A1A] relative">
                  <img src={(source as VideoSource).thumbnailUrl} alt={source.title} className="w-full h-full object-cover" />
                  <div className="absolute bottom-1 right-1 bg-black/80 text-white text-[9px] px-1.5 py-0.5 rounded font-mono">
                    {(source as VideoSource).duration}
                  </div>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-[10px] font-medium text-[#6680FF]">{source.platform}</span>
                  <span className="text-[9px] text-[#666666]">{source.time}</span>
                </div>
                <h3 className="text-[11px] text-[#A0A0A0] line-clamp-1 mt-0.5 group-hover:text-white transition-colors">
                  {source.title}
                </h3>
              </div>
            </div>
          ))}

          {activeTab === 'data' && currentSources.map(source => (
            <div
              key={source.id}
              draggable
              onDragStart={(e) => handleDragStart(e, source as DataSource, 'data')}
              className={`p-2.5 rounded-xl cursor-pointer group transition-all relative ${
                selectedSourceIds.includes(source.id)
                  ? 'bg-white/10'
                  : detailSource?.source.id === source.id
                    ? 'bg-[#202020]'
                    : 'hover:bg-[#1A1A1A]'
              }`}
            >
              <div 
                className="flex items-start gap-2.5"
                onClick={(e) => {
                  e.stopPropagation();
                  setDetailSource({ source: source as DataSource, type: 'data' });
                }}
              >
                <div 
                  className={`w-4 h-4 rounded border mt-0.5 flex items-center justify-center transition-colors shrink-0 ${
                    selectedSourceIds.includes(source.id)
                      ? 'bg-[#6680FF] border-[#6680FF]'
                      : 'border-[#333333] group-hover:border-[#444444]'
                  }`}
                  onClick={(e) => {
                    e.stopPropagation();
                    onSourceSelect(source.id, 'data');
                  }}
                >
                  {selectedSourceIds.includes(source.id) && (
                    <i className="ri-check-line text-white text-[10px]"></i>
                  )}
                </div>
                <i className={`${(source as DataSource).iconClass} text-sm text-[#666666] mt-0.5`}></i>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between mb-0.5">
                    <span className="text-[10px] font-medium text-[#6680FF]">{(source as DataSource).platform}</span>
                    <span className="text-[9px] text-[#666666]">{source.time}</span>
                  </div>
                  <h3 className="text-[11px] text-[#A0A0A0] line-clamp-2 leading-snug group-hover:text-white transition-colors">
                    {source.title}
                  </h3>
                  <div className="text-[9px] text-[#666666] mt-1">
                    {(source as DataSource).category}
                  </div>
                </div>
              </div>
            </div>
          ))}

          {currentSources.length === 0 && (
            <div className="text-center py-8 text-[#666666] text-xs">
              暂无内容
            </div>
          )}
        </div>
      </aside>

      {/* Detail Panel - Floating */}
      {detailSource && (
        <SourceDetail
          source={detailSource.source}
          type={detailSource.type}
          onClose={() => setDetailSource(null)}
          onSelect={handleDetailSelect}
          isSelected={selectedSourceIds.includes(detailSource.source.id)}
        />
      )}
    </div>
  );
};

export default SourceVault;
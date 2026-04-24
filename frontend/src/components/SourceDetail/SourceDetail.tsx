import React, { useEffect, useState } from 'react';
import { ArticleSource, ImageSource, VideoSource, DataSource, GameDataSource, PlayerDataSource, TeamDataSource } from '../../types';
import { getArticleDetail } from '../../services/api';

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
  const [articleContent, setArticleContent] = useState(
    type === 'article' && 'content' in source ? (source as ArticleSource).content || '' : ''
  );
  const [articleAuthor, setArticleAuthor] = useState(
    type === 'article' && 'author' in source ? (source as ArticleSource).author || '' : ''
  );
  const [loadingArticle, setLoadingArticle] = useState(false);

  useEffect(() => {
    if (type !== 'article') return;

    const articleSource = source as ArticleSource;
    if (articleSource.content) {
      setArticleContent(articleSource.content);
      setArticleAuthor(articleSource.author || '');
      return;
    }

    let cancelled = false;
    setLoadingArticle(true);
    getArticleDetail(articleSource.id)
      .then((detail) => {
        if (cancelled) return;
        setArticleContent(detail.content || '');
        setArticleAuthor(detail.author || articleSource.author || '');
      })
      .catch(() => {
        if (cancelled) return;
        setArticleContent(articleSource.summary || '');
        setArticleAuthor(articleSource.author || '');
      })
      .finally(() => {
        if (!cancelled) setLoadingArticle(false);
      });

    return () => {
      cancelled = true;
    };
  }, [source, type]);

  const getTypeInfo = () => {
    switch (type) {
      case 'article':
        return { icon: 'ri-article-line', label: '文章' };
      case 'image':
        return { icon: 'ri-image-line', label: '图片' };
      case 'video':
        return { icon: 'ri-video-line', label: '视频' };
      case 'data':
        const dataSource = source as DataSource;
        if ('subType' in dataSource) {
          switch (dataSource.subType) {
            case 'game':
              return { icon: 'ri-basketball-line', label: '比赛数据' };
            case 'player':
              return { icon: 'ri-user-line', label: '球员数据' };
            case 'team':
              return { icon: 'ri-team-line', label: '球队数据' };
          }
        }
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

          {/* Article Cover - 16:9 */}
          {type === 'article' && 'imageUrl' in source && (source as ArticleSource).imageUrl && (
            <div className="aspect-video rounded-xl overflow-hidden bg-[#1A1A1A]">
              <img src={(source as ArticleSource).imageUrl} alt={source.title} className="w-full h-full object-cover" />
            </div>
          )}

          {/* Author */}
          {type === 'article' && (articleAuthor || ('author' in source && source.author)) && (
            <div className="flex items-center gap-2 text-xs">
              <i className="ri-user-line text-[#666666]"></i>
              <span className="text-[#A0A0A0]">{articleAuthor || (source as ArticleSource).author}</span>
            </div>
          )}

          {/* Content */}
          {type === 'article' && (
            <div className="text-[13px] text-[#A0A0A0] leading-relaxed whitespace-pre-line">
              {loadingArticle ? '正文加载中...' : (articleContent || ('summary' in source ? source.summary : '') || '暂无正文')}
            </div>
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

          {/* Data Details - 根据数据类型显示不同信息 */}
          {type === 'data' && (() => {
            const dataSource = source as DataSource;
            if (!('subType' in dataSource)) return null;

            switch (dataSource.subType) {
              case 'game':
                const gameSource = dataSource as GameDataSource;
                return (
                  <div className="space-y-3 pb-4">
                    <div className="flex items-center justify-between p-3 bg-[#1A1A1A] rounded-xl">
                      <div className="text-center">
                        <div className="text-[10px] text-[#666666] mb-1">{gameSource.homeTeam}</div>
                        <div className="text-lg font-bold text-white">{gameSource.homeScore}</div>
                      </div>
                      <div className="text-[#666666]">VS</div>
                      <div className="text-center">
                        <div className="text-[10px] text-[#666666] mb-1">{gameSource.visitorTeam}</div>
                        <div className="text-lg font-bold text-white">{gameSource.visitorScore}</div>
                      </div>
                    </div>
                    <div className="flex items-center gap-2 text-xs">
                      <i className="ri-calendar-line text-[#666666]"></i>
                      <span className="text-[#A0A0A0]">{gameSource.gameDate}</span>
                    </div>
                    <div className="flex items-center gap-2 text-xs">
                      <i className="ri-basketball-line text-[#666666]"></i>
                      <span className="text-[#A0A0A0]">{gameSource.season}</span>
                    </div>
                  </div>
                );
              case 'player':
                const playerSource = dataSource as PlayerDataSource;
                return (
                  <div className="space-y-3 pb-4">
                    {playerSource.headUrl && (
                      <div className="w-20 h-20 rounded-xl overflow-hidden bg-[#1A1A1A] mx-auto">
                        <img src={playerSource.headUrl} alt={playerSource.playerName} className="w-full h-full object-cover" />
                      </div>
                    )}
                    <div className="flex items-center gap-2 text-xs">
                      <i className="ri-user-line text-[#666666]"></i>
                      <span className="text-[#A0A0A0]">{playerSource.playerNameCn || playerSource.playerName}</span>
                    </div>
                    {playerSource.position && (
                      <div className="flex items-center gap-2 text-xs">
                        <i className="ri-map-pin-line text-[#666666]"></i>
                        <span className="px-2 py-1 bg-[#6680FF]/20 text-[#6680FF] rounded-lg text-[10px]">{playerSource.position}</span>
                      </div>
                    )}
                    {playerSource.jerseyNum && (
                      <div className="flex items-center gap-2 text-xs">
                        <i className="ri-shirt-line text-[#666666]"></i>
                        <span className="text-[#A0A0A0]">#{playerSource.jerseyNum}</span>
                      </div>
                    )}
                  </div>
                );
              case 'team':
                const teamSource = dataSource as TeamDataSource;
                return (
                  <div className="space-y-3 pb-4">
                    {teamSource.logoUrl && (
                      <div className="w-20 h-20 rounded-xl overflow-hidden bg-[#1A1A1A] mx-auto">
                        <img src={teamSource.logoUrl} alt={teamSource.teamName} className="w-full h-full object-contain" />
                      </div>
                    )}
                    <div className="flex items-center gap-2 text-xs">
                      <i className="ri-team-line text-[#666666]"></i>
                      <span className="text-[#A0A0A0]">{teamSource.teamNameCn || teamSource.teamName}</span>
                    </div>
                    {teamSource.city && (
                      <div className="flex items-center gap-2 text-xs">
                        <i className="ri-map-pin-line text-[#666666]"></i>
                        <span className="text-[#A0A0A0]">{teamSource.city}</span>
                      </div>
                    )}
                    {teamSource.conference && (
                      <div className="flex items-center gap-2 text-xs">
                        <i className="ri-earth-line text-[#666666]"></i>
                        <span className="px-2 py-1 bg-[#1A1A1A] text-[#A0A0A0] rounded-lg text-[10px]">{teamSource.conference}</span>
                      </div>
                    )}
                    {teamSource.starPlayer && (
                      <div className="flex items-center gap-2 text-xs">
                        <i className="ri-star-line text-[#666666]"></i>
                        <span className="text-[#A0A0A0]">{teamSource.starPlayer}</span>
                      </div>
                    )}
                  </div>
                );
            }
          })()}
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

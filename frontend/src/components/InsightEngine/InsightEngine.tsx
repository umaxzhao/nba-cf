import React, { useState, useEffect } from 'react';

interface Insight {
  id: string;
  type: 'milestone' | 'anomaly' | 'streak' | 'record' | 'trend' | 'comparison' | 'prediction';
  severity: 'high' | 'medium' | 'low';
  title: string;
  titleCn: string;
  description: string;
  data: Record<string, unknown>;
  relatedEntities: { type: 'player' | 'team' | 'game'; id: string | number }[];
  suggestedContent: string;
  createdAt: string;
}

interface InsightEngineProps {
  onSelectInsight?: (insight: Insight) => void;
}

const severityConfig: Record<string, { color: string; icon: string; label: string; bgColor: string }> = {
  high: { color: '#EF4444', icon: 'ri-fire-line', label: '高', bgColor: 'rgba(239,68,68,0.1)' },
  medium: { color: '#F59E0B', icon: 'ri-flashlight-line', label: '中', bgColor: 'rgba(245,158,11,0.1)' },
  low: { color: '#6B7280', icon: 'ri-information-line', label: '低', bgColor: 'rgba(107,114,128,0.1)' },
};

const typeConfig: Record<string, { icon: string; label: string }> = {
  milestone: { icon: 'ri-trophy-line', label: '里程碑' },
  anomaly: { icon: 'ri-pulse-line', label: '异常' },
  streak: { icon: 'ri-fire-line', label: '连击' },
  record: { icon: 'ri-medal-line', label: '纪录' },
  trend: { icon: 'ri-line-chart-line', label: '趋势' },
  comparison: { icon: 'ri-bar-chart-grouped-line', label: '对比' },
  prediction: { icon: 'ri-magic-line', label: '预测' },
};

const InsightEngine: React.FC<InsightEngineProps> = ({ onSelectInsight }) => {
  const [insights, setInsights] = useState<Insight[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(false);
  const [filter, setFilter] = useState<'all' | 'high' | 'medium' | 'low'>('all');

  const fetchInsights = async () => {
    setLoading(true);
    setError(false);
    try {
      const res = await fetch('/api/insights');
      if (!res.ok) throw new Error('fetch failed');
      const data = await res.json();
      setInsights(data.insights || []);
    } catch {
      setError(true);
    }
    setLoading(false);
  };

  useEffect(() => {
    fetchInsights();
  }, []);

  const filtered = filter === 'all' ? insights : insights.filter(i => i.severity === filter);
  const highCount = insights.filter(i => i.severity === 'high').length;
  const mediumCount = insights.filter(i => i.severity === 'medium').length;

  return (
    <div className="flex flex-col h-full bg-[#141414]">
      {/* Header */}
      <div className="p-4 border-b border-white/5">
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-2">
            <i className="ri-lightbulb-flash-line text-[#F59E0B]"></i>
            <h2 className="text-xs font-semibold text-white">数据洞察</h2>
          </div>
          <button
            onClick={fetchInsights}
            disabled={loading}
            className="w-7 h-7 flex items-center justify-center rounded-lg bg-[#1A1A1A] text-[#666666] hover:text-white hover:bg-[#202020] transition-all disabled:opacity-50"
          >
            <i className={`ri-refresh-line text-xs ${loading ? 'animate-spin' : ''}`}></i>
          </button>
        </div>

        {/* Stats */}
        <div className="flex gap-2 mb-3">
          <div className="flex-1 bg-[#1A1A1A] rounded-lg p-2 text-center">
            <div className="text-[14px] font-bold text-[#EF4444]">{highCount}</div>
            <div className="text-[8px] text-[#666666]">高优</div>
          </div>
          <div className="flex-1 bg-[#1A1A1A] rounded-lg p-2 text-center">
            <div className="text-[14px] font-bold text-[#F59E0B]">{mediumCount}</div>
            <div className="text-[8px] text-[#666666]">中优</div>
          </div>
          <div className="flex-1 bg-[#1A1A1A] rounded-lg p-2 text-center">
            <div className="text-[14px] font-bold text-white">{insights.length}</div>
            <div className="text-[8px] text-[#666666]">总计</div>
          </div>
        </div>

        {/* Filter */}
        <div className="flex gap-1">
          {(['all', 'high', 'medium', 'low'] as const).map(f => (
            <button
              key={f}
              onClick={() => setFilter(f)}
              className={`flex-1 py-1 px-1 rounded-md text-[9px] transition-all ${
                filter === f
                  ? 'bg-white text-[#0A0A0A] font-medium'
                  : 'bg-[#1A1A1A] text-[#666666] hover:text-white'
              }`}
            >
              {f === 'all' ? '全部' : f === 'high' ? '高' : f === 'medium' ? '中' : '低'}
            </button>
          ))}
        </div>
      </div>

      {/* Insights List */}
      <div className="flex-1 overflow-y-auto p-3 space-y-2 custom-scrollbar">
        {loading ? (
          <div className="flex items-center justify-center py-12">
            <i className="ri-loader-4-line animate-spin text-[#F59E0B] text-xl"></i>
          </div>
        ) : error ? (
          <div className="flex flex-col items-center justify-center py-12 gap-2">
            <i className="ri-wifi-off-line text-2xl text-[#444]"></i>
            <p className="text-[11px] text-[#666666]">洞察数据加载失败</p>
            <button
              onClick={fetchInsights}
              className="text-[10px] text-[#F59E0B] hover:underline"
            >
              重试
            </button>
          </div>
        ) : filtered.length === 0 ? (
          <div className="text-center py-12">
            <i className="ri-search-line text-2xl text-[#333333] mb-3 block"></i>
            <p className="text-[11px] text-[#666666]">暂无洞察数据</p>
          </div>
        ) : (
          filtered.map(insight => {
            const sev = severityConfig[insight.severity];
            const typeInfo = typeConfig[insight.type] || { icon: 'ri-information-line', label: insight.type };

            return (
              <div
                key={insight.id}
                onClick={() => onSelectInsight?.(insight)}
                className="p-3 rounded-xl bg-[#1A1A1A] hover:bg-[#202020] transition-colors border border-white/5 cursor-pointer group"
                style={{ borderLeftColor: sev.color, borderLeftWidth: 2 }}
              >
                {/* Header */}
                <div className="flex items-center gap-1.5 mb-1.5">
                  <span
                    className="text-[7px] px-1.5 py-0.5 rounded-full font-medium"
                    style={{ backgroundColor: sev.bgColor, color: sev.color }}
                  >
                    <i className={`${sev.icon} text-[8px] mr-0.5`}></i>
                    {sev.label}
                  </span>
                  <span className="text-[7px] px-1.5 py-0.5 rounded-full bg-[#333333] text-[#A0A0A0]">
                    <i className={`${typeInfo.icon} text-[8px] mr-0.5`}></i>
                    {typeInfo.label}
                  </span>
                </div>

                {/* Title */}
                <h3 className="text-[11px] text-white font-medium mb-1 line-clamp-1">
                  {insight.titleCn}
                </h3>

                {/* Description */}
                <p className="text-[9px] text-[#666666] line-clamp-2 mb-2">
                  {insight.description}
                </p>

                {/* Content Suggestion */}
                <div className="flex items-center gap-1 bg-black/30 rounded-lg px-2 py-1.5 group-hover:bg-black/50 transition-colors">
                  <i className="ri-pencil-line text-[8px] text-[#6680FF]"></i>
                  <span className="text-[8px] text-[#A0A0A0] line-clamp-1 flex-1">
                    {insight.suggestedContent}
                  </span>
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
};

export default InsightEngine;

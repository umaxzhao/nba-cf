import React, { useState, useEffect } from 'react';

interface Game {
  gameId: string;
  date: string;
  homeTeam: string;
  visitorTeam: string;
  homeScore: number | null;
  visitorScore: number | null;
  status: string;
  quarterSummaries: string[];
}

interface QuarterSummaryResult {
  quarters: string[];
  gameRecap: string;
}

const statusLabels: Record<string, string> = {
  'Final': '已结束',
  'Live': '进行中',
  'Halftime': '中场休息',
  'Q1': '第一节',
  'Q2': '第二节',
  'Q3': '第三节',
  'Q4': '第四节',
  'OT': '加时',
  'scheduled': '未开始',
};

const GameDayPanel: React.FC = () => {
  const [games, setGames] = useState<Game[]>([]);
  const [loading, setLoading] = useState(false);
  const [generating, setGenerating] = useState<string | null>(null);
  const [summaries, setSummaries] = useState<Record<string, QuarterSummaryResult>>({});
  const [error, setError] = useState<string | null>(null);

  const fetchGames = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch('/api/gameday');
      const data = await res.json();
      setGames(data.games || []);
    } catch {
      setError('无法获取比赛数据');
    }
    setLoading(false);
  };

  useEffect(() => {
    fetchGames();
    // Poll every 30s for "live" games
    const interval = setInterval(fetchGames, 30000);
    return () => clearInterval(interval);
  }, []);

  const handleGenerateSummaries = async (gameId: string) => {
    setGenerating(gameId);
    try {
      const res = await fetch(`/api/gameday/${gameId}/summaries`, { method: 'POST' });
      const data = await res.json();
      setSummaries(prev => ({ ...prev, [gameId]: data }));
      // Update game summaries
      setGames(prev => prev.map(g =>
        g.gameId === gameId ? { ...g, quarterSummaries: data.quarters || [] } : g
      ));
    } catch {
      setError('生成比赛小结失败');
    }
    setGenerating(null);
  };

  const getStatusBadge = (status: string) => {
    const isLive = ['Live', 'Q1', 'Q2', 'Q3', 'Q4', 'OT', 'Halftime'].includes(status);
    return (
      <span className={`text-[10px] px-1.5 py-0.5 rounded ${
        isLive
          ? 'bg-red-500/20 text-red-400 animate-pulse'
          : status === 'Final'
            ? 'bg-white/5 text-[#888]'
            : 'bg-white/5 text-[#666]'
      }`}>
        {isLive ? '🔴 LIVE' : statusLabels[status] || status}
      </span>
    );
  };

  if (loading && games.length === 0) {
    return (
      <div className="p-4 flex items-center justify-center h-full">
        <div className="text-[#666] text-sm">加载比赛数据中...</div>
      </div>
    );
  }

  return (
    <div className="flex flex-col h-full overflow-hidden">
      {/* Header */}
      <div className="px-4 py-3 border-b border-white/5 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <i className="ri-basketball-line text-[#FF6B35]"></i>
          <span className="text-sm font-medium text-white">比赛日</span>
        </div>
        <button
          onClick={fetchGames}
          className="text-[10px] text-[#666] hover:text-white transition-colors"
        >
          <i className="ri-refresh-line mr-0.5"></i>刷新
        </button>
      </div>

      {/* Content */}
      <div className="flex-1 overflow-y-auto p-3 space-y-3 custom-scrollbar">
        {error && (
          <div className="text-xs text-red-400 bg-red-500/5 border border-red-500/10 rounded-lg p-2">
            {error}
          </div>
        )}

        {games.length === 0 && !loading && (
          <div className="text-center py-10">
            <i className="ri-basketball-line text-3xl text-[#333] mb-2"></i>
            <div className="text-sm text-[#666]">今天没有比赛</div>
            <div className="text-xs text-[#444] mt-1">系统将自动在有比赛时推送小结</div>
          </div>
        )}

        {games.map(game => {
          const summary = summaries[game.gameId];
          const isLive = ['Live', 'Q1', 'Q2', 'Q3', 'Q4', 'OT', 'Halftime'].includes(game.status);

          return (
            <div key={game.gameId} className="bg-white/[0.03] border border-white/5 rounded-xl p-3 space-y-2">
              {/* Matchup */}
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <span className="text-xs font-bold text-white">{game.visitorTeam}</span>
                  <span className="text-[10px] text-[#666]">vs</span>
                  <span className="text-xs font-bold text-white">{game.homeTeam}</span>
                </div>
                {getStatusBadge(game.status)}
              </div>

              {/* Score */}
              <div className="flex items-center justify-center gap-3 py-1">
                <span className={`text-lg font-mono font-bold ${
                  game.visitorScore !== null && game.homeScore !== null && game.visitorScore > game.homeScore
                    ? 'text-white' : 'text-[#888]'
                }`}>
                  {game.visitorScore ?? '-'}
                </span>
                <span className="text-[#444] text-sm">-</span>
                <span className={`text-lg font-mono font-bold ${
                  game.visitorScore !== null && game.homeScore !== null && game.homeScore > game.visitorScore
                    ? 'text-white' : 'text-[#888]'
                }`}>
                  {game.homeScore ?? '-'}
                </span>
              </div>

              {/* Generate Summaries Button */}
              <button
                onClick={() => handleGenerateSummaries(game.gameId)}
                disabled={generating === game.gameId}
                className={`w-full text-xs py-1.5 rounded-lg transition-all ${
                  generating === game.gameId
                    ? 'bg-white/5 text-[#666] cursor-wait'
                    : isLive
                      ? 'bg-[#FF6B35]/10 text-[#FF6B35] hover:bg-[#FF6B35]/20'
                      : 'bg-white/5 text-[#888] hover:bg-white/10'
                }`}
              >
                {generating === game.gameId ? (
                  <span><i className="ri-loader-4-line animate-spin mr-1"></i>AI 生成小结中...</span>
                ) : summary ? (
                  <span><i className="ri-check-line mr-1"></i>已生成小结</span>
                ) : (
                  <span><i className="ri-magic-line mr-1"></i>AI 生成节小结</span>
                )}
              </button>

              {/* Quarter Summaries */}
              {summary && (
                <div className="space-y-1.5 pt-1">
                  {summary.quarters.map((q, i) => (
                    <div key={i} className="text-xs bg-black/20 rounded-lg p-2">
                      <span className="text-[#FF6B35] font-medium">Q{i + 1}</span>
                      <span className="text-[#A0A0A0] ml-1.5">{q.replace(/^Q\d+[:：]\s*/, '')}</span>
                    </div>
                  ))}
                  <div className="text-xs bg-[#6680FF]/10 rounded-lg p-2 border border-[#6680FF]/20">
                    <span className="text-[#6680FF] font-medium">全场回顾</span>
                    <div className="text-[#A0A0A0] mt-0.5">{summary.gameRecap}</div>
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
};

export default GameDayPanel;

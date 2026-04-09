import React, { useState, useEffect } from 'react';

interface CalendarDay {
  date: string;
  hasGames: boolean;
  games: {
    gameId: string;
    homeTeam: string;
    visitorTeam: string;
    homeScore: number | null;
    visitorScore: number | null;
    status: string;
  }[];
  contentGenerated: boolean;
  contentCount: number;
  contentTypes: string[];
  autopilotTopics: {
    id: string;
    title: string;
    status: string;
    outputType: string;
  }[];
}

interface CalendarMonth {
  year: number;
  month: number;
  days: CalendarDay[];
  stats: {
    totalGames: number;
    totalContent: number;
    contentCoverage: number;
  };
}

interface ContentCalendarProps {
  onDayClick?: (day: CalendarDay) => void;
}

const ContentCalendar: React.FC<ContentCalendarProps> = ({ onDayClick }) => {
  const [calendar, setCalendar] = useState<CalendarMonth | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(false);
  const [year, setYear] = useState(new Date().getFullYear());
  const [month, setMonth] = useState(new Date().getMonth() + 1);
  const [selectedDay, setSelectedDay] = useState<CalendarDay | null>(null);

  const fetchCalendar = async (y: number, m: number) => {
    setLoading(true);
    setError(false);
    try {
      const res = await fetch(`/api/calendar?year=${y}&month=${m}`);
      if (!res.ok) throw new Error('fetch failed');
      const data = await res.json();
      setCalendar(data);
    } catch {
      setError(true);
    }
    setLoading(false);
  };

  useEffect(() => {
    fetchCalendar(year, month);
  }, [year, month]);

  const prevMonth = () => {
    if (month === 1) {
      setYear(year - 1);
      setMonth(12);
    } else {
      setMonth(month - 1);
    }
  };

  const nextMonth = () => {
    if (month === 12) {
      setYear(year + 1);
      setMonth(1);
    } else {
      setMonth(month + 1);
    }
  };

  // Build calendar grid
  const days = calendar?.days || [];
  const daysInMonth = days.length;
  const firstDayOfWeek = new Date(year, month - 1, 1).getDay(); // 0=Sun

  const monthNames = ['', '1月', '2月', '3月', '4月', '5月', '6月', '7月', '8月', '9月', '10月', '11月', '12月'];
  const weekDays = ['日', '一', '二', '三', '四', '五', '六'];

  const isToday = (day: number) => {
    const today = new Date();
    return day === today.getDate() && month === today.getMonth() + 1 && year === today.getFullYear();
  };

  return (
    <div className="flex flex-col h-full bg-[#141414]">
      {/* Header */}
      <div className="p-4 border-b border-white/5">
        <div className="flex items-center justify-between mb-4">
          <button
            onClick={prevMonth}
            className="w-8 h-8 flex items-center justify-center rounded-lg bg-[#1A1A1A] text-[#A0A0A0] hover:text-white hover:bg-[#202020] transition-all"
          >
            <i className="ri-arrow-left-s-line"></i>
          </button>
          <h2 className="text-sm font-semibold text-white">
            {year}年 {monthNames[month]}
          </h2>
          <button
            onClick={nextMonth}
            className="w-8 h-8 flex items-center justify-center rounded-lg bg-[#1A1A1A] text-[#A0A0A0] hover:text-white hover:bg-[#202020] transition-all"
          >
            <i className="ri-arrow-right-s-line"></i>
          </button>
        </div>

        {/* Stats */}
        {calendar && (
          <div className="grid grid-cols-3 gap-2">
            <div className="bg-[#1A1A1A] rounded-lg p-2 text-center">
              <div className="text-[14px] font-bold text-[#6680FF]">{calendar.stats.totalGames}</div>
              <div className="text-[8px] text-[#666666]">比赛</div>
            </div>
            <div className="bg-[#1A1A1A] rounded-lg p-2 text-center">
              <div className="text-[14px] font-bold text-[#10B981]">{calendar.stats.totalContent}</div>
              <div className="text-[8px] text-[#666666]">内容</div>
            </div>
            <div className="bg-[#1A1A1A] rounded-lg p-2 text-center">
              <div className="text-[14px] font-bold text-[#FF6B35]">{calendar.stats.contentCoverage}%</div>
              <div className="text-[8px] text-[#666666]">覆盖率</div>
            </div>
          </div>
        )}
      </div>

      {/* Calendar Grid */}
      <div className="flex-1 overflow-y-auto p-3 custom-scrollbar">
        {error ? (
          <div className="flex flex-col items-center justify-center h-full gap-2 text-center">
            <i className="ri-wifi-off-line text-2xl text-[#444]"></i>
            <p className="text-[11px] text-[#666666]">日历加载失败</p>
            <button
              onClick={() => fetchCalendar(year, month)}
              className="text-[10px] text-[#6680FF] hover:underline"
            >
              重试
            </button>
          </div>
        ) : loading ? (
          <div className="flex items-center justify-center h-full">
            <i className="ri-loader-4-line animate-spin text-[#6680FF] text-xl"></i>
          </div>
        ) : (
          <div className="grid grid-cols-7 gap-1">
            {/* Week day headers */}
            {weekDays.map(d => (
              <div key={d} className="text-center text-[8px] text-[#666666] py-1">{d}</div>
            ))}

            {/* Empty cells before first day */}
            {Array.from({ length: firstDayOfWeek }).map((_, i) => (
              <div key={`empty-${i}`} className="aspect-square"></div>
            ))}

            {/* Day cells */}
            {days.map((day, idx) => {
              const dayNum = idx + 1;
              const today = isToday(dayNum);

              return (
                <div
                  key={day.date}
                  onClick={() => {
                    setSelectedDay(day);
                    onDayClick?.(day);
                  }}
                  className={`aspect-square rounded-lg p-1 cursor-pointer transition-all border relative ${
                    today
                      ? 'border-[#6680FF] bg-[#6680FF]/10'
                      : day.contentGenerated
                      ? 'border-[#10B981]/30 bg-[#10B981]/5 hover:bg-[#10B981]/10'
                      : day.hasGames
                      ? 'border-white/10 bg-[#1A1A1A] hover:bg-[#202020]'
                      : 'border-transparent hover:bg-[#1A1A1A]'
                  }`}
                >
                  <div className={`text-[9px] font-medium ${today ? 'text-[#6680FF]' : 'text-[#A0A0A0]'}`}>
                    {dayNum}
                  </div>

                  {/* Game indicator */}
                  {day.hasGames && (
                    <div className="flex items-center gap-0.5 mt-0.5">
                      <div className="w-1 h-1 rounded-full bg-[#6680FF]"></div>
                    </div>
                  )}

                  {/* Content indicator */}
                  {day.contentGenerated && (
                    <div className="absolute bottom-0.5 right-0.5">
                      <i className="ri-check-line text-[8px] text-[#10B981]"></i>
                    </div>
                  )}

                  {/* Content type badges */}
                  {day.contentTypes.length > 0 && (
                    <div className="absolute top-0.5 right-0.5 flex gap-0.5">
                      {day.contentTypes.slice(0, 2).map((t, i) => (
                        <div
                          key={i}
                          className={`w-1 h-1 rounded-full ${
                            t === 'article' ? 'bg-[#6680FF]' :
                            t === 'poster' ? 'bg-[#FF6B35]' :
                            t === 'podcast' ? 'bg-[#10B981]' :
                            'bg-[#A78BFA]'
                          }`}
                        ></div>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Day Detail Panel */}
      {selectedDay && (
        <div className="border-t border-white/5 p-3 bg-[#141414]">
          <div className="flex items-center justify-between mb-2">
            <div className="text-[11px] font-medium text-white">
              {selectedDay.date}
              {selectedDay.hasGames && (
                <span className="ml-2 text-[#6680FF]">🏀 {selectedDay.games.length}场比赛</span>
              )}
            </div>
            <button
              onClick={() => setSelectedDay(null)}
              className="text-[#666666] hover:text-white transition-colors"
            >
              <i className="ri-close-line text-sm"></i>
            </button>
          </div>

          {selectedDay.games.length > 0 && (
            <div className="space-y-1.5 mb-2">
              {selectedDay.games.map(g => (
                <div key={g.gameId} className="flex items-center justify-between bg-[#1A1A1A] rounded-lg px-2 py-1.5">
                  <div className="flex items-center gap-1">
                    <span className="text-[10px] text-white font-medium">{g.visitorTeam}</span>
                    {g.homeScore !== null ? (
                      <span className="text-[9px] text-[#6680FF]">
                        {g.visitorScore} - {g.homeScore}
                      </span>
                    ) : (
                      <span className="text-[9px] text-[#666666]">vs</span>
                    )}
                    <span className="text-[10px] text-white font-medium">{g.homeTeam}</span>
                  </div>
                </div>
              ))}
            </div>
          )}

          {selectedDay.autopilotTopics.length > 0 && (
            <div className="space-y-1">
              <div className="text-[9px] text-[#666666]">生成任务</div>
              {selectedDay.autopilotTopics.map(t => (
                <div key={t.id} className="flex items-center gap-1.5 bg-[#1A1A1A] rounded-lg px-2 py-1">
                  <span className={`w-1.5 h-1.5 rounded-full ${
                    t.status === 'completed' ? 'bg-[#10B981]' :
                    t.status === 'generating' ? 'bg-[#6680FF] animate-pulse' :
                    'bg-[#666666]'
                  }`}></span>
                  <span className="text-[9px] text-[#A0A0A0] line-clamp-1">{t.title}</span>
                  <span className="text-[8px] text-[#666666] ml-auto">{t.outputType}</span>
                </div>
              ))}
            </div>
          )}

          {selectedDay.hasGames && selectedDay.autopilotTopics.length === 0 && (
            <div className="text-[9px] text-[#666666] text-center py-2">
              暂无内容生成，点击发现选题
            </div>
          )}
        </div>
      )}

      {/* Legend */}
      <div className="p-3 border-t border-white/5 flex items-center gap-3 text-[8px] text-[#666666]">
        <div className="flex items-center gap-1">
          <div className="w-2 h-2 rounded-full bg-[#6680FF]"></div>
          <span>比赛</span>
        </div>
        <div className="flex items-center gap-1">
          <i className="ri-check-line text-[#10B981] text-[10px]"></i>
          <span>已生成内容</span>
        </div>
        <div className="flex items-center gap-1">
          <div className="w-2 h-2 rounded-full bg-[#FF6B35]"></div>
          <span>海报</span>
        </div>
        <div className="flex items-center gap-1">
          <div className="w-2 h-2 rounded-full bg-[#10B981]"></div>
          <span>播客</span>
        </div>
      </div>
    </div>
  );
};

export default ContentCalendar;

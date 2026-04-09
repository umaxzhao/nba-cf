// Content Calendar service - game schedule + content generation tracking
import { prisma } from './database';

export interface CalendarDay {
  date: string; // YYYY-MM-DD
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

export interface CalendarMonth {
  year: number;
  month: number;
  days: CalendarDay[];
  stats: {
    totalGames: number;
    totalContent: number;
    contentCoverage: number; // percentage of game days with content
  };
}

/**
 * Get calendar data for a given month.
 * Merges game schedule with content generation status.
 */
export async function getCalendar(year: number, month: number): Promise<CalendarMonth> {
  const startDate = `${year}-${String(month).padStart(2, '0')}-01`;
  const endDate = `${year}-${String(month).padStart(2, '0')}-31`;

  // Fetch games for the month
  const games = await prisma.$queryRawUnsafe<Array<{
    game_id: string;
    game_date: string;
    home_team_tricode: string;
    visitor_team_tricode: string;
    home_score: number | null;
    visitor_score: number | null;
    game_status_text: string;
  }>>(`SELECT game_id, game_date, home_team_tricode, visitor_team_tricode, home_score, visitor_score, game_status_text
    FROM data_games
    WHERE game_date >= $1 AND game_date <= $2
    ORDER BY game_date`, startDate, endDate);

  // Fetch topics for the month
  const monthStart = `${year}-${String(month).padStart(2, '0')}-01`;
  const monthEnd = `${year}-${String(month + 1).padStart(2, '0')}-01`;

  let topics: Array<{
    id: string;
    title: string;
    status: string;
    output_type: string;
    created_at: string;
  }> = [];

  try {
    topics = await prisma.$queryRawUnsafe(`SELECT id, title, status, output_type, created_at
      FROM topics
      WHERE created_at >= $1 AND created_at < $2
      ORDER BY created_at`, monthStart, monthEnd);
  } catch {
    // topics table might not exist yet
  }

  // Build day-by-day calendar
  const daysInMonth = new Date(year, month, 0).getDate();
  const days: CalendarDay[] = [];

  for (let day = 1; day <= daysInMonth; day++) {
    const dateStr = `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
    const dayGames = games.filter(g => g.game_date?.startsWith(dateStr));
    const dayTopics = topics.filter(t => t.created_at?.startsWith(dateStr));

    days.push({
      date: dateStr,
      hasGames: dayGames.length > 0,
      games: dayGames.map(g => ({
        gameId: g.game_id,
        homeTeam: g.home_team_tricode || 'TBD',
        visitorTeam: g.visitor_team_tricode || 'TBD',
        homeScore: g.home_score,
        visitorScore: g.visitor_score,
        status: g.game_status_text || 'scheduled',
      })),
      contentGenerated: dayTopics.some(t => t.status === 'completed'),
      contentCount: dayTopics.length,
      contentTypes: [...new Set(dayTopics.map(t => t.output_type))],
      autopilotTopics: dayTopics.map(t => ({
        id: t.id,
        title: t.title,
        status: t.status,
        outputType: t.output_type,
      })),
    });
  }

  const totalGames = games.length;
  const totalContent = topics.length;
  const gameDays = days.filter(d => d.hasGames).length;
  const coveredDays = days.filter(d => d.hasGames && d.contentGenerated).length;
  const contentCoverage = gameDays > 0 ? Math.round((coveredDays / gameDays) * 100) : 0;

  return {
    year,
    month,
    days,
    stats: {
      totalGames,
      totalContent,
      contentCoverage,
    },
  };
}

/**
 * Get content suggestions for days with games but no content.
 */
export function getContentGaps(calendar: CalendarMonth): CalendarDay[] {
  return calendar.days.filter(d => d.hasGames && !d.contentGenerated);
}

/**
 * Generate content suggestions based on upcoming games.
 */
export function suggestContent(calendar: CalendarMonth): Array<{
  date: string;
  suggestion: string;
  gameInfo: string;
  priority: 'high' | 'medium' | 'low';
}> {
  const today = new Date().toISOString().split('T')[0];
  const suggestions: Array<{ date: string; suggestion: string; gameInfo: string; priority: 'high' | 'medium' | 'low' }> = [];

  for (const day of calendar.days) {
    if (!day.hasGames) continue;

    // Past games without content = high priority
    if (day.date < today && !day.contentGenerated) {
      suggestions.push({
        date: day.date,
        suggestion: `回顾 ${day.games.map(g => `${g.homeTeam} vs ${g.visitorTeam}`).join(', ')}`,
        gameInfo: day.games.map(g => `${g.homeTeam} ${g.homeScore ?? '?'} - ${g.visitorScore ?? '?'} ${g.visitorTeam}`).join('\n'),
        priority: 'high',
      });
    }

    // Future games without content plan = medium priority
    if (day.date >= today && day.contentCount === 0) {
      suggestions.push({
        date: day.date,
        suggestion: `前瞻 ${day.games.map(g => `${g.homeTeam} vs ${g.visitorTeam}`).join(', ')}`,
        gameInfo: day.games.map(g => `${g.homeTeam} vs ${g.visitorTeam}`).join('\n'),
        priority: 'medium',
      });
    }
  }

  return suggestions.sort((a, b) => {
    const priorityOrder = { high: 0, medium: 1, low: 2 };
    return priorityOrder[a.priority] - priorityOrder[b.priority];
  });
}

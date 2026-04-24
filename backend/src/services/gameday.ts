// Game Day Mode - real-time game status + quarter summary generation
import { prisma } from './database';

export interface GameDayGame {
  gameId: string;
  date: string;
  homeTeam: string;
  visitorTeam: string;
  homeScore: number | null;
  visitorScore: number | null;
  status: string;
  quarterSummaries: string[];
}

export interface GameDayResponse {
  date: string;
  games: GameDayGame[];
  hasGamesToday: boolean;
}

/**
 * Get today's games with optional AI-generated quarter summaries.
 */
export async function getGameDay(): Promise<GameDayResponse> {
  const today = new Date().toISOString().split('T')[0];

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
    WHERE game_date = $1 OR game_date LIKE $2
    ORDER BY game_date`, today, `${today}%`);

  const gameDayGames: GameDayGame[] = games.map(g => ({
    gameId: g.game_id,
    date: g.game_date || today,
    homeTeam: g.home_team_tricode || 'TBD',
    visitorTeam: g.visitor_team_tricode || 'TBD',
    homeScore: g.home_score,
    visitorScore: g.visitor_score,
    status: g.game_status_text || 'unknown',
    quarterSummaries: [],
  }));

  return {
    date: today,
    games: gameDayGames,
    hasGamesToday: gameDayGames.length > 0,
  };
}

/**
 * Generate quarter-by-quarter summary for a game.
 * Uses game data + newsfeed articles related to the game to create summaries.
 */
export async function generateQuarterSummaries(gameId: string): Promise<{ quarters: string[]; gameRecap: string }> {
  const game = await prisma.$queryRawUnsafe<Array<{
    game_id: string;
    home_team_tricode: string;
    visitor_team_tricode: string;
    home_score: number | null;
    visitor_score: number | null;
    game_status_text: string;
  }>>(`SELECT game_id, home_team_tricode, visitor_team_tricode, home_score, visitor_score, game_status_text
    FROM data_games WHERE game_id = $1 LIMIT 1`, gameId);

  if (game.length === 0) {
    return { quarters: [], gameRecap: '未找到比赛数据' };
  }

  const g = game[0];

  // Find related newsfeed articles via API search
  const { searchArticles } = await import('./newsfeed-api');
  const searchResults = await searchArticles(`${g.home_team_tricode} ${g.visitor_team_tricode}`, 5);
  const articles = searchResults.length > 0
    ? searchResults
    : (await searchArticles(g.home_team_tricode || '', 5));

  const articleContext = articles.map(a => `【${a.source || 'NBA'}】${a.caption}`).join('\n');

  const API_KEY = process.env.DASHSCOPE_API_KEY || '';
  const scoreLine = `${g.visitor_team_tricode} ${g.visitor_score ?? '?'} - ${g.home_score ?? '?'} ${g.home_team_tricode}`;

  const prompt = `请根据以下比赛信息，生成比赛各节（Q1/Q2/Q3/Q4）的小结和全场回顾。

比赛：${scoreLine}
状态：${g.game_status_text || '进行中'}
相关新闻：
${articleContext || '(暂无相关新闻)'}

请按JSON格式输出：
{
  "quarters": ["Q1小结：...", "Q2小结：...", "Q3小结：...", "Q4小结：..."],
  "gameRecap": "全场回顾总结（100字以内）"
}

如果比赛还未结束，请根据当前比分推断各节可能的情况。如果信息不足，可以用"待定"填充未完成的节。`;

  try {
    const response = await fetch('https://dashscope.aliyuncs.com/api/v1/services/aigc/text-generation/generation', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${API_KEY}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: 'qwen-max',
        input: {
          messages: [
            { role: 'system', content: '你是NBA比赛解说员，擅长用简洁生动的语言描述比赛进程。请严格按照JSON格式输出。' },
            { role: 'user', content: prompt }
          ]
        },
        parameters: { result_format: 'message' }
      })
    });

    const data = await response.json();
    const outputText = data.output?.choices?.[0]?.message?.content || '';

    const jsonMatch = outputText.match(/\{[\s\S]*\}/);
    if (jsonMatch) {
      const parsed = JSON.parse(jsonMatch[0]);
      return {
        quarters: parsed.quarters || ['Q1: 待定', 'Q2: 待定', 'Q3: 待定', 'Q4: 待定'],
        gameRecap: parsed.gameRecap || '比赛进行中，请关注实时更新',
      };
    }
  } catch (err) {
    console.error('[GameDay] AI summary error:', err);
  }

  // Fallback
  return {
    quarters: [
      `Q1: ${g.home_team_tricode} vs ${g.visitor_team_tricode} 开场`,
      'Q2: 待定',
      'Q3: 待定',
      'Q4: 待定',
    ],
    gameRecap: `${g.home_team_tricode} vs ${g.visitor_team_tricode} - ${scoreLine}`,
  };
}

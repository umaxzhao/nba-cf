// Insight Engine - automatic detection of data anomalies and milestones
import { prisma } from './database';

export interface Insight {
  id: string;
  type: 'milestone' | 'anomaly' | 'streak' | 'record' | 'trend' | 'comparison' | 'prediction';
  severity: 'high' | 'medium' | 'low';
  title: string;
  titleCn: string;
  description: string;
  data: Record<string, unknown>;
  relatedEntities: { type: 'player' | 'team' | 'game'; id: string | number }[];
  suggestedContent: string; // content idea for creators
  createdAt: string;
}

interface PlayerWithStats {
  id: number;
  full_name: string | null;
  full_name_cn: string | null;
  team_id: number | null;
  position: string | null;
  head_url: string | null;
  currentStats?: {
    points: number;
    rebounds: number;
    assists: number;
    steals: number;
    blocks: number;
    gamesPlayed: number;
    minutesPerGame: number;
  };
}

interface TeamWithStats {
  id: number;
  full_name: string | null;
  abbreviation: string | null;
  nickname: string | null;
  conference: string | null;
  currentRecord?: { wins: number; losses: number; streak: number };
}

interface GameRecord {
  game_id: string;
  game_date: string | null;
  home_team_id: number | null;
  visitor_team_id: number | null;
  home_score: number | null;
  visitor_score: number | null;
  game_status_text: string | null;
}

/**
 * Main insight discovery engine.
 * Analyzes recent games, players, and teams to find noteworthy stories.
 */
export async function discoverInsights(): Promise<Insight[]> {
  const insights: Insight[] = [];

  // Parallel discovery of different insight types
  const [gameInsights, playerInsights, teamInsights] = await Promise.all([
    discoverGameInsights(),
    discoverPlayerInsights(),
    discoverTeamInsights(),
  ]);

  insights.push(...gameInsights, ...playerInsights, ...teamInsights);

  // Sort by severity and recency
  const severityOrder = { high: 0, medium: 1, low: 2 };
  insights.sort((a, b) => severityOrder[a.severity] - severityOrder[b.severity]);

  return insights;
}

/**
 * Discover insights from recent games.
 */
async function discoverGameInsights(): Promise<Insight[]> {
  const insights: Insight[] = [];

  // Get recent completed games
  const recentGames = await prisma.$queryRawUnsafe<Array<GameRecord>>(`
    SELECT game_id, game_date, home_team_id, visitor_team_id, home_score, visitor_score, game_status_text
    FROM data_games
    WHERE game_status_text = 'Final'
      AND home_score IS NOT NULL
      AND visitor_score IS NOT NULL
    ORDER BY game_date DESC
    LIMIT 50
  `);

  for (const game of recentGames) {
    if (!game.home_score || !game.visitor_score) continue;

    const totalScore = game.home_score + game.visitor_score;
    const scoreDiff = Math.abs(game.home_score - game.visitor_score);
    const homeTeam = game.home_team_id ? `Team#${game.home_team_id}` : 'TBD';
    const visitorTeam = game.visitor_team_id ? `Team#${game.visitor_team_id}` : 'TBD';

    // 1. High scoring game (250+)
    if (totalScore >= 260) {
      insights.push({
        id: `insight-game-${game.game_id}-scoring`,
        type: 'record',
        severity: 'high',
        title: `Scoring explosion: ${totalScore} total points`,
        titleCn: `得分狂潮！总分 ${totalScore} 分`,
        description: `${homeTeam} ${game.home_score} - ${game.visitor_score} ${visitorTeam}，总分 ${totalScore} 分创赛季新高`,
        data: { totalScore, homeScore: game.home_score, visitorScore: game.visitor_score },
        relatedEntities: [
          { type: 'team', id: game.home_team_id || 0 },
          { type: 'team', id: game.visitor_team_id || 0 },
        ],
        suggestedContent: `NBA得分盛宴：${homeTeam}与${visitorTeam}对轰${totalScore}分！深度解析两队进攻体系`,
        createdAt: game.game_date || new Date().toISOString(),
      });
    }

    // 2. Nail-biter finish (1-3 point game)
    if (scoreDiff <= 3 && scoreDiff > 0) {
      insights.push({
        id: `insight-game-${game.game_id}-close`,
        type: 'milestone',
        severity: 'high',
        title: `Nail-biter: ${scoreDiff}-point finish`,
        titleCn: `一分之差！${homeTeam} ${game.home_score}-${game.visitor_score} ${visitorTeam}`,
        description: `${homeTeam} 以 ${game.home_score}-${game.visitor_score} 险胜 ${visitorTeam}，分差仅${scoreDiff}分`,
        data: { scoreDiff, homeScore: game.home_score, visitorScore: game.visitor_score },
        relatedEntities: [
          { type: 'game', id: game.game_id },
        ],
        suggestedContent: `最后${scoreDiff}分定胜负！复盘${homeTeam}vs${visitorTeam}关键回合`,
        createdAt: game.game_date || new Date().toISOString(),
      });
    }

    // 3. Blowout (30+ point margin)
    if (scoreDiff >= 30) {
      const winner = game.home_score > game.visitor_score ? homeTeam : visitorTeam;
      const winnerScore = game.home_score > game.visitor_score ? game.home_score : game.visitor_score;
      insights.push({
        id: `insight-game-${game.game_id}-blowout`,
        type: 'anomaly',
        severity: 'medium',
        title: `${winnerScore}-${scoreDiff > winnerScore ? winnerScore - scoreDiff : winnerScore - scoreDiff} blowout`,
        titleCn: `${winner} 狂胜 ${scoreDiff} 分`,
        description: `${winner} 以 ${scoreDiff} 分优势大胜对手`,
        data: { scoreDiff, winner },
        relatedEntities: [{ type: 'team', id: game.home_team_id || 0 }],
        suggestedContent: `${winner}如何制造${scoreDiff}分惨案？战术拆解+赛后反应`,
        createdAt: game.game_date || new Date().toISOString(),
      });
    }
  }

  return insights;
}

/**
 * Discover insights from player performance data.
 */
async function discoverPlayerInsights(): Promise<Insight[]> {
  const insights: Insight[] = [];

  // Get all active players
  const players = await prisma.$queryRawUnsafe<Array<PlayerWithStats>>(`
    SELECT id, full_name, full_name_cn, team_id, position, head_url
    FROM data_players
    WHERE is_active = true
    LIMIT 200
  `);

  // Get recent player stats (simulate from game data since we may not have a stats table)
  const recentGames = await prisma.$queryRawUnsafe<Array<GameRecord>>(`
    SELECT game_id, game_date, home_team_id, visitor_team_id, home_score, visitor_score, game_status_text
    FROM data_games
    WHERE game_status_text = 'Final'
    ORDER BY game_date DESC
    LIMIT 20
  `);

  // Analyze scoring trends from recent games
  for (const player of players) {
    // Detect players on teams with winning streaks
    if (player.team_id) {
      const teamWins = recentGames.filter(g =>
        (g.home_team_id === player.team_id && g.home_score! > g.visitor_score!) ||
        (g.visitor_team_id === player.team_id && g.visitor_score! > g.home_score!)
      ).length;

      if (teamWins >= 5 && recentGames.length >= 8) {
        const winRate = Math.round((teamWins / recentGames.length) * 100);
        insights.push({
          id: `insight-player-${player.id}-hot-team`,
          type: 'streak',
          severity: teamWins >= 8 ? 'high' : 'medium',
          title: `${player.full_name || player.full_name_cn} on hot team`,
          titleCn: `${player.full_name_cn || player.full_name} 球队 ${teamWins}连胜`,
          description: `${player.full_name_cn || player.full_name} 所在球队近${recentGames.length}场赢${teamWins}场，胜率${winRate}%`,
          data: { teamWins, winRate, recentGames: recentGames.length },
          relatedEntities: [{ type: 'player', id: player.id }],
          suggestedContent: `${player.full_name_cn || player.full_name}带领球队豪取${teamWins}连胜，季后赛前景几何？`,
          createdAt: new Date().toISOString(),
        });
      }
    }
  }

  // League-wide scoring anomaly detection
  const recentAvgScore = recentGames.length > 0
    ? recentGames.reduce((sum, g) => sum + (g.home_score || 0) + (g.visitor_score || 0), 0) / recentGames.length
    : 0;

  if (recentAvgScore > 240) {
    insights.push({
      id: 'insight-league-scoring-surge',
      type: 'trend',
      severity: 'medium',
      title: 'League scoring surge',
      titleCn: '联盟得分飙升',
      description: `近${recentGames.length}场比赛场均总分 ${Math.round(recentAvgScore)} 分，远超联盟平均水平`,
      data: { avgScore: Math.round(recentAvgScore), sampleSize: recentGames.length },
      relatedEntities: [],
      suggestedContent: `NBA进入进攻时代？近${recentGames.length}场场均${Math.round(recentAvgScore)}分，三分革命持续发酵`,
      createdAt: new Date().toISOString(),
    });
  }

  return insights;
}

/**
 * Discover insights from team performance.
 */
async function discoverTeamInsights(): Promise<Insight[]> {
  const insights: Insight[] = [];

  const teams = await prisma.$queryRawUnsafe<Array<TeamWithStats>>(`
    SELECT id, full_name, abbreviation, nickname, conference
    FROM data_teams
  `);

  const recentGames = await prisma.$queryRawUnsafe<Array<GameRecord>>(`
    SELECT game_id, game_date, home_team_id, visitor_team_id, home_score, visitor_score, game_status_text
    FROM data_games
    WHERE game_status_text = 'Final'
    ORDER BY game_date DESC
    LIMIT 30
  `);

  for (const team of teams) {
    const teamGames = recentGames.filter(g =>
      g.home_team_id === team.id || g.visitor_team_id === team.id
    );

    if (teamGames.length < 3) continue;

    const wins = teamGames.filter(g =>
      (g.home_team_id === team.id && g.home_score! > g.visitor_score!) ||
      (g.visitor_team_id === team.id && g.visitor_score! > g.home_score!)
    ).length;

    const winRate = Math.round((wins / teamGames.length) * 100);
    const avgScore = Math.round(
      teamGames.reduce((sum, g) => {
        const isHome = g.home_team_id === team.id;
        return sum + (isHome ? g.home_score! : g.visitor_score!);
      }, 0) / teamGames.length
    );

    // Hot team (win rate > 70% in recent games)
    if (winRate >= 75 && teamGames.length >= 5) {
      insights.push({
        id: `insight-team-${team.id}-hot`,
        type: 'streak',
        severity: 'high',
        title: `${team.abbreviation || team.full_name} on fire`,
        titleCn: `${team.full_name || team.abbreviation} 状态火热`,
        description: `${team.full_name || team.abbreviation} 近${teamGames.length}场${wins}胜${teamGames.length - wins}负，胜率${winRate}%`,
        data: { wins, losses: teamGames.length - wins, winRate, avgScore },
        relatedEntities: [{ type: 'team', id: team.id }],
        suggestedContent: `${team.full_name || team.abbreviation}近${teamGames.length}场${wins}胜！深度解析球队蜕变关键因素`,
        createdAt: new Date().toISOString(),
      });
    }

    // Cold team (win rate < 30%)
    if (winRate <= 30 && teamGames.length >= 5) {
      insights.push({
        id: `insight-team-${team.id}-cold`,
        type: 'trend',
        severity: 'medium',
        title: `${team.abbreviation || team.full_name} struggling`,
        titleCn: `${team.full_name || team.abbreviation} 陷入困境`,
        description: `${team.full_name || team.abbreviation} 近${teamGames.length}场仅${wins}胜，胜率${winRate}%`,
        data: { wins, winRate, avgScore },
        relatedEntities: [{ type: 'team', id: team.id }],
        suggestedContent: `${team.full_name || team.abbreviation}怎么了？近${teamGames.length}场仅${wins}胜，问题出在哪？`,
        createdAt: new Date().toISOString(),
      });
    }

    // High scoring team
    if (avgScore >= 125 && teamGames.length >= 3) {
      insights.push({
        id: `insight-team-${team.id}-scoring`,
        type: 'anomaly',
        severity: 'medium',
        title: `${team.abbreviation || team.full_name} averaging ${avgScore} PPG`,
        titleCn: `${team.full_name || team.abbreviation} 场均轰下${avgScore}分`,
        description: `${team.full_name || team.abbreviation} 近${teamGames.length}场场均${avgScore}分，进攻火力凶猛`,
        data: { avgScore, games: teamGames.length },
        relatedEntities: [{ type: 'team', id: team.id }],
        suggestedContent: `场均${avgScore}分！${team.full_name || team.abbreviation}进攻火力联盟第一，他们是怎么做到的？`,
        createdAt: new Date().toISOString(),
      });
    }
  }

  return insights;
}

/**
 * Generate insight report for content planning.
 */
export function generateInsightReport(insights: Insight[]): string {
  const highSeverity = insights.filter(i => i.severity === 'high');
  const mediumSeverity = insights.filter(i => i.severity === 'medium');
  const lowSeverity = insights.filter(i => i.severity === 'low');

  const report: string[] = [];
  report.push('# 📊 数据洞察报告\n');
  report.push(`共发现 ${insights.length} 条洞察信息\n`);

  if (highSeverity.length > 0) {
    report.push('## 🔴 高优先级');
    for (const insight of highSeverity) {
      report.push(`- **${insight.titleCn}**: ${insight.suggestedContent}`);
    }
    report.push('');
  }

  if (mediumSeverity.length > 0) {
    report.push('## 🟡 中优先级');
    for (const insight of mediumSeverity) {
      report.push(`- **${insight.titleCn}**: ${insight.suggestedContent}`);
    }
    report.push('');
  }

  if (lowSeverity.length > 0) {
    report.push('## 🟢 低优先级');
    for (const insight of lowSeverity) {
      report.push(`- **${insight.titleCn}**: ${insight.suggestedContent}`);
    }
    report.push('');
  }

  return report.join('\n');
}

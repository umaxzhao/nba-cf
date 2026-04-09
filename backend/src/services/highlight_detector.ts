// Highlight detection service - analyzes game/player data to identify exciting moments
import { randomUUID } from 'crypto';

export interface HighlightSegment {
  id: string;
  startTime: number; // seconds into the video
  endTime: number;
  type: 'clutch' | 'hot_streak' | 'record' | 'overtime' | 'buzzer_beater' | 'milestone' | 'rivalry';
  title: string;
  description: string;
  excitement: number; // 0-100
  teams?: string[];
  players?: string[];
}

export interface GameStats {
  homeTeam: string;
  visitorTeam: string;
  homeScore: number;
  visitorScore: number;
  quarter: number;
  timeLeft: string;
  homeStats?: TeamStatLine;
  visitorStats?: TeamStatLine;
  topPerformers?: PlayerStatLine[];
  gameEvents?: GameEvent[];
}

export interface TeamStatLine {
  fg: number;
  fga: number;
  threePt: number;
  threePta: number;
  rebounds: number;
  assists: number;
  steals: number;
  blocks: number;
  turnovers: number;
  biggestLead: number;
  longestRun: number;
}

export interface PlayerStatLine {
  name: string;
  team: string;
  points: number;
  rebounds: number;
  assists: number;
  steals: number;
  blocks: number;
  minutes: number;
  isTripleDouble: boolean;
  seasonAvgPoints?: number; // for anomaly detection
}

export interface GameEvent {
  type: 'score' | 'three_pointer' | 'dunk' | 'block' | 'steal' | 'timeout' | 'foul' | 'substitution';
  time: number; // quarter time in seconds (0 = start, 720 = end of quarter)
  quarter: number;
  description: string;
  player?: string;
  team?: string;
}

/**
 * Analyze a game and return highlight segments.
 * Based on score, stats, and events, detects exciting moments.
 */
export function detectHighlights(game: GameStats): HighlightSegment[] {
  const highlights: HighlightSegment[] = [];

  // 1. Clutch time detection (close game in Q4)
  const scoreDiff = Math.abs(game.homeScore - game.visitorScore);
  if (game.quarter === 4 && scoreDiff <= 5) {
    highlights.push({
      id: randomUUID(),
      startTime: 0,
      endTime: 120,
      type: 'clutch',
      title: '关键时刻',
      description: `${game.homeTeam} vs ${game.visitorTeam} 比分胶着，分差仅${scoreDiff}分`,
      excitement: 90 + scoreDiff,
      teams: [game.homeTeam, game.visitorTeam],
    });
  }

  // 2. Overtime detection
  if (game.quarter > 4) {
    highlights.push({
      id: randomUUID(),
      startTime: 0,
      endTime: 300,
      type: 'overtime',
      title: '加时赛',
      description: `${game.homeTeam} vs ${game.visitorTeam} 进入加时`,
      excitement: 95,
      teams: [game.homeTeam, game.visitorTeam],
    });
  }

  // 3. Hot streak detection (longest run > 8 points)
  if (game.homeStats?.longestRun && game.homeStats.longestRun >= 10) {
    highlights.push({
      id: randomUUID(),
      startTime: 60,
      endTime: 180,
      type: 'hot_streak',
      title: `${game.homeTeam} 进攻高潮`,
      description: `${game.homeTeam} 打出 ${game.homeStats.longestRun}-0 攻击波`,
      excitement: 70 + game.homeStats.longestRun * 2,
      teams: [game.homeTeam],
    });
  }
  if (game.visitorStats?.longestRun && game.visitorStats.longestRun >= 10) {
    highlights.push({
      id: randomUUID(),
      startTime: 60,
      endTime: 180,
      type: 'hot_streak',
      title: `${game.visitorTeam} 进攻高潮`,
      description: `${game.visitorTeam} 打出 ${game.visitorStats.longestRun}-0 攻击波`,
      excitement: 70 + game.visitorStats.longestRun * 2,
      teams: [game.visitorTeam],
    });
  }

  // 4. Triple-double detection
  for (const player of game.topPerformers || []) {
    if (player.isTripleDouble) {
      highlights.push({
        id: randomUUID(),
        startTime: 30,
        endTime: 90,
        type: 'milestone',
        title: `${player.name} 三双`,
        description: `${player.name} 砍下 ${player.points}分 ${player.rebounds}篮板 ${player.assists}助攻 三双数据`,
        excitement: 92,
        players: [player.name],
      });
    }

    // 5. Scoring anomaly (significantly above season average)
    if (player.seasonAvgPoints && player.points > player.seasonAvgPoints + 15) {
      highlights.push({
        id: randomUUID(),
        startTime: 20,
        endTime: 80,
        type: 'record',
        title: `${player.name} 爆发`,
        description: `${player.name} 砍下 ${player.points}分，远高于赛季场均 ${player.seasonAvgPoints}分`,
        excitement: 75 + (player.points - player.seasonAvgPoints) * 2,
        players: [player.name],
      });
    }

    // 6. 40+ point performance
    if (player.points >= 40) {
      highlights.push({
        id: randomUUID(),
        startTime: 15,
        endTime: 75,
        type: 'record',
        title: `${player.name} ${player.points}分`,
        description: `${player.name} 狂砍 ${player.points}分`,
        excitement: Math.min(98, 80 + player.points / 5),
        players: [player.name],
      });
    }
  }

  // 7. High scoring game
  const totalScore = game.homeScore + game.visitorScore;
  if (totalScore >= 250) {
    highlights.push({
      id: randomUUID(),
      startTime: 0,
      endTime: 60,
      type: 'record',
      title: '得分大战',
      description: `${game.homeTeam} ${game.homeScore} - ${game.visitorScore} ${game.visitorTeam}，总分 ${totalScore}分`,
      excitement: 70 + (totalScore - 250) / 3,
      teams: [game.homeTeam, game.visitorTeam],
    });
  }

  // 8. Rivalry / close final score
  if (scoreDiff <= 3 && game.quarter >= 4) {
    highlights.push({
      id: randomUUID(),
      startTime: 0,
      endTime: 45,
      type: 'rivalry',
      title: '绝杀时刻',
      description: `${game.homeTeam} ${game.homeScore} - ${game.visitorScore} ${game.visitorTeam} 一分之差`,
      excitement: 97,
      teams: [game.homeTeam, game.visitorTeam],
    });
  }

  // 9. Game events based highlights
  for (const event of game.gameEvents || []) {
    if (event.type === 'three_pointer') {
      highlights.push({
        id: randomUUID(),
        startTime: event.quarter * 120 - 10,
        endTime: event.quarter * 120 + 5,
        type: 'hot_streak',
        title: `${event.player || event.team} 三分`,
        description: event.description,
        excitement: 65,
        players: event.player ? [event.player] : undefined,
        teams: event.team ? [event.team] : undefined,
      });
    }
    if (event.type === 'dunk') {
      highlights.push({
        id: randomUUID(),
        startTime: event.quarter * 120 - 5,
        endTime: event.quarter * 120 + 10,
        type: 'hot_streak',
        title: `${event.player || event.team} 暴扣`,
        description: event.description,
        excitement: 72,
        players: event.player ? [event.player] : undefined,
        teams: event.team ? [event.team] : undefined,
      });
    }
    if (event.type === 'block') {
      highlights.push({
        id: randomUUID(),
        startTime: event.quarter * 120 - 5,
        endTime: event.quarter * 120 + 5,
        type: 'clutch',
        title: `${event.player || event.team} 封盖`,
        description: event.description,
        excitement: 68,
        players: event.player ? [event.player] : undefined,
      });
    }
  }

  // Sort by excitement descending
  highlights.sort((a, b) => b.excitement - a.excitement);

  return highlights;
}

/**
 * Generate highlight timeline for a video of given duration.
 * Maps detected highlights to actual video timestamps.
 */
export function generateHighlightTimeline(
  highlights: HighlightSegment[],
  videoDuration: number,
  maxHighlights: number = 5
): HighlightSegment[] {
  const sorted = [...highlights].sort((a, b) => b.excitement - a.excitement);
  const selected = sorted.slice(0, maxHighlights);

  // Distribute highlights across video timeline
  const segmentDuration = videoDuration / selected.length;

  return selected.map((h, i) => ({
    ...h,
    startTime: i * segmentDuration,
    endTime: (i + 1) * segmentDuration,
  }));
}

/**
 * Generate summary text from highlights for use in video narration.
 */
export function highlightsToNarration(highlights: HighlightSegment[]): string {
  if (highlights.length === 0) return '本场比赛精彩回顾';

  const parts = highlights.map((h, i) => {
    switch (h.type) {
      case 'clutch': return `第${i + 1}节，${h.description}`;
      case 'hot_streak': return `精彩瞬间：${h.description}`;
      case 'record': return `打破纪录：${h.description}`;
      case 'milestone': return `里程碑：${h.description}`;
      case 'overtime': return `加时鏖战：${h.description}`;
      case 'rivalry': return `巅峰对决：${h.description}`;
      default: return h.description;
    }
  });

  return parts.join('。');
}

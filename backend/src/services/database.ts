import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

export interface ArticleSource {
  id: string; // Newsfeed 表使用 String 类型主键
  type: 'article';
  platform: string;
  title: string;
  content?: string;
  author?: string;
  time: string;
  status: string;
  iconClass: string;
  thumbColor: string;
  sourceUrl?: string;
  imageUrl?: string;
}

export interface ImageSource {
  id: string; // Newsfeed 表使用 String 类型主键
  type: 'image';
  platform: string;
  title: string;
  imageUrl: string;
  thumbnailUrl: string;
  time: string;
}

export interface VideoSource {
  id: string; // Newsfeed 表使用 String 类型主键
  type: 'video';
  platform: string;
  title: string;
  thumbnailUrl: string;
  duration: string;
  time: string;
}

// 数据子类型
export type DataSubType = 'game' | 'player' | 'team';

// 比赛数据源
export interface GameDataSource {
  id: string; // DataGame 使用 game_id (String) 作为主键
  type: 'data';
  subType: 'game';
  platform: string;
  title: string;
  gameId: string;
  homeTeam: string;
  visitorTeam: string;
  homeScore: number;
  visitorScore: number;
  season: string;
  gameDate: string;
  time: string;
  iconClass: string;
}

// 球员数据源
export interface PlayerDataSource {
  id: number; // DataPlayer 使用 Int 类型主键
  type: 'data';
  subType: 'player';
  platform: string;
  title: string;
  playerName: string;
  playerNameCn?: string | null;
  teamAbbr?: string | null;
  position?: string | null;
  jerseyNum?: string | null;
  headUrl?: string | null;
  time: string;
  iconClass: string;
}

// 球队数据源
export interface TeamDataSource {
  id: number; // DataTeam 使用 Int 类型主键
  type: 'data';
  subType: 'team';
  platform: string;
  title: string;
  teamName: string;
  teamNameCn?: string | null;
  abbr: string;
  city?: string | null;
  conference?: string | null;
  logoUrl?: string | null;
  starPlayer?: string | null;
  time: string;
  iconClass: string;
}

export type DataSource = GameDataSource | PlayerDataSource | TeamDataSource;

// 获取比赛数据列表
export async function getGameData(limit = 20, offset = 0): Promise<GameDataSource[]> {
  const games = await prisma.dataGame.findMany({
    where: {
      game_status_id: 3, // 已结束的比赛
    },
    orderBy: { game_date: 'desc' },
    take: limit,
    skip: offset,
  });

  return games.map((game) => ({
    id: game.game_id, // DataGame 使用 game_id 作为主键
    type: 'data' as const,
    subType: 'game' as const,
    platform: 'NBA Stats',
    title: `${game.home_team_tricode || 'HOME'} vs ${game.visitor_team_tricode || 'AWAY'}`,
    gameId: game.game_id,
    homeTeam: game.home_team_tricode || '',
    visitorTeam: game.visitor_team_tricode || '',
    homeScore: game.home_score || 0,
    visitorScore: game.visitor_score || 0,
    season: game.season || '2024-25',
    gameDate: game.game_date || '',
    time: game.game_date || '',
    iconClass: 'ri-basketball-line',
  }));
}

// 获取球员数据列表
export async function getPlayerData(limit = 20, offset = 0): Promise<PlayerDataSource[]> {
  const players = await prisma.dataPlayer.findMany({
    where: {
      is_active: true,
    },
    orderBy: { full_name: 'asc' },
    take: limit,
    skip: offset,
  });

  return players.map((player) => ({
    id: player.id, // 使用数据库真实主键
    type: 'data' as const,
    subType: 'player' as const,
    platform: 'NBA Stats',
    title: player.full_name || player.full_name_cn || '未知球员',
    playerName: player.full_name || '',
    playerNameCn: player.full_name_cn,
    teamAbbr: undefined,
    position: player.position,
    jerseyNum: player.jersey_num,
    headUrl: player.head_url,
    time: '',
    iconClass: 'ri-user-line',
  }));
}

// 获取球队数据列表
export async function getTeamData(limit = 20, offset = 0): Promise<TeamDataSource[]> {
  const teams = await prisma.dataTeam.findMany({
    orderBy: { full_name: 'asc' },
    take: limit,
    skip: offset,
  });

  return teams.map((team) => ({
    id: team.id, // 使用数据库真实主键
    type: 'data' as const,
    subType: 'team' as const,
    platform: 'NBA Stats',
    title: team.full_name || team.nickname || '未知球队',
    teamName: team.full_name || '',
    teamNameCn: team.full_name_cn,
    abbr: team.abbreviation || '',
    city: team.city,
    conference: team.conference,
    logoUrl: team.logo_url,
    starPlayer: team.star_player,
    time: '',
    iconClass: 'ri-team-line',
  }));
}

// 获取数据列表（兼容旧接口）
export async function getData(limit = 20, offset = 0): Promise<DataSource[]> {
  return getGameData(limit, offset);
}

// 获取所有分类数据
export async function getAllData(limit = 20): Promise<{
  games: GameDataSource[];
  players: PlayerDataSource[];
  teams: TeamDataSource[];
}> {
  const [games, players, teams] = await Promise.all([
    getGameData(limit),
    getPlayerData(limit),
    getTeamData(limit),
  ]);

  return { games, players, teams };
}

// 获取文章列表
export async function getArticles(limit = 20, offset = 0): Promise<ArticleSource[]> {
  const articles = await prisma.newsfeed.findMany({
    where: {
      status: 'published',
      article_type: 'ARTICLE',
    },
    orderBy: { time: 'desc' },
    take: limit,
    skip: offset,
  });

  return articles.map((article) => ({
    id: article.id, // 使用数据库真实主键
    type: 'article' as const,
    platform: article.source || 'NBA',
    title: article.caption || '无标题',
    content: article.content || undefined,
    author: article.author_text || undefined,
    time: formatTime(article.time),
    status: article.status || 'published',
    iconClass: 'ri-article-line',
    thumbColor: getPlatformColor(article.source || 'NBA'),
    sourceUrl: article.source_url || undefined,
    imageUrl: article.imageUrl || undefined,
  }));
}

// 获取图片列表
export async function getImages(limit = 20, offset = 0): Promise<ImageSource[]> {
  const articles = await prisma.newsfeed.findMany({
    where: {
      status: 'published',
      imageUrl: { not: null },
    },
    orderBy: { time: 'desc' },
    take: limit,
    skip: offset,
  });

  return articles.map((article) => ({
    id: article.id, // 使用数据库真实主键
    type: 'image' as const,
    platform: article.source || 'Getty',
    title: article.caption || 'NBA图片',
    imageUrl: article.imageUrl || '',
    thumbnailUrl: article.imageUrl || '',
    time: formatTime(article.time),
  }));
}

// 获取视频列表
export async function getVideos(limit = 20, offset = 0): Promise<VideoSource[]> {
  // 从 newsfeed 中获取有视频的内容
  const articles = await prisma.newsfeed.findMany({
    where: {
      status: 'published',
      videoUrl: { not: null },
    },
    orderBy: { time: 'desc' },
    take: limit,
    skip: offset,
  });

  return articles.map((article) => ({
    id: article.id, // 使用数据库真实主键
    type: 'video' as const,
    platform: article.source || 'NBA',
    title: article.caption || 'NBA视频',
    thumbnailUrl: article.imageUrl || '',
    duration: '0:00',
    time: formatTime(article.time),
  }));
}


// 辅助函数
function formatTime(date: Date | string | null): string {
  if (!date) return '';
  const d = new Date(date);
  const now = new Date();
  const diff = now.getTime() - d.getTime();
  const hours = Math.floor(diff / (1000 * 60 * 60));
  const days = Math.floor(hours / 24);

  if (hours < 1) return '刚刚';
  if (hours < 24) return `${hours}小时前`;
  if (days < 7) return `${days}天前`;
  return d.toLocaleDateString('zh-CN');
}

function formatDuration(seconds: number): string {
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  return `${mins}:${secs.toString().padStart(2, '0')}`;
}

function getPlatformColor(platform: string): string {
  const colors: Record<string, string> = {
    'ESPN': '#CC0000',
    'X': '#000000',
    'NBA': '#C9082A',
    'Getty': '#0066CC',
    'BR': '#1A1A1A',
  };
  return colors[platform] || '#6680FF';
}

export { prisma };
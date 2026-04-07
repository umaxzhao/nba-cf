import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

export interface ArticleSource {
  id: number;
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
  id: number;
  type: 'image';
  platform: string;
  title: string;
  thumbnailUrl: string;
  time: string;
}

export interface VideoSource {
  id: number;
  type: 'video';
  platform: string;
  title: string;
  thumbnailUrl: string;
  duration: string;
  time: string;
}

export interface DataSource {
  id: number;
  type: 'data';
  platform: string;
  title: string;
  category: string;
  time: string;
  iconClass: string;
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

  return articles.map((article, index) => ({
    id: index + 1,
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

  return articles.map((article, index) => ({
    id: index + 1,
    type: 'image' as const,
    platform: article.source || 'Getty',
    title: article.caption || 'NBA图片',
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

  return articles.map((article, index) => ({
    id: index + 1,
    type: 'video' as const,
    platform: article.source || 'NBA',
    title: article.caption || 'NBA视频',
    thumbnailUrl: article.imageUrl || '',
    duration: '0:00',
    time: formatTime(article.time),
  }));
}

// 获取数据列表
export async function getData(limit = 20, offset = 0): Promise<DataSource[]> {
  // 获取最近比赛数据
  const games = await prisma.dataGame.findMany({
    where: {
      game_status_id: 3, // 已结束的比赛
    },
    orderBy: { game_date: 'desc' },
    take: limit,
    skip: offset,
  });

  return games.map((game, index) => ({
    id: index + 1,
    type: 'data' as const,
    platform: 'NBA Stats',
    title: `${game.home_team_tricode || 'HOME'} vs ${game.visitor_team_tricode || 'AWAY'} - ${game.home_score || 0}:${game.visitor_score || 0}`,
    category: `赛季 ${game.season || '2024-25'}`,
    time: game.game_date || '',
    iconClass: 'ri-bar-chart-box-line',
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
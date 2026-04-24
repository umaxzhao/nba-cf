/**
 * NewsFeed API Client
 * Fetches articles from remote API instead of local database.
 * Base URL: https://nba.uiodesign.com
 */

const API_BASE = process.env.NEWSFEED_API_BASE_URL || 'https://nba.uiodesign.com';

export interface NewsfeedItem {
  id: string;
  type: string;
  time: Date;
  source: string | null;
  caption: string | null;
  content: string | null;
  imageUrl: string | null;
  videoUrl: string | null;
  audioUrl: string | null;
  article_type: string;
  status: string;
  author_text: string | null;
  account_name: string | null;
  views: number;
  likes: number;
  comments: number;
  tags: string[];
}

interface ApiNewsItem {
  id: string;
  type: string;
  time: string;
  source?: string | null;
  caption?: string | null;
  content?: string | null;
  imageUrl?: string | null;
  videoUrl?: string | null;
  audioUrl?: string | null;
  article_type?: string;
  status?: string;
  author_text?: string | null;
  account_name?: string | null;
  views?: number;
  likes?: number;
  comments?: number;
  tags?: string[];
}

interface ApiResponse {
  success: boolean;
  data: ApiNewsItem[];
  items?: ApiNewsItem[];
  pagination?: {
    total: number;
    page: number;
    limit: number;
    totalPages: number;
  };
}

interface ApiSingleResponse {
  id: string;
  type: string;
  time: string;
  source?: string | null;
  caption?: string | null;
  content?: string | null;
  imageUrl?: string | null;
  videoUrl?: string | null;
  audioUrl?: string | null;
  article_type?: string;
  status?: string;
  author_text?: string | null;
  account_name?: string | null;
  views?: number;
  likes?: number;
  comments?: number;
  tags?: string[];
}

interface FeedCacheEntry {
  expiresAt: number;
  items: NewsfeedItem[];
}

const FEED_CACHE_TTL_MS = 30 * 1000;
const feedCache = new Map<string, FeedCacheEntry>();
const inFlightFeedRequests = new Map<string, Promise<NewsfeedItem[]>>();

function mapApiItem(item: ApiNewsItem): NewsfeedItem {
  return {
    id: item.id,
    type: item.type,
    time: new Date(item.time),
    source: item.source ?? null,
    caption: item.caption ?? null,
    content: item.content ?? null,
    imageUrl: item.imageUrl ?? null,
    videoUrl: item.videoUrl ?? null,
    audioUrl: item.audioUrl ?? null,
    article_type: item.article_type || 'ARTICLE',
    status: item.status || 'published',
    author_text: item.author_text ?? item.account_name ?? null,
    account_name: item.account_name ?? null,
    views: item.views ?? 0,
    likes: item.likes ?? 0,
    comments: item.comments ?? 0,
    tags: item.tags ?? [],
  };
}

async function fetchApi(path: string, params?: Record<string, string | number>): Promise<ApiNewsItem[]> {
  const url = new URL(path, API_BASE);
  if (params) {
    for (const [key, value] of Object.entries(params)) {
      url.searchParams.set(key, String(value));
    }
  }

  const response = await fetch(url.toString(), {
    headers: { 'User-Agent': 'NBA-CF/1.0' },
  });

  if (!response.ok) {
    throw new Error(`NewsFeed API error: ${response.status} ${response.statusText}`);
  }

  const json: ApiResponse = await response.json();
  return json.items ?? json.data ?? [];
}

async function getCachedFeed(
  cacheKey: string,
  load: () => Promise<NewsfeedItem[]>
): Promise<NewsfeedItem[]> {
  const cached = feedCache.get(cacheKey);
  const now = Date.now();
  if (cached && cached.expiresAt > now) {
    return cached.items;
  }

  const pending = inFlightFeedRequests.get(cacheKey);
  if (pending) {
    return pending;
  }

  const promise = load()
    .then((items) => {
      feedCache.set(cacheKey, {
        expiresAt: Date.now() + FEED_CACHE_TTL_MS,
        items,
      });
      inFlightFeedRequests.delete(cacheKey);
      return items;
    })
    .catch((error) => {
      inFlightFeedRequests.delete(cacheKey);
      throw error;
    });

  inFlightFeedRequests.set(cacheKey, promise);
  return promise;
}

export async function getPublishedFeed(limit = 20): Promise<NewsfeedItem[]> {
  const cacheKey = `published:${limit}`;
  return getCachedFeed(cacheKey, async () => {
    const items = await fetchApi('/api/news', { page: 1, limit, status: 'published' });
    return items.map(mapApiItem);
  });
}

/**
 * Get recent published articles.
 */
export async function getRecentArticles(limit = 20): Promise<NewsfeedItem[]> {
  return getPublishedFeed(limit);
}

/**
 * Get articles by IDs.
 */
export async function getArticlesByIds(ids: string[]): Promise<NewsfeedItem[]> {
  if (ids.length === 0) return [];
  const items = await fetchApi('/api/news', { ids: ids.join(',') });
  return items
    .filter(item => ids.includes(item.id))
    .map(mapApiItem);
}

/**
 * Get articles with video content.
 */
export async function getVideoArticles(limit = 20): Promise<NewsfeedItem[]> {
  const items = await getPublishedFeed(limit);
  return items
    .filter(item => item.videoUrl)
    .slice(0, limit);
}

/**
 * Get articles with image content.
 */
export async function getImageArticles(limit = 20): Promise<NewsfeedItem[]> {
  const items = await getPublishedFeed(limit);
  return items
    .filter(item => item.imageUrl)
    .slice(0, limit);
}

/**
 * Get a single article by ID.
 */
export async function getArticleById(id: string): Promise<NewsfeedItem | null> {
  const url = new URL(`/api/news/${id}`, API_BASE);
  const response = await fetch(url.toString(), {
    headers: { 'User-Agent': 'NBA-CF/1.0' },
  });

  if (!response.ok) return null;

  const item: ApiSingleResponse = await response.json();
  return mapApiItem(item);
}

/**
 * Search articles.
 */
export async function searchArticles(query: string, limit = 20): Promise<NewsfeedItem[]> {
  const items = await fetchApi('/api/news', { search: query, limit });
  return items.map(mapApiItem);
}

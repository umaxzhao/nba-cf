// 共享类型定义

export interface ArticleSource {
  id: number;
  type: 'article';
  platform: string;
  title: string;
  content: string;
  author: string;
  time: string;
  status: string;
  thumbColor: string;
  iconClass: string;
}

export interface ImageSource {
  id: number;
  type: 'image';
  platform: string;
  title: string;
  imageUrl: string;
  thumbnailUrl: string;
  description: string;
  tags: string[];
  time: string;
}

export interface VideoSource {
  id: number;
  type: 'video';
  platform: string;
  title: string;
  videoUrl: string;
  thumbnailUrl: string;
  duration: string;
  description: string;
  tags: string[];
  time: string;
}

export interface DataSource {
  id: number;
  type: 'data';
  platform: string;
  title: string;
  category: string;
  metrics: { label: string; value: string }[];
  time: string;
  iconClass: string;
}

export type Source = ArticleSource | ImageSource | VideoSource | DataSource;

export type SourceType = 'article' | 'image' | 'video' | 'data';

export interface Message {
  role: 'user' | 'assistant';
  content: string;
}

export interface Output {
  id: number;
  title: string;
  sources: string;
  time: string;
  type: 'article' | 'poster' | 'video' | 'podcast';
  content?: string;
  url?: string;
}

export interface Article {
  title: string;
  content: string;
  highlights: string[];
  sources: number[];
  style: string;
  createdAt: string;
}
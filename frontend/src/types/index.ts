// 共享类型定义

export interface ArticleSource {
  id: string; // Newsfeed 表使用 String 类型主键
  type: 'article';
  platform: string;
  title: string;
  content?: string;
  summary?: string;
  author?: string;
  time: string;
  status: string;
  thumbColor: string;
  iconClass: string;
  imageUrl?: string;
}

export interface ImageSource {
  id: string; // Newsfeed 表使用 String 类型主键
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
  id: string; // Newsfeed 表使用 String 类型主键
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

// Web search result
export interface WebSearchSource {
  id: string;
  type: 'web';
  platform: string;
  title: string;
  summary: string;
  url: string;
  time: string;
  iconClass: string;
}

export type Source = ArticleSource | ImageSource | VideoSource | DataSource | WebSearchSource;

export type SourceType = 'article' | 'image' | 'video' | 'data' | 'web';

export interface Message {
  role: 'user' | 'assistant';
  content: string;
}

export interface Output {
  id: number;
  title: string;
  sources: string;
  time: string;
  type: 'article' | 'image' | 'video' | 'podcast';
  content?: string;
  url?: string;
  imageType?: 'infographic' | 'poster';
}

export interface Article {
  title: string;
  content: string;
  highlights: string[];
  sources: number[];
  style: string;
  createdAt: string;
}

// Agent types
export type AgentType = 'analyst' | 'hupu' | 'creative' | 'media';

export interface Agent {
  id: AgentType;
  name: string;
  nameCn: string;
  description: string;
  icon: string;
  color: string;
  style: string;
}

// Generative UI Card types
export type CardType = 'data-comparison' | 'radar-chart' | 'heatmap' | 'text-card' | 'summary-card';

export interface DataComparisonCard {
  type: 'data-comparison';
  title: string;
  metric: string;
  unit: string;
  items: { label: string; value: number; color?: string }[];
}

export interface RadarChartCard {
  type: 'radar-chart';
  title: string;
  player: string;
  metrics: { label: string; value: number; max: number }[];
}

export interface HeatmapCard {
  type: 'heatmap';
  title: string;
  player: string;
  zones: { zone: string; value: number; label: string }[];
}

export interface TextCard {
  type: 'text-card';
  title: string;
  content: string;
  action?: string;
}

export interface SummaryCard {
  type: 'summary-card';
  title: string;
  points: string[];
  sourceIds?: string[];
}

export type GenerativeCard = DataComparisonCard | RadarChartCard | HeatmapCard | TextCard | SummaryCard;

// Chat message with card support
export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  cards?: GenerativeCard[];
  citations?: Citation[];
  timestamp: number;
  agent?: AgentType;
  pushedToStudio?: boolean;
  contentType?: 'chat' | 'article' | 'image' | 'video' | 'podcast';
  audioUrl?: string;
  audioGenerating?: boolean;
  audioError?: string;
}

// Citation types
export interface Citation {
  index: number;
  sourceId: string | number;
  sourceType: SourceType;
  text: string;
}

// Studio task
export interface StudioTask {
  id: number;
  title: string;
  type: 'article' | 'image' | 'video' | 'podcast' | 'card';
  sources: string;
  time: string;
  content?: string;
  card?: GenerativeCard;
}

// Autopilot Topic
export interface Topic {
  id: string;
  title: string;
  description: string;
  sourceIds: string[];
  status: 'pending' | 'generating' | 'completed' | 'failed';
  agent: string;
  outputType: string;
  createdAt: string;
  publishedAt?: string;
  result?: {
    title: string;
    content: string;
    highlights: string[];
    imageDataUrl?: string;
    imageType?: 'infographic' | 'poster';
    imagePlatform?: string;
  };
}

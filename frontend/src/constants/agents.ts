import { Agent } from '../types';

export const AGENTS: Agent[] = [
  {
    id: 'analyst',
    name: 'analyst',
    nameCn: '分析师',
    description: '数据深度分析，高阶统计',
    icon: 'ri-bar-chart-box-line',
    color: '#6680FF',
    style: 'espn'
  },
  {
    id: 'hupu',
    name: 'hupu',
    nameCn: '球迷',
    description: '接地气社区讨论风格',
    icon: 'ri-chat-smile-2-line',
    color: '#FF6B35',
    style: 'hupu'
  },
  {
    id: 'creative',
    name: 'creative',
    nameCn: '创意',
    description: '爆款内容与多模态创作',
    icon: 'ri-magic-line',
    color: '#A78BFA',
    style: 'viral'
  },
  {
    id: 'media',
    name: 'media',
    nameCn: '媒体',
    description: 'ESPN 资深记者风格',
    icon: 'ri-news-line',
    color: '#10B981',
    style: 'media'
  }
];

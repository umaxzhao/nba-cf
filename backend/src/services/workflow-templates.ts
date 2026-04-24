import { prisma } from './database';

export interface TemplateNode {
  id: string;
  type: string;
  position: { x: number; y: number };
  data: Record<string, any>;
}

export interface TemplateEdge {
  id: string;
  source: string;
  target: string;
  animated?: boolean;
}

export interface WorkflowTemplate {
  id: string;
  name: string;
  description: string;
  icon: string;
  nodes: TemplateNode[];
  edges: TemplateEdge[];
}

const templates: WorkflowTemplate[] = [
  {
    id: 'article-pipeline',
    name: '热点新闻 → 文章 → 图片',
    description: '从网络搜索到文章生成再到图片发布的完整流程',
    icon: 'ri-article-line',
    nodes: [
      { id: 'trigger', type: 'manual_trigger', position: { x: 0, y: 100 }, data: { nodeType: 'manual_trigger', label: '手动触发' } },
      { id: 'search', type: 'web_search', position: { x: 200, y: 100 }, data: { nodeType: 'web_search', config: { query: '', limit: 5 } } },
      { id: 'summarize', type: 'ai_summarize', position: { x: 400, y: 100 }, data: { nodeType: 'ai_summarize', config: {} } },
      { id: 'article', type: 'article_gen', position: { x: 600, y: 50 }, data: { nodeType: 'article_gen', config: { style: 'default' } } },
      { id: 'image', type: 'image_gen', position: { x: 600, y: 200 }, data: { nodeType: 'image_gen', config: { platform: 'xiaohongshu', imageType: 'infographic' } } },
      { id: 'output', type: 'push_to_studio', position: { x: 800, y: 125 }, data: { nodeType: 'push_to_studio' } },
    ],
    edges: [
      { id: 'e1', source: 'trigger', target: 'search' },
      { id: 'e2', source: 'search', target: 'summarize' },
      { id: 'e3', source: 'summarize', target: 'article' },
      { id: 'e4', source: 'summarize', target: 'image' },
      { id: 'e5', source: 'article', target: 'output' },
    ],
  },
  {
    id: 'article-to-podcast',
    name: '文章 → 播客',
    description: '将已生成的文章转为播客脚本并合成音频',
    icon: 'ri-mic-line',
    nodes: [
      { id: 'trigger', type: 'manual_trigger', position: { x: 0, y: 100 }, data: { nodeType: 'manual_trigger', label: '手动触发' } },
      { id: 'article', type: 'article_gen', position: { x: 200, y: 100 }, data: { nodeType: 'article_gen', config: { style: 'default' } } },
      { id: 'podcast', type: 'podcast_gen', position: { x: 400, y: 100 }, data: { nodeType: 'podcast_gen', config: { format: 'debate', speakers: 2 } } },
      { id: 'save', type: 'save_to_db', position: { x: 600, y: 100 }, data: { nodeType: 'save_to_db' } },
    ],
    edges: [
      { id: 'e1', source: 'trigger', target: 'article' },
      { id: 'e2', source: 'article', target: 'podcast' },
      { id: 'e3', source: 'podcast', target: 'save' },
    ],
  },
  {
    id: 'game-to-video',
    name: '比赛数据 → 洞察 → 视频',
    description: '查询比赛数据、检测高光时刻、生成短视频',
    icon: 'ri-basketball-line',
    nodes: [
      { id: 'trigger', type: 'manual_trigger', position: { x: 0, y: 100 }, data: { nodeType: 'manual_trigger', label: '手动触发' } },
      { id: 'query', type: 'data_query', position: { x: 200, y: 100 }, data: { nodeType: 'data_query', config: { queryType: 'games', limit: 1 } } },
      { id: 'highlights', type: 'highlight_detect', position: { x: 400, y: 100 }, data: { nodeType: 'highlight_detect', config: {} } },
      { id: 'video', type: 'video_gen', position: { x: 600, y: 100 }, data: { nodeType: 'video_gen', config: { platform: 'douyin' } } },
      { id: 'output', type: 'push_to_studio', position: { x: 800, y: 100 }, data: { nodeType: 'push_to_studio' } },
    ],
    edges: [
      { id: 'e1', source: 'trigger', target: 'query' },
      { id: 'e2', source: 'query', target: 'highlights' },
      { id: 'e3', source: 'highlights', target: 'video' },
      { id: 'e4', source: 'video', target: 'output' },
    ],
  },
  {
    id: 'full-pipeline',
    name: '全链路发布',
    description: '从内容触发到文章、图片、视频、播客全格式生成',
    icon: 'ri-flashlight-line',
    nodes: [
      { id: 'trigger', type: 'manual_trigger', position: { x: 0, y: 150 }, data: { nodeType: 'manual_trigger', label: '手动触发' } },
      { id: 'article', type: 'article_gen', position: { x: 200, y: 50 }, data: { nodeType: 'article_gen', config: { style: 'default' } } },
      { id: 'image', type: 'image_gen', position: { x: 200, y: 150 }, data: { nodeType: 'image_gen', config: { platform: 'xiaohongshu', imageType: 'infographic' } } },
      { id: 'video', type: 'video_gen', position: { x: 200, y: 250 }, data: { nodeType: 'video_gen', config: { platform: 'douyin' } } },
      { id: 'podcast', type: 'podcast_gen', position: { x: 400, y: 50 }, data: { nodeType: 'podcast_gen', config: { format: 'debate', speakers: 2 } } },
      { id: 'output', type: 'push_to_studio', position: { x: 600, y: 150 }, data: { nodeType: 'push_to_studio' } },
    ],
    edges: [
      { id: 'e1', source: 'trigger', target: 'article' },
      { id: 'e2', source: 'trigger', target: 'image' },
      { id: 'e3', source: 'trigger', target: 'video' },
      { id: 'e4', source: 'article', target: 'podcast' },
      { id: 'e5', source: 'podcast', target: 'output' },
    ],
  },
];

export function getWorkflowTemplates(): WorkflowTemplate[] {
  return templates;
}

export async function createWorkflowFromTemplate(templateId: string): Promise<{ id: string; name: string }> {
  const template = templates.find(t => t.id === templateId);
  if (!template) throw new Error(`Template not found: ${templateId}`);

  const id = `wf-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
  await prisma.$executeRawUnsafe(
    `INSERT INTO workflows (id, name, nodes, edges, created_at, updated_at)
     VALUES ($1, $2, $3, $4, NOW(), NOW())`,
    id,
    template.name,
    JSON.stringify(template.nodes),
    JSON.stringify(template.edges)
  );

  return { id, name: template.name };
}

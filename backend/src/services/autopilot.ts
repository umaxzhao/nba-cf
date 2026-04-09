// Automated content pipeline - topic queue and generation
import { prisma } from './database';
import { getPromptTemplate } from './prompt-templates';

export interface Topic {
  id: string;
  title: string;
  description: string;
  sourceIds: string[];
  status: 'pending' | 'generating' | 'completed' | 'failed';
  agent: 'analyst' | 'hupu' | 'creative';
  outputType: 'article' | 'poster' | 'video' | 'podcast';
  createdAt: string;
  result?: {
    title: string;
    content: string;
    highlights: string[];
  };
}

const topicQueue: Topic[] = [];

// Auto-discover topics from recent articles
export async function discoverTopics(limit = 5): Promise<Topic[]> {
  const recentArticles = await prisma.newsfeed.findMany({
    where: {
      status: 'published',
      article_type: 'ARTICLE',
    },
    orderBy: { time: 'desc' },
    take: limit * 3, // Get more to group into topics
  });

  // Group articles by source/platform to create topic clusters
  const grouped = new Map<string, typeof recentArticles>();
  for (const article of recentArticles) {
    const key = article.source || 'general';
    if (!grouped.has(key)) grouped.set(key, []);
    grouped.get(key)!.push(article);
  }

  const topics: Topic[] = [];
  for (const [source, articles] of grouped.entries()) {
    if (articles.length === 0) continue;

    const articleIds = articles.slice(0, 3).map(a => a.id);
    const firstArticle = articles[0];

    topics.push({
      id: `topic-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      title: `${source} 热门话题`,
      description: firstArticle.caption?.slice(0, 50) + '...' || '自动发现的热点话题',
      sourceIds: articleIds,
      status: 'pending',
      agent: 'analyst',
      outputType: 'article',
      createdAt: new Date().toISOString(),
    });

    if (topics.length >= limit) break;
  }

  return topics;
}

// Queue a topic for generation
export function queueTopic(topic: Omit<Topic, 'id' | 'createdAt' | 'status'>): Topic {
  const newTopic: Topic = {
    ...topic,
    id: `topic-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    createdAt: new Date().toISOString(),
    status: 'pending',
  };

  topicQueue.push(newTopic);
  return newTopic;
}

// Get all queued/completed topics
export function getTopics(): Topic[] {
  return [...topicQueue];
}

// Process a topic and generate content
export async function processTopic(topicId: string): Promise<Topic | null> {
  const topic = topicQueue.find(t => t.id === topicId);
  if (!topic || topic.status !== 'pending') return null;

  topic.status = 'generating';

  try {
    const API_KEY = process.env.DASHSCOPE_API_KEY || '';
    const MODEL = 'qwen-max';

    // Fetch source content
    const articles = await prisma.newsfeed.findMany({
      where: { id: { in: topic.sourceIds } }
    });

    const sourceContext = articles.map(a =>
      `【${a.source || 'NBA'}】${a.caption || '无标题'}\n内容: ${a.content || a.caption || '(无详细内容)'}`
    ).join('\n\n');

    const stylePrompt = getPromptTemplate(topic.agent);
    const prompt = `${stylePrompt}\n\n请根据以下素材自动生成一篇NBA分析文章：\n\n${sourceContext}\n\n请按以下JSON格式输出：\n{\n  "title": "文章标题",\n  "content": "正文内容（分段，每段之间用\\n\\n分隔）",\n  "highlights": ["数据亮点1", "数据亮点2", "数据亮点3"]\n}`;

    const response = await fetch('https://dashscope.aliyuncs.com/api/v1/services/aigc/text-generation/generation', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${API_KEY}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: MODEL,
        input: {
          messages: [
            { role: 'system', content: '你是专业的NBA内容编辑，擅长撰写篮球分析文章。请严格按照JSON格式输出。' },
            { role: 'user', content: prompt }
          ]
        },
        parameters: {
          result_format: 'message'
        }
      })
    });

    const data = await response.json();
    const outputText = data.output?.choices?.[0]?.message?.content || '';

    // Parse JSON
    try {
      const jsonMatch = outputText.match(/\{[\s\S]*\}/);
      if (jsonMatch) {
        const parsed = JSON.parse(jsonMatch[0]);
        topic.result = {
          title: parsed.title || topic.title,
          content: parsed.content || outputText,
          highlights: parsed.highlights || []
        };
      } else {
        topic.result = {
          title: topic.title,
          content: outputText,
          highlights: []
        };
      }
    } catch {
      topic.result = {
        title: topic.title,
        content: outputText,
        highlights: []
      };
    }

    topic.status = 'completed';
  } catch (error) {
    console.error('Topic processing error:', error);
    topic.status = 'failed';
  }

  return topic;
}

// Auto-process all pending topics
export async function processAllPending(): Promise<Topic[]> {
  const results: Topic[] = [];

  for (const topic of topicQueue) {
    if (topic.status === 'pending') {
      const result = await processTopic(topic.id);
      if (result) results.push(result);
    }
  }

  return results;
}

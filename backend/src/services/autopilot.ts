// Automated content pipeline - topic queue backed by PostgreSQL
import { prisma } from './database';
import { getPromptTemplate } from './prompt-templates';
import { generatePoster, platformPresets } from './poster-gen';
import { generateImage, ImageGenConfig } from './image-gen';
import { generateSimpleVideo } from './video_worker';
import { textToSpeech } from './tts';

export interface Topic {
  id: string;
  title: string;
  description: string;
  sourceIds: string[];
  status: 'pending' | 'generating' | 'completed' | 'failed';
  agent: 'analyst' | 'hupu' | 'creative';
  outputType: 'article' | 'image' | 'video' | 'podcast';
  createdAt: string;
  result?: {
    title: string;
    content: string;
    highlights: string[];
  };
}

function toTopic(row: Record<string, unknown>): Topic {
  return {
    id: row.id as string,
    title: row.title as string,
    description: (row.description as string) || '',
    sourceIds: row.sourceIds as string[],
    status: row.status as Topic['status'],
    agent: row.agent as Topic['agent'],
    outputType: (row.outputType as Topic['outputType']) || 'article',
    createdAt: (row.createdAt as Date)?.toISOString() || new Date().toISOString(),
    result: row.result as Topic['result'] | undefined,
  };
}

// Smart topic clustering using AI to generate meaningful topic titles
async function generateTopicInfo(articles: Array<{ caption?: string | null; source?: string | null }>): Promise<{ title: string; description: string; keywords: string[] }> {
  const API_KEY = process.env.DASHSCOPE_API_KEY || '';
  const titles = articles.slice(0, 3).map(a => a.caption || '').filter(Boolean).join('\n');

  try {
    const response = await fetch('https://dashscope.aliyuncs.com/api/v1/services/aigc/text-generation/generation', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${API_KEY}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: 'qwen-max',
        input: {
          messages: [
            { role: 'system', content: '你是NBA内容编辑，擅长从多篇新闻中提炼核心话题，生成吸引人的选题标题和简介。请严格按JSON格式输出。' },
            { role: 'user', content: `以下是几篇NBA新闻的标题，请分析它们的共同主题，生成一个吸引人的选题标题和简短描述：\n\n${titles}\n\n按JSON格式输出：\n{"title": "吸引人的选题标题（15字以内）", "description": "一句话简介（50字以内）", "keywords": ["关键词1", "关键词2"]}` }
          ]
        },
        parameters: { result_format: 'message' }
      })
    });

    const data = await response.json();
    const outputText = data.output?.choices?.[0]?.message?.content || '';
    const jsonMatch = outputText.match(/\{[\s\S]*\}/);
    if (jsonMatch) {
      return JSON.parse(jsonMatch[0]);
    }
  } catch {
    // fallback to simple grouping
  }

  return {
    title: `${articles[0].source || 'NBA'} 热点`,
    description: articles[0].caption?.slice(0, 50) || '自动发现的话题',
    keywords: [],
  };
}

// Auto-discover topics from recent articles with smart clustering
export async function discoverTopics(limit = 5): Promise<Topic[]> {
  const { getRecentArticles } = await import('./newsfeed-api');
  const recentArticles = await getRecentArticles(limit * 3);

  if (recentArticles.length === 0) return [];

  const outputTypes: Topic['outputType'][] = ['article', 'image', 'video', 'podcast'];
  const agents: Topic['agent'][] = ['analyst', 'creative', 'hupu', 'analyst'];

  // Use AI to generate smart topic info
  const topicInfo = await generateTopicInfo(recentArticles);

  const articleIds = recentArticles.slice(0, 5).map(a => a.id);
  const topics: Topic[] = [];

  for (let i = 0; i < Math.min(limit, 1); i++) {
    const startIdx = Math.floor((i * recentArticles.length) / limit);
    const endIdx = Math.min(startIdx + 3, recentArticles.length);
    const chunk = recentArticles.slice(startIdx, endIdx);
    if (chunk.length === 0) break;

    const chunkIds = chunk.map(a => a.id);
    const outputType = outputTypes[i % outputTypes.length];
    const agent = agents[i % agents.length];

    topics.push({
      id: `topic-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      title: topicInfo.title,
      description: topicInfo.description,
      sourceIds: chunkIds,
      status: 'pending',
      agent,
      outputType,
      createdAt: new Date().toISOString(),
    });
  }

  return topics;
}

// Queue a topic for generation (persisted to DB)
export async function queueTopic(topic: Omit<Topic, 'id' | 'createdAt' | 'status'>): Promise<Topic> {
  const id = `topic-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;

  const row = await prisma.topic.create({
    data: {
      id,
      title: topic.title,
      description: topic.description,
      sourceIds: topic.sourceIds,
      agent: topic.agent,
      outputType: topic.outputType,
      status: 'pending',
    },
  });

  return toTopic(row as unknown as Record<string, unknown>);
}

// Get all topics from DB
export async function getTopics(): Promise<Topic[]> {
  const rows = await prisma.topic.findMany({
    orderBy: { createdAt: 'desc' },
  });

  return rows.map(r => toTopic(r as unknown as Record<string, unknown>));
}

/**
 * Generate an image for a topic.
 * Uses AI to generate image content, then renders via Canvas API or external models.
 */
async function processImageTopic(topicId: string, row: Record<string, unknown>): Promise<Topic | null> {
  const API_KEY = process.env.DASHSCOPE_API_KEY || '';

  // Fetch source content
  const { getArticlesByIds } = await import('./newsfeed-api');
  const articles = await getArticlesByIds(row.sourceIds as string[]);

  const sourceContext = articles.map(a =>
    `【${a.source || 'NBA'}】${a.caption || '无标题'}\n内容: ${a.content || a.caption || '(无详细内容)'}`
  ).join('\n\n');

  // Generate image content via AI
  const prompt = `请根据以下NBA素材，生成一段适合社交媒体的短文案（100字以内），并提取2-3个数据亮点。
请按以下JSON格式输出：
{
  "title": "吸引人的标题",
  "content": "短文案内容",
  "highlights": ["亮点1", "亮点2"]
}

素材：
${sourceContext}`;

  const response = await fetch('https://dashscope.aliyuncs.com/api/v1/services/aigc/text-generation/generation', {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${API_KEY}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      model: 'qwen-max',
      input: {
        messages: [
          { role: 'system', content: '你是NBA社交媒体编辑，擅长写简短吸引人的帖子。请严格按照JSON格式输出。' },
          { role: 'user', content: prompt }
        ]
      },
      parameters: { result_format: 'message' }
    })
  });

  const data = await response.json();
  const outputText = data.output?.choices?.[0]?.message?.content || '';

  // Parse image content
  let imageContent: { title: string; content: string; highlights: string[] };
  try {
    const jsonMatch = outputText.match(/\{[\s\S]*\}/);
    if (jsonMatch) {
      imageContent = JSON.parse(jsonMatch[0]);
    } else {
      imageContent = { title: row.title as string, content: outputText.slice(0, 200), highlights: [] };
    }
  } catch {
    imageContent = { title: row.title as string, content: outputText.slice(0, 200), highlights: [] };
  }

  // Default to xiaohongshu platform for autopilot images, using infographic type
  const platform = 'xiaohongshu';
  const imageType: 'infographic' | 'poster' = 'infographic';
  const preset = platformPresets[platform];

  const imageResult = await generatePoster({
    platform,
    title: imageContent.title,
    content: imageContent.content,
    highlights: imageContent.highlights,
    accentColor: preset.accentColor,
    backgroundColor: preset.backgroundColor,
    imageType,
  });

  const result = {
    title: imageContent.title,
    content: imageContent.content,
    highlights: imageContent.highlights,
    imageDataUrl: imageResult.dataUrl,
    imageType: imageType,
    imagePlatform: platform,
  };

  const updated = await prisma.topic.update({
    where: { id: topicId },
    data: { status: 'completed', result },
  });

  return toTopic(updated as unknown as Record<string, unknown>);
}

// Generate video content for a topic
async function processVideoTopic(topicId: string, row: Record<string, unknown>): Promise<Topic | null> {
  const { getArticlesByIds } = await import('./newsfeed-api');
  const articles = await getArticlesByIds(row.sourceIds as string[]);

  const sourceContext = articles.map(a =>
    `【${a.source || 'NBA'}】${a.caption || '无标题'}\n内容: ${a.content || a.caption || '(无详细内容)'}`
  ).join('\n\n');

  // Use LLM to generate video script
  const API_KEY = process.env.DASHSCOPE_API_KEY || '';
  const prompt = `你是一位NBA短视频创作者，擅长制作精彩的NBA集锦和分析短视频。请根据以下素材，生成一个短视频脚本。

素材：
${sourceContext}

请按以下JSON格式输出：
{
  "title": "视频标题",
  "script": "视频解说文案（简短有力，适合口语表达，300字以内）",
  "highlights": ["亮点1", "亮点2", "亮点3"]
}`;

  const response = await fetch('https://dashscope.aliyuncs.com/api/v1/services/aigc/text-generation/generation', {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${API_KEY}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      model: 'qwen-max',
      input: {
        messages: [
          { role: 'system', content: '你是NBA短视频创作者，擅长撰写简洁有感染力的视频文案。请严格按JSON格式输出。' },
          { role: 'user', content: prompt }
        ]
      },
      parameters: { result_format: 'message' }
    })
  });

  const data = await response.json();
  const outputText = data.output?.choices?.[0]?.message?.content || '';

  let videoContent: { title: string; script: string; highlights: string[] };
  try {
    const jsonMatch = outputText.match(/\{[\s\S]*\}/);
    if (jsonMatch) {
      videoContent = JSON.parse(jsonMatch[0]);
    } else {
      videoContent = { title: row.title as string, script: outputText.slice(0, 300), highlights: [] };
    }
  } catch {
    videoContent = { title: row.title as string, script: outputText.slice(0, 300), highlights: [] };
  }

  // Generate TTS audio for the video script
  let audioUrl = '';
  try {
    const ttsResult = await textToSpeech(videoContent.script, 'Derek', 'mp3');
    audioUrl = ttsResult.audioUrl;
  } catch (err) {
    console.error('TTS failed, continuing without audio:', err);
  }

  // Generate video (use simple video with title card)
  const videoResult = await generateSimpleVideo(
    videoContent.title,
    videoContent.script,
    'douyin',
    '#1a1a2e'
  );

  const result = {
    title: videoContent.title,
    content: videoContent.script,
    highlights: videoContent.highlights,
    videoUrl: videoResult.videoUrl,
    duration: videoResult.duration,
  };

  const updated = await prisma.topic.update({
    where: { id: topicId },
    data: { status: 'completed', result },
  });

  return toTopic(updated as unknown as Record<string, unknown>);
}

// Generate podcast content for a topic
async function processPodcastTopic(topicId: string, row: Record<string, unknown>): Promise<Topic | null> {
  const { getArticlesByIds } = await import('./newsfeed-api');
  const articles = await getArticlesByIds(row.sourceIds as string[]);

  const sourceContext = articles.map(a =>
    `【${a.source || 'NBA'}】${a.caption || '无标题'}\n内容: ${a.content || a.caption || '(无详细内容)'}`
  ).join('\n\n');

  const API_KEY = process.env.DASHSCOPE_API_KEY || '';
  const prompt = `你是一位NBA播客主持人，擅长用轻松有趣的方式讨论NBA话题。请根据以下素材，生成一段双人对谈播客脚本。

素材：
${sourceContext}

请按以下JSON格式输出：
{
  "title": "播客标题",
  "host_a": "女主持人的台词（负责开场欢迎、引入话题、主要观点）",
  "host_b": "男主持人的台词（负责回应、补充观点、对话互动）",
  "highlights": ["精彩观点1", "精彩观点2", "精彩观点3"]
}`;

  const response = await fetch('https://dashscope.aliyuncs.com/api/v1/services/aigc/text-generation/generation', {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${API_KEY}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      model: 'qwen-max',
      input: {
        messages: [
          { role: 'system', content: '你是NBA播客主持人，擅长用轻松对话的方式讨论篮球话题。请严格按JSON格式输出。' },
          { role: 'user', content: prompt }
        ]
      },
      parameters: { result_format: 'message' }
    })
  });

  const data = await response.json();
  const outputText = data.output?.choices?.[0]?.message?.content || '';

  let podcastContent: { title: string; host_a: string; host_b: string; highlights: string[] };
  try {
    const jsonMatch = outputText.match(/\{[\s\S]*\}/);
    if (jsonMatch) {
      podcastContent = JSON.parse(jsonMatch[0]);
    } else {
      podcastContent = { title: row.title as string, host_a: '', host_b: outputText.slice(0, 200), highlights: [] };
    }
  } catch {
    podcastContent = { title: row.title as string, host_a: '', host_b: outputText.slice(0, 200), highlights: [] };
  }

  // Generate TTS using Doubao Podcast TTS (多角色对话)
  let audioUrl = '';
  try {
    const { generatePodcastDoubao } = await import('./tts-doubao');
    const script = `女主持人：${podcastContent.host_a || ''}\n\n男主持人：${podcastContent.host_b || ''}`;
    const ttsResult = await generatePodcastDoubao(script, {
      speakerInfo: {
        speakers: {
          '女主持人': {
            speaker_id: 'zh_female_shuangkuaisisi_emo_v2_mars_bigtts',
            description: '多情感',
          },
          '男主持人': {
            speaker_id: 'zh_male_dayi_uranus_bigtts',
            description: '沉稳男声',
          },
        },
        random_order: false,
      },
      format: 'mp3',
    });
    audioUrl = ttsResult.audioUrl;
  } catch (err) {
    console.error('Podcast TTS failed, continuing with partial audio:', err);
  }

  const result = {
    title: podcastContent.title,
    content: `${podcastContent.host_a}\n\n${podcastContent.host_b}`,
    highlights: podcastContent.highlights,
    audioUrl,
  };

  const updated = await prisma.topic.update({
    where: { id: topicId },
    data: { status: 'completed', result },
  });

  return toTopic(updated as unknown as Record<string, unknown>);
}

// Process a topic and generate content
export async function processTopic(topicId: string): Promise<Topic | null> {
  const row = await prisma.topic.findUnique({ where: { id: topicId } });
  if (!row || row.status !== 'pending') return null;

  // Mark as generating
  await prisma.topic.update({
    where: { id: topicId },
    data: { status: 'generating' },
  });

  try {
    const outputType = row.outputType as Topic['outputType'];

    // Handle image generation (includes legacy poster type)
    if (outputType === 'image' || outputType === ('poster' as any)) {
      return await processImageTopic(topicId, row);
    }

    // Handle video generation
    if (outputType === 'video') {
      return await processVideoTopic(topicId, row);
    }

    // Handle podcast generation
    if (outputType === 'podcast') {
      return await processPodcastTopic(topicId, row);
    }

    // Handle article generation (default)
    const API_KEY = process.env.DASHSCOPE_API_KEY || '';
    const MODEL = 'qwen-max';

    // Fetch source content
    const { getArticlesByIds } = await import('./newsfeed-api');
    const articles = await getArticlesByIds(row.sourceIds as string[]);

    const sourceContext = articles.map(a =>
      `【${a.source || 'NBA'}】${a.caption || '无标题'}\n内容: ${a.content || a.caption || '(无详细内容)'}`
    ).join('\n\n');

    const stylePrompt = getPromptTemplate(row.agent as string);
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
    let result: Topic['result'];
    try {
      const jsonMatch = outputText.match(/\{[\s\S]*\}/);
      if (jsonMatch) {
        const parsed = JSON.parse(jsonMatch[0]);
        result = {
          title: parsed.title || row.title,
          content: parsed.content || outputText,
          highlights: parsed.highlights || []
        };
      } else {
        result = {
          title: row.title,
          content: outputText,
          highlights: []
        };
      }
    } catch {
      result = {
        title: row.title,
        content: outputText,
        highlights: []
      };
    }

    const updated = await prisma.topic.update({
      where: { id: topicId },
      data: { status: 'completed', result },
    });

    return toTopic(updated as unknown as Record<string, unknown>);
  } catch (error) {
    console.error('Topic processing error:', error);
    const updated = await prisma.topic.update({
      where: { id: topicId },
      data: { status: 'failed' },
    });
    return toTopic(updated as unknown as Record<string, unknown>);
  }
}

// Auto-process all pending topics
export async function processAllPending(): Promise<Topic[]> {
  const pending = await prisma.topic.findMany({
    where: { status: 'pending' },
    orderBy: { createdAt: 'asc' },
  });

  const results: Topic[] = [];
  for (const row of pending) {
    const result = await processTopic(row.id);
    if (result) results.push(result);
  }

  return results;
}

import { prisma } from './database';
import { getPromptTemplate } from './prompt-templates';
import { generatePoster, platformPresets } from './poster-gen';
import { getSoulConfig } from './agent-memory';
import { textToSpeech } from './tts';
import { generateSimpleVideo } from './video_worker';

interface Topic {
  outputType: 'article' | 'poster' | 'video' | 'podcast';
}

export interface AgentPosition {
  x: number;
  y: number;
  state: 'idle' | 'moving' | 'working' | 'thinking';
  currentTask: string | null;
  tasksCompleted: number;
}

export const agentPositions: Record<string, AgentPosition> = {
  crawler: { x: 15, y: 20, state: 'idle', currentTask: null, tasksCompleted: 0 },
  editor: { x: 40, y: 25, state: 'idle', currentTask: null, tasksCompleted: 0 },
  posterDesigner: { x: 70, y: 20, state: 'idle', currentTask: null, tasksCompleted: 0 },
  podcastScripter: { x: 50, y: 40, state: 'idle', currentTask: null, tasksCompleted: 0 },
  videoEditor: { x: 75, y: 45, state: 'idle', currentTask: null, tasksCompleted: 0 },
};

type AgentId = keyof typeof agentPositions;

// SSE subscribers
type SSECallback = (data: string) => void;
let sseSubscribers: SSECallback[] = [];

export function subscribeSSE(callback: SSECallback): () => void {
  sseSubscribers.push(callback);
  return () => { sseSubscribers = sseSubscribers.filter(cb => cb !== callback); };
}

function emitEvent(event: { type: string; agent: string; data?: unknown }) {
  const payload = JSON.stringify(event);
  for (const cb of sseSubscribers) cb(`data: ${payload}\n\n`);
}

async function logActivity(agentType: string, action: string, taskId: string | null, status: string, details: Record<string, unknown> = {}) {
  try {
    await prisma.agentActivity.create({
      data: { agentType, action, taskId, status, details: details as object },
    });
    emitEvent({ type: 'activity', agent: agentType, data: { action, taskId, status, details } });
  } catch (e) {
    console.error('[Activity Log] Error:', e);
  }
}

function setAgentState(id: AgentId, state: AgentPosition['state'], taskId: string | null = null) {
  agentPositions[id].state = state;
  if (taskId !== null) agentPositions[id].currentTask = taskId;
  emitEvent({
    type: 'state_change',
    agent: id,
    data: { state, taskId, tasksCompleted: agentPositions[id].tasksCompleted },
  });
}

function setAgentPosition(id: AgentId, x: number, y: number) {
  agentPositions[id].x = x;
  agentPositions[id].y = y;
  emitEvent({ type: 'position_change', agent: id, data: { x, y } });
}

async function fetchSources(sourceIds: string[]) {
  const { getArticlesByIds } = await import('./newsfeed-api');
  const articles = await getArticlesByIds(sourceIds);
  return articles.map(a =>
    `【${a.source || 'NBA'}】${a.caption || '无标题'}\n${a.content || a.caption || '(无详细内容)'}`
  ).join('\n\n');
}

function parseAIResponse(outputText: string, fallbackTitle: string): { title: string; content: string; highlights: string[] } {
  try {
    const jsonMatch = outputText.match(/\{[\s\S]*\}/);
    if (jsonMatch) {
      const parsed = JSON.parse(jsonMatch[0]);
      return {
        title: parsed.title || fallbackTitle,
        content: parsed.content || outputText,
        highlights: parsed.highlights || [],
      };
    }
  } catch { /* fall through */ }
  return { title: fallbackTitle, content: outputText, highlights: [] };
}

async function callAI(systemPrompt: string, userPrompt: string, model = 'qwen-max'): Promise<string> {
  const API_KEY = process.env.DASHSCOPE_API_KEY || '';
  const response = await fetch('https://dashscope.aliyuncs.com/api/v1/services/aigc/text-generation/generation', {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${API_KEY}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      model,
      input: {
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: userPrompt },
        ],
      },
      parameters: { result_format: 'message' },
    }),
  });
  const data = await response.json();
  return data.output?.choices?.[0]?.message?.content || '';
}

// --- Crawler: discovers topics from recent newsfeed ---
async function crawlerTick() {
  const soul = await getSoulConfig('crawler');
  if (!soul.enabled) { agentPositions.crawler.state = 'idle'; return; }

  setAgentState('crawler', 'working');

  const { getRecentArticles } = await import('./newsfeed-api');
  const recentArticles = await getRecentArticles(15);

  // Generate smart topic title using AI
  const titles = recentArticles.slice(0, 3).map(a => a.caption || '').filter(Boolean).join('\n');
  let topicTitle = 'NBA 热点新闻';
  let topicDesc = '自动发现的内容话题';

  try {
    const aiResponse = await callAI(
      '你是NBA内容编辑，擅长从新闻中提炼核心话题。请返回简短JSON。',
      `根据以下新闻标题，生成一个吸引人的话题标题和简介：\n${titles}\n\nJSON格式：{"title": "话题标题（15字以内）", "desc": "一句话简介（50字以内）"}`
    );
    const jsonMatch = aiResponse.match(/\{[\s\S]*\}/);
    if (jsonMatch) {
      const parsed = JSON.parse(jsonMatch[0]);
      topicTitle = parsed.title || topicTitle;
      topicDesc = parsed.desc || topicDesc;
    }
  } catch {
    // fallback
  }

  // Create one smart topic from all recent articles
  const articleIds = recentArticles.slice(0, 5).map(a => a.id);
  const outputTypes: Topic['outputType'][] = ['article', 'poster', 'video', 'podcast'];
  const outputType = outputTypes[Math.floor(Math.random() * outputTypes.length)];
  const agentMap: Record<string, string> = {
    article: 'editor',
    poster: 'posterDesigner',
    video: 'videoEditor',
    podcast: 'podcastScripter',
  };
  const assignedAgent = agentMap[outputType] || 'analyst';

  // Check for duplicates
  const existing = await prisma.topic.findFirst({
    where: {
      sourceIds: { has: articleIds[0] },
      createdAt: { gt: new Date(Date.now() - 3600000) },
    },
  });

  if (!existing && recentArticles.length > 0) {
    const id = `topic-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    await prisma.topic.create({
      data: {
        id,
        title: topicTitle,
        description: topicDesc,
        sourceIds: articleIds,
        status: 'pending',
        agent: assignedAgent,
        outputType,
      },
    });
    setAgentPosition('crawler', 10 + Math.random() * 30, 10 + Math.random() * 30);
    await logActivity('crawler', 'discover', id, 'success', { articleCount: articleIds.length });
  }

  setAgentState('crawler', 'idle');
}

// --- Editor: processes pending article topics ---
async function editorTick() {
  const soul = await getSoulConfig('editor');
  if (!soul.enabled) { agentPositions.editor.state = 'idle'; return; }

  const pendingTopic = await prisma.topic.findFirst({
    where: { status: 'pending', outputType: 'article' },
    orderBy: { createdAt: 'asc' },
  });

  if (!pendingTopic) {
    setAgentState('editor', 'idle');
    return;
  }

  setAgentState('editor', 'working', pendingTopic.id);
  await logActivity('editor', 'claim_task', pendingTopic.id, 'info', { title: pendingTopic.title });
  await prisma.topic.update({ where: { id: pendingTopic.id }, data: { status: 'generating' } });

  // Move toward task area
  setAgentPosition('editor', 45 + Math.random() * 10, 35 + Math.random() * 10);

  const startTime = Date.now();
  try {
    const sourceContext = await fetchSources(pendingTopic.sourceIds as string[]);
    const stylePrompt = getPromptTemplate(pendingTopic.agent || 'media');
    const extraPrompt = soul.customPrompt ? `\n\n【自定义指令】${soul.customPrompt}` : '';
    const prompt = `${stylePrompt}${extraPrompt}\n\n请根据以下素材自动生成一篇NBA分析文章：\n\n${sourceContext}\n\n请按JSON格式输出：\n{"title": "文章标题", "content": "正文内容", "highlights": ["亮点1", "亮点2", "亮点3"]}`;

    const outputText = await callAI(
      '你是专业的NBA内容编辑，擅长撰写篮球分析文章。请严格按照JSON格式输出。',
      prompt
    );

    const result = parseAIResponse(outputText, pendingTopic.title);
    await prisma.topic.update({ where: { id: pendingTopic.id }, data: { status: 'completed', result } });

    agentPositions.editor.tasksCompleted++;
    await logActivity('editor', 'complete_task', pendingTopic.id, 'success', {
      title: result.title,
      processingTimeMs: Date.now() - startTime,
    });
  } catch (error) {
    await prisma.topic.update({ where: { id: pendingTopic.id }, data: { status: 'failed' } });
    await logActivity('editor', 'fail_task', pendingTopic.id, 'error', { error: String(error) });
  }

  setAgentState('editor', 'idle');
}

// --- Poster Designer: processes pending poster topics ---
async function posterDesignerTick() {
  const soul = await getSoulConfig('posterDesigner');
  if (!soul.enabled) { agentPositions.posterDesigner.state = 'idle'; return; }

  const pendingTopic = await prisma.topic.findFirst({
    where: { status: 'pending', outputType: 'poster' },
    orderBy: { createdAt: 'asc' },
  });

  if (!pendingTopic) {
    setAgentState('posterDesigner', 'idle');
    return;
  }

  setAgentState('posterDesigner', 'working', pendingTopic.id);
  await logActivity('posterDesigner', 'claim_task', pendingTopic.id, 'info', { title: pendingTopic.title });
  await prisma.topic.update({ where: { id: pendingTopic.id }, data: { status: 'generating' } });

  setAgentPosition('posterDesigner', 65 + Math.random() * 10, 25 + Math.random() * 15);

  const startTime = Date.now();
  try {
    const sourceContext = await fetchSources(pendingTopic.sourceIds as string[]);
    const extraPrompt = soul.customPrompt ? `\n\n【自定义指令】${soul.customPrompt}` : '';
    const prompt = `请根据以下NBA素材，生成一段适合社交媒体的短文案（100字以内），并提取2-3个数据亮点。\n请按JSON格式输出：\n{"title": "吸引人的标题", "content": "短文案内容", "highlights": ["亮点1", "亮点2"]}\n\n素材：\n${sourceContext}${extraPrompt}`;

    const outputText = await callAI(
      '你是NBA社交媒体编辑，擅长写简短吸引人的帖子。请严格按照JSON格式输出。',
      prompt
    );

    const posterContent = parseAIResponse(outputText, pendingTopic.title as string);
    const platform = 'xiaohongshu';
    const preset = platformPresets[platform];

    const posterResult = await generatePoster({
      platform,
      title: posterContent.title,
      content: posterContent.content,
      highlights: posterContent.highlights,
      accentColor: preset.accentColor,
      backgroundColor: preset.backgroundColor,
    });

    const result = {
      ...posterContent,
      posterDataUrl: posterResult.dataUrl,
      posterPlatform: platform,
    };

    await prisma.topic.update({ where: { id: pendingTopic.id }, data: { status: 'completed', result } });

    agentPositions.posterDesigner.tasksCompleted++;
    await logActivity('posterDesigner', 'complete_task', pendingTopic.id, 'success', {
      title: result.title,
      posterPlatform: platform,
      processingTimeMs: Date.now() - startTime,
    });
  } catch (error) {
    await prisma.topic.update({ where: { id: pendingTopic.id }, data: { status: 'failed' } });
    await logActivity('posterDesigner', 'fail_task', pendingTopic.id, 'error', { error: String(error) });
  }

  setAgentState('posterDesigner', 'idle');
}

// --- Podcast Scripter: processes pending podcast topics ---
async function podcastScripterTick() {
  const soul = await getSoulConfig('podcastScripter');
  if (!soul.enabled) { agentPositions.podcastScripter.state = 'idle'; return; }

  const pendingTopic = await prisma.topic.findFirst({
    where: { status: 'pending', outputType: 'podcast' },
    orderBy: { createdAt: 'asc' },
  });

  if (!pendingTopic) {
    setAgentState('podcastScripter', 'idle');
    return;
  }

  setAgentState('podcastScripter', 'working', pendingTopic.id);
  await logActivity('podcastScripter', 'claim_task', pendingTopic.id, 'info', { title: pendingTopic.title });
  await prisma.topic.update({ where: { id: pendingTopic.id }, data: { status: 'generating' } });

  setAgentPosition('podcastScripter', 45 + Math.random() * 10, 50 + Math.random() * 15);

  const startTime = Date.now();
  try {
    const sourceContext = await fetchSources(pendingTopic.sourceIds as string[]);
    const stylePrompt = getPromptTemplate('hupu');
    const extraPrompt = soul.customPrompt ? `\n\n【自定义指令】${soul.customPrompt}` : '';
    const prompt = `${stylePrompt}${extraPrompt}\n\n请根据以下素材，写一段3-5分钟的播客/视频脚本。按JSON格式输出：\n{"title": "标题", "content": "脚本内容（适合口语播报）", "highlights": ["讨论点1", "讨论点2", "讨论点3"]}\n\n素材：\n${sourceContext}`;

    const outputText = await callAI(
      '你是NBA播客/视频内容主播，擅长用接地气的风格聊球。请严格按照JSON格式输出脚本内容。',
      prompt
    );

    const result = parseAIResponse(outputText, pendingTopic.title);

    // Generate TTS audio using Doubao Podcast TTS (男声: 大壹 2.0)
    let audioUrl = '';
    try {
      const { generatePodcastDoubao } = await import('./tts-doubao');
      const ttsResult = await generatePodcastDoubao(result.content, {
        speakerInfo: {
          speakers: {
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
    } catch (e) {
      console.error('[Podcast TTS] Error:', e);
    }

    await prisma.topic.update({ where: { id: pendingTopic.id }, data: { status: 'completed', result: { ...result, audioUrl } } });

    agentPositions.podcastScripter.tasksCompleted++;
    await logActivity('podcastScripter', 'complete_task', pendingTopic.id, 'success', {
      title: result.title,
      processingTimeMs: Date.now() - startTime,
    });
  } catch (error) {
    await prisma.topic.update({ where: { id: pendingTopic.id }, data: { status: 'failed' } });
    await logActivity('podcastScripter', 'fail_task', pendingTopic.id, 'error', { error: String(error) });
  }

  setAgentState('podcastScripter', 'idle');
}

// --- Video Editor: processes pending video topics ---
async function videoEditorTick() {
  const soul = await getSoulConfig('videoEditor');
  if (!soul.enabled) { agentPositions.videoEditor.state = 'idle'; return; }

  const pendingTopic = await prisma.topic.findFirst({
    where: { status: 'pending', outputType: 'video' },
    orderBy: { createdAt: 'asc' },
  });

  if (!pendingTopic) {
    setAgentState('videoEditor', 'idle');
    return;
  }

  setAgentState('videoEditor', 'working', pendingTopic.id);
  await logActivity('videoEditor', 'claim_task', pendingTopic.id, 'info', { title: pendingTopic.title });
  await prisma.topic.update({ where: { id: pendingTopic.id }, data: { status: 'generating' } });

  setAgentPosition('videoEditor', 70 + Math.random() * 10, 50 + Math.random() * 10);

  const startTime = Date.now();
  try {
    const sourceContext = await fetchSources(pendingTopic.sourceIds as string[]);
    const prompt = `你是NBA短视频创作者，擅长制作快节奏集锦视频。请根据以下素材生成视频脚本。

素材：
${sourceContext}

按JSON格式输出：
{"title": "视频标题", "script": "解说文案（300字以内，适合口语表达）", "highlights": ["亮点1", "亮点2", "亮点3"]}`;

    const outputText = await callAI(
      '你是NBA短视频创作者，擅长撰写简洁有感染力的视频文案。请严格按JSON格式输出。',
      prompt
    );

    const result = parseAIResponse(outputText, pendingTopic.title);

    // Generate TTS audio using Doubao TTS (大壹 2.0)
    let audioUrl = '';
    try {
      const { generateScriptTTS } = await import('./tts-doubao');
      const ttsResult = await generateScriptTTS(result.content, {
        '旁白': 'zh_male_dayi_uranus_bigtts',
      });
      audioUrl = ttsResult.audioUrl;
    } catch (e) {
      console.error('[Video TTS] Error:', e);
    }

    // Generate video with title card
    const videoResult = await generateSimpleVideo(
      result.title,
      result.content,
      'douyin',
      '#1a1a2e'
    );

    await prisma.topic.update({ where: { id: pendingTopic.id }, data: { status: 'completed', result: { ...result, videoUrl: videoResult.videoUrl, duration: videoResult.duration } } });

    agentPositions.videoEditor.tasksCompleted++;
    await logActivity('videoEditor', 'complete_task', pendingTopic.id, 'success', {
      title: result.title,
      processingTimeMs: Date.now() - startTime,
    });
  } catch (error) {
    await prisma.topic.update({ where: { id: pendingTopic.id }, data: { status: 'failed' } });
    await logActivity('videoEditor', 'fail_task', pendingTopic.id, 'error', { error: String(error) });
  }

  setAgentState('videoEditor', 'idle');
}

// --- Daemon control ---
let daemonRunning = false;
let intervals: NodeJS.Timeout[] = [];

export function startAgentDaemon() {
  if (daemonRunning) return;
  daemonRunning = true;
  console.log('[Agent Daemon] Starting autonomous agent loop...');

  const runWithCatch = async (name: string, fn: () => Promise<void>) => {
    try { await fn(); } catch (e) { console.error(`[${name}] Error:`, e); }
  };

  // Stagger initial starts so they don't all hit at once
  intervals.push(setInterval(() => runWithCatch('Crawler', crawlerTick), 300_000));
  intervals.push(setInterval(() => runWithCatch('Editor', editorTick), 60_000));
  intervals.push(setInterval(() => runWithCatch('PosterDesigner', posterDesignerTick), 120_000));
  intervals.push(setInterval(() => runWithCatch('PodcastScripter', podcastScripterTick), 120_000));
  intervals.push(setInterval(() => runWithCatch('VideoEditor', videoEditorTick), 120_000));

  // Initial discovery run after 3 seconds
  setTimeout(() => runWithCatch('Crawler', crawlerTick), 3000);
}

export function stopAgentDaemon() {
  if (!daemonRunning) return;
  intervals.forEach(clearInterval);
  intervals = [];
  daemonRunning = false;
  console.log('[Agent Daemon] Stopped.');
}

export function isDaemonRunning(): boolean {
  return daemonRunning;
}

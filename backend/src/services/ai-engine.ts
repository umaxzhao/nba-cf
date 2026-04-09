import { getPromptTemplate } from './prompt-templates';
import { prisma } from './database';

function getApiKey(): string {
  return process.env.DASHSCOPE_API_KEY || '';
}

const MODEL = 'qwen-max';

export interface Source {
  id: string; // 使用 string 类型匹配 Newsfeed 表主键
  platform: string;
  title: string;
  content: string;
  author: string;
}

// Using DashScope HTTP API
export async function chatWithAI(
  message: string,
  sourceIds: string[], // 改为 string[] 类型
  style: string
): Promise<string> {
  const API_KEY = getApiKey();
  const sources = await getSourcesByIds(sourceIds);
  const systemPrompt = getPromptTemplate(style);
  const contextPrompt = buildContextPrompt(sources);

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
          { role: 'system', content: systemPrompt },
          { role: 'user', content: `${contextPrompt}\n\n用户问题: ${message}` }
        ]
      },
      parameters: {
        result_format: 'message'
      }
    })
  });

  const data = await response.json();
  console.log('DashScope response:', JSON.stringify(data, null, 2));

  // Handle different response formats
  if (data.output?.text) {
    return data.output.text;
  }
  if (data.output?.choices?.[0]?.message?.content) {
    return data.output.choices[0].message.content;
  }

  console.error('Unexpected response format:', data);
  return '抱歉，我无法生成回复。';
}

export async function chatWithAIStream(
  message: string,
  sourceIds: string[], // 改为 string[] 类型
  style: string,
  onChunk: (chunk: string) => void
): Promise<void> {
  const API_KEY = getApiKey();
  const sources = await getSourcesByIds(sourceIds);
  const systemPrompt = getPromptTemplate(style);
  const contextPrompt = buildContextPrompt(sources);

  const response = await fetch('https://dashscope.aliyuncs.com/api/v1/services/aigc/text-generation/generation', {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${API_KEY}`,
      'Content-Type': 'application/json',
      'X-DashScope-SSE': 'enable',
    },
    body: JSON.stringify({
      model: MODEL,
      input: {
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: `${contextPrompt}\n\n用户问题: ${message}` }
        ]
      },
      parameters: {
        result_format: 'message',
        incremental_output: true
      }
    })
  });

  const reader = response.body?.getReader();
  if (!reader) return;

  const decoder = new TextDecoder();
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;

    const chunk = decoder.decode(value);
    const lines = chunk.split('\n');
    for (const line of lines) {
      if (line.startsWith('data:')) {
        try {
          const data = JSON.parse(line.slice(5));
          if (data.output?.choices?.[0]?.message?.content) {
            onChunk(data.output.choices[0].message.content);
          }
        } catch (e) {
          // Skip invalid JSON
        }
      }
    }
  }
}

export async function chatWithAIAndCards(
  message: string,
  sourceIds: string[],
  style: string,
  onEvent: (data: Record<string, unknown>) => void
): Promise<void> {
  const API_KEY = getApiKey();
  const sources = await getSourcesByIds(sourceIds);
  const systemPrompt = getPromptTemplate(style) + `

IMPORTANT: When presenting data, you may include structured card blocks in your response using the following format. Cards should be embedded in the text as JSON blocks surrounded by \`\`\`card and \`\`\` markers.

Available card types:
1. "summary-card" - Key points summary. Fields: { type: "summary-card", title: string, points: string[] }
2. "data-comparison" - Data comparison bars. Fields: { type: "data-comparison", title: string, metric: string, unit: string, items: [{ label: string, value: number }] }
3. "text-card" - Highlighted text block. Fields: { type: "text-card", title: string, content: string }

Also include citations as [1], [2] markers referring to sources. Each source has an id field that maps to citation index.`;

  const contextPrompt = buildContextPrompt(sources);

  const response = await fetch('https://dashscope.aliyuncs.com/api/v1/services/aigc/text-generation/generation', {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${API_KEY}`,
      'Content-Type': 'application/json',
      'X-DashScope-SSE': 'enable',
    },
    body: JSON.stringify({
      model: MODEL,
      input: {
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: `${contextPrompt}\n\n用户问题: ${message}` }
        ]
      },
      parameters: {
        result_format: 'message',
        incremental_output: true
      }
    })
  });

  const reader = response.body?.getReader();
  if (!reader) return;

  const decoder = new TextDecoder();
  let fullText = '';

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;

    const chunk = decoder.decode(value);
    const lines = chunk.split('\n');
    for (const line of lines) {
      if (line.startsWith('data:')) {
        try {
          const data = JSON.parse(line.slice(5));
          const content = data.output?.choices?.[0]?.message?.content;
          if (content) {
            fullText += content;
            // Stream text chunks
            onEvent({ chunk: content });
          }
        } catch {
          // Skip invalid JSON
        }
      }
    }
  }

  // After streaming is done, parse cards from full text
  const cards = parseCardsFromText(fullText);
  if (cards.length > 0) {
    onEvent({ cards });
  }

  // Parse citations from full text
  const citations = parseCitationsFromText(fullText, sources);
  if (citations.length > 0) {
    onEvent({ citations });
  }
}

function parseCardsFromText(text: string): unknown[] {
  const cards: unknown[] = [];
  const cardRegex = /```card\n([\s\S]*?)```/g;
  let match;

  while ((match = cardRegex.exec(text)) !== null) {
    try {
      const cardJson = match[1].trim();
      const card = JSON.parse(cardJson);
      cards.push(card);
    } catch {
      // Skip invalid card JSON
    }
  }

  return cards;
}

function parseCitationsFromText(text: string, sources: Source[]): { index: number; sourceId: string; sourceType: string; text: string }[] {
  const citations: { index: number; sourceId: string; sourceType: string; text: string }[] = [];
  const citationRegex = /\[(\d+)\]/g;
  let match;

  while ((match = citationRegex.exec(text)) !== null) {
    const index = parseInt(match[1]);
    if (sources[index - 1]) {
      citations.push({
        index,
        sourceId: sources[index - 1].id,
        sourceType: 'article',
        text: sources[index - 1].title
      });
    }
  }

  return citations;
}

// 从数据库获取实际文章内容
async function getSourcesByIds(ids: string[]): Promise<Source[]> {
  if (ids.length === 0) return [];

  const articles = await prisma.newsfeed.findMany({
    where: { id: { in: ids } }
  });

  return articles.map(article => ({
    id: article.id,
    platform: article.source || 'NBA',
    title: article.caption || '无标题',
    content: article.content || article.caption || '(无详细内容)',
    author: article.author_text || '未知来源'
  }));
}

function buildContextPrompt(sources: Source[]): string {
  if (sources.length === 0) {
    return '';
  }

  const contextParts = sources.map(s =>
    `[${s.platform}] ${s.title}\n来源: ${s.author}\n内容摘要: ${s.content}`
  );

  return `以下是用户选中的相关资料，请在回答时参考这些内容：\n\n${contextParts.join('\n\n')}`;
}
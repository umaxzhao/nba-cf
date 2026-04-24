import { getPromptTemplate } from './prompt-templates';

function getApiKey(): string {
  return process.env.DASHSCOPE_API_KEY || '';
}

const MODEL = 'qwen-max';

interface PodcastBranding {
  showName?: string;
  hostAName?: string;
  hostBName?: string;
}

export interface Source {
  id: string; // 使用 string 类型匹配 Newsfeed 表主键
  platform: string;
  title: string;
  content: string;
  author: string;
}

function isPodcastRequest(message: string): boolean {
  return /播客|podcast|双人|双主持|主持人|对谈|圆桌|开场白|串场|复盘|辩论式播客/i.test(message);
}

function buildPodcastScriptInstruction(branding?: PodcastBranding): string {
  const showName = branding?.showName?.trim() || 'Talk NBA';
  const hostAName = branding?.hostAName?.trim() || '妮娜';
  const hostBName = branding?.hostBName?.trim() || '凯恩';

  return `

【播客脚本模式】
用户要的是一段可以直接转成双人播客音频的脚本。请严格遵守以下规则：

【核心要求】
1. 只输出脚本正文，不要写标题、说明、Markdown符号或舞台提示
2. 格式必须是逐段交替：
${hostAName}：...
${hostBName}：...

【自然对话规则】
1. **接话必须回应对方**
   - 每句要有承接感，用”确实”、”说到这个”、”你刚才提到”等过渡
   - ${hostBName}回答问题时，先给判断，再展开

2. **口语化表达**
   - 短句为主，超过25字就拆
   - 用”这”、”那”代替完整名词
   - 用”其实”、”换句话说”做连接

3. **杜绝卡顿词**
   - 严禁：嗯、呃、额、这个、那个、就是、然后、所以说
   - 替换：”这个球员”→”他”，”然后呢”→”接下来”

4. **完整开场白（必须包含嘉宾介绍）】
${hostAName}：欢迎收听本期的《${showName}》，我是${hostAName}。今天我们要聊[一句话点出话题+小钩子]。本期节目，我们邀请到了${hostBName}，他是资深NBA分析师。${hostBName}，跟听众打个招呼吧。
${hostBName}：${hostAName}好，各位听众好，我是${hostBName}。很高兴参与今天的节目。[简单自我介绍一句]。
${hostAName}：好，那我们直入主题。刚才说到[回扣钩子]，${hostBName}，你怎么看？
${hostBName}：[回应钩子，给出第一判断]。

5. **至少8段对话】前4段是开场+嘉宾介绍+第一观点，后续要有追问、展开、总结

6. **节目感】
   - 用”等一下，这个得细说”做节奏停顿
   - 用”说白了就是...”翻译复杂信息
   - 结尾要有回扣或预告

节目名：《${showName}》
${hostAName}：主持人角色，负责开场、追问、节奏把控
${hostBName}：嘉宾/分析师角色，负责展开、判断、深度解读
`;
}

// Generic AI call for workflow engine use
export async function callAI(systemPrompt: string, userPrompt: string, model = MODEL): Promise<string> {
  const API_KEY = getApiKey();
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

// Using DashScope HTTP API
export async function chatWithAI(
  message: string,
  sourceIds: string[], // 改为 string[] 类型
  style: string,
  branding?: PodcastBranding
): Promise<string> {
  const API_KEY = getApiKey();
  const sources = await getSourcesByIds(sourceIds);
  const systemPrompt = getPromptTemplate(style) + (isPodcastRequest(message) ? buildPodcastScriptInstruction(branding) : '');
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
  onChunk: (chunk: string) => void,
  branding?: PodcastBranding
): Promise<void> {
  const API_KEY = getApiKey();
  const sources = await getSourcesByIds(sourceIds);
  const systemPrompt = getPromptTemplate(style) + (isPodcastRequest(message) ? buildPodcastScriptInstruction(branding) : '');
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
  onEvent: (data: Record<string, unknown>) => void,
  branding?: PodcastBranding
): Promise<void> {
  const API_KEY = getApiKey();
  const sources = await getSourcesByIds(sourceIds);
  const podcastMode = isPodcastRequest(message);
  const systemPrompt = getPromptTemplate(style) + (podcastMode ? buildPodcastScriptInstruction(branding) : '') + (podcastMode ? '' : `

IMPORTANT: When presenting data, you may include structured card blocks in your response using the following format. Cards should be embedded in the text as JSON blocks surrounded by \`\`\`card and \`\`\` markers.

Available card types:
1. "summary-card" - Key points summary. Fields: { type: "summary-card", title: string, points: string[] }
2. "data-comparison" - Data comparison bars. Fields: { type: "data-comparison", title: string, metric: string, unit: string, items: [{ label: string, value: number }] }
3. "text-card" - Highlighted text block. Fields: { type: "text-card", title: string, content: string }

Also include citations as [1], [2] markers referring to sources. Each source has an id field that maps to citation index.`);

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

// 从 NewsFeed API 获取文章内容
async function getSourcesByIds(ids: string[]): Promise<Source[]> {
  if (ids.length === 0) return [];

  const { getArticlesByIds } = await import('./newsfeed-api');
  const articles = await getArticlesByIds(ids);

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

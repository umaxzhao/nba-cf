import express, { Request, Response } from 'express';
import { textToSpeech, generateDialogue, VOICES } from '../services/tts';
import {
  generatePodcastDoubao,
  generateDialogueDoubao,
  generateVerbatimPodcastScriptDoubao,
  DOUBAO_VOICES,
  parsePodcastScript,
} from '../services/tts-doubao';
import { generatePodcastScript } from '../services/article-gen';

const router = express.Router();

type CanonicalSpeaker = '女主持人' | '男主持人';

interface ScriptNormalizationResult {
  normalizedScript: string;
  voiceMap: Record<string, string>;
  mode: 'labeled' | 'chunked';
}

interface PodcastBranding {
  showName: string;
  hostAName: string;
  hostBName: string;
}

const SPEAKER_LABEL_REGEX = /^\s*(?:[-*]\s*)?(?:\*\*|__)?([^:\n：*_]{1,20}?)(?:\*\*|__)?\s*[:：]\s*(.*)$/;
const DEFAULT_FEMALE_VOICE = 'zh_female_shuangkuaisisi_emo_v2_mars_bigtts';
const DEFAULT_MALE_VOICE = 'zh_male_m191_uranus_bigtts';
const DEFAULT_PODCAST_BRANDING: PodcastBranding = {
  showName: 'Talk NBA',
  hostAName: '妮娜',
  hostBName: '凯恩',
};

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function resolvePodcastBranding(input?: Partial<PodcastBranding>): PodcastBranding {
  return {
    showName: input?.showName?.trim() || DEFAULT_PODCAST_BRANDING.showName,
    hostAName: input?.hostAName?.trim() || DEFAULT_PODCAST_BRANDING.hostAName,
    hostBName: input?.hostBName?.trim() || DEFAULT_PODCAST_BRANDING.hostBName,
  };
}

function sanitizeSpokenText(text: string): string {
  return text
    // 1. 清除所有填充词（嗯、呃、额、噢、哦、啊）
    .replace(/(?:^|[，。！？；、\s])(嗯|呃|额|噢|哦|啊)(?:[，。！？；、\s]|$)/g, '')
    .replace(/(嗯|呃|额|噢|哦|啊)\s*[，、]?\s*(嗯|呃|额|噢|哦|啊)+/g, '')
    .replace(/[，。！？；、]\s*(嗯|呃|额|噢|哦|啊)\s*/g, '')
    .replace(/^\s*(嗯|呃|额|噢|哦|啊)[，、\s]*/g, '')
    // 2. 清除重复口头禅（这个、那个、就是、然后）
    .replace(/(这个|那个|就是|然后|其实|所以说|你看啊)(?:\s*[，、]?\s*\1)+/g, '$1')
    // 3. 清除无意义的"这个/那个+的"结尾
    .replace(/(这个|那个)的(?=[，。！？、\s]|$)/g, '')
    // 4. 替换常见拖沓表达
    .replace(/咱们就来聊一聊/g, '我们来聊聊')
    .replace(/所以说[，、]?\s*/g, '')
    .replace(/你看啊[，、]?\s*/g, '')
    .replace(/就是说[，、]?\s*/g, '换句话说')
    .replace(/然后呢[，、]?\s*/g, '接下来')
    .replace(/其实吧[，、]?\s*/g, '')
    .replace(/说实话[，、]?\s*/g, '')
    // 5. 清除句首的"这个/那个"
    .replace(/(?<=[。！？]\s)(这个|那个)[，、]?\s*/g, '')
    // 6. 清除句末的"啊"（保留表示惊讶的情况）
    .replace(/([，。！？；])\s*啊(?=[，。！？；]|$)/g, '$1')
    // 7. 修复标点重复
    .replace(/[，、]{2,}/g, '，')
    .replace(/[。]{2,}/g, '。')
    .replace(/[！]{2,}/g, '！')
    // 8. 清除多余空格和换行
    .replace(/[ ]*([，。！？；、])[ ]*/g, '$1')
    .replace(/\s{2,}/g, ' ')
    // 9. 清除"你知道吗"这类无意义插入语
    .replace(/你知道吗[，、]?\s*/g, '')
    .replace(/你想想看[，、]?\s*/g, '')
    // 10. 短化过长的"这个那个就是"组合
    .replace(/这个\s*那个\s*就是/g, '')
    .trim();
}

function ensureHostedOpening(script: string, branding: PodcastBranding): string {
  const normalized = script.replace(/\r\n/g, '\n').replace(/\r/g, '\n').trim();
  const openingSignals = new RegExp(
    [
      '欢迎收听',
      escapeRegExp(branding.showName),
      escapeRegExp(branding.hostAName),
      escapeRegExp(`${branding.hostBName}，欢迎你`),
      escapeRegExp(`${branding.hostBName}先跟大家打个招呼`),
    ].join('|')
  );

  if (openingSignals.test(normalized.slice(0, 180))) {
    return normalized;
  }

  const opening = [
    `女主持人：欢迎收听本期的《${branding.showName}》，我是${branding.hostAName}。今天这期节目，我们重点聊聊刚刚告一段落的NBA附加赛，以及它对接下来休赛期局势带来的连锁反应。${branding.hostBName}，欢迎你！`,
    `男主持人：${branding.hostAName}好，各位听众好。附加赛虽然只是季后赛门口的一道关，但今年打完之后，很多球队的方向其实已经很清楚了。有的队要准备冲一把，有的队则真的该认真想想休赛期怎么调整了。`
  ].join('\n\n');

  return `${opening}\n\n${normalized}`;
}

function buildDoubaoSpeakerInfo(maleVoice: string, femaleVoice: string) {
  const speakers = [femaleVoice, maleVoice].filter(Boolean);
  if (speakers.length === 1) {
    speakers.push(speakers[0]);
  }

  return {
    // Doubao action=3 expects the selectable speaker pool as voice IDs.
    // The actual per-line speaker assignment is carried by nlp_texts[].speaker.
    speakers,
    random_order: false,
  };
}

function buildDoubaoNlpTexts(script: string, maleVoice: string, femaleVoice: string) {
  const parsedLines = parsePodcastScript(script, {
    女主持人: femaleVoice,
    男主持人: maleVoice,
  });

  return parsedLines.map(line => ({
    // For Doubao action=3, speaker must be the concrete voice ID instead of
    // a human-readable label like "女主持人"/"男主持人".
    speaker: line.voice,
    text: line.text,
  }));
}

function looksLikeSpeakerLabel(rawName: string, branding: PodcastBranding): boolean {
  const name = rawName.trim().replace(/（.*?）|\(.*?\)/g, '');
  if (!name) return false;
  if (/[。！？.!?]/.test(name)) return false;
  if (/[《》【】\[\]]/.test(name)) return false;

  return (
    /主持|嘉宾|主播|旁白|解说|host|speaker/i.test(name) ||
    new RegExp(`^(?:男主持人|女主持人|${escapeRegExp(branding.hostAName)}|${escapeRegExp(branding.hostBName)}|甲|乙|A|B)$`, 'i').test(name) ||
    /^[\u4e00-\u9fa5]{2,4}$/.test(name)
  );
}

function inferSpeakerRole(rawName: string, seenOrder: string[], branding: PodcastBranding): CanonicalSpeaker {
  const name = rawName.trim().replace(/（.*?）|\(.*?\)/g, '');

  if (new RegExp(`^${escapeRegExp(branding.hostAName)}$`, 'i').test(name) || /女|女生|小姐姐|姐姐|host\s*a|speaker\s*a|主播a|主持人a|嘉宾a|甲/i.test(name)) {
    return '女主持人';
  }

  if (new RegExp(`^${escapeRegExp(branding.hostBName)}$`, 'i').test(name) || /男|先生|小哥|老哥|host\s*b|speaker\s*b|主播b|主持人b|嘉宾b|乙/i.test(name)) {
    return '男主持人';
  }

  const uniqueIndex = seenOrder.indexOf(name);
  return uniqueIndex <= 0 ? '女主持人' : '男主持人';
}

function extractDialogueBlocks(script: string, branding: PodcastBranding): Array<{ speaker: string; text: string }> {
  const normalized = script.replace(/\r\n/g, '\n').replace(/\r/g, '\n');
  const lines = normalized.split('\n');
  const blocks: Array<{ speaker: string; text: string }> = [];
  let currentSpeaker = '';
  let currentLines: string[] = [];

  const flush = () => {
    if (!currentSpeaker) return;

    const text = currentLines
      .join('\n')
      .replace(/\n{3,}/g, '\n\n')
      .trim();

    if (text) {
      blocks.push({ speaker: currentSpeaker, text: sanitizeSpokenText(text) });
    }

    currentSpeaker = '';
    currentLines = [];
  };

  for (const rawLine of lines) {
    const line = rawLine.trimEnd();
    const match = line.match(SPEAKER_LABEL_REGEX);

    if (match && looksLikeSpeakerLabel(match[1], branding)) {
      flush();
      currentSpeaker = match[1].trim();
      const inlineText = match[2].trim();
      if (inlineText) {
        currentLines.push(inlineText);
      }
      continue;
    }

    if (!currentSpeaker) {
      continue;
    }

    if (!line.trim()) {
      currentLines.push('');
      continue;
    }

    currentLines.push(line.trim());
  }

  flush();
  return blocks;
}

function chunkNarrationIntoDialogue(script: string): Array<{ speaker: CanonicalSpeaker; text: string }> {
  const cleaned = script
    .replace(/\r\n/g, '\n')
    .replace(/\r/g, '\n')
    .replace(/\[(\d+)\]/g, '')
    .trim();

  if (!cleaned) return [];

  const paragraphs = cleaned
    .split(/\n{2,}/)
    .map(part => part.trim())
    .filter(Boolean);

  const turns: string[] = [];
  if (paragraphs.length >= 2) {
    turns.push(...paragraphs);
  } else {
    const sentences = cleaned
      .split(/(?<=[。！？!?])/)
      .map(part => part.trim())
      .filter(Boolean);

    if (sentences.length <= 1) {
      turns.push(cleaned);
    } else {
      for (let i = 0; i < sentences.length; i += 2) {
        turns.push(sentences.slice(i, i + 2).join(' ').trim());
      }
    }
  }

  return turns
    .map((text, index) => ({
      speaker: (index % 2 === 0 ? '女主持人' : '男主持人') as CanonicalSpeaker,
      text: sanitizeSpokenText(text),
    }))
    .filter(turn => turn.text);
}

function normalizePodcastScript(
  script: string,
  maleVoice: string,
  femaleVoice: string,
  branding: PodcastBranding,
  options: { allowChunked?: boolean; ensureOpening?: boolean } = {}
): ScriptNormalizationResult | null {
  const { allowChunked = true, ensureOpening = false } = options;
  const normalizedInput = script
    .replace(/\*\*Host\s*A\*\*/gi, branding.hostAName)
    .replace(/\*\*Host\s*B\*\*/gi, branding.hostBName)
    .replace(/Host\s*A/gi, branding.hostAName)
    .replace(/Host\s*B/gi, branding.hostBName);

  const speakerBlocks = extractDialogueBlocks(normalizedInput, branding);
  const voiceMap: Record<string, string> = {
    女主持人: femaleVoice,
    男主持人: maleVoice,
  };

  if (speakerBlocks.length >= 2) {
    const seenOrder = Array.from(new Set(speakerBlocks.map(block => block.speaker.trim().replace(/（.*?）|\(.*?\)/g, ''))));
    const normalizedScript = speakerBlocks
      .map(block => {
        const canonicalSpeaker = inferSpeakerRole(block.speaker, seenOrder, branding);
        return `${canonicalSpeaker}：${block.text}`;
      })
      .join('\n\n');
    const finalScript = ensureOpening ? ensureHostedOpening(normalizedScript, branding) : normalizedScript;

    const parsedLines = parsePodcastScript(finalScript, voiceMap);
    if (parsedLines.length >= 2) {
      return {
        normalizedScript: finalScript,
        voiceMap,
        mode: 'labeled',
      };
    }
  }

  if (!allowChunked) {
    return null;
  }

  const chunkedBlocks = chunkNarrationIntoDialogue(normalizedInput);
  if (chunkedBlocks.length >= 2) {
    const normalizedScript = chunkedBlocks
      .map(block => `${block.speaker}：${block.text}`)
      .join('\n\n');
    const finalScript = ensureOpening ? ensureHostedOpening(normalizedScript, branding) : normalizedScript;

    const parsedLines = parsePodcastScript(finalScript, voiceMap);
    if (parsedLines.length >= 2) {
      return {
        normalizedScript: finalScript,
        voiceMap,
        mode: 'chunked',
      };
    }
  }

  return null;
}

async function rewriteIntoHostedPodcastScript(
  content: string,
  maleVoice: string,
  femaleVoice: string,
  branding: PodcastBranding
): Promise<ScriptNormalizationResult | null> {
  const rewrittenScript = await generatePodcastScript(content, {
    format: 'deep_dive',
    language: '中文',
    duration: 'medium',
    instructions: `必须保留明确的节目开场白，第一句就要进入《${branding.showName}》的欢迎收听开场，主持人固定为${branding.hostAName}和${branding.hostBName}。${branding.hostAName}口条要利落自然，避免“这个、那个、就是、然后”这类口头禅和重复停顿。`,
    showName: branding.showName,
    hostAName: branding.hostAName,
    hostBName: branding.hostBName,
  });

  return normalizePodcastScript(rewrittenScript, maleVoice, femaleVoice, branding, {
    allowChunked: false,
    ensureOpening: true,
  });
}

// List available voices
router.get('/voices', (_req: Request, res: Response) => {
  res.json({
    dashscope: VOICES,
    doubao: DOUBAO_VOICES,
  });
});

// Voice preview - generate short intro audio for a specific voice
router.post('/preview', async (req: Request, res: Response) => {
  try {
    const { voiceId, voiceName } = req.body;

    if (!voiceId) {
      return res.status(400).json({ error: 'voiceId is required' });
    }

    // Simple intro text: "hello，大家好，我是XXX"
    const introText = `${voiceName || '主持人'}：hello，大家好，我是${voiceName || '主持人'}。`;

    // Use Doubao action=3 with single voice for preview
    const nlpTexts = [{ text: `hello，大家好，我是${voiceName || '主持人'}。`, speaker: voiceId }];

    const result = await generatePodcastDoubao(introText, {
      action: 3,
      nlpTexts,
      speakerInfo: {
        speakers: [voiceId, voiceId],
        random_order: false,
      },
      format: 'mp3',
    });

    const { audioData: _, ...safeResult } = result as any;
    res.json(safeResult);
  } catch (error) {
    console.error('Voice preview error:', error);
    res.status(500).json({ error: 'Failed to generate voice preview' });
  }
});

// Get pre-generated voice previews mapping
router.get('/previews', async (_req: Request, res: Response) => {
  try {
    const fs = await import('fs');
    const path = await import('path');
    const mappingPath = path.join(process.cwd(), '..', 'storage', 'preview', 'mapping.json');

    if (fs.existsSync(mappingPath)) {
      const content = fs.readFileSync(mappingPath, 'utf-8');
      const previews = JSON.parse(content);
      res.json(previews);
    } else {
      res.json([]);
    }
  } catch (error) {
    console.error('Get previews error:', error);
    res.json([]);
  }
});

// Single text to speech (uses DashScope since Doubao only supports podcast mode)
router.post('/speak', async (req: Request, res: Response) => {
  try {
    const { text, voice, format, provider } = req.body;

    if (!text) {
      return res.status(400).json({ error: 'text is required' });
    }

    const useDoubao = provider === 'doubao';
    // Doubao podcast TTS: wrap single text as a podcast
    const result = useDoubao
      ? await generatePodcastDoubao(text, { format: format || 'mp3' })
      : await textToSpeech(text, voice || 'Chelsie', format || 'mp3');

    // Strip audio data from response
    const { audioData: _, ...safeResult } = result as any;
    res.json(safeResult);
  } catch (error) {
    console.error('TTS error:', error);
    res.status(500).json({ error: 'Failed to generate speech' });
  }
});

// Generate dialogue podcast
router.post('/dialogue', async (req: Request, res: Response) => {
  try {
    const { dialogue, voiceA, voiceB, format, provider } = req.body;

    if (!dialogue || !Array.isArray(dialogue)) {
      return res.status(400).json({ error: 'dialogue array is required' });
    }

    const useDoubao = provider === 'doubao';
    const result = useDoubao
      ? await generateDialogueDoubao(dialogue, {
          voiceA: voiceA || 'Chelsie',
          voiceB: voiceB || 'Ethan',
          format: format || 'mp3',
        })
      : await generateDialogue(dialogue, {
          voiceA: voiceA || 'Chelsie',
          voiceB: voiceB || 'Ethan',
          format: format || 'mp3',
        });

    const { audioData: _, ...safeResult } = result as any;
    res.json(safeResult);
  } catch (error) {
    console.error('Dialogue TTS error:', error);
    res.status(500).json({ error: 'Failed to generate dialogue' });
  }
});

// Generate podcast TTS with configurable speakers
// Uses Doubao podcast NLP — rewrites content into conversation
router.post('/podcast', async (req: Request, res: Response) => {
  try {
    const { script, speakers, maleVoice, femaleVoice, format, showName, hostAName, hostBName } = req.body;

    if (!script) {
      return res.status(400).json({ error: 'script is required' });
    }

    const speakerCount = speakers || 2;
    const male = maleVoice || DEFAULT_MALE_VOICE;
    const female = femaleVoice || DEFAULT_FEMALE_VOICE;
    const branding = resolvePodcastBranding({ showName, hostAName, hostBName });
    let result;
    if (speakerCount === 1) {
      result = await generatePodcastDoubao(`旁白：${script}`, {
        speakerInfo: {
          random_order: false,
        },
        format: format || 'mp3',
      });
    } else {
      const normalized = normalizePodcastScript(script, male, female, branding, {
        allowChunked: false,
        ensureOpening: true,
      });

      if (normalized) {
        console.log(
          `[Podcast TTS] Using verbatim ${normalized.mode} script (${normalized.normalizedScript.length} chars): ${normalized.normalizedScript.slice(0, 120)}`
        );
        try {
          const nlpTexts = buildDoubaoNlpTexts(normalized.normalizedScript, male, female);
          result = await generatePodcastDoubao(normalized.normalizedScript, {
            action: 3,
            nlpTexts,
            speakerInfo: buildDoubaoSpeakerInfo(male, female),
            format: format || 'mp3',
          });
        } catch (error) {
          throw error;
        }
      } else {
        console.log('[Podcast TTS] Rewriting unlabeled content into hosted podcast script');
        const rewritten = await rewriteIntoHostedPodcastScript(script, male, female, branding);

        if (rewritten) {
          try {
            const nlpTexts = buildDoubaoNlpTexts(rewritten.normalizedScript, male, female);
            result = await generatePodcastDoubao(rewritten.normalizedScript, {
              action: 3,
              nlpTexts,
              speakerInfo: buildDoubaoSpeakerInfo(male, female),
              format: format || 'mp3',
            });
          } catch (error) {
            throw error;
          }
        } else {
          console.log('[Podcast TTS] Hosted rewrite unavailable, trying chunked narration with Doubao only');
          const chunked = normalizePodcastScript(script, male, female, branding, {
            allowChunked: true,
            ensureOpening: true,
          });
          if (chunked) {
            try {
              const nlpTexts = buildDoubaoNlpTexts(chunked.normalizedScript, male, female);
              result = await generatePodcastDoubao(chunked.normalizedScript, {
                action: 3,
                nlpTexts,
                speakerInfo: buildDoubaoSpeakerInfo(male, female),
                format: format || 'mp3',
              });
            } catch (error) {
              throw error;
            }
          } else {
            result = await generatePodcastDoubao(script, {
              speakerInfo: {
                speakers: [female, male],
                random_order: false,
              },
              format: format || 'mp3',
            });
          }
        }
      }
    }

    const { audioData: _, ...safeResult } = result as any;
    res.json(safeResult);
  } catch (error) {
    console.error('Podcast TTS error:', error);
    const message = error instanceof Error ? error.message : String(error);
    res.status(500).json({ error: `Failed to generate podcast: ${message}` });
  }
});

// Generate podcast audio from a pre-written script — reads text verbatim, no rewriting
router.post('/script', async (req: Request, res: Response) => {
  try {
    const { script, maleVoice, femaleVoice, format, showName, hostAName, hostBName } = req.body;

    if (!script) {
      return res.status(400).json({ error: 'script is required' });
    }

    const male = maleVoice || DEFAULT_MALE_VOICE;
    const female = femaleVoice || DEFAULT_FEMALE_VOICE;
    const branding = resolvePodcastBranding({ showName, hostAName, hostBName });

    let result;
    const normalized = normalizePodcastScript(script, male, female, branding, {
      allowChunked: false,
      ensureOpening: true,
    });

    if (normalized) {
      console.log(
        `[Script TTS] Using verbatim ${normalized.mode} script (${normalized.normalizedScript.length} chars): ${normalized.normalizedScript.slice(0, 120)}`
      );
      try {
        result = await generateVerbatimPodcastScriptDoubao(normalized.normalizedScript, {
          女主持人: female,
          男主持人: male,
        }, {
          format: format || 'mp3',
        });
      } catch (error) {
        throw error;
      }
    } else {
      console.log('[Script TTS] Rewriting unlabeled content into hosted podcast script');
      const rewritten = await rewriteIntoHostedPodcastScript(script, male, female, branding);

      if (rewritten) {
        try {
          result = await generateVerbatimPodcastScriptDoubao(rewritten.normalizedScript, {
            女主持人: female,
            男主持人: male,
          }, {
            format: format || 'mp3',
          });
        } catch (error) {
          throw error;
        }
      } else {
        console.log('[Script TTS] Hosted rewrite unavailable, trying chunked narration with Doubao only');
        const chunked = normalizePodcastScript(script, male, female, branding, {
          allowChunked: true,
          ensureOpening: true,
        });
        if (chunked) {
          try {
            result = await generateVerbatimPodcastScriptDoubao(chunked.normalizedScript, {
              女主持人: female,
              男主持人: male,
            }, {
              format: format || 'mp3',
            });
          } catch (error) {
            throw error;
          }
        } else {
          result = await generatePodcastDoubao(script, {
            speakerInfo: {
              speakers: [female, male],
              random_order: false,
            },
            format: format || 'mp3',
          });
        }
      }
    }

    const { audioData: _, ...safeResult } = result as any;
    res.json(safeResult);
  } catch (error) {
    console.error('Script TTS error:', error);
    const message = error instanceof Error ? error.message : String(error);
    res.status(500).json({ error: `Failed to generate script audio: ${message}` });
  }
});

export default router;

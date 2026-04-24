import { prisma } from './database';
import { generateArticle } from './article-gen';
import { generatePoster, platformPresets } from './poster-gen';
import { generatePodcastDoubao } from './tts-doubao';
import { generateSimpleVideo } from './video_worker';
import { searchWeb } from './web-search';
import { generateSeoTitles } from './seo-titles';
import { detectHighlights, type GameStats } from './highlight_detector';
import { callAI } from './ai-engine';
import { generatePodcastScript } from './article-gen';

// Route execution based on node type to the correct service
export async function executeNodeStep(nodeType: string, config: any, inputData: any): Promise<any> {
  switch (nodeType) {
    case 'article_gen': {
      const sourceIds = config.sourceIds || inputData.sourceIds || [];
      if (!sourceIds.length) throw new Error('No source IDs provided for article generation');
      return generateArticle(sourceIds, config.style || 'default');
    }

    case 'poster_gen':
    case 'image_gen': {
      const title = config.title || inputData.title || 'NBA Image';
      const content = config.content || inputData.content || '';
      const platform = config.platform || 'xiaohongshu';
      const imageType = config.imageType || 'infographic';
      const preset = platformPresets[platform as keyof typeof platformPresets] || platformPresets.xiaohongshu;
      const highlights = config.highlights || inputData.highlights || [];
      return generatePoster({ platform, title, content, highlights, accentColor: preset.accentColor, backgroundColor: preset.backgroundColor, imageType });
    }

    case 'podcast_gen': {
      const articleContent = config.articleContent || inputData.content || '';
      if (!articleContent) throw new Error('No article content provided for podcast generation');
      const script = await generatePodcastScript(articleContent, {
        format: config.format || 'debate',
        showName: config.showName,
        hostAName: config.hostAName,
        hostBName: config.hostBName,
      });
      const ttsResult = await generatePodcastDoubao(script, { format: 'mp3' });
      return { script, audioUrl: ttsResult.audioUrl, duration: ttsResult.duration };
    }

    case 'video_gen': {
      const title = config.title || inputData.title || 'NBA Video';
      const content = config.content || inputData.content || '';
      const platform = config.platform || 'douyin';
      return generateSimpleVideo(title, content, platform, '#1a1a2e');
    }

    case 'web_search': {
      const query = config.query || inputData.query || inputData.title || '';
      if (!query) throw new Error('No search query provided');
      const limit = config.limit || 5;
      return searchWeb(query, limit);
    }

    case 'ai_summarize': {
      const text = config.text || inputData.content || inputData.summary || '';
      if (!text) throw new Error('No text to summarize');
      const summary = await callAI(
        '你是NBA内容摘要专家。请用200字以内概括以下内容，提取核心要点。',
        text
      );
      return { summary };
    }

    case 'data_query': {
      const queryType = config.queryType || 'players';
      const filters = config.filters || {};
      switch (queryType) {
        case 'players': {
          const players = await prisma.dataPlayer.findMany({
            where: { ...filters, is_active: true },
            take: config.limit || 20,
          });
          return { data: players };
        }
        case 'teams': {
          const teams = await prisma.dataTeam.findMany({ take: config.limit || 30 });
          return { data: teams };
        }
        case 'games': {
          const games = await prisma.dataGame.findMany({
            orderBy: { game_date: 'desc' },
            take: config.limit || 10,
          });
          return { data: games };
        }
        default:
          throw new Error(`Unknown query type: ${queryType}`);
      }
    }

    case 'seo_titles': {
      const title = config.title || inputData.title || '';
      if (!title) throw new Error('No title provided');
      const content = config.content || inputData.content || '';
      const platform = config.platform || 'xiaohongshu';
      return generateSeoTitles(title, content, platform);
    }

    case 'highlight_detect': {
      const gameId = config.gameId || inputData.game_id || '';
      if (!gameId) throw new Error('No game ID provided');
      const game = await prisma.dataGame.findFirst({ where: { game_id: gameId } });
      if (!game) throw new Error(`Game not found: ${gameId}`);
      const gameStats: GameStats = {
        homeTeam: game.home_team_tricode || '',
        visitorTeam: game.visitor_team_tricode || '',
        homeScore: game.home_score || 0,
        visitorScore: game.visitor_score || 0,
        quarter: 4,
        timeLeft: '0:00',
      };
      return { highlights: detectHighlights(gameStats) };
    }

    case 'save_to_db':
    case 'push_to_studio':
      return { saved: true, data: inputData, timestamp: new Date().toISOString() };

    case 'condition': {
      const expression = config.condition || '';
      const match = expression.match(/(\w+)\s*(==|!=|>|<|>=|<=|contains)\s*(.+)/);
      if (match) {
        const [, field, op, val] = match;
        const actual = inputData[field] ?? '';
        const expected = val.trim().replace(/^["']|["']$/g, '');
        let result = false;
        switch (op) {
          case '==': result = String(actual) === expected; break;
          case '!=': result = String(actual) !== expected; break;
          case '>': result = Number(actual) > Number(expected); break;
          case '<': result = Number(actual) < Number(expected); break;
          case '>=': result = Number(actual) >= Number(expected); break;
          case '<=': result = Number(actual) <= Number(expected); break;
          case 'contains': result = String(actual).includes(expected); break;
        }
        return { conditionMet: result };
      }
      return { conditionMet: false };
    }

    case 'merge': {
      const mode = config.mode || 'wait_all';
      return { merged: true, mode, inputCount: Object.keys(inputData).filter(k => !k.startsWith('_')).length };
    }

    case 'delay': {
      const ms = config.delayMs || 5000;
      await new Promise(r => setTimeout(r, Math.min(ms, 30000)));
      return { delayed: true, delayMs: ms };
    }

    case 'switch_node': {
      const value = config.valueField ? inputData[config.valueField] : '';
      const cases = config.cases || {};
      const matchedKey = Object.keys(cases).find(k => String(cases[k]) === String(value));
      return { branch: matchedKey || 'default', value };
    }

    default:
      throw new Error(`Unknown node type: ${nodeType}`);
  }
}

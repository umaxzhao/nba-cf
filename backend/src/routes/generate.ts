import express, { Request, Response } from 'express';
import { generateArticle, generatePodcastScript } from '../services/article-gen';
import { getArticlesByIds } from '../services/newsfeed-api';
import { generateImageWithAI, ImageGenConfig } from '../services/image-gen';
import { generateVideoFull, VideoGenConfig } from '../services/video-gen';

interface GenerateRequest {
  sourceIds: string[];
  style: string;
  title?: string;
  type?: string;
  language?: string;
  duration?: string;
  instructions?: string;
  sources?: string[];
  showName?: string;
  hostAName?: string;
  hostBName?: string;
  platform?: string;
  // Image generation specific fields
  imageType?: 'infographic' | 'poster';
  imageModel?: 'wanx' | 'nano-banana';
}

const router = express.Router();

// Generate article
router.post('/article', async (req: Request, res: Response) => {
  try {
    const { sourceIds, style, title } = req.body as GenerateRequest;

    if (!sourceIds || sourceIds.length === 0) {
      return res.status(400).json({ error: 'Source IDs are required' });
    }

    const article = await generateArticle(sourceIds, style || 'default', title);
    res.json(article);
  } catch (error) {
    console.error('Article generation error:', error);
    res.status(500).json({ error: 'Failed to generate article' });
  }
});

// Unified generate endpoint for all content types
router.post('/', async (req: Request, res: Response) => {
  try {
    const {
      sources,
      style,
      type,
      language,
      duration,
      instructions,
      showName,
      hostAName,
      hostBName,
      platform,
      imageType,
      imageModel,
    } = req.body as GenerateRequest;

    // Extract article IDs from source keys (format: "article-{uuid}")
    const sourceIds = (sources || [])
      .filter((k: string) => k.startsWith('article-'))
      .map((k: string) => k.replace('article-', ''));

    if (type === 'podcast') {
      // Fetch source content from NewsFeed API
      let sourceContext = '';
      if (sourceIds.length > 0) {
        const articles = await getArticlesByIds(sourceIds);
        sourceContext = articles.map(a =>
          `【${a.source || 'NBA'}】${a.caption || '无标题'}\n内容: ${a.content || a.caption || '(无详细内容)'}`
        ).join('\n\n');
      }

      console.log('[Generate] Podcast source context length:', sourceContext.length, 'chars from', sourceIds.length, 'sources');

      const content = await generatePodcastScript(sourceContext, {
        format: style,
        language,
        duration: duration || 'long',
        instructions,
        showName,
        hostAName,
        hostBName,
      });

      res.json({ content, type: 'podcast' });
      return;
    }

    if (type === 'image') {
      // AI-powered image generation using Nano Banana or Wanx
      if (sourceIds.length === 0) {
        return res.status(400).json({ error: 'No source IDs found' });
      }

      console.log('[Generate] Image AI generation for', sourceIds.length, 'sources');
      console.log('[Generate] Image type:', imageType || 'infographic', 'Model:', imageModel || 'nano-banana');

      const imagePlatform = (platform || style || 'xiaohongshu') as 'xiaohongshu' | 'x' | 'douyin' | 'weibo';
      const result = await generateImageWithAI(sourceIds, {
        platform: imagePlatform,
        style,
        instructions,
        imageType: imageType || 'infographic',
        imageModel: imageModel || 'nano-banana',
      });

      res.json({
        type: 'image',
        imageUrl: result.imageUrl,
        prompt: result.prompt,
        title: result.title,
        description: result.description,
        modelUsed: result.modelUsed,
        imageType: imageType || 'infographic',
      });
      return;
    }

    // Legacy poster type - redirects to image
    if (type === 'poster') {
      // AI-powered poster generation using Nano Banana
      if (sourceIds.length === 0) {
        return res.status(400).json({ error: 'No source IDs found' });
      }

      console.log('[Generate] Poster generation (legacy) for', sourceIds.length, 'sources');

      const posterPlatform = (platform || style || 'xiaohongshu') as 'xiaohongshu' | 'x' | 'douyin' | 'weibo';
      const result = await generateImageWithAI(sourceIds, {
        platform: posterPlatform,
        style,
        instructions,
        imageType: 'poster',
        imageModel: imageModel || 'nano-banana',
      });

      res.json({
        type: 'image',
        imageUrl: result.imageUrl,
        prompt: result.prompt,
        title: result.title,
        description: result.description,
        modelUsed: result.modelUsed,
        imageType: 'poster',
      });
      return;
    }

    if (type === 'video') {
      // AI-powered video generation using DashScope wanx2.1-t2v
      if (sourceIds.length === 0) {
        return res.status(400).json({ error: 'No source IDs found' });
      }

      console.log('[Generate] Video AI generation for', sourceIds.length, 'sources');

      const videoPlatform = (platform || style || 'douyin') as 'douyin' | 'x' | 'weibo';
      const videoDuration = (duration || 'default') as 'short' | 'default' | 'long';
      const result = await generateVideoFull(sourceIds, {
        platform: videoPlatform,
        duration: videoDuration,
        style,
        instructions,
      });

      res.json({
        type: 'video',
        videoUrl: result.videoUrl,
        prompt: result.prompt,
        script: result.script,
        duration: result.duration,
        title: result.title,
      });
      return;
    }

    // Default: generate article
    if (sourceIds.length === 0) {
      return res.status(400).json({ error: 'No article source IDs found' });
    }

    const article = await generateArticle(sourceIds, style || 'default');
    res.json(article);
  } catch (error) {
    console.error('Generation error:', error);
    res.status(500).json({ error: 'Failed to generate content' });
  }
});

export default router;

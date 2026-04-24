// Nano Banana Image Generation Service (via Replicate API)
// This service generates images using the Nano Banana model via Replicate API

import { getArticlesByIds } from './newsfeed-api';

function getReplicateToken(): string {
  return process.env.REPLICATE_API_TOKEN || '';
}

export interface NanoBananaConfig {
  platform?: 'xiaohongshu' | 'x' | 'douyin' | 'weibo';
  imageType?: 'infographic' | 'poster';
  style?: string;
  instructions?: string;
}

export interface NanoBananaResult {
  imageUrl: string;
  prompt: string;
}

const platformAspectRatios: Record<string, string> = {
  xiaohongshu: '3:4',
  x: '16:9',
  douyin: '9:16',
  weibo: '1:1',
};

const imageTypePrompts: Record<string, string> = {
  infographic: `Create a professional NBA sports infographic with:
- Clear data visualization charts and statistics
- Modern flat design with bold colors
- Clean typography for data labels
- Sports-themed icons and graphics
- Professional layout with clear visual hierarchy
- NBA team colors and branding elements`,
  poster: `Create a stunning NBA promotional poster with:
- Dynamic composition with dramatic lighting
- Cinematic style with high contrast
- Bold typography for headlines
- Action-packed sports imagery
- Movie poster aesthetic
- Vibrant NBA team colors and energy`,
};

/**
 * Generate image prompt for Nano Banana based on source content
 */
export async function generateNanoBananaPrompt(
  sourceIds: string[],
  config: NanoBananaConfig
): Promise<string> {
  const articles = await getArticlesByIds(sourceIds);

  const sourceContext = articles.map(a =>
    `【${a.source || 'NBA'}】${a.caption || '无标题'}\n内容: ${a.content || a.caption || '(无详细内容)'}`
  ).join('\n\n');

  const platform = config.platform || 'xiaohongshu';
  const imageType = config.imageType || 'infographic';
  const aspectRatio = platformAspectRatios[platform];
  const basePrompt = imageTypePrompts[imageType];

  // Build the complete prompt
  const prompt = `${basePrompt}

Content to visualize:
${sourceContext.slice(0, 500)}

Technical specifications:
- Aspect ratio: ${aspectRatio}
- Style: Modern, professional, high quality
${config.instructions ? `- Additional requirements: ${config.instructions}` : ''}

Generate a single cohesive image that captures the essence of this NBA content.`;

  return prompt;
}

/**
 * Generate image using Nano Banana model via Replicate API
 */
export async function generateNanoBananaImage(
  sourceIds: string[],
  config: NanoBananaConfig
): Promise<NanoBananaResult> {
  const REPLICATE_TOKEN = getReplicateToken();

  if (!REPLICATE_TOKEN) {
    throw new Error('Replicate API token is not configured');
  }

  // Generate the prompt
  const prompt = await generateNanoBananaPrompt(sourceIds, config);

  // Nano Banana model on Replicate
  // Using stability-ai/sdxl or similar high-quality model as fallback
  // For actual Nano Banana, you would use: "nano-banan/nano-banana" if available
  const modelVersion = process.env.NANO_BANANA_MODEL || 'stability-ai/sdxl:c221b2b8ef7b5c7d105f9fb7c85b5e34e3f2c17a95cf2a7d7b8c6c5d5e8f1a2';

  // Call Replicate API
  const response = await fetch('https://api.replicate.com/v1/predictions', {
    method: 'POST',
    headers: {
      'Authorization': `Token ${REPLICATE_TOKEN}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      version: modelVersion,
      input: {
        prompt: prompt,
        negative_prompt: 'blurry, low quality, distorted, text, watermark, signature',
        width: config.platform === 'douyin' ? 576 : 1024,
        height: config.platform === 'douyin' ? 1024 : 1024,
        num_inference_steps: 50,
        guidance_scale: 7.5,
        num_outputs: 1,
      },
    }),
  });

  if (!response.ok) {
    const error = await response.text();
    throw new Error(`Nano Banana API error: ${error}`);
  }

  const prediction = await response.json();

  // Poll for completion
  const imageUrl = await pollReplicateResult(prediction.id, REPLICATE_TOKEN);

  return {
    imageUrl,
    prompt,
  };
}

/**
 * Poll Replicate API for prediction result
 */
async function pollReplicateResult(
  predictionId: string,
  token: string,
  maxAttempts = 60,
  delayMs = 1000
): Promise<string> {
  for (let i = 0; i < maxAttempts; i++) {
    const response = await fetch(`https://api.replicate.com/v1/predictions/${predictionId}`, {
      headers: {
        'Authorization': `Token ${token}`,
      },
    });

    if (!response.ok) {
      throw new Error('Failed to check prediction status');
    }

    const result = await response.json();

    if (result.status === 'succeeded') {
      // Return the first output URL
      if (Array.isArray(result.output) && result.output.length > 0) {
        return result.output[0];
      }
      if (typeof result.output === 'string') {
        return result.output;
      }
      throw new Error('No output from prediction');
    }

    if (result.status === 'failed') {
      throw new Error(`Prediction failed: ${result.error}`);
    }

    // Wait before polling again
    await new Promise(resolve => setTimeout(resolve, delayMs));
  }

  throw new Error('Prediction timed out');
}

/**
 * Generate image with Nano Banana (async version that returns immediately)
 * This can be used for background processing
 */
export async function queueNanoBananaGeneration(
  sourceIds: string[],
  config: NanoBananaConfig
): Promise<{ predictionId: string; prompt: string }> {
  const REPLICATE_TOKEN = getReplicateToken();

  if (!REPLICATE_TOKEN) {
    throw new Error('Replicate API token is not configured');
  }

  const prompt = await generateNanoBananaPrompt(sourceIds, config);
  const modelVersion = process.env.NANO_BANANA_MODEL || 'stability-ai/sdxl:c221b2b8ef7b5c7d105f9fb7c85b5e34e3f2c17a95cf2a7d7b8c6c5d5e8f1a2';

  const response = await fetch('https://api.replicate.com/v1/predictions', {
    method: 'POST',
    headers: {
      'Authorization': `Token ${REPLICATE_TOKEN}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      version: modelVersion,
      input: {
        prompt: prompt,
        negative_prompt: 'blurry, low quality, distorted, text, watermark, signature',
        width: config.platform === 'douyin' ? 576 : 1024,
        height: config.platform === 'douyin' ? 1024 : 1024,
        num_inference_steps: 50,
        guidance_scale: 7.5,
        num_outputs: 1,
      },
    }),
  });

  if (!response.ok) {
    const error = await response.text();
    throw new Error(`Nano Banana API error: ${error}`);
  }

  const prediction = await response.json();

  return {
    predictionId: prediction.id,
    prompt,
  };
}

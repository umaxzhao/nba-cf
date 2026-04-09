// Poster generation service using Canvas API
import { createCanvas, CanvasRenderingContext2D } from 'canvas';
interface PosterConfig {
  platform: 'xiaohongshu' | 'x' | 'douyin' | 'weibo';
  title: string;
  content: string;
  highlights?: string[];
  backgroundColor?: string;
  accentColor?: string;
  agent?: string;
}

interface PosterSize {
  width: number;
  height: number;
  label: string;
}

const platformSizes: Record<string, PosterSize> = {
  xiaohongshu: { width: 1080, height: 1440, label: '小红书 3:4' },
  x: { width: 1200, height: 675, label: 'X/Twitter 16:9' },
  douyin: { width: 1080, height: 1920, label: '抖音 9:16' },
  weibo: { width: 1080, height: 1080, label: '微博 1:1' },
};

export interface PosterResult {
  /** data: URL for browser display */
  dataUrl: string;
  /** Raw base64 for API consumption (no data: prefix) */
  base64: string;
}

export async function generatePoster(config: PosterConfig): Promise<PosterResult> {
  const { width, height } = platformSizes[config.platform] || platformSizes.xiaohongshu;

  const canvas = createCanvas(width, height);
  const ctx = canvas.getContext('2d');

  // Background
  const bgColor = config.backgroundColor || '#0A0A0A';
  ctx.fillStyle = bgColor;
  ctx.fillRect(0, 0, width, height);

  // Top accent bar
  const accentColor = config.accentColor || '#6680FF';
  ctx.fillStyle = accentColor;
  ctx.fillRect(0, 0, width, 8);

  // Title
  ctx.fillStyle = '#FFFFFF';
  ctx.font = 'bold 56px sans-serif';
  wrapText(ctx, config.title, 80, 120, width - 160, 70);

  // Divider
  ctx.fillStyle = accentColor;
  ctx.fillRect(80, 250, 100, 4);

  // Content
  ctx.fillStyle = '#A0A0A0';
  ctx.font = '32px sans-serif';
  wrapText(ctx, config.content.slice(0, 500), 80, 300, width - 160, 45);

  // Highlights
  if (config.highlights && config.highlights.length > 0) {
    const startY = 700;
    ctx.fillStyle = accentColor + '20';
    ctx.fillRect(60, startY - 20, width - 120, config.highlights.length * 60 + 40);

    ctx.fillStyle = accentColor;
    ctx.font = 'bold 28px sans-serif';
    ctx.fillText('数据亮点', 80, startY + 10);

    ctx.fillStyle = '#A0A0A0';
    ctx.font = '26px sans-serif';
    config.highlights.forEach((h, i) => {
      ctx.fillText(`${i + 1}. ${h}`, 100, startY + 55 + i * 50);
    });
  }

  // Footer
  ctx.fillStyle = '#333333';
  ctx.fillRect(0, height - 80, width, 80);
  ctx.fillStyle = '#666666';
  ctx.font = '24px sans-serif';
  ctx.fillText('NBA Content Factory', 80, height - 40);
  ctx.font = '20px sans-serif';
  ctx.fillText(new Date().toLocaleDateString('zh-CN'), width - 200, height - 40);

  const dataUrl = canvas.toDataURL('image/png');
  const base64 = dataUrl.replace(/^data:image\/png;base64,/, '');

  return { dataUrl, base64 };
}

function wrapText(ctx: CanvasRenderingContext2D, text: string, x: number, y: number, maxWidth: number, lineHeight: number) {
  const words = text.split('');
  let line = '';
  let currentY = y;

  for (let i = 0; i < words.length; i++) {
    const testLine = line + words[i];
    const metrics = ctx.measureText(testLine);
    if (metrics.width > maxWidth && i > 0) {
      ctx.fillText(line, x, currentY);
      line = words[i];
      currentY += lineHeight;
    } else {
      line = testLine;
    }
  }
  ctx.fillText(line, x, currentY);
}

export const platformPresets = {
  xiaohongshu: {
    accentColor: '#FF6B35',
    backgroundColor: '#0A0A0A',
    title: '小红书风格',
  },
  x: {
    accentColor: '#6680FF',
    backgroundColor: '#0A0A0A',
    title: 'X/Twitter风格',
  },
  douyin: {
    accentColor: '#A78BFA',
    backgroundColor: '#0A0A0A',
    title: '抖音风格',
  },
  weibo: {
    accentColor: '#10B981',
    backgroundColor: '#0A0A0A',
    title: '微博风格',
  },
};

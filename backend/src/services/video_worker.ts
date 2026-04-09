// Video Worker service - FFmpeg-based video processing
import { exec } from 'child_process';
import { promisify } from 'util';
import { existsSync, mkdirSync, readFileSync, writeFileSync, unlinkSync } from 'fs';
import { join, dirname } from 'path';
import { randomUUID } from 'crypto';

const execAsync = promisify(exec);

export interface VideoClip {
  sourceUrl: string;
  startTime?: number; // seconds
  endTime?: number; // seconds
}

export interface VideoConfig {
  width: number;
  height: number;
  fps: number;
  format: 'mp4' | 'webm';
  codec: 'libx264' | 'libvpx-vp9';
}

export interface VideoResult {
  videoUrl: string;
  duration: number;
  fileSize: number;
  format: string;
}

// Platform-specific video presets
export const VIDEO_PRESETS: Record<string, VideoConfig> = {
  douyin: { width: 1080, height: 1920, fps: 30, format: 'mp4', codec: 'libx264' },
  xiaohongshu: { width: 1080, height: 1440, fps: 30, format: 'mp4', codec: 'libx264' },
  x: { width: 1280, height: 720, fps: 30, format: 'mp4', codec: 'libx264' },
  weibo: { width: 1280, height: 720, fps: 30, format: 'mp4', codec: 'libx264' },
};

const OUTPUT_DIR = join(process.cwd(), '..', 'storage', 'video');

// Ensure output directory exists
if (!existsSync(OUTPUT_DIR)) {
  mkdirSync(OUTPUT_DIR, { recursive: true });
}

/**
 * Generate a simple video from text + background image using FFmpeg.
 * Creates a slideshow-style video with text overlay.
 */
export async function generateSimpleVideo(
  title: string,
  content: string,
  preset: string = 'douyin',
  bgColor: string = '#1a1a2e'
): Promise<VideoResult> {
  const config = VIDEO_PRESETS[preset] || VIDEO_PRESETS.douyin;
  const outputId = randomUUID();
  const outputPath = join(OUTPUT_DIR, `${outputId}.${config.format}`);
  const duration = 10; // default 10 seconds

  // Create a simple test video with color background and text
  // Using FFmpeg's color source + drawtext filter
  const escapedTitle = title.replace(/'/g, "\\\\'").replace(/:/g, '\\:');
  const escapedContent = content.slice(0, 100).replace(/'/g, "\\\\'").replace(/:/g, '\\:').replace(/\n/g, '\\n');

  const command = `ffmpeg -y -f lavfi -i "color=c=${bgColor}:s=${config.width}x${config.height}:d=${duration}:r=${config.fps}" \
    -vf "drawtext=text='${escapedTitle}':fontsize=48:fontcolor=white:x=(w-text_w)/2:y=h*0.3:text_align=center,\
drawtext=text='${escapedContent}':fontsize=28:fontcolor='#AAAAAA':x=(w-text_w)/2:y=h*0.5:text_align=center" \
    -c:v ${config.codec} -preset fast -crf 23 -pix_fmt yuv420p "${outputPath}"`;

  await execAsync(command, { timeout: 60000 });

  const stats = await getFileStats(outputPath);

  return {
    videoUrl: `/storage/video/${outputId}.${config.format}`,
    duration,
    fileSize: stats.size,
    format: config.format,
  };
}

/**
 * Concatenate multiple video clips into one.
 * Uses FFmpeg concat demuxer.
 */
export async function concatVideos(
  clips: { filePath: string }[],
  preset: string = 'douyin'
): Promise<VideoResult> {
  const config = VIDEO_PRESETS[preset] || VIDEO_PRESETS.douyin;
  const outputId = randomUUID();
  const outputPath = join(OUTPUT_DIR, `${outputId}.${config.format}`);
  const listFile = join(OUTPUT_DIR, `${outputId}_list.txt`);

  // Create concat list file
  const listContent = clips.map(c => `file '${c.filePath}'`).join('\n');
  writeFileSync(listFile, listContent);

  const command = `ffmpeg -y -f concat -safe 0 -i "${listFile}" \
    -c:v ${config.codec} -preset fast -crf 23 -pix_fmt yuv420p "${outputPath}"`;

  await execAsync(command, { timeout: 120000 });

  // Clean up list file
  try { unlinkSync(listFile); } catch {}

  const stats = await getFileStats(outputPath);

  return {
    videoUrl: `/storage/video/${outputId}.${config.format}`,
    duration: 0, // FFprobe needed for accurate duration
    fileSize: stats.size,
    format: config.format,
  };
}

/**
 * Add text subtitle overlay to a video.
 */
export async function addSubtitle(
  inputPath: string,
  subtitle: string,
  position: 'top' | 'center' | 'bottom' = 'bottom',
  fontSize: number = 32
): Promise<string> {
  const outputId = randomUUID();
  const outputPath = join(OUTPUT_DIR, `${outputId}.mp4`);

  const yPosition = position === 'top' ? 'h*0.1' : position === 'center' ? '(h-text_h)/2' : 'h*0.85';
  const escapedText = subtitle.replace(/'/g, "\\\\'").replace(/:/g, '\\:');

  const command = `ffmpeg -y -i "${inputPath}" \
    -vf "drawtext=text='${escapedText}':fontsize=${fontSize}:fontcolor=white:box=1:boxcolor=black@0.5:x=(w-text_w)/2:y=${yPosition}" \
    -c:a copy "${outputPath}"`;

  await execAsync(command, { timeout: 120000 });

  return outputPath;
}

/**
 * Get video duration using FFprobe.
 */
export async function getVideoDuration(filePath: string): Promise<number> {
  try {
    const { stdout } = await execAsync(
      `ffprobe -v error -show_entries format=duration -of csv=p=0 "${filePath}"`
    );
    return parseFloat(stdout.trim());
  } catch {
    return 0;
  }
}

/**
 * Extract a clip from a video by time range.
 */
export async function extractClip(
  inputPath: string,
  startTime: number,
  endTime: number
): Promise<string> {
  const outputId = randomUUID();
  const outputPath = join(OUTPUT_DIR, `${outputId}_clip.mp4`);
  const duration = endTime - startTime;

  const command = `ffmpeg -y -ss ${startTime} -i "${inputPath}" -t ${duration} \
    -c copy "${outputPath}"`;

  await execAsync(command, { timeout: 60000 });

  return outputPath;
}

async function getFileStats(filePath: string): Promise<{ size: number }> {
  try {
    const { stat } = await import('fs/promises');
    const s = await stat(filePath);
    return { size: s.size };
  } catch {
    return { size: 0 };
  }
}

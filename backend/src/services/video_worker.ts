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
 * Concatenate multiple video clips with crossfade transitions.
 * Uses FFmpeg xfade filter for smooth transitions between clips.
 */
export async function concatVideos(
  clips: { filePath: string }[],
  preset: string = 'douyin',
  transitionType: string = 'fade',
  transitionDuration: number = 0.5
): Promise<VideoResult> {
  if (clips.length === 0) throw new Error('No clips provided');
  if (clips.length === 1) {
    // Single clip - just copy
    const config = VIDEO_PRESETS[preset] || VIDEO_PRESETS.douyin;
    const outputId = randomUUID();
    const outputPath = join(OUTPUT_DIR, `${outputId}.${config.format}`);
    const command = `ffmpeg -y -i "${clips[0].filePath}" \
      -c:v ${config.codec} -preset fast -crf 23 -pix_fmt yuv420p "${outputPath}"`;
    await execAsync(command, { timeout: 60000 });
    const stats = await getFileStats(outputPath);
    return {
      videoUrl: `/storage/video/${outputId}.${config.format}`,
      duration: await getVideoDuration(outputPath),
      fileSize: stats.size,
      format: config.format,
    };
  }

  const config = VIDEO_PRESETS[preset] || VIDEO_PRESETS.douyin;
  const outputId = randomUUID();
  const outputPath = join(OUTPUT_DIR, `${outputId}.${config.format}`);

  // Get durations of all clips
  const durations = await Promise.all(clips.map(c => getVideoDuration(c.filePath)));

  // Build xfade filter chain (video only, no audio)
  const transition = ['fade', 'wipeleft', 'wiperight', 'slideup', 'slidedown', 'smoothleft', 'smoothright', 'dissolve'].includes(transitionType)
    ? transitionType : 'fade';

  let filterComplex = '';
  for (let i = 0; i < clips.length - 1; i++) {
    const offset = durations.slice(0, i + 1).reduce((sum, d) => sum + d, 0) - (i + 1) * transitionDuration;
    const inputA = i === 0 ? '[0:v]' : `[v${i - 1}]`;
    const inputB = `[${i + 1}:v]`;
    const outputLabel = i < clips.length - 2 ? `[v${i}]` : '[outv]';
    filterComplex += `${inputA}${inputB}xfade=transition=${transition}:duration=${transitionDuration}:offset=${offset}${outputLabel}`;
    if (i < clips.length - 2) filterComplex += ';';
  }

  const inputs = clips.map(c => `-i "${c.filePath}"`).join(' ');

  // Try with audio concat first, fallback to video-only
  const commandWithAudio = `ffmpeg -y ${inputs} \
    -filter_complex "${filterComplex};[0:a][1:a]concat=n=${clips.length}:v=0:a=1[outa]" \
    -map "[outv]" -map "[outa]" \
    -c:v ${config.codec} -preset fast -crf 23 -pix_fmt yuv420p -c:a aac \
    "${outputPath}"`;

  const commandVideoOnly = `ffmpeg -y ${inputs} \
    -filter_complex "${filterComplex}" \
    -map "[outv]" \
    -c:v ${config.codec} -preset fast -crf 23 -pix_fmt yuv420p -an \
    "${outputPath}"`;

  try {
    await execAsync(commandWithAudio, { timeout: 120000 });
  } catch {
    // Fallback for clips without audio
    await execAsync(commandVideoOnly, { timeout: 120000 });
  }

  const stats = await getFileStats(outputPath);

  return {
    videoUrl: `/storage/video/${outputId}.${config.format}`,
    duration: await getVideoDuration(outputPath),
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
 * Get video duration by parsing ffmpeg output.
 */
export async function getVideoDuration(filePath: string): Promise<number> {
  try {
    const { stdout } = await execAsync(
      `ffmpeg -i "${filePath}" 2>&1 || true`,
      { shell: '/bin/zsh' }
    );
    const match = stdout.match(/Duration:\s*(\d{2}):(\d{2}):(\d{2}\.\d{2})/);
    if (match) {
      const hours = parseInt(match[1]);
      const minutes = parseInt(match[2]);
      const seconds = parseFloat(match[3]);
      return hours * 3600 + minutes * 60 + seconds;
    }
    return 0;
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

/**
 * Add score bug overlay to video (like TV broadcast score display).
 */
export async function addScoreOverlay(
  inputPath: string,
  homeTeam: string,
  homeScore: number,
  visitorTeam: string,
  visitorScore: number,
  quarter: string = 'Q4',
  timeLeft: string = '2:30'
): Promise<string> {
  const outputId = randomUUID();
  const outputPath = join(OUTPUT_DIR, `${outputId}_score.mp4`);

  // Score bug: positioned top-center, compact display
  const filterParts = [
    // Background bar
    `drawbox=x=(w-300)/2:y=10:w=300:h=40:color=black@0.8:t=fill`,
    // Home team
    `drawtext=text='${homeTeam}':fontsize=16:fontcolor=white:x=(w-300)/2+10:y=18:fontfile=/System/Library/Fonts/PingFang.ttc`,
    // Home score
    `drawtext=text='${homeScore}':fontsize=20:fontcolor=#FFD700:x=(w-300)/2+100:y=15:bold=1`,
    // Dash
    `drawtext=text='-':fontsize=16:fontcolor=white:x=(w-300)/2+130:y=18`,
    // Visitor score
    `drawtext=text='${visitorScore}':fontsize=20:fontcolor=#FFD700:x=(w-300)/2+145:y=15:bold=1`,
    // Visitor team
    `drawtext=text='${visitorTeam}':fontsize=16:fontcolor=white:x=(w-300)/2+180:y=18:fontfile=/System/Library/Fonts/PingFang.ttc`,
    // Quarter/time
    `drawtext=text='${quarter} ${timeLeft}':fontsize=12:fontcolor=#AAAAAA:x=(w-60):y=18`,
  ];

  const command = `ffmpeg -y -i "${inputPath}" \
    -vf "${filterParts.join(',')}" \
    -c:a copy "${outputPath}"`;

  await execAsync(command, { timeout: 120000 });

  return outputPath;
}

/**
 * Add brand watermark to video (bottom-right corner).
 */
export async function addWatermark(
  inputPath: string,
  text: string = 'NBA Content Factory',
  opacity: number = 0.4,
  fontSize: number = 14
): Promise<string> {
  const outputId = randomUUID();
  const outputPath = join(OUTPUT_DIR, `${outputId}_wm.mp4`);

  const command = `ffmpeg -y -i "${inputPath}" \
    -vf "drawtext=text='${text}':fontsize=${fontSize}:fontcolor=white@${opacity}:x=w-tw-20:y=h-th-20:alpha='if(lt(t,1),t*${opacity},${opacity})'" \
    -c:a copy "${outputPath}"`;

  await execAsync(command, { timeout: 120000 });

  return outputPath;
}

/**
 * Add BGM (background music) to video with volume control and fade in/out.
 */
export async function addBackgroundMusic(
  videoPath: string,
  musicPath: string,
  musicVolume: number = 0.15,
  fadeDuration: number = 2
): Promise<string> {
  const outputId = randomUUID();
  const outputPath = join(OUTPUT_DIR, `${outputId}_bgm.mp4`);

  const videoDuration = await getVideoDuration(videoPath);

  const command = `ffmpeg -y -i "${videoPath}" -i "${musicPath}" \
    -filter_complex "[1:a]atrim=0:${videoDuration},afade=t=in:st=0:d=${fadeDuration},afade=t=out:st=${videoDuration - fadeDuration}:d=${fadeDuration},volume=${musicVolume}[bgm];[0:a][bgm]amix=inputs=2:duration=first" \
    -c:v copy -map 0:v -map "[amix]" \
    "${outputPath}"`;

  // Fallback: if video has no audio, just add music
  const fallbackCommand = `ffmpeg -y -i "${videoPath}" -i "${musicPath}" \
    -filter_complex "[1:a]atrim=0:${videoDuration},afade=t=in:st=0:d=${fadeDuration},afade=t=out:st=${videoDuration - fadeDuration}:d=${fadeDuration},volume=${musicVolume}" \
    -c:v copy -map 0:v -map 1:a -t ${videoDuration} \
    "${outputPath}"`;

  try {
    await execAsync(command, { timeout: 120000 });
  } catch {
    // Fallback for videos without audio track
    await execAsync(fallbackCommand, { timeout: 120000 });
  }

  return outputPath;
}

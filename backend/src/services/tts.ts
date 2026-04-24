// Text-to-Speech service using DashScope Qwen-TTS
import { createWriteStream } from 'fs';
import { join } from 'path';
import { randomUUID } from 'crypto';

export interface TtsVoice {
  id: string;
  name: string;
  description: string;
}

export interface TtsResult {
  audioUrl: string;
  duration: number; // estimated seconds
  format: 'mp3' | 'wav';
}

// Available voices from DashScope
export const VOICES: TtsVoice[] = [
  { id: 'Chelsie', name: 'Chelsie（女）', description: '温暖知性女声' },
  { id: 'Ethan', name: 'Ethan（男）', description: '沉稳专业男声' },
  { id: 'Cherry', name: 'Cherry（女）', description: '活泼可爱女声' },
  { id: 'Derek', name: 'Derek（男）', description: '激情解说男声' },
];

/**
 * Convert text to speech using DashScope TTS API.
 * Supports both streaming and non-streaming modes.
 */
export async function textToSpeech(
  text: string,
  voice: string = 'Chelsie',
  format: 'mp3' | 'wav' = 'mp3'
): Promise<TtsResult> {
  const API_KEY = process.env.DASHSCOPE_API_KEY || '';
  const requestId = randomUUID();
  const outputDir = join(process.cwd(), '..', 'storage', 'audio');
  const outputFile = `${requestId}.${format}`;
  const outputPath = join(outputDir, outputFile);

  // Ensure output directory exists
  const fs = await import('fs');
  const path = await import('path');
  const outputDirPath = path.dirname(outputPath);
  if (!fs.existsSync(outputDirPath)) {
    fs.mkdirSync(outputDirPath, { recursive: true });
  }

  // DashScope TTS API
  const response = await fetch('https://dashscope.aliyuncs.com/api/v1/services/aigc/text-generation/generation', {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${API_KEY}`,
      'Content-Type': 'application/json',
      'X-DashScope-DataInspection': 'enable',
    },
    body: JSON.stringify({
      model: 'sambert-zhichu-v1',
      input: {
        text: text,
      },
      parameters: {
        voice: voice,
        format: format,
        sample_rate: 48000,
        volume: 50,
        speech_rate: 0,
        pitch_rate: 0,
      },
    }),
  });

  if (!response.ok) {
    throw new Error(`TTS API error: ${response.status}`);
  }

  const data = await response.json();

  // The API returns base64-encoded audio
  const audioBase64 = data.output?.audio || data.output?.result;
  if (!audioBase64) {
    throw new Error('TTS API returned no audio data');
  }

  const audioBuffer = Buffer.from(audioBase64, 'base64');
  fs.writeFileSync(outputPath, audioBuffer);

  // Estimate duration (rough: mp3 ~ 150 bytes per second at this quality)
  const estimatedDuration = Math.ceil(audioBuffer.length / 15000);

  return {
    audioUrl: `/storage/audio/${outputFile}`,
    duration: estimatedDuration,
    format,
  };
}

/**
 * Generate a two-person podcast-style dialogue.
 * Alternates between two voices for each line.
 */
export async function generateDialogue(
  dialogue: { speaker: 'A' | 'B'; text: string }[],
  options: { voiceA?: string; voiceB?: string; format?: 'mp3' | 'wav' } = {}
): Promise<{ audioUrls: string[]; totalDuration: number }> {
  const { voiceA = 'Chelsie', voiceB = 'Ethan', format = 'mp3' } = options;

  const results: TtsResult[] = [];

  for (const line of dialogue) {
    const voice = line.speaker === 'A' ? voiceA : voiceB;
    try {
      const result = await textToSpeech(line.text, voice, format);
      results.push(result);
    } catch (error) {
      console.error(`TTS error for ${line.speaker}:`, error);
      results.push({ audioUrl: '', duration: 0, format });
    }
  }

  return {
    audioUrls: results.map(r => r.audioUrl),
    totalDuration: results.reduce((sum, r) => sum + r.duration, 0),
  };
}

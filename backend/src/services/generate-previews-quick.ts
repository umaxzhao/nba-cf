// Quick voice preview generation - generates a few key voices first
import 'dotenv/config';
import { generatePodcastDoubao, DOUBAO_VOICES } from './tts-doubao';
import { join } from 'path';
import { existsSync, mkdirSync, writeFileSync, copyFileSync, readdirSync } from 'fs';

const PREVIEW_DIR = join(process.cwd(), '..', 'storage', 'preview');
const AUDIO_DIR = join(process.cwd(), '..', 'storage', 'audio');

// Key voices to generate first
const KEY_VOICES = [
  'zh_female_shuangkuaisisi_emo_v2_mars_bigtts', // 爽快思思 - default female
  'zh_male_m191_uranus_bigtts',                   // 云舟 - default male
  'zh_female_vv_uranus_bigtts',                   // Vivi
  'zh_female_cancan_uranus_bigtts',               // 灿灿
  'zh_male_dayi_uranus_bigtts',                   // 大壹
  'zh_male_liufei_uranus_bigtts',                 // 刘飞
];

async function generatePreview(voiceId: string, voiceName: string): Promise<string | null> {
  const introText = `hello，大家好，我是${voiceName}。`;
  const nlpTexts = [{ text: introText, speaker: voiceId }];

  console.log(`[Preview] Generating for ${voiceName}...`);

  try {
    const result = await generatePodcastDoubao(introText, {
      action: 3,
      nlpTexts,
      speakerInfo: {
        speakers: [voiceId, voiceId],
        random_order: false,
      },
      format: 'mp3',
    });

    return (result as any).audioUrl;
  } catch (error) {
    console.error(`[Preview] Failed for ${voiceName}:`, error);
    return null;
  }
}

async function main() {
  if (!existsSync(PREVIEW_DIR)) {
    mkdirSync(PREVIEW_DIR, { recursive: true });
  }

  const previews: { id: string; name: string; audioUrl: string }[] = [];

  // Generate key voices
  for (const voiceId of KEY_VOICES) {
    const voice = DOUBAO_VOICES.find(v => v.id === voiceId);
    if (!voice) continue;

    const audioUrl = await generatePreview(voiceId, voice.name);
    if (audioUrl) {
      previews.push({ id: voiceId, name: voice.name, audioUrl });
    }

    // Small delay
    await new Promise(resolve => setTimeout(resolve, 500));
  }

  // Save mapping
  const mappingPath = join(PREVIEW_DIR, 'mapping.json');
  writeFileSync(mappingPath, JSON.stringify(previews, null, 2));
  console.log(`[Preview] Saved ${previews.length} previews to mapping.json`);
}

main().catch(console.error);
// Generate remaining voice previews
import 'dotenv/config';
import { generatePodcastDoubao, DOUBAO_VOICES } from './tts-doubao';
import { join } from 'path';
import { existsSync, readFileSync, writeFileSync } from 'fs';

const PREVIEW_DIR = join(process.cwd(), '..', 'storage', 'preview');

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
  // Load existing previews
  const mappingPath = join(PREVIEW_DIR, 'mapping.json');
  let previews: { id: string; name: string; audioUrl: string }[] = [];

  if (existsSync(mappingPath)) {
    previews = JSON.parse(readFileSync(mappingPath, 'utf-8'));
  }

  const existingIds = new Set(previews.map(p => p.id));

  // Generate remaining voices
  for (const voice of DOUBAO_VOICES) {
    if (existingIds.has(voice.id)) continue;

    const audioUrl = await generatePreview(voice.id, voice.name);
    if (audioUrl) {
      previews.push({ id: voice.id, name: voice.name, audioUrl });
      // Save incrementally
      writeFileSync(mappingPath, JSON.stringify(previews, null, 2));
      console.log(`[Preview] Saved ${voice.name}`);
    }

    await new Promise(resolve => setTimeout(resolve, 300));
  }

  console.log(`[Preview] Total ${previews.length} previews generated`);
}

main().catch(console.error);
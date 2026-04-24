// Pre-generate voice preview audio files
import 'dotenv/config'; // Load environment variables
import { generatePodcastDoubao, DOUBAO_VOICES } from './tts-doubao';
import { join } from 'path';
import { existsSync, mkdirSync, writeFileSync, readFileSync } from 'fs';

const PREVIEW_DIR = join(process.cwd(), '..', 'storage', 'preview');

interface VoicePreview {
  id: string;
  name: string;
  audioUrl: string;
}

async function generateVoicePreview(voice: { id: string; name: string }): Promise<VoicePreview | null> {
  const introText = `${voice.name}：hello，大家好，我是${voice.name}。`;
  const nlpTexts = [{ text: `hello，大家好，我是${voice.name}。`, speaker: voice.id }];

  console.log(`[Preview] Generating preview for ${voice.name}...`);

  try {
    const result = await generatePodcastDoubao(introText, {
      action: 3,
      nlpTexts,
      speakerInfo: {
        speakers: [voice.id, voice.id],
        random_order: false,
      },
      format: 'mp3',
    });

    const audioUrl = (result as any).audioUrl;
    console.log(`[Preview] Generated: ${voice.name} -> ${audioUrl}`);

    return {
      id: voice.id,
      name: voice.name,
      audioUrl: audioUrl,
    };
  } catch (error) {
    console.error(`[Preview] Failed for ${voice.name}:`, error);
    return null;
  }
}

async function main() {
  // Ensure preview directory exists
  if (!existsSync(PREVIEW_DIR)) {
    mkdirSync(PREVIEW_DIR, { recursive: true });
  }

  const previews: VoicePreview[] = [];

  console.log(`[Preview] Starting to generate previews for ${DOUBAO_VOICES.length} voices...`);

  for (const voice of DOUBAO_VOICES) {
    const preview = await generateVoicePreview(voice);
    if (preview) {
      previews.push(preview);
    }
    // Small delay between requests to avoid overwhelming the API
    await new Promise(resolve => setTimeout(resolve, 1000));
  }

  // Save preview mapping to JSON file
  const mappingPath = join(PREVIEW_DIR, 'mapping.json');
  writeFileSync(mappingPath, JSON.stringify(previews, null, 2));
  console.log(`[Preview] Saved mapping to ${mappingPath}`);
  console.log(`[Preview] Generated ${previews.length}/${DOUBAO_VOICES.length} previews`);
}

main().catch(console.error);
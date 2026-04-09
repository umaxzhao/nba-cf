import express, { Request, Response } from 'express';
import { textToSpeech, generateDialogue, VOICES } from '../services/tts';

const router = express.Router();

// List available voices
router.get('/voices', (_req: Request, res: Response) => {
  res.json({ voices: VOICES });
});

// Single text to speech
router.post('/speak', async (req: Request, res: Response) => {
  try {
    const { text, voice, format } = req.body;

    if (!text) {
      return res.status(400).json({ error: 'text is required' });
    }

    const result = await textToSpeech(text, voice || 'Chelsie', format || 'mp3');
    res.json(result);
  } catch (error) {
    console.error('TTS error:', error);
    res.status(500).json({ error: 'Failed to generate speech' });
  }
});

// Generate dialogue podcast
router.post('/dialogue', async (req: Request, res: Response) => {
  try {
    const { dialogue, voiceA, voiceB, format } = req.body;

    if (!dialogue || !Array.isArray(dialogue)) {
      return res.status(400).json({ error: 'dialogue array is required' });
    }

    const result = await generateDialogue(dialogue, {
      voiceA: voiceA || 'Chelsie',
      voiceB: voiceB || 'Ethan',
      format: format || 'mp3',
    });

    res.json(result);
  } catch (error) {
    console.error('Dialogue TTS error:', error);
    res.status(500).json({ error: 'Failed to generate dialogue' });
  }
});

export default router;

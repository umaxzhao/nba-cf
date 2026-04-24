// Text-to-Speech service using Doubao (火山引擎) Podcast TTS via WebSocket binary protocol
import { join } from 'path';
import { randomUUID } from 'crypto';
import WebSocket from 'ws';

export interface DoubaoTtsVoice {
  id: string;
  name: string;
  description: string;
  gender: 'male' | 'female';
}

export interface TtsResult {
  audioUrl: string;
  duration: number;
  format: 'mp3' | 'wav';
}

export interface PodcastResult extends TtsResult {
  audioData: Buffer;
}

export const DOUBAO_VOICES: DoubaoTtsVoice[] = [
  // 女声 - 适合播客主持人
  { id: 'zh_female_vv_uranus_bigtts', name: 'Vivi', description: '多语种/情感变化', gender: 'female' },
  { id: 'zh_female_xiaohe_uranus_bigtts', name: '小何', description: '自然亲切', gender: 'female' },
  { id: 'zh_female_cancan_uranus_bigtts', name: '灿灿', description: '知性优雅', gender: 'female' },
  { id: 'zh_female_sophie_uranus_bigtts', name: '苏菲', description: '优雅魅力', gender: 'female' },
  { id: 'zh_female_kailangjiejie_uranus_bigtts', name: '开朗姐姐', description: '热情开朗', gender: 'female' },
  { id: 'zh_female_qingxinnvsheng_uranus_bigtts', name: '清新女声', description: '清新自然', gender: 'female' },
  { id: 'zh_female_linjianvhai_uranus_bigtts', name: '邻家女孩', description: '亲切自然', gender: 'female' },
  { id: 'zh_female_liuchangnv_uranus_bigtts', name: '流畅女声', description: '流畅表达', gender: 'female' },
  { id: 'zh_female_zhixingnv_uranus_bigtts', name: '知性女声', description: '知性专业', gender: 'female' },
  { id: 'zh_female_wenroumama_uranus_bigtts', name: '温柔妈妈', description: '温柔亲和', gender: 'female' },
  { id: 'zh_female_qingchezizi_uranus_bigtts', name: '清澈梓梓', description: '清澈干净', gender: 'female' },
  { id: 'zh_female_wenrouxiaoya_uranus_bigtts', name: '温柔小雅', description: '温柔柔和', gender: 'female' },
  { id: 'zh_female_xinlingjitang_uranus_bigtts', name: '心灵鸡汤', description: '温暖治愈', gender: 'female' },
  { id: 'zh_female_shuangkuaisisi_emo_v2_mars_bigtts', name: '爽快思思', description: '多情感变化', gender: 'female' },
  // 男声 - 适合播客嘉宾/分析师
  { id: 'zh_male_m191_uranus_bigtts', name: '云舟', description: '温和儒雅', gender: 'male' },
  { id: 'zh_male_dayi_uranus_bigtts', name: '大壹', description: '沉稳专业', gender: 'male' },
  { id: 'zh_male_liufei_uranus_bigtts', name: '刘飞', description: '磁性嗓音', gender: 'male' },
  { id: 'zh_male_taocheng_uranus_bigtts', name: '小天', description: '阳光活力', gender: 'male' },
  { id: 'zh_male_ruyayichen_uranus_bigtts', name: '逸辰', description: '儒雅大气', gender: 'male' },
  { id: 'zh_male_shenyeboke_uranus_bigtts', name: '深夜播客', description: '深沉磁性', gender: 'male' },
  { id: 'zh_male_jieshuoxiaoming_uranus_bigtts', name: '解说小明', description: '专业解说', gender: 'male' },
  { id: 'zh_male_cixingjieshuonan_uranus_bigtts', name: 'Morgan', description: '磁性解说', gender: 'male' },
  { id: 'zh_male_gaolengchenwen_uranus_bigtts', name: '高冷沉稳', description: '沉稳冷静', gender: 'male' },
  { id: 'zh_male_huolixiaoge_uranus_bigtts', name: '活力小哥', description: '活力阳光', gender: 'male' },
  { id: 'zh_male_kailangxuezhang_uranus_bigtts', name: '开朗学长', description: '开朗亲切', gender: 'male' },
  { id: 'zh_male_wenrouxiaoge_uranus_bigtts', name: '温柔小哥', description: '温柔柔和', gender: 'male' },
  { id: 'zh_male_qingshuangnanda_uranus_bigtts', name: '清爽男大', description: '清爽年轻', gender: 'male' },
];

// Protocol constants (matching Python SDK exactly)
const MsgType = {
  FullClientRequest: 0b1,
  FullServerResponse: 0b1001,
  AudioOnlyServer: 0b1011,
  Error: 0b1111,
} as const;

const MsgTypeFlagBits = {
  NoSeq: 0,
  WithEvent: 0b100,
} as const;

const VersionBits = { V1: 1 } as const;
const HeaderSizeBits = { H4: 1 } as const;
const SerializationBits = { JSON: 0 } as const;
const CompressionBits = { None: 0 } as const;

const EventType = {
  StartConnection: 1,
  FinishConnection: 2,
  ConnectionStarted: 50,
  ConnectionFailed: 51,
  ConnectionFinished: 52,
  StartSession: 100,
  FinishSession: 102,
  SessionStarted: 150,
  SessionFinished: 152,
  PodcastRoundStart: 360,
  PodcastRoundResponse: 361,
  PodcastRoundEnd: 362,
  PodcastEnd: 363,
} as const;

const ENDPOINT = 'wss://openspeech.bytedance.com/api/v3/sami/podcasttts';
const RESOURCE_ID = 'volc.service_type.10050';
const APP_KEY = 'aGjiRDfUWi'; // Hardcoded in Python SDK demo

/**
 * Build a V1 protocol message matching Python SDK's Message.marshal() exactly.
 *
 * Header layout (4 bytes for HeaderSize4):
 *   byte 0: (version << 4) | header_size
 *   byte 1: (msg_type << 4) | flag
 *   byte 2: (serialization << 4) | compression
 *   byte 3: reserved (0)
 *
 * Body layout (from Python _get_writers for FullClientRequest + WithEvent):
 *   event: int32 big-endian
 *   session_id: skipped for StartConnection/FinishConnection/ConnectionStarted/ConnectionFailed
 *               otherwise: size(int32 BE) + bytes
 *   payload: size(int32 BE) + bytes
 */
function buildMessage(opts: {
  type: number;
  flag: number;
  event: number;
  sessionId?: string;
  payload: Buffer;
}): Buffer {
  const { type, flag, event, sessionId, payload } = opts;

  // Header
  const header = Buffer.alloc(4);
  header[0] = (VersionBits.V1 << 4) | HeaderSizeBits.H4;
  header[1] = (type << 4) | flag;
  header[2] = (SerializationBits.JSON << 4) | CompressionBits.None;
  header[3] = 0; // reserved

  // Body
  const bodyParts: Buffer[] = [];

  // Event (always present when flag == WithEvent)
  const eventBuf = Buffer.alloc(4);
  eventBuf.writeInt32BE(event, 0);
  bodyParts.push(eventBuf);

  // Session ID (skipped for certain events, matching Python _write_session_id)
  const skipSessionEvents: number[] = [
    EventType.StartConnection,
    EventType.FinishConnection,
    EventType.ConnectionStarted,
    EventType.ConnectionFailed,
  ];
  if (sessionId && !skipSessionEvents.includes(event)) {
    const sessBuf = Buffer.alloc(4 + Buffer.byteLength(sessionId));
    sessBuf.writeUInt32BE(Buffer.byteLength(sessionId), 0);
    sessBuf.write(sessionId, 4);
    bodyParts.push(sessBuf);
  }

  // Payload
  const payloadSizeBuf = Buffer.alloc(4);
  payloadSizeBuf.writeUInt32BE(payload.length, 0);
  bodyParts.push(payloadSizeBuf);
  bodyParts.push(payload);

  const body = Buffer.concat(bodyParts);

  return Buffer.concat([header, body]);
}

/**
 * Prepend an ID3v2.3 header to raw MP3 frames so browsers can recognize and
 * parse the file correctly. Doubao returns raw MP3 frames that some browsers
 * may not identify as valid MP3 without an ID3 header.
 */
function addMp3Header(rawMp3: Buffer): Buffer {
  // Build minimal ID3v2.3 header (10 bytes, no frames)
  const id3 = Buffer.alloc(10);
  id3[0] = 0x49; // 'I'
  id3[1] = 0x44; // 'D'
  id3[2] = 0x33; // '3'
  id3[3] = 0x03; // version 2.3
  id3[4] = 0x00; // minor version
  id3[5] = 0x00; // flags
  // Size of tag data after header = 0 (synchsafe int)
  id3[6] = 0x00;
  id3[7] = 0x00;
  id3[8] = 0x00;
  id3[9] = 0x00;

  // Find the first MP3 frame sync word and strip any existing ID3v2 header
  // that Doubao may have embedded, to avoid double headers.
  let startOffset = 0;
  for (let i = 0; i < rawMp3.length - 1; i++) {
    if (rawMp3[i] === 0xFF && (rawMp3[i + 1] & 0xE0) === 0xE0) {
      startOffset = i;
      break;
    }
  }

  const cleanMp3 = rawMp3.subarray(startOffset);
  return Buffer.concat([id3, cleanMp3]);
}

/**
 * Generate podcast TTS using Doubao WebSocket protocol.
 */
export async function generatePodcastDoubao(
  text: string,
  options: {
    speakerInfo?: {
      speakers?:
        | string[]
        | Record<string, {
            speaker_id: string;
            description?: string;
          }>;
      random_order?: boolean;
    };
    action?: 0 | 3 | 4;
    nlpTexts?: Array<{ text: string; speaker: string }>;
    promptText?: string;
    useHeadMusic?: boolean;
    useTailMusic?: boolean;
    format?: 'mp3' | 'wav';
  } = {}
): Promise<PodcastResult> {
  const {
    format = 'mp3',
    speakerInfo,
    action = 0,
    nlpTexts,
    promptText = '',
    useHeadMusic = true,
    useTailMusic = true,
  } = options;
  const requestId = randomUUID();
  const outputDir = join(process.cwd(), '..', 'storage', 'audio');
  const fs = await import('fs');
  if (!fs.existsSync(outputDir)) {
    fs.mkdirSync(outputDir, { recursive: true });
  }

  const appId = process.env.DOUBAO_APP_ID || '';
  const accessToken = process.env.DOUBAO_ACCESS_TOKEN || '';

  const headers = {
    'X-Api-App-Id': appId,
    'X-Api-App-Key': APP_KEY,
    'X-Api-Access-Key': accessToken,
    'X-Api-Resource-Id': RESOURCE_ID,
    'X-Api-Connect-Id': requestId,
  };

  return new Promise((resolve, reject) => {
    const ws = new WebSocket(ENDPOINT, { headers });
    // Single persistent message listener - pushes to a queue
    const messageQueue: Array<{ resolve: (d: Buffer) => void; reject: (e: Error) => void }> = [];
    let pendingTimeout: ReturnType<typeof setTimeout> | null = null;
    let safetyTimer: ReturnType<typeof setTimeout> | null = null;

    const clearTimers = () => {
      if (pendingTimeout) {
        clearTimeout(pendingTimeout);
        pendingTimeout = null;
      }
      if (safetyTimer) {
        clearTimeout(safetyTimer);
        safetyTimer = null;
      }
    };

    ws.on('error', (err: Error) => {
      clearTimers();
      reject(new Error(`WebSocket error: ${err.message}`));
    });

    ws.on('message', (raw: Buffer | ArrayBuffer | Buffer[]) => {
      const data = Buffer.from(raw as Buffer);
      const item = messageQueue.shift();
      if (item) {
        if (pendingTimeout) {
          clearTimeout(pendingTimeout);
          pendingTimeout = null;
        }
        item.resolve(data);
      }
    });

    function waitForMessage(timeoutMs: number = 30000): Promise<Buffer> {
      return new Promise((res, rej) => {
        const t = setTimeout(() => {
          const item = messageQueue.shift();
          if (item) {
            item.reject(new Error('Message timeout'));
          } else {
            rej(new Error('Message timeout'));
          }
        }, timeoutMs);
        pendingTimeout = t;
        messageQueue.push({ resolve: res, reject: rej });
      });
    }

    ws.on('open', async () => {
      try {
        const sessionId = requestId;
        const roundAudio: Buffer[] = [];
        const podcastTexts: Array<{ text: string; speaker: string }> = [];

        // Step 1: Start connection
        const startConnMsg = buildMessage({
          type: MsgType.FullClientRequest,
          flag: MsgTypeFlagBits.WithEvent,
          event: EventType.StartConnection,
          payload: Buffer.from('{}'),
        });
        console.log(`[TTS] StartConnection: ${startConnMsg.toString('hex')}`);
        ws.send(startConnMsg);

        // Wait for ConnectionStarted
        while (true) {
          const data = await waitForMessage(10000);
          const msgType = (data[1] >> 4) & 0xf;
          const flag = data[1] & 0xf;
          const hasEvent = (flag & MsgTypeFlagBits.WithEvent) !== 0;
          const event = hasEvent ? data.readInt32BE(4) : -1;
          console.log(`[TTS] Response: msgType=${msgType}, event=${event}`);
          if (msgType === MsgType.FullServerResponse && event === EventType.ConnectionStarted) break;
          if (msgType === MsgType.Error) {
            let offset = hasEvent ? 8 : 4;
            if (!hasEvent) offset += 4; // skip error code for NoSeq errors
            const payloadSize = data.readUInt32BE(offset);
            throw new Error(`Server error: ${data.subarray(offset + 4, offset + 4 + payloadSize).toString()}`);
          }
        }

        // Step 2: Start session
        const reqParams = {
          input_id: `nba_cf_${Date.now()}`,
          input_text: action === 0 ? text : '',
          nlp_texts: action === 3 ? (nlpTexts || null) : null,
          prompt_text: action === 4 ? promptText : '',
          action,
          use_head_music: useHeadMusic,
          use_tail_music: useTailMusic,
          input_info: {
            input_url: '',
            return_audio_url: false,
            only_nlp_text: false,
          },
          speaker_info: speakerInfo || { random_order: false },
          audio_config: {
            format,
            sample_rate: 24000,
            speech_rate: 0,
          },
        };
        console.log(`[TTS] StartSession payload length: ${JSON.stringify(reqParams).length}`);

        const startSessionMsg = buildMessage({
          type: MsgType.FullClientRequest,
          flag: MsgTypeFlagBits.WithEvent,
          event: EventType.StartSession,
          sessionId,
          payload: Buffer.from(JSON.stringify(reqParams)),
        });
        ws.send(startSessionMsg);

        // Wait for SessionStarted
        while (true) {
          const data = await waitForMessage(10000);
          const msgType = (data[1] >> 4) & 0xf;
          const flag = data[1] & 0xf;
          const hasEvent = (flag & MsgTypeFlagBits.WithEvent) !== 0;
          const event = hasEvent ? data.readInt32BE(4) : -1;
          console.log(`[TTS] Response: msgType=${msgType}, event=${event}`);
          if (msgType === MsgType.FullServerResponse && event === EventType.SessionStarted) break;
          if (msgType === MsgType.Error) {
            let offset = hasEvent ? 8 : 4;
            if (!hasEvent) offset += 4;
            const payloadSize = data.readUInt32BE(offset);
            throw new Error(`Server error: ${data.subarray(offset + 4, offset + 4 + payloadSize).toString()}`);
          }
        }

        // Step 3: Finish session (signal no more input)
        const finishSessionMsg = buildMessage({
          type: MsgType.FullClientRequest,
          flag: MsgTypeFlagBits.WithEvent,
          event: EventType.FinishSession,
          sessionId,
          payload: Buffer.from('{}'),
        });
        ws.send(finishSessionMsg);

        // Step 4: Process all podcast events
        safetyTimer = setTimeout(() => {
          console.log('[TTS] Safety timeout fired');
          // Safety timer: reject if no audio received
          if (roundAudio.length === 0) {
            reject(new Error('Podcast generation timed out with no audio'));
          }
          gotPodcastEnd = true;
          ws.close();
        }, 120000);

        let gotPodcastEnd = false;
        const loopStart = Date.now();

        while (!gotPodcastEnd && Date.now() - loopStart < 120000) {
          const data = await waitForMessage(60000).catch(() => Buffer.alloc(0));
          if (data.length === 0) {
            console.log('[TTS] Message timeout (60s), checking if we have audio...');
            if (roundAudio.length > 0) {
              console.log(`[TTS] Have ${roundAudio.length} audio chunks, breaking out`);
            }
            break;
          }

          const msgType = (data[1] >> 4) & 0xf;
          const flag = data[1] & 0xf;
          const hasEvent = (flag & MsgTypeFlagBits.WithEvent) !== 0;
          const bodyStart = 4;

          let event: number;
          let offset: number;
          if (hasEvent) {
            event = data.readInt32BE(bodyStart);
            offset = bodyStart + 4;
          } else {
            event = -1;
            offset = bodyStart;
          }

          if (msgType === MsgType.Error) {
            let errOffset = offset;
            if (!hasEvent) errOffset += 4; // skip error code
            else errOffset += 4; // skip event
            const payloadSize = data.readUInt32BE(errOffset);
            const payload = data.subarray(errOffset + 4, errOffset + 4 + payloadSize);
            throw new Error(`Server error: ${payload.toString()}`);
          }

          // Parse session_id and connect_id
          const skipSessionEventsSet = new Set<number>([
            EventType.StartConnection, EventType.FinishConnection,
            EventType.ConnectionStarted, EventType.ConnectionFailed, EventType.ConnectionFinished,
          ]);
          if (hasEvent && !skipSessionEventsSet.has(event)) {
            const sessSize = data.readUInt32BE(offset);
            offset += 4 + sessSize;
          }
          if (hasEvent && [EventType.ConnectionStarted, EventType.ConnectionFailed, EventType.ConnectionFinished].includes(event as typeof EventType.ConnectionStarted | typeof EventType.ConnectionFailed | typeof EventType.ConnectionFinished)) {
            const connSize = data.readUInt32BE(offset);
            offset += 4 + connSize;
          }

          const payloadSize = data.readUInt32BE(offset);
          const payload = data.subarray(offset + 4, offset + 4 + payloadSize);

          if (msgType === MsgType.FullServerResponse) {
            if (event === EventType.PodcastRoundStart) {
              const parsed = JSON.parse(payload.toString());
              if (parsed.text) podcastTexts.push({ text: parsed.text, speaker: parsed.speaker });
              console.log(`[TTS] Round start: round=${parsed.round_id ?? 0}, speaker=${parsed.speaker || ''}`);
            } else if (event === EventType.PodcastRoundEnd) {
              const parsed = JSON.parse(payload.toString());
              console.log(`[TTS] Round end:`, parsed);
              if (parsed.is_error) throw new Error(`Round error: ${JSON.stringify(parsed)}`);
            } else if (event === EventType.PodcastEnd) {
              console.log(`[TTS] Podcast end:`, payload.toString());
              gotPodcastEnd = true;
            } else if (event === EventType.SessionFinished) {
              console.log(`[TTS] Session finished`);
              // Session finished - continue waiting for PodcastEnd
            }
          } else if (msgType === MsgType.AudioOnlyServer) {
            if (event === EventType.PodcastRoundResponse) {
              roundAudio.push(payload);
            }
          }
        }

        if (!gotPodcastEnd) {
          console.log('[TTS] PodcastEnd not received, but loop exited (timeout or empty message)');
        }

        // Step 5: Finish connection (best effort)
        try {
          const finishConnMsg = buildMessage({
            type: MsgType.FullClientRequest,
            flag: MsgTypeFlagBits.WithEvent,
            event: EventType.FinishConnection,
            payload: Buffer.from('{}'),
          });
          ws.send(finishConnMsg);
          // Wait briefly for ConnectionFinished
          await Promise.race([
            waitForMessage(3000),
            new Promise(r => setTimeout(r, 3500))
          ]).catch(() => {});
        } catch { /* ignore */ }

        const audioData = Buffer.concat(roundAudio);
        if (audioData.length === 0) {
          reject(new Error('No audio data received'));
          return;
        }

        const outputFile = `${requestId}.${format}`;
        const outputPath = join(outputDir, outputFile);
        const rawPath = join(outputDir, `${requestId}_raw.mp3`);

        // Save raw audio first
        fs.writeFileSync(rawPath, audioData);

        // Convert to standard MP3 (44.1kHz stereo) using ffmpeg so browsers can play it.
        // Doubao returns MPEG v2 24kHz mono which some browsers can't decode.
        const { execSync } = await import('child_process');
        try {
          execSync(
            `ffmpeg -y -i "${rawPath}" -ar 44100 -ac 2 -b:a 128k "${outputPath}" 2>&1`,
            { stdio: 'pipe' }
          );
          const converted = fs.readFileSync(outputPath);
          console.log(`[TTS] FFMPEG converted: ${outputPath} (${converted.length} bytes, ${podcastTexts.length} text segments)`);
          // Clean up raw file
          fs.unlinkSync(rawPath);
        } catch (ffmpegErr) {
          console.warn('[TTS] FFMPEG failed, falling back to raw MP3:', ffmpegErr);
          // Fall back to ID3-prefixed raw audio
          const playableAudio = addMp3Header(audioData);
          fs.writeFileSync(outputPath, playableAudio);
          fs.unlinkSync(rawPath);
        }

        // Get actual file size for duration calculation
        const finalAudio = fs.readFileSync(outputPath);
        const durationSec = Math.ceil(finalAudio.length / 16000); // ~128kbps = 16000 bytes/sec

        clearTimers();
        resolve({
          audioUrl: `/storage/audio/${outputFile}`,
          audioData: finalAudio,
          format,
          duration: durationSec,
        });

        ws.close();
      } catch (error) {
        clearTimers();
        reject(error);
        ws.close();
      }
    });
  });
}

/**
 * Generate TTS audio for a single text line.
 * Uses DashScope sambert TTS which reads text verbatim.
 * Maps Doubao voice IDs to DashScope sambert voices.
 */
const VOICE_MAP: Record<string, string> = {
  // Female voices
  'zh_female_shuangkuaisisi_emo_v2_mars_bigtts': 'sara',
  'zh_female_cancan_uranus_bigtts': 'yina',
  'zh_female_kailangjiejie_uranus_bigtts': 'yating',
  'zh_female_vv_uranus_bigtts': 'siyu',
  'zh_female_xiaohe_uranus_bigtts': 'xiaoyun',
  'zh_female_sophie_uranus_bigtts': 'sara',
  'zh_female_qingxinnvsheng_uranus_bigtts': 'yina',
  'zh_female_tianmeixiaoyuan_uranus_bigtts': 'sara',
  'zh_female_tiexinnvsheng_uranus_bigtts': 'sara',
  // Male voices
  'zh_male_dayi_uranus_bigtts': 'sitian',
  'zh_male_liufei_uranus_bigtts': 'yuanbao',
  'zh_male_m191_uranus_bigtts': 'sitian',
  'zh_male_taocheng_uranus_bigtts': 'aoyun',
  'zh_male_ruyayichen_uranus_bigtts': 'sitian',
  'zh_male_jieshuoxiaoming_uranus_bigtts': 'yuanbao',
  'zh_male_yizhipiannan_uranus_bigtts': 'sitian',
  'zh_male_shenyeboke_uranus_bigtts': 'sitian',
  // DashScope native voices (pass through)
  'Chelsie': 'sara',
  'Ethan': 'sitian',
  'Cherry': 'yina',
  'Derek': 'yuanbao',
};

async function generateSingleLine(
  text: string,
  voice: string,
  format: 'mp3' | 'wav',
  index: number
): Promise<Buffer> {
  const fs = await import('fs');

  console.log(`[TTS] Line ${index} (${voice}): "${text.slice(0, 50)}..."`);

  // Call local Python TTS microservice (uses DashScope Python SDK which works)
  const response = await fetch('http://localhost:15021', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ text, voice, format }),
  });

  if (!response.ok) {
    const errBody = await response.text();
    throw new Error(`TTS microservice error: ${response.status} - ${errBody}`);
  }

  const data = await response.json();
  if (data.error) {
    throw new Error(`TTS microservice error: ${data.error}`);
  }

  if (!data.audioUrl) {
    throw new Error(`TTS microservice returned no audioUrl`);
  }

  // Read the generated audio file
  const audioPath = join(process.cwd(), '..', data.audioUrl);
  const audio = fs.readFileSync(audioPath);
  console.log(`[TTS] Line ${index} audio: ${audio.length} bytes`);
  return audio;
}

/**
 * Parse a podcast script into dialogue lines.
 * Supports format: "SpeakerName：\nline text" (Chinese colon) or "SpeakerName:\nline text"
 */
interface ScriptLine {
  speaker: string;
  text: string;
  voice: string;
}

export function parsePodcastScript(
  script: string,
  voiceMap: Record<string, string>
): ScriptLine[] {
  const lines: ScriptLine[] = [];

  // Match "SpeakerName：" or "SpeakerName:" followed by text until next speaker or end
  // Captures: speaker name, then all content until next speaker label or end of string
  const regex = /([^\s:：]+)\s*[:：]\s*([\s\S]*?)(?=\s*[^\s:：]+\s*[:：]|$)/g;
  let match;

  while ((match = regex.exec(script)) !== null) {
    const speakerName = match[1];
    const text = match[2].trim();

    // Skip stage directions like [背景音乐...]
    if (text.startsWith('[')) continue;

    const voice = voiceMap[speakerName];
    if (!voice) {
      console.warn(`[TTS] No voice mapped for speaker: ${speakerName}`);
      continue;
    }

    lines.push({ speaker: speakerName, text, voice });
  }

  return lines;
}

/**
 * Generate TTS audio for a pre-written podcast script.
 * Each line is synthesized separately with the specified voice, then concatenated.
 */
export async function generateScriptTTS(
  script: string,
  voiceMap: Record<string, string>,
  options: { format?: 'mp3' | 'wav'; introMusic?: boolean } = {}
): Promise<PodcastResult> {
  const { format = 'mp3', introMusic = true } = options;
  const requestId = randomUUID();
  const outputDir = join(process.cwd(), '..', 'storage', 'audio');
  const fs = await import('fs');
  if (!fs.existsSync(outputDir)) {
    fs.mkdirSync(outputDir, { recursive: true });
  }

  const lines = parsePodcastScript(script, voiceMap);
  if (lines.length === 0) {
    throw new Error('No valid script lines found. Format: "SpeakerName：\\nText"');
  }

  console.log(`[TTS] Generating ${lines.length} script lines...`);

  // Generate each line sequentially
  const allAudio: Buffer[] = [];

  // Add intro music (short beep/jingle generated by TTS)
  if (introMusic) {
    try {
      const firstVoice = lines[0]?.voice;
      if (firstVoice) {
        const introAudio = await generateSingleLine('[music]', firstVoice, format, -1);
        allAudio.push(introAudio);
      }
    } catch {
      // Intro music is optional, continue without it
    }
  }
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    try {
      const audio = await generateSingleLine(line.text, line.voice, format, i);
      allAudio.push(audio);
      // Avoid rate limiting
      if (i < lines.length - 1) {
        await new Promise(r => setTimeout(r, 3000));
      }
    } catch (error) {
      console.error(`[TTS] Failed to generate line ${i} (${line.speaker}):`, error);
      // Retry once after 5 seconds
      try {
        await new Promise(r => setTimeout(r, 5000));
        const audio = await generateSingleLine(line.text, line.voice, format, i);
        allAudio.push(audio);
        if (i < lines.length - 1) {
          await new Promise(r => setTimeout(r, 3000));
        }
      } catch (retryError) {
        console.error(`[TTS] Retry failed for line ${i}:`, retryError);
      }
    }
  }

  if (allAudio.length === 0) {
    throw new Error('All TTS generations failed');
  }

  const audioData = Buffer.concat(allAudio);
  const outputFile = `${requestId}.${format}`;
  const outputPath = join(outputDir, outputFile);
  fs.writeFileSync(outputPath, audioData);

  console.log(`[TTS] Saved script TTS: ${outputPath} (${audioData.length} bytes, ${allAudio.length}/${lines.length} lines)`);

  return {
    audioUrl: `/storage/audio/${outputFile}`,
    audioData,
    format,
    duration: Math.ceil(audioData.length / 15000),
  };
}

/**
 * Generate a verbatim multi-speaker script with Doubao only.
 * Each speaker turn is synthesized with its assigned voice, then concatenated
 * into one final audio file so Studio can read pasted scripts deterministically.
 */
export async function generateVerbatimPodcastScriptDoubao(
  script: string,
  voiceMap: Record<string, string>,
  options: { format?: 'mp3' | 'wav'; introMusic?: boolean; outroMusic?: boolean } = {}
): Promise<PodcastResult> {
  const { format = 'mp3', introMusic = true, outroMusic = false } = options;
  const lines = parsePodcastScript(script, voiceMap);

  if (lines.length === 0) {
    throw new Error('No valid script lines found. Format: "SpeakerName：内容"');
  }

  const speakerPool = Array.from(new Set(lines.map(line => line.voice).filter(Boolean)));
  if (speakerPool.length === 1) {
    speakerPool.push(speakerPool[0]);
  }

  console.log(`[TTS] Verbatim podcast synthesis with ${lines.length} turns and speakers: ${speakerPool.join(', ')}`);

  return generatePodcastDoubao(script, {
    action: 3,
    nlpTexts: lines.map(line => ({
      text: line.text,
      speaker: line.voice,
    })),
    speakerInfo: {
      speakers: speakerPool,
      random_order: false,
    },
    useHeadMusic: introMusic,
    useTailMusic: outroMusic,
    format,
  });
}

/**
 * Generate a two-person podcast dialogue.
 * Sends the full script to Doubao podcast endpoint which auto-generates conversation.
 * Note: The AI will reorganize the content into its own conversational format.
 */
export async function generateDialogueDoubao(
  dialogue: { speaker: 'A' | 'B'; text: string }[],
  options: { voiceA?: string; voiceB?: string; format?: 'mp3' | 'wav' } = {}
): Promise<PodcastResult> {
  const { format = 'mp3' } = options;

  // Build full script with speaker labels
  const script = dialogue.map(d => `${d.speaker}：${d.text}`).join('\n\n');

  return generatePodcastDoubao(script, { format });
}

#!/usr/bin/env python3
"""
Minimal DashScope TTS microservice.
Node.js backend calls this HTTP endpoint to generate speech using DashScope Python SDK.

Usage: python3 tts_service.py [port]
Default port: 15021
"""
import sys
import os
import json
import http.server
import socketserver
import tempfile
import uuid
from urllib.parse import urlparse

os.environ['DASHSCOPE_API_KEY'] = 'sk-e9df210b7fd0405ba7496e76a4ee35da'

from dashscope import SpeechSynthesizer

# Voice mapping: Doubao voice IDs → DashScope sambert voices
VOICE_MAP = {
    # Female
    'zh_female_shuangkuaisisi_emo_v2_mars_bigtts': 'sara',
    'zh_female_cancan_uranus_bigtts': 'yina',
    'zh_female_kailangjiejie_uranus_bigtts': 'yating',
    'zh_female_vv_uranus_bigtts': 'siyu',
    'zh_female_xiaohe_uranus_bigtts': 'xiaoyun',
    'zh_female_sophie_uranus_bigtts': 'sara',
    'zh_female_qingxinnvsheng_uranus_bigtts': 'yina',
    'zh_female_tianmeixiaoyuan_uranus_bigtts': 'sara',
    'zh_female_tiexinnvsheng_uranus_bigtts': 'sara',
    # Male
    'zh_male_dayi_uranus_bigtts': 'sitian',
    'zh_male_liufei_uranus_bigtts': 'yuanbao',
    'zh_male_m191_uranus_bigtts': 'sitian',
    'zh_male_taocheng_uranus_bigtts': 'aoyun',
    'zh_male_ruyayichen_uranus_bigtts': 'sitian',
    'zh_male_jieshuoxiaoming_uranus_bigtts': 'yuanbao',
    'zh_male_yizhipiannan_uranus_bigtts': 'sitian',
    'zh_male_shenyeboke_uranus_bigtts': 'sitian',
    # DashScope native
    'Chelsie': 'sara',
    'Ethan': 'sitian',
    'Cherry': 'yina',
    'Derek': 'yuanbao',
}

AUDIO_DIR = os.path.join(os.path.dirname(os.path.dirname(os.path.dirname(__file__))), '..', 'storage', 'audio')
os.makedirs(AUDIO_DIR, exist_ok=True)

PORT = int(sys.argv[1]) if len(sys.argv) > 1 else 15021


class TTSHandler(http.server.BaseHTTPRequestHandler):
    def do_POST(self):
        content_length = int(self.headers.get('Content-Length', 0))
        body = self.rfile.read(content_length)
        try:
            data = json.loads(body)
        except json.JSONDecodeError:
            self.send_error(400, 'Invalid JSON')
            return

        text = data.get('text', '')
        voice = data.get('voice', 'sara')
        fmt = data.get('format', 'mp3')

        if not text:
            self.send_error(400, 'text is required')
            return

        # Map voice
        mapped_voice = VOICE_MAP.get(voice, voice)

        print(f'[TTS-Service] {voice} → {mapped_voice}: "{text[:50]}..."')

        # Generate
        result = SpeechSynthesizer.call(
            model='sambert-zhichu-v1',
            text=text,
            voice=mapped_voice,
        )

        resp_data = result.get_response()
        audio_data = result.get_audio_data()

        if not audio_data or len(audio_data) == 0:
            self.send_response(500)
            self.send_header('Content-Type', 'application/json')
            self.end_headers()
            self.wfile.write(json.dumps({
                'error': 'No audio data generated',
                'response': resp_data,
            }).encode())
            return

        # DashScope returns raw PCM WAV data. Convert to MP3 with ffmpeg.
        wav_path = os.path.join(AUDIO_DIR, f'tts_{uuid.uuid4()}.wav')
        with open(wav_path, 'wb') as f:
            f.write(audio_data)

        filename = f'tts_{uuid.uuid4()}.{fmt}'
        filepath = os.path.join(AUDIO_DIR, filename)

        if fmt == 'mp3':
            try:
                import subprocess
                subprocess.run(
                    ['ffmpeg', '-y', '-i', wav_path, '-ar', '44100', '-ac', '2', '-b:a', '128k', filepath],
                    capture_output=True, timeout=30
                )
                os.remove(wav_path)
            except Exception as e:
                print(f'[TTS-Service] FFMPEG failed: {e}, using WAV as fallback')
                os.rename(wav_path, filepath)
                filename = os.path.basename(filepath)
        else:
            os.rename(wav_path, filepath)

        print(f'[TTS-Service] Saved: {filename} ({len(audio_data)} bytes)')

        self.send_response(200)
        self.send_header('Content-Type', 'application/json')
        self.end_headers()
        self.wfile.write(json.dumps({
            'audioUrl': f'/storage/audio/{filename}',
            'duration': len(audio_data) // 15000 + 1,
            'format': fmt,
        }).encode())

    def do_GET(self):
        self.send_response(200)
        self.send_header('Content-Type', 'application/json')
        self.end_headers()
        self.wfile.write(json.dumps({'status': 'ok'}).encode())

    def log_message(self, format, *args):
        # Suppress default logging
        pass


class ReusableTCPServer(socketserver.TCPServer):
    allow_reuse_address = True


if __name__ == '__main__':
    with ReusableTCPServer(('', PORT), TTSHandler) as httpd:
        print(f'TTS Service running on port {PORT}')
        httpd.serve_forever()

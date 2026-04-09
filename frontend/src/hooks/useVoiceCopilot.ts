import { useState, useRef, useCallback } from 'react';

export type VoiceCopilotState = 'idle' | 'listening' | 'processing' | 'speaking';

export interface VoiceCommand {
  text: string;
  confidence: number;
  timestamp: number;
}

export function useVoiceCopilot() {
  const [state, setState] = useState<VoiceCopilotState>('idle');
  const [lastCommand, setLastCommand] = useState<VoiceCommand | null>(null);
  const recognitionRef = useRef<any>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  const isSupported = typeof window !== 'undefined' &&
    ('SpeechRecognition' in window || 'webkitSpeechRecognition' in window);

  const startListening = useCallback(() => {
    if (!isSupported) return;

    const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SpeechRecognition) return;

    const recognition = new SpeechRecognition();
    recognition.continuous = false;
    recognition.interimResults = true;
    recognition.lang = 'zh-CN';
    recognitionRef.current = recognition;

    setState('listening');

    recognition.onresult = (event: any) => {
      const result = event.results[0];
      const transcript = result[0]?.transcript || '';
      const confidence = result[0]?.confidence || 0;

      if (result.isFinal) {
        setLastCommand({ text: transcript, confidence, timestamp: Date.now() });
        setState('idle');
      }
    };

    recognition.onerror = () => {
      setState('idle');
    };

    recognition.onend = () => {
      if (state === 'listening') setState('idle');
    };

    recognition.start();
  }, [isSupported, state]);

  const stopListening = useCallback(() => {
    if (recognitionRef.current) {
      recognitionRef.current.stop();
      recognitionRef.current = null;
    }
    setState('idle');
  }, []);

  const speak = useCallback((text: string) => {
    if (!text) return;
    setState('speaking');

    // Use Web Speech API for quick feedback
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = 'zh-CN';
    utterance.rate = 1.1;
    utterance.pitch = 1.0;
    utterance.onend = () => setState('idle');
    utterance.onerror = () => setState('idle');

    speechSynthesis.cancel();
    speechSynthesis.speak(utterance);
  }, []);

  const playAudio = useCallback((url: string) => {
    if (audioRef.current) {
      audioRef.current.pause();
    }
    audioRef.current = new Audio(url);
    audioRef.current.onended = () => setState('idle');
    audioRef.current.play().catch(() => setState('idle'));
    setState('speaking');
  }, []);

  const cleanup = useCallback(() => {
    stopListening();
    speechSynthesis.cancel();
    if (audioRef.current) {
      audioRef.current.pause();
    }
  }, [stopListening]);

  return {
    state,
    lastCommand,
    isSupported,
    startListening,
    stopListening,
    speak,
    playAudio,
    cleanup,
  };
}

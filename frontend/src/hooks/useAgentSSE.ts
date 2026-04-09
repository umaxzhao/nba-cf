import { useEffect, useRef, useState, useCallback } from 'react';

export interface AgentEvent {
  type: string;
  agent: string;
  data?: Record<string, unknown>;
}

export function useAgentSSE(onEvent?: (event: AgentEvent) => void) {
  const [connected, setConnected] = useState(false);
  const callbackRef = useRef(onEvent);
  callbackRef.current = onEvent;

  useEffect(() => {
    const es = new EventSource('/api/agents/stream');
    es.onopen = () => setConnected(true);
    es.onerror = () => setConnected(false);
    es.onmessage = (event) => {
      try {
        const data = JSON.parse(event.data);
        callbackRef.current?.(data);
      } catch { /* heartbeat or invalid */ }
    };
    return () => { es.close(); setConnected(false); };
  }, []);

  return { connected };
}

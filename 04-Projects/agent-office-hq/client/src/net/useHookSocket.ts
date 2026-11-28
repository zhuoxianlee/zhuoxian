import { useEffect } from 'react';
import type { NormalizedEvent } from '@shared/normalize.js';
import { useOffice } from '../store/useOffice';
import { applyEvent, resetDirector } from '../sim/director';
import { wsUrl } from './endpoints';

/** Connects to the zero-token hook server; falls back to Demo Mode and retries every 3 s. */
export function useHookSocket() {
  useEffect(() => {
    // The hook server only lives on your own machine: anywhere else (e.g. a hosted artifact) stay in Demo Mode.
    const host = typeof location !== 'undefined' ? location.hostname : '';
    if (!['localhost', '127.0.0.1', '::1', '[::1]'].includes(host) && !import.meta.env.VITE_HOOK_HOST) {
      useOffice.getState().setConnection('demo');
      return;
    }
    let ws: WebSocket | undefined;
    let retry: ReturnType<typeof setTimeout> | undefined;
    let closed = false;
    const connect = () => {
      if (closed) return;
      try {
        ws = new WebSocket(wsUrl());
      } catch {
        useOffice.getState().setConnection('demo');
        retry = setTimeout(connect, 3000);
        return;
      }
      ws.onopen = () => useOffice.getState().setConnection('live');
      ws.onmessage = (m) => {
        try {
          const msg = JSON.parse(String(m.data)) as { type: string; event?: NormalizedEvent };
          if (msg.type === 'event' && msg.event) applyEvent(msg.event);
          else if (msg.type === 'reset') resetDirector();
        } catch {
          /* ignore malformed frames */
        }
      };
      ws.onclose = () => {
        useOffice.getState().setConnection('demo');
        if (!closed) retry = setTimeout(connect, 3000);
      };
      ws.onerror = () => ws?.close();
    };
    // small delay so React StrictMode's mount→unmount→mount does not open & abort a socket
    retry = setTimeout(connect, 60);
    return () => {
      closed = true;
      if (retry) clearTimeout(retry);
      ws?.close();
    };
  }, []);
}

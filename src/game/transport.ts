export type Transport = {
  send: (msg: unknown) => void;
  onMessage: (handler: (msg: unknown) => void) => () => void;
  close: () => void;
};

export function createTransport(roomCode: string): Transport {
  const normalizedRoom = roomCode.trim().toUpperCase();
  const wsUrl = (import.meta.env.VITE_WS_URL as string | undefined)?.trim();

  if (wsUrl) {
    const base = wsUrl.replace(/\/+$/, '');
    const ws = new WebSocket(`${base}?room=${encodeURIComponent(normalizedRoom)}`);
    const handlers = new Set<(msg: unknown) => void>();
    const outbox: string[] = [];

    ws.addEventListener('open', () => {
      while (outbox.length > 0 && ws.readyState === WebSocket.OPEN) {
        const payload = outbox.shift();
        if (payload) ws.send(payload);
      }
    });

    ws.addEventListener('message', (e) => {
      try {
        const parsed = JSON.parse(String(e.data));
        for (const h of handlers) h(parsed);
      } catch {
        // ignore malformed messages
      }
    });

    return {
      send: (msg) => {
        const serialized = JSON.stringify(msg);
        if (ws.readyState === WebSocket.OPEN) {
          ws.send(serialized);
        } else if (ws.readyState === WebSocket.CONNECTING) {
          outbox.push(serialized);
        }
      },
      onMessage: (handler) => {
        handlers.add(handler);
        return () => handlers.delete(handler);
      },
      close: () => {
        outbox.length = 0;
        ws.close();
      },
    };
  }

  // Dev fallback: BroadcastChannel (same-device only)
  const bc = new BroadcastChannel(`doodle:room:${normalizedRoom}`);
  const handlers = new Set<(msg: unknown) => void>();

  bc.addEventListener('message', (e) => {
    for (const h of handlers) h(e.data);
  });

  return {
    send: (msg) => bc.postMessage(msg),
    onMessage: (handler) => {
      handlers.add(handler);
      return () => handlers.delete(handler);
    },
    close: () => bc.close(),
  };
}
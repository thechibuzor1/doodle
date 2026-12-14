export type Transport = {
  send: (msg: unknown) => void;
  onMessage: (handler: (msg: unknown) => void) => () => void;
  close: () => void;
};

export function createTransport(roomCode: string): Transport {
  const wsUrl = import.meta.env.VITE_WS_URL as string | undefined;

  if (wsUrl) {
    const ws = new WebSocket(`${wsUrl}?room=${encodeURIComponent(roomCode)}`);
    const handlers = new Set<(msg: unknown) => void>();

    ws.addEventListener('message', (e) => {
      try {
        const parsed = JSON.parse(e.data);
        for (const h of handlers) h(parsed);
      } catch {
        // ignore malformed messages
      }
    });

    return {
      send: (msg) => {
        if (ws.readyState === 1) ws.send(JSON.stringify(msg));
      },
      onMessage: (handler) => {
        handlers.add(handler);
        return () => handlers.delete(handler);
      },
      close: () => ws.close(),
    };
  }

  // Dev fallback: BroadcastChannel (same-device only)
  const bc = new BroadcastChannel(`doodle:room:${roomCode}`);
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
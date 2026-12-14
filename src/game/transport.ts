export type Transport = {
  send: (msg: unknown) => void;
  onMessage: (handler: (msg: unknown) => void) => () => void;
  onOpen: (handler: () => void) => () => void;
  isOpen: () => boolean;
  close: () => void;
};

export function createTransport(roomCode: string): Transport {
  const normalizedRoom = roomCode.trim().toUpperCase();
  const wsUrl = (import.meta.env.VITE_WS_URL as string | undefined)?.trim();

  if (wsUrl) {
    const base = wsUrl.replace(/\/+$/, '');
    const url = `${base}?room=${encodeURIComponent(normalizedRoom)}`;

    const handlers = new Set<(msg: unknown) => void>();
    const openHandlers = new Set<() => void>();
    const outbox: string[] = [];

    let ws: WebSocket | null = null;
    let closed = false;
    let reconnectTimer: number | null = null;
    let hasOpenedOnce = false;

    const notifyOpen = () => {
      for (const h of openHandlers) h();
    };

    const flushOutbox = () => {
      if (!ws || ws.readyState !== WebSocket.OPEN) return;
      while (outbox.length > 0) {
        const payload = outbox.shift();
        if (payload) ws.send(payload);
      }
    };

    const connect = () => {
      if (closed) return;
      ws = new WebSocket(url);

      ws.addEventListener('open', () => {
        hasOpenedOnce = true;
        flushOutbox();
        notifyOpen();
      });

      ws.addEventListener('message', (e) => {
        try {
          const parsed = JSON.parse(String(e.data));
          for (const h of handlers) h(parsed);
        } catch {
          // ignore malformed messages
        }
      });

      ws.addEventListener('close', () => {
        if (closed) return;
        if (reconnectTimer !== null) return; // already scheduled
        reconnectTimer = window.setTimeout(() => {
          reconnectTimer = null;
          connect();
        }, 1000);
      });

      ws.addEventListener('error', () => {
        // 'close' will fire after 'error' — reconnection handled there.
      });
    };

    connect();

    return {
      send: (msg) => {
        const serialized = JSON.stringify(msg);
        if (ws && ws.readyState === WebSocket.OPEN) {
          ws.send(serialized);
        } else {
          // CONNECTING, CLOSING, or CLOSED — queue it. Flushed on next open.
          outbox.push(serialized);
        }
      },
      onMessage: (handler) => {
        handlers.add(handler);
        return () => {
          handlers.delete(handler);
        };
      },
      onOpen: (handler) => {
        openHandlers.add(handler);
        // If the socket is already open when a handler subscribes,
        // fire it on the next tick so the caller doesn't miss it.
        if (hasOpenedOnce && ws?.readyState === WebSocket.OPEN) {
          setTimeout(() => {
            if (!closed) handler();
          }, 0);
        }
        return () => {
          openHandlers.delete(handler);
        };
      },
      isOpen: () => !!ws && ws.readyState === WebSocket.OPEN,
      close: () => {
        closed = true;
        if (reconnectTimer !== null) {
          clearTimeout(reconnectTimer);
          reconnectTimer = null;
        }
        outbox.length = 0;
        handlers.clear();
        openHandlers.clear();
        ws?.close();
        ws = null;
      },
    };
  }

  // ---- Dev fallback: BroadcastChannel (same-device only) ----
  const bc = new BroadcastChannel(`doodle:room:${normalizedRoom}`);
  const handlers = new Set<(msg: unknown) => void>();
  const openHandlers = new Set<() => void>();

  bc.addEventListener('message', (e) => {
    for (const h of handlers) h(e.data);
  });

  return {
    send: (msg) => bc.postMessage(msg),
    onMessage: (handler) => {
      handlers.add(handler);
      return () => {
        handlers.delete(handler);
      };
    },
    onOpen: (handler) => {
      openHandlers.add(handler);
      // BroadcastChannel is "open" immediately.
      setTimeout(() => handler(), 0);
      return () => {
        openHandlers.delete(handler);
      };
    },
    isOpen: () => true,
    close: () => {
      handlers.clear();
      openHandlers.clear();
      bc.close();
    },
  };
}
import { WebSocketServer } from 'ws';

const PORT = process.env.PORT || 3001;
const rooms = new Map(); // roomCode -> Set<WebSocket>

const wss = new WebSocketServer({ port: PORT });

wss.on('connection', (ws, req) => {
  const url = new URL(req.url ?? '', 'http://x');
  const room = url.searchParams.get('room') || 'local';

  if (!rooms.has(room)) rooms.set(room, new Set());
  rooms.get(room).add(ws);

  ws.on('message', (data) => {
    for (const client of rooms.get(room)) {
      if (client !== ws && client.readyState === 1) {
        client.send(data.toString());
      }
    }
  });

  ws.on('close', () => {
    rooms.get(room)?.delete(ws);
    if (rooms.get(room)?.size === 0) rooms.delete(room);
  });
});

console.log(`WebSocket server listening on port ${PORT}`);
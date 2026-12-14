import express from 'express';
import cors from 'cors';
import http from 'http';
import path from 'path';
import fs from 'fs';
import { WebSocketServer, WebSocket } from 'ws';
import {
  addMessage,
  createFriendRequest,
  getAllUsers,
  getConversation,
  getFriendRequestsForUser,
  getReligionCounts,
  googleLoginCreateCharacter,
  loginUser,
  registerUser,
  respondFriendRequest,
} from './db';
import { fetchPrayerTimes } from './prayerService';
import { fetchScripturePage } from './scriptureService';
import type { Religion } from '../src/types';

const app = express();
app.use(cors());
app.use(express.json());

const server = http.createServer(app);
const wss = new WebSocketServer({ server, path: '/ws' });

const onlineUsers = new Map<string, Set<WebSocket>>();

function broadcast(payload: unknown) {
  const data = JSON.stringify(payload);
  for (const client of wss.clients) {
    if (client.readyState === WebSocket.OPEN) {
      client.send(data);
    }
  }
}

function sendToUser(userId: string, payload: unknown) {
  const sockets = onlineUsers.get(userId);
  if (!sockets) return;
  const data = JSON.stringify(payload);
  for (const ws of sockets) {
    if (ws.readyState === WebSocket.OPEN) {
      ws.send(data);
    }
  }
}

wss.on('connection', (ws) => {
  let boundUserId: string | null = null;

  ws.on('message', (raw) => {
    try {
      const msg = JSON.parse(raw.toString()) as { type: string; userId?: string };
      if (msg.type === 'identify' && msg.userId) {
        boundUserId = msg.userId;
        if (!onlineUsers.has(boundUserId)) {
          onlineUsers.set(boundUserId, new Set());
        }
        onlineUsers.get(boundUserId)!.add(ws);
        broadcast({ type: 'presence', onlineUserIds: Array.from(onlineUsers.keys()) });
      }
    } catch {
      // ignore malformed
    }
  });

  ws.on('close', () => {
    if (boundUserId && onlineUsers.has(boundUserId)) {
      const set = onlineUsers.get(boundUserId)!;
      set.delete(ws);
      if (set.size === 0) {
        onlineUsers.delete(boundUserId);
      }
      broadcast({ type: 'presence', onlineUserIds: Array.from(onlineUsers.keys()) });
    }
  });
});

app.get('/api/health', (_req, res) => {
  res.json({ ok: true });
});

app.get('/api/world/state', (_req, res) => {
  const onlineIds = new Set(onlineUsers.keys());
  const users = getAllUsers().map((u) => ({
    ...u,
    online: onlineIds.has(u.id),
  }));
  res.json({
    users,
    religionCounts: getReligionCounts(),
  });
});

app.post('/api/auth/register', (req, res) => {
  const { username, password, religion, city, country } = req.body as {
    username: string;
    password: string;
    religion: Religion;
    city: string;
    country: string;
  };
  const result = registerUser(username, password, religion, city, country);
  if (result.error) {
    res.status(400).json({ error: result.error });
    return;
  }
  broadcast({
    type: 'user_joined',
    user: result.user,
    religionCounts: getReligionCounts(),
  });
  res.json({ user: result.user, religionCounts: getReligionCounts() });
});

app.post('/api/auth/login', (req, res) => {
  const { username, password } = req.body as { username: string; password: string };
  const result = loginUser(username, password);
  if (result.error) {
    res.status(401).json({ error: result.error });
    return;
  }
  res.json({ user: result.user });
});

app.post('/api/auth/google', (req, res) => {
  const { displayName, email, religion, city, country } = req.body as {
    displayName: string;
    email: string;
    religion: Religion;
    city: string;
    country: string;
  };
  const user = googleLoginCreateCharacter(displayName, email, religion, city, country);
  broadcast({
    type: 'user_joined',
    user,
    religionCounts: getReligionCounts(),
  });
  res.json({ user, religionCounts: getReligionCounts() });
});

app.get('/api/scripture/page', async (req, res) => {
  const religion = (req.query.religion as Religion) || 'Islam';
  const page = Math.max(1, Number(req.query.page) || 1);
  const data = await fetchScripturePage(religion, page);
  res.json(data);
});

app.get('/api/friends/:userId', (req, res) => {
  res.json({ requests: getFriendRequestsForUser(req.params.userId) });
});

app.post('/api/friends/request', (req, res) => {
  const { fromUserId, toUserId } = req.body as {
    fromUserId: string;
    toUserId: string;
  };
  const result = createFriendRequest(fromUserId, toUserId);
  if (result.error) {
    res.status(400).json({ error: result.error });
    return;
  }
  if (result.request) {
    sendToUser(toUserId, { type: 'friend_request', request: result.request });
    sendToUser(fromUserId, { type: 'friend_request', request: result.request });
  }
  res.json({ request: result.request });
});

app.post('/api/friends/respond', (req, res) => {
  const { requestId, status } = req.body as {
    requestId: string;
    status: 'accepted' | 'declined';
  };
  const updated = respondFriendRequest(requestId, status);
  if (!updated) {
    res.status(404).json({ error: 'Friend request not found.' });
    return;
  }
  sendToUser(updated.fromUserId, { type: 'friend_updated', request: updated });
  sendToUser(updated.toUserId, { type: 'friend_updated', request: updated });
  res.json({ request: updated });
});

app.get('/api/messages/:userA/:userB', (req, res) => {
  const messages = getConversation(req.params.userA, req.params.userB);
  res.json({ messages });
});

app.post('/api/messages', (req, res) => {
  const { fromUserId, toUserId, text, imageData, audioData } = req.body as {
    fromUserId: string;
    toUserId: string;
    text: string;
    imageData?: string;
    audioData?: string;
  };
  if ((!text || !text.trim()) && !imageData && !audioData) {
    res.status(400).json({ error: 'Message cannot be empty.' });
    return;
  }
  const msg = addMessage(fromUserId, toUserId, text || '', imageData, audioData);
  sendToUser(toUserId, { type: 'chat_message', message: msg });
  sendToUser(fromUserId, { type: 'chat_message', message: msg });
  res.json({ message: msg });
});

app.get('/api/prayer-times', async (req, res) => {
  const city = (req.query.city as string) || 'Delhi';
  const country = (req.query.country as string) || 'India';
  const data = await fetchPrayerTimes(city, country);
  res.json(data);
});

const distDir = path.resolve(process.cwd(), 'dist');
if (fs.existsSync(distDir)) {
  app.use(express.static(distDir));
  app.get('/{*splat}', (_req, res) => {
    res.sendFile(path.join(distDir, 'index.html'));
  });
}

const PORT = 3001;
server.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`);
});

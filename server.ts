import express from 'express';
import { createServer } from 'http';
import { WebSocketServer, WebSocket } from 'ws';
import path from 'path';
import fs from 'fs';
import { createServer as createViteServer } from 'vite';

interface DBMessage {
  id: string;
  text: string;
  encryptedText?: string;
  timestamp: number;
  deviceName: string;
  isPinned: boolean;
  isFavorite: boolean;
  isDeleted: boolean;
  isEncrypted: boolean;
}

interface ActiveDevice {
  id: string;
  name: string;
  platform: string;
  lastActive: number;
}

const DB_FILE = path.join(process.cwd(), 'messages-db.json');

// Helper to load messages
function loadMessages(): DBMessage[] {
  try {
    if (fs.existsSync(DB_FILE)) {
      const data = fs.readFileSync(DB_FILE, 'utf8');
      return JSON.parse(data);
    }
  } catch (err) {
    console.error('Error loading messages DB:', err);
  }
  return [];
}

// Helper to save messages
function saveMessages(messages: DBMessage[]) {
  try {
    fs.writeFileSync(DB_FILE, JSON.stringify(messages, null, 2), 'utf8');
  } catch (err) {
    console.error('Error saving messages DB:', err);
  }
}

async function startServer() {
  const app = express();
  const server = createServer(app);
  const wss = new WebSocketServer({ noServer: true });
  const PORT = 3000;

  app.use(express.json());

  // In-memory active devices
  const activeDevices = new Map<string, ActiveDevice>();

  // Periodically clean up offline devices (no heartbeat for 15 seconds)
  setInterval(() => {
    const now = Date.now();
    let changed = false;
    for (const [id, device] of activeDevices.entries()) {
      if (now - device.lastActive > 15000) {
        activeDevices.delete(id);
        changed = true;
      }
    }
    if (changed) {
      broadcast({ type: 'devices:update', payload: Array.from(activeDevices.values()) });
    }
  }, 5000);

  // REST API Endpoints (Fallback / Diagnostic)
  app.get('/api/health', (req, res) => {
    res.json({ status: 'ok', devicesCount: activeDevices.size });
  });

  app.get('/api/messages', (req, res) => {
    const messages = loadMessages().filter(m => !m.isDeleted);
    res.json(messages);
  });

  app.post('/api/messages', (req, res) => {
    const message = req.body;
    if (!message || !message.id) {
      res.status(400).json({ error: 'Invalid message' });
      return;
    }
    const messages = loadMessages();
    messages.push(message);
    saveMessages(messages);
    
    // Broadcast via WS
    broadcast({ type: 'message:receive', payload: message });
    res.status(201).json(message);
  });

  app.delete('/api/messages', (req, res) => {
    saveMessages([]);
    broadcast({ type: 'history:cleared' });
    res.json({ success: true });
  });

  // WebSocket event broadcasting helper
  function broadcast(data: any, skipSocket?: WebSocket) {
    const messageString = JSON.stringify(data);
    wss.clients.forEach(client => {
      if (client.readyState === WebSocket.OPEN && client !== skipSocket) {
        client.send(messageString);
      }
    });
  }

  // Set up WebSocket connections
  wss.on('connection', (ws) => {
    console.log('New WebSocket connection established');

    // On connection, send initial messages and active devices
    ws.send(JSON.stringify({
      type: 'init',
      payload: {
        messages: loadMessages().filter(m => !m.isDeleted),
        devices: Array.from(activeDevices.values())
      }
    }));

    ws.on('message', (data) => {
      try {
        const event = JSON.parse(data.toString());
        const { type, payload } = event;

        switch (type) {
          case 'heartbeat': {
            const device: ActiveDevice = {
              id: payload.id,
              name: payload.name,
              platform: payload.platform || 'Web',
              lastActive: Date.now()
            };
            activeDevices.set(payload.id, device);
            // Broadcast active devices list
            broadcast({ type: 'devices:update', payload: Array.from(activeDevices.values()) });
            break;
          }

          case 'message:send': {
            const messages = loadMessages();
            // Idempotent check
            if (!messages.some(m => m.id === payload.id)) {
              messages.push(payload);
              saveMessages(messages);
              broadcast({ type: 'message:receive', payload }, ws);
            }
            break;
          }

          case 'message:update': {
            const messages = loadMessages();
            const idx = messages.findIndex(m => m.id === payload.id);
            if (idx !== -1) {
              messages[idx] = { ...messages[idx], ...payload };
              saveMessages(messages);
              broadcast({ type: 'message:updated', payload }, ws);
            }
            break;
          }

          case 'message:delete': {
            const messages = loadMessages();
            const idx = messages.findIndex(m => m.id === payload);
            if (idx !== -1) {
              messages[idx].isDeleted = true;
              saveMessages(messages);
              broadcast({ type: 'message:deleted', payload }, ws);
            }
            break;
          }

          case 'history:clear': {
            saveMessages([]);
            broadcast({ type: 'history:cleared' });
            break;
          }

          case 'clipboard:sync': {
            // Forward clipboard sync to other devices
            broadcast({ type: 'clipboard:received', payload }, ws);
            break;
          }

          default:
            console.warn('Unknown event type:', type);
        }
      } catch (err) {
        console.error('Error handling WebSocket message:', err);
      }
    });

    ws.on('close', () => {
      console.log('WebSocket connection closed');
    });
  });

  // Handle server HTTP upgrades for WebSocket
  server.on('upgrade', (request, socket, head) => {
    const url = request.url || '';
    if (url.startsWith('/ws')) {
      wss.handleUpgrade(request, socket, head, (ws) => {
        wss.emit('connection', ws, request);
      });
    }
  });

  // Integrate Vite dev middleware or production static files
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  server.listen(PORT, '0.0.0.0', () => {
    console.log(`[Personal Drop Server] Running on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start fullstack server:', err);
});

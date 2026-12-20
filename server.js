const express = require('express');
const http = require('http');
const WebSocket = require('ws');
const path = require('path');

const app = express();
const server = http.createServer(app);
const wss = new WebSocket.Server({ server });

app.use(express.static(path.join(__dirname, 'public')));

// rooms: Map<code, { code, password, hostId, maxPlayers, menuTheme, players: Map<id, { ws, slot, profile, state }>, world }>
const rooms = new Map();

function makeCode() {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code = '';
  for (let i = 0; i < 5; i++) code += chars[Math.floor(Math.random() * chars.length)];
  return rooms.has(code) ? makeCode() : code;
}

function send(ws, payload) {
  if (ws && ws.readyState === WebSocket.OPEN) {
    ws.send(JSON.stringify(payload));
  }
}

function broadcast(room, payload, exceptId = null) {
  const raw = JSON.stringify(payload);
  for (const [id, p] of room.players) {
    if (id !== exceptId && p.ws.readyState === WebSocket.OPEN) {
      p.ws.send(raw);
    }
  }
}

function roomSummary(room) {
  return {
    code: room.code,
    hasPassword: Boolean(room.password),
    hostId: room.hostId,
    menuTheme: room.menuTheme || 'burger',
    count: room.players.size,
    maxPlayers: room.maxPlayers,
    players: [...room.players.entries()].map(([id, p]) => ({
      id,
      slot: p.slot,
      isHost: id === room.hostId,
      profile: p.profile,
      state: p.state,
    })),
  };
}

wss.on('connection', (ws) => {
  const myId = Math.random().toString(36).slice(2, 10);
  let myRoomCode = null;

  ws.on('message', (rawMsg) => {
    let data;
    try { data = JSON.parse(rawMsg); } catch { return; }

    // Create a password-optional private room
    if (data.type === 'create') {
      const code = makeCode();
      const password = String(data.password || '').trim().slice(0, 20);
      const room = {
        code,
        password,
        hostId: myId,
        maxPlayers: 4,
        menuTheme: ['burger', 'pizza', 'mixed'].includes(data.menuTheme) ? data.menuTheme : 'burger',
        players: new Map(),
        world: null,
      };
      room.players.set(myId, {
        ws,
        slot: 0,
        profile: data.profile || { name: 'Şef 1', apron: '#e05336', skin: '#f1c29b', hat: 'toque', acc: 'none' },
        state: data.state || {},
      });
      rooms.set(code, room);
      myRoomCode = code;
      send(ws, { type: 'joined', youId: myId, slot: 0, isHost: true, room: roomSummary(room) });
      console.log(`Oda kuruldu: ${code} (şifre: ${password ? 'var' : 'yok'})`);
      return;
    }

    // Join an existing room by code + optional password
    if (data.type === 'join') {
      const code = String(data.code || '').toUpperCase().trim();
      const room = rooms.get(code);
      if (!room) return send(ws, { type: 'error', msg: 'Bu oda kodu bulunamadı!' });
      if (room.players.size >= room.maxPlayers) return send(ws, { type: 'error', msg: 'Oda dolu (en fazla 4 kişi).' });
      const pass = String(data.password || '').trim();
      if (room.password && room.password !== pass) {
        return send(ws, { type: 'error', msg: 'Oda şifresi hatalı!' });
      }
      const used = new Set([...room.players.values()].map(p => p.slot));
      let slot = 0;
      while (used.has(slot) && slot < 4) slot++;
      room.players.set(myId, {
        ws,
        slot,
        profile: data.profile || { name: `Şef ${slot + 1}`, apron: '#2f7ec4', skin: '#fce0c8', hat: 'bandana', acc: 'none' },
        state: data.state || {},
      });
      myRoomCode = code;
      send(ws, { type: 'joined', youId: myId, slot, isHost: false, room: roomSummary(room), world: room.world });
      broadcast(room, { type: 'room_update', room: roomSummary(room) }, myId);
      console.log(`Katılım: ${code} (${room.players.size}/4)`);
      return;
    }

    if (!myRoomCode || !rooms.has(myRoomCode)) return;
    const room = rooms.get(myRoomCode);
    const me = room.players.get(myId);
    if (!me) return;

    if (data.type === 'profile') {
      me.profile = data.profile;
      broadcast(room, { type: 'room_update', room: roomSummary(room) });
    } else if (data.type === 'player_state') {
      // Includes x, y, dirX, dirY, holding, stepPhase, carryingStation, cursor
      me.state = data.state;
      broadcast(room, { type: 'player_state', id: myId, slot: me.slot, state: data.state }, myId);
    } else if (data.type === 'cursor') {
      if (!me.state) me.state = {};
      me.state.cursor = data.cursor;
      broadcast(room, { type: 'cursor', id: myId, slot: me.slot, name: me.profile?.name || `Şef ${me.slot + 1}`, color: me.profile?.apron || '#e05336', cursor: data.cursor }, myId);
    } else if (data.type === 'world_state' && myId === room.hostId) {
      // Host is authoritative for stations, customers, coins, timer, day, lives, state, menuTheme
      room.world = data.world;
      if (data.world && data.world.menuTheme) room.menuTheme = data.world.menuTheme;
      broadcast(room, { type: 'world_state', world: data.world }, myId);
    } else if (data.type === 'action') {
      // Guest sends interact / arrange actions to Host so everything stays 100% synced
      const host = room.players.get(room.hostId);
      if (host && myId !== room.hostId) {
        send(host.ws, { type: 'remote_action', fromId: myId, slot: me.slot, action: data.action });
      }
    } else if (data.type === 'chat') {
      const text = String(data.text || '').trim().slice(0, 120);
      if (text) broadcast(room, { type: 'chat', name: me.profile.name, text });
    } else if (data.type === 'leave') {
      cleanupPlayer();
    }
  });

  function cleanupPlayer() {
    if (!myRoomCode || !rooms.has(myRoomCode)) return;
    const room = rooms.get(myRoomCode);
    room.players.delete(myId);
    if (room.players.size === 0) {
      rooms.delete(myRoomCode);
      console.log(`Oda kapatıldı: ${myRoomCode}`);
    } else {
      if (room.hostId === myId) {
        room.hostId = room.players.keys().next().value;
      }
      broadcast(room, { type: 'room_update', room: roomSummary(room) });
    }
    myRoomCode = null;
  }

  ws.on('close', cleanupPlayer);
});

const PORT = process.env.PORT || 3000;
server.listen(PORT, () => {
  console.log(`Tabakla! Online v3 çalışıyor: http://localhost:${PORT}`);
});

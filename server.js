const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const path = require('path');
const { runOrderAutomation } = require('./automator');

const app = express();
const server = http.createServer(app);
const io = new Server(server);

app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

// Active sessions tracker
const activeSessions = new Map();

io.on('connection', (socket) => {
  console.log('Client connecte:', socket.id);

  socket.on('start_orders', async (config) => {
    if (activeSessions.get(socket.id)) {
      socket.emit('log', { type: 'error', msg: 'Une session est deja en cours.' });
      return;
    }

    activeSessions.set(socket.id, true);
    socket.emit('log', { type: 'info', msg: `Demarrage de ${config.count} commande(s) sur ${config.url}` });

    try {
      await runOrderAutomation(config, (event) => {
        socket.emit('log', event);
      });
    } catch (err) {
      socket.emit('log', { type: 'error', msg: `Erreur globale: ${err.message}` });
    } finally {
      activeSessions.delete(socket.id);
      socket.emit('done');
    }
  });

  socket.on('stop_orders', () => {
    activeSessions.delete(socket.id);
    socket.emit('log', { type: 'warn', msg: 'Session arretee par l\'utilisateur.' });
  });

  socket.on('disconnect', () => {
    activeSessions.delete(socket.id);
  });
});

const PORT = process.env.PORT || 3000;
server.listen(PORT, () => {
  console.log(`TestShop COD running on http://localhost:${PORT}`);
});

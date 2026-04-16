const socket = io();

// ── Stats ──────────────────────────────────────────────────
const stats = { total: 0, ok: 0, err: 0, warn: 0 };

function resetStats() {
  Object.keys(stats).forEach(k => stats[k] = 0);
  document.getElementById('statTotal').textContent = '0';
  document.getElementById('statOk').textContent    = '0';
  document.getElementById('statErr').textContent   = '0';
  document.getElementById('statWarn').textContent  = '0';
}

function incStat(type) {
  if (type === 'ok')   { stats.ok++;   document.getElementById('statOk').textContent  = stats.ok; }
  if (type === 'error'){ stats.err++;  document.getElementById('statErr').textContent = stats.err; }
  if (type === 'warn') { stats.warn++; document.getElementById('statWarn').textContent= stats.warn; }
  stats.total++;
  document.getElementById('statTotal').textContent = stats.total;
}

// ── Logs ───────────────────────────────────────────────────
function appendLog(event) {
  const container = document.getElementById('logsContainer');

  // Remove placeholder on first log
  const placeholder = container.querySelector('.log-placeholder');
  if (placeholder) placeholder.remove();

  const now = new Date();
  const time = now.toTimeString().slice(0, 8);

  const line = document.createElement('div');
  line.className = 'log-line';
  line.innerHTML = `
    <span class="log-time">${time}</span>
    <span class="log-type ${event.type}">[${event.type.toUpperCase()}]</span>
    <span class="log-msg ${event.type}">${escapeHtml(event.msg)}</span>
  `;
  container.appendChild(line);
  container.scrollTop = container.scrollHeight;

  incStat(event.type);
}

function clearLogs() {
  document.getElementById('logsContainer').innerHTML = `
    <div class="log-placeholder">
      <span class="placeholder-icon">📋</span>
      <p>Configurez les parametres et lancez les commandes</p>
    </div>`;
  resetStats();
}

function escapeHtml(str) {
  return str.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
}

// ── Socket events ──────────────────────────────────────────
socket.on('log', appendLog);

socket.on('done', () => {
  setRunning(false);
  setStatus('done', 'Termine');
  appendLog({ type: 'ok', msg: '=== Session terminee ===' });
});

socket.on('connect', () => {
  appendLog({ type: 'info', msg: 'Connecte au serveur.' });
});

socket.on('disconnect', () => {
  appendLog({ type: 'warn', msg: 'Deconnecte du serveur.' });
  setRunning(false);
});

// ── Controls ───────────────────────────────────────────────
function startOrders() {
  const url = document.getElementById('targetUrl').value.trim();
  if (!url) {
    alert('Veuillez entrer une URL valide.');
    return;
  }

  const config = {
    url,
    count:    parseInt(document.getElementById('orderCount').value) || 1,
    delay:    parseInt(document.getElementById('delayRange').value) || 3,
    submit:   document.getElementById('submitToggle').checked,
    headless: !document.getElementById('headlessToggle').checked
  };

  clearLogs();
  resetStats();
  setRunning(true);
  setStatus('running', 'En cours...');

  appendLog({ type: 'info', msg: `Config: ${config.count} commande(s), delai ${config.delay}s, soumission: ${config.submit ? 'OUI' : 'NON'}` });

  socket.emit('start_orders', config);
}

function stopOrders() {
  socket.emit('stop_orders');
  setRunning(false);
  setStatus('error', 'Arrete');
}

function setRunning(running) {
  document.getElementById('startBtn').disabled = running;
  document.getElementById('stopBtn').disabled  = !running;
}

function setStatus(type, text) {
  const badge = document.getElementById('statusBadge');
  badge.className = `status-badge ${type}`;
  badge.textContent = text;
}

// ── Counter ────────────────────────────────────────────────
function changeCount(delta) {
  const input = document.getElementById('orderCount');
  const val = Math.max(1, Math.min(50, parseInt(input.value || 1) + delta));
  input.value = val;
}

// ── Fake data preview ──────────────────────────────────────
const FIRST_NAMES = ['Mohamed', 'Youcef', 'Karim', 'Amine', 'Sara', 'Nadia', 'Yasmine', 'Bilal'];
const LAST_NAMES  = ['Benali', 'Boudiaf', 'Khelifi', 'Mansouri', 'Hamdi', 'Zerrouki'];
const WILAYAS     = ['Alger', 'Oran', 'Constantine', 'Annaba', 'Blida', 'Setif'];
const STREETS     = ['Rue Didouche Mourad', 'Cite Les Pins', 'Boulevard Zighout Youcef'];

function rand(arr) { return arr[Math.floor(Math.random() * arr.length)]; }
function randomPhone() {
  const p = ['0550','0551','0555','0770','0771','0660'];
  return rand(p) + String(Math.floor(Math.random() * 9000000) + 1000000);
}

function refreshPreview() {
  const data = {
    'Prenom'   : rand(FIRST_NAMES),
    'Nom'      : rand(LAST_NAMES),
    'Telephone': randomPhone(),
    'Email'    : `test${Math.floor(Math.random()*9999)}@testmail.dz`,
    'Wilaya'   : rand(WILAYAS),
    'Adresse'  : rand(STREETS) + ', ' + Math.floor(Math.random() * 200 + 1),
  };

  document.getElementById('previewGrid').innerHTML = Object.entries(data).map(([k, v]) =>
    `<div class="preview-chip"><span>${k}:</span><strong>${v}</strong></div>`
  ).join('');
}

// Init
refreshPreview();

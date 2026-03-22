const API = 'http://127.0.0.1:3847';
const REFRESH_INTERVAL = 2000;

// Chart history
const cpuHistory = new Array(60).fill(0);
const memHistory = new Array(60).fill(0);

// Tab switching
document.querySelectorAll('.tab').forEach(tab => {
  tab.addEventListener('click', () => {
    document.querySelectorAll('.tab').forEach(t => t.classList.remove('active'));
    document.querySelectorAll('.tab-content').forEach(c => c.classList.remove('active'));
    tab.classList.add('active');
    document.getElementById(`tab-${tab.dataset.tab}`).classList.add('active');
  });
});

// Format bytes
function fmt(bytes) {
  if (!bytes) return '--';
  const units = ['B', 'KB', 'MB', 'GB', 'TB'];
  let i = 0;
  let val = bytes;
  while (val >= 1024 && i < units.length - 1) { val /= 1024; i++; }
  return `${val.toFixed(1)} ${units[i]}`;
}

function fmtSpeed(bytesPerSec) {
  if (!bytesPerSec) return '0 B/s';
  return fmt(bytesPerSec) + '/s';
}

function fmtUptime(seconds) {
  if (!seconds) return '--';
  const d = Math.floor(seconds / 86400);
  const h = Math.floor((seconds % 86400) / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  if (d > 0) return `${d}d ${h}h`;
  if (h > 0) return `${h}h ${m}m`;
  return `${m}m`;
}

function fmtNumber(n) {
  if (n >= 1000000) return (n / 1000000).toFixed(1) + 'M';
  if (n >= 1000) return (n / 1000).toFixed(1) + 'K';
  return String(n);
}

function getHeatColor(pct) {
  if (pct < 30) return '#22c55e';
  if (pct < 60) return '#eab308';
  if (pct < 85) return '#f97316';
  return '#ef4444';
}

// Draw mini chart
function drawChart(canvasId, data, color) {
  const canvas = document.getElementById(canvasId);
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  const w = canvas.width;
  const h = canvas.height;

  ctx.clearRect(0, 0, w, h);

  // Grid lines
  ctx.strokeStyle = '#222';
  ctx.lineWidth = 0.5;
  for (let i = 0; i <= 4; i++) {
    const y = (h / 4) * i;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(w, y);
    ctx.stroke();
  }

  // Data line
  const step = w / (data.length - 1);
  ctx.beginPath();
  ctx.strokeStyle = color;
  ctx.lineWidth = 1.5;
  data.forEach((val, i) => {
    const x = i * step;
    const y = h - (val / 100) * h;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  });
  ctx.stroke();

  // Fill under
  ctx.lineTo(w, h);
  ctx.lineTo(0, h);
  ctx.closePath();
  ctx.fillStyle = color + '15';
  ctx.fill();

  // Current value label
  const last = data[data.length - 1];
  ctx.fillStyle = color;
  ctx.font = 'bold 10px sans-serif';
  ctx.textAlign = 'right';
  ctx.fillText(`${last.toFixed(1)}%`, w - 4, 12);
}

// Update UI
function updateSystem(sys) {
  if (!sys) return;

  // CPU
  const cpuModel = document.getElementById('cpu-model');
  if (sys.cpu) {
    cpuModel.textContent = `${sys.cpu.model || '--'} (${sys.cpu.cores}C/${sys.cpu.threads}T @ ${sys.cpu.speed}GHz)`;
    document.getElementById('cpu-load').textContent = `${sys.cpu.load}%`;
    document.getElementById('cpu-bar').style.width = `${sys.cpu.load}%`;
    document.getElementById('cpu-bar').style.background = `linear-gradient(90deg, ${getHeatColor(sys.cpu.load)}, ${getHeatColor(sys.cpu.load)}88)`;
    document.getElementById('cpu-temp').textContent = sys.cpu.temperature ? `${sys.cpu.temperature}°C` : 'N/A';

    // Per-core
    const coreGrid = document.getElementById('cpu-cores');
    coreGrid.innerHTML = '';
    (sys.cpu.loadPerCore || []).forEach(load => {
      const cell = document.createElement('div');
      cell.className = 'core-cell';
      cell.title = `${load}%`;
      const fill = document.createElement('div');
      fill.className = 'core-fill';
      fill.style.height = `${load}%`;
      fill.style.background = getHeatColor(load);
      cell.appendChild(fill);
      coreGrid.appendChild(cell);
    });

    cpuHistory.push(sys.cpu.load);
    cpuHistory.shift();
  }

  // Memory
  if (sys.memory) {
    document.getElementById('mem-usage').textContent = `${sys.memory.usagePercent}%`;
    document.getElementById('mem-bar').style.width = `${sys.memory.usagePercent}%`;
    document.getElementById('mem-detail').textContent = `${fmt(sys.memory.used)} / ${fmt(sys.memory.total)}`;
    document.getElementById('mem-swap').textContent = sys.memory.swapTotal
      ? `${fmt(sys.memory.swapUsed)} / ${fmt(sys.memory.swapTotal)}`
      : 'N/A';

    memHistory.push(sys.memory.usagePercent);
    memHistory.shift();
  }

  // GPU
  if (sys.gpu && sys.gpu.length > 0) {
    const gpuDiv = document.getElementById('gpu-info');
    gpuDiv.innerHTML = sys.gpu.map(g => `
      <div class="metric-row">
        <span class="label">${g.model || 'GPU'}</span>
        <span class="value">${g.vram ? fmt(g.vram * 1024 * 1024) + ' VRAM' : ''}</span>
      </div>
      ${g.utilizationGpu != null ? `<div class="metric-row"><span class="label">Utilization</span><span class="value">${g.utilizationGpu}%</span></div>` : ''}
      ${g.temperatureGpu != null ? `<div class="metric-row"><span class="label">Temp</span><span class="value">${g.temperatureGpu}°C</span></div>` : ''}
      ${g.memoryUsed != null ? `<div class="metric-row"><span class="label">VRAM Used</span><span class="value">${g.memoryUsed}MB / ${g.memoryTotal}MB</span></div>` : ''}
    `).join('');
  }

  // Disk
  if (sys.disk && sys.disk.volumes) {
    const diskDiv = document.getElementById('disk-info');
    diskDiv.innerHTML = sys.disk.volumes.map(d => `
      <div class="metric-row">
        <span class="label">${d.mount}</span>
        <div class="bar-container">
          <div class="bar bar-orange" style="width:${d.usagePercent}%"></div>
        </div>
        <span class="value">${fmt(d.used)}/${fmt(d.size)}</span>
      </div>
    `).join('');
  }

  // Network
  if (sys.network && sys.network.length > 0) {
    const netDiv = document.getElementById('net-info');
    netDiv.innerHTML = sys.network.map(n => `
      <div class="metric-row">
        <span class="label">${n.iface}</span>
        <span class="value">↓${fmtSpeed(n.rxSec)} ↑${fmtSpeed(n.txSec)}</span>
      </div>
    `).join('');
  }

  // Battery
  if (sys.battery) {
    const batDiv = document.getElementById('battery-info');
    batDiv.innerHTML = `
      <div class="metric-row">
        <span class="label">${sys.battery.charging ? 'Charging' : 'On Battery'}</span>
        <div class="bar-container">
          <div class="bar" style="width:${sys.battery.percent}%; background: ${sys.battery.percent > 20 ? '#22c55e' : '#ef4444'}"></div>
        </div>
        <span class="value">${sys.battery.percent}%</span>
      </div>
      ${sys.battery.timeRemaining > 0 ? `<div class="metric-row"><span class="label">Time left</span><span class="value">${fmtUptime(sys.battery.timeRemaining * 60)}</span></div>` : ''}
      ${sys.battery.cycleCount ? `<div class="metric-row"><span class="label">Cycles</span><span class="value">${sys.battery.cycleCount}</span></div>` : ''}
    `;
  }

  // Processes
  if (sys.processes) {
    const procDiv = document.getElementById('processes-info');
    procDiv.innerHTML = `
      <div class="metric-row" style="margin-bottom:4px">
        <span class="label">Total: ${sys.processes.total}</span>
        <span class="value">Running: ${sys.processes.running}</span>
      </div>
      <div class="proc-row header">
        <span>Process</span><span>CPU%</span><span>MEM%</span>
      </div>
      ${(sys.processes.top || []).map(p => `
        <div class="proc-row">
          <span class="proc-name">${p.name}</span>
          <span style="color:${getHeatColor(p.cpu)}">${p.cpu}%</span>
          <span>${p.mem}%</span>
        </div>
      `).join('')}
    `;
  }

  // Performance tab
  if (sys.os) {
    document.getElementById('perf-os').textContent = `${sys.os.distro} ${sys.os.release}`;
    document.getElementById('perf-hostname').textContent = sys.os.hostname || '--';
  }
  document.getElementById('perf-uptime').textContent = fmtUptime(sys.uptime);

  if (sys.disk && sys.disk.io) {
    document.getElementById('perf-disk-read').textContent = fmtSpeed(sys.disk.io.read);
    document.getElementById('perf-disk-write').textContent = fmtSpeed(sys.disk.io.write);
  }

  if (sys.network && sys.network.length > 0) {
    const totalRx = sys.network.reduce((s, n) => s + (n.rxSec || 0), 0);
    const totalTx = sys.network.reduce((s, n) => s + (n.txSec || 0), 0);
    document.getElementById('perf-net-rx').textContent = fmtSpeed(totalRx);
    document.getElementById('perf-net-tx').textContent = fmtSpeed(totalTx);
  }

  // Charts
  drawChart('cpu-chart', cpuHistory, '#D97706');
  drawChart('mem-chart', memHistory, '#3b82f6');
}

function updateClaude(claude) {
  if (!claude) return;

  // Installation
  if (claude.installation) {
    document.getElementById('claude-installed').textContent = claude.installation.installed ? 'Installed' : 'Not found';
    document.getElementById('claude-installed').style.color = claude.installation.installed ? '#22c55e' : '#ef4444';
    document.getElementById('claude-version').textContent = claude.installation.version || '--';
  }

  // Usage
  if (claude.usage) {
    const u = claude.usage;
    document.getElementById('claude-messages').textContent = fmtNumber(u.today?.messages || 0);
    document.getElementById('claude-tokens').textContent = fmtNumber(u.today?.tokensEstimate || 0);
    document.getElementById('claude-sessions').textContent = u.totalSessions || 0;

    if (u.plan) {
      document.getElementById('claude-plan').textContent = u.plan.type || '--';
      document.getElementById('claude-model').textContent = u.plan.model || '--';
    }
  }

  // Config
  if (claude.config && Object.keys(claude.config).length > 0) {
    const confDiv = document.getElementById('claude-config');
    confDiv.innerHTML = Object.entries(claude.config).map(([file, info]) => `
      <div class="metric-row">
        <span class="label">${file}</span>
        <span class="value">${info.permissionCount} perms, ${info.hookCount} hooks</span>
      </div>
    `).join('');
  }

  // Projects
  if (claude.projects && claude.projects.length > 0) {
    const projDiv = document.getElementById('claude-projects');
    projDiv.innerHTML = claude.projects.map(p => `
      <div class="project-item">
        <div class="project-path">${p.path}</div>
        <div class="project-date">${new Date(p.lastModified).toLocaleDateString()}</div>
      </div>
    `).join('');
  }
}

// Fetch loop
async function fetchMetrics() {
  try {
    const res = await fetch(`${API}/api/metrics`);
    if (!res.ok) throw new Error('Server error');
    const data = await res.json();

    // Status: online
    const statusEl = document.getElementById('status');
    statusEl.innerHTML = '<span class="dot online"></span><span class="status-text">Live</span>';
    document.getElementById('error-banner').classList.add('hidden');

    updateSystem(data.system);
    updateClaude(data.claude);

    document.getElementById('last-update').textContent = new Date().toLocaleTimeString();
  } catch (err) {
    const statusEl = document.getElementById('status');
    statusEl.innerHTML = '<span class="dot offline"></span><span class="status-text">Offline</span>';
    document.getElementById('error-banner').classList.remove('hidden');
  }
}

// Start
fetchMetrics();
setInterval(fetchMetrics, REFRESH_INTERVAL);

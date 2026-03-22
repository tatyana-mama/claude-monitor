const si = require('systeminformation');

let cpuCache = null;
let gpuCache = null;

async function getSystemMetrics() {
  // Parallel fetch of all system data
  const [cpu, cpuTemp, cpuLoad, mem, disk, diskIO, graphics, os, battery, net, processes] =
    await Promise.all([
      getCpuInfo(),
      si.cpuTemperature().catch(() => ({})),
      si.currentLoad().catch(() => ({})),
      si.mem().catch(() => ({})),
      si.fsSize().catch(() => []),
      si.disksIO().catch(() => ({})),
      getGpuInfo(),
      si.osInfo().catch(() => ({})),
      si.battery().catch(() => ({})),
      si.networkStats().catch(() => []),
      si.processes().catch(() => ({ all: 0, running: 0, list: [] }))
    ]);

  // Top 5 processes by CPU
  const topProcesses = (processes.list || [])
    .sort((a, b) => b.cpu - a.cpu)
    .slice(0, 5)
    .map(p => ({
      name: p.name,
      cpu: Math.round(p.cpu * 10) / 10,
      mem: Math.round(p.mem * 10) / 10,
      pid: p.pid
    }));

  return {
    cpu: {
      model: cpu.brand || cpu.manufacturer,
      cores: cpu.physicalCores,
      threads: cpu.cores,
      speed: cpu.speed,
      speedMax: cpu.speedMax,
      load: Math.round((cpuLoad.currentLoad || 0) * 10) / 10,
      loadPerCore: (cpuLoad.cpus || []).map(c => Math.round(c.load * 10) / 10),
      temperature: cpuTemp.main || null,
      temperatureMax: cpuTemp.max || null
    },
    memory: {
      total: mem.total,
      used: mem.used,
      free: mem.free,
      available: mem.available,
      swapTotal: mem.swaptotal,
      swapUsed: mem.swapused,
      usagePercent: Math.round((mem.used / mem.total) * 1000) / 10
    },
    gpu: (graphics || []).map(g => ({
      model: g.model,
      vendor: g.vendor,
      vram: g.vram,
      temperatureGpu: g.temperatureGpu || null,
      utilizationGpu: g.utilizationGpu || null,
      memoryUsed: g.memoryUsed || null,
      memoryTotal: g.memoryTotal || null
    })),
    disk: {
      volumes: (disk || []).map(d => ({
        mount: d.mount,
        type: d.type,
        size: d.size,
        used: d.used,
        available: d.available,
        usagePercent: d.use
      })),
      io: {
        read: diskIO.rIO_sec || 0,
        write: diskIO.wIO_sec || 0
      }
    },
    network: (net || []).filter(n => n.operstate === 'up').map(n => ({
      iface: n.iface,
      rxSec: n.rx_sec,
      txSec: n.tx_sec,
      rxTotal: n.rx_bytes,
      txTotal: n.tx_bytes
    })),
    battery: battery.hasBattery ? {
      percent: battery.percent,
      charging: battery.isCharging,
      timeRemaining: battery.timeRemaining,
      cycleCount: battery.cycleCount
    } : null,
    os: {
      platform: os.platform,
      distro: os.distro,
      release: os.release,
      arch: os.arch,
      hostname: os.hostname
    },
    processes: {
      total: processes.all,
      running: processes.running,
      top: topProcesses
    },
    uptime: si.time().uptime
  };
}

async function getCpuInfo() {
  if (!cpuCache) cpuCache = await si.cpu().catch(() => ({}));
  return cpuCache;
}

async function getGpuInfo() {
  if (!gpuCache) {
    const g = await si.graphics().catch(() => ({ controllers: [] }));
    gpuCache = g.controllers || [];
  }
  return gpuCache;
}

module.exports = { getSystemMetrics };

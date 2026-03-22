# Claude Monitor

A Chrome extension + local server that gives you a real-time dashboard for monitoring **Claude Code** usage and **system performance** — CPU, RAM, GPU, disk, network, battery, and more.

![Chrome Extension](https://img.shields.io/badge/Chrome-Extension-green?logo=googlechrome)
![Node.js](https://img.shields.io/badge/Node.js-18+-339933?logo=node.js)
![License](https://img.shields.io/badge/License-MIT-blue)

## What It Shows

### System Tab
- **CPU** — model, cores/threads, clock speed, load %, per-core heatmap, temperature
- **Memory** — used/total RAM, swap usage, usage percentage
- **GPU** — model, VRAM, utilization, temperature
- **Disk** — volume usage with progress bars
- **Network** — active interfaces with real-time RX/TX speed
- **Battery** — charge %, charging status, time remaining, cycle count
- **Top Processes** — top 5 by CPU usage

### Claude Tab
- **Installation** — detected version of Claude Code
- **Today's Usage** — message count, estimated tokens
- **Sessions** — total session count
- **Plan & Model** — detected plan type and model
- **Config** — permissions and hooks count
- **Recent Projects** — last 10 active projects

### Performance Tab
- **OS Info** — platform, version, hostname, uptime
- **Throughput** — real-time disk I/O and network speed
- **CPU History** — live 60-point chart
- **Memory History** — live 60-point chart

## Architecture

```
┌─────────────────────┐       HTTP (localhost:3847)       ┌──────────────────┐
│  Chrome Extension    │  ◄──────────────────────────────► │  Local Server    │
│  (popup dashboard)   │         every 2 seconds           │  (Node.js)       │
└─────────────────────┘                                    └──────────────────┘
                                                                   │
                                                           ┌───────┴────────┐
                                                           │ systeminformation│
                                                           │ ~/.claude/ data │
                                                           └────────────────┘
```

The server runs **locally** on the same machine where Claude Code is installed. The Chrome extension connects to `127.0.0.1:3847` to fetch metrics.

## Requirements

- **Node.js** 18 or higher
- **Google Chrome** (or any Chromium-based browser)
- **Claude Code** installed (for Claude-specific metrics)

## Installation

### 1. Clone the repository

```bash
git clone https://github.com/tatyana-mama/claude-monitor.git
cd claude-monitor
```

### 2. Install server dependencies

```bash
cd server
npm install
```

### 3. Start the server

```bash
npm start
```

You should see:
```
Claude Monitor server running on http://127.0.0.1:3847
```

Keep this terminal open (or run in background).

### 4. Load the Chrome extension

1. Open Chrome and navigate to `chrome://extensions`
2. Enable **Developer mode** (toggle in the top-right corner)
3. Click **Load unpacked**
4. Select the `extension` folder from the cloned repository
5. The Claude Monitor icon will appear in your browser toolbar

### 5. Use it

Click the extension icon — the dashboard opens as a popup with 3 tabs: **System**, **Claude**, and **Performance**. Data refreshes every 2 seconds automatically.

## Running the Server in Background

### Option A: Using nohup

```bash
cd server
nohup node index.js > /dev/null 2>&1 &
```

### Option B: Using the start script

```bash
./start.sh
```

### Option C: Using pm2 (recommended for persistence)

```bash
npm install -g pm2
cd server
pm2 start index.js --name claude-monitor
pm2 save
pm2 startup  # auto-start on boot
```

## API Endpoints

The local server exposes these endpoints on `http://127.0.0.1:3847`:

| Endpoint | Description |
|---|---|
| `GET /health` | Server health check |
| `GET /api/metrics` | All metrics (system + Claude) |
| `GET /api/system` | System metrics only |
| `GET /api/claude` | Claude Code stats only |

## Troubleshooting

### Extension shows "Offline"
- Make sure the server is running (`npm start` in the `server/` folder)
- Check that port 3847 is not blocked or in use: `lsof -i :3847`

### No GPU data
- On macOS, GPU utilization metrics are limited. Model and VRAM will still show.
- On Linux, full NVIDIA GPU stats require `nvidia-smi` to be available.

### No temperature data
- macOS may not expose CPU temperature without additional tools.
- On Linux, ensure `lm-sensors` is installed: `sudo apt install lm-sensors`

### Claude stats show zeros
- Make sure Claude Code is installed and has been used at least once.
- The server reads data from `~/.claude/` — this directory must exist.

## Security Notes

- The server **only binds to 127.0.0.1** — it is not accessible from the network.
- No credentials, API keys, or sensitive config values are ever exposed.
- Only metadata (counts, sizes, dates) is read from Claude Code files.

## Author

Created by **LABS67** — [github.com/tatyana-mama](https://github.com/tatyana-mama)

## License

MIT

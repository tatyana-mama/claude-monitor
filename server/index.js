const express = require('express');
const cors = require('cors');
const { getSystemMetrics } = require('./metrics');
const { getClaudeStats } = require('./claude-stats');

const app = express();
const PORT = 3847;

app.use(cors({ origin: '*' }));
app.use(express.json());

// Health check
app.get('/health', (req, res) => {
  res.json({ status: 'ok', timestamp: Date.now() });
});

// All metrics in one call
app.get('/api/metrics', async (req, res) => {
  try {
    const [system, claude] = await Promise.all([
      getSystemMetrics(),
      getClaudeStats()
    ]);
    res.json({ system, claude, timestamp: Date.now() });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// System metrics only
app.get('/api/system', async (req, res) => {
  try {
    const system = await getSystemMetrics();
    res.json(system);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Claude stats only
app.get('/api/claude', async (req, res) => {
  try {
    const claude = await getClaudeStats();
    res.json(claude);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.listen(PORT, '127.0.0.1', () => {
  console.log(`Claude Monitor server running on http://127.0.0.1:${PORT}`);
});

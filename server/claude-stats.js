const fs = require('fs');
const path = require('path');
const os = require('os');
const { execSync } = require('child_process');

const CLAUDE_DIR = path.join(os.homedir(), '.claude');

async function getClaudeStats() {
  const stats = {
    installation: getInstallationInfo(),
    projects: getProjectsList(),
    sessions: getRecentSessions(),
    config: getClaudeConfig(),
    usage: getUsageEstimate()
  };
  return stats;
}

function getInstallationInfo() {
  try {
    const version = execSync('claude --version 2>/dev/null', { encoding: 'utf-8' }).trim();
    return { version, installed: true };
  } catch {
    return { version: null, installed: false };
  }
}

function getProjectsList() {
  const projectsDir = path.join(CLAUDE_DIR, 'projects');
  try {
    if (!fs.existsSync(projectsDir)) return [];
    return fs.readdirSync(projectsDir, { withFileTypes: true })
      .filter(d => d.isDirectory())
      .map(d => {
        const pPath = path.join(projectsDir, d.name);
        const stat = fs.statSync(pPath);
        // Decode the directory name (it encodes paths with dashes)
        const decodedName = d.name.replace(/^-/, '/').replace(/-/g, '/');
        return {
          id: d.name,
          path: decodedName,
          lastModified: stat.mtime
        };
      })
      .sort((a, b) => new Date(b.lastModified) - new Date(a.lastModified))
      .slice(0, 10);
  } catch {
    return [];
  }
}

function getRecentSessions() {
  try {
    // Look for session data in ~/.claude
    const sessionFiles = findFiles(CLAUDE_DIR, '.jsonl', 5);
    return sessionFiles.map(f => {
      const stat = fs.statSync(f);
      const lines = countLines(f);
      return {
        file: path.basename(f),
        size: stat.size,
        messages: lines,
        lastModified: stat.mtime
      };
    });
  } catch {
    return [];
  }
}

function getClaudeConfig() {
  const configPaths = [
    path.join(CLAUDE_DIR, 'settings.json'),
    path.join(CLAUDE_DIR, 'settings.local.json')
  ];

  const config = {};
  for (const cp of configPaths) {
    try {
      if (fs.existsSync(cp)) {
        const data = JSON.parse(fs.readFileSync(cp, 'utf-8'));
        // Only expose safe, non-sensitive fields
        config[path.basename(cp)] = {
          hasPermissions: !!data.permissions,
          permissionCount: (data.permissions || []).length,
          hasHooks: !!data.hooks,
          hookCount: Object.keys(data.hooks || {}).length
        };
      }
    } catch { /* skip */ }
  }
  return config;
}

function getUsageEstimate() {
  // Estimate usage from session file sizes and message counts
  try {
    const todayStr = new Date().toISOString().slice(0, 10);
    let todayMessages = 0;
    let todayTokensEstimate = 0;
    let totalSessions = 0;

    const files = findFiles(CLAUDE_DIR, '.jsonl', 20);
    for (const f of files) {
      const stat = fs.statSync(f);
      const modified = stat.mtime.toISOString().slice(0, 10);
      totalSessions++;

      if (modified === todayStr) {
        const lines = countLines(f);
        todayMessages += lines;
        // Rough estimate: ~500 tokens per message on average
        todayTokensEstimate += lines * 500;
      }
    }

    // Check Claude Code plan info
    const planInfo = getPlanInfo();

    return {
      today: {
        messages: todayMessages,
        tokensEstimate: todayTokensEstimate,
        date: todayStr
      },
      totalSessions,
      plan: planInfo
    };
  } catch {
    return { today: { messages: 0, tokensEstimate: 0 }, totalSessions: 0, plan: null };
  }
}

function getPlanInfo() {
  // Try to detect plan type from Claude config/credentials
  try {
    const credPaths = [
      path.join(CLAUDE_DIR, 'credentials.json'),
      path.join(CLAUDE_DIR, '.credentials.json')
    ];
    for (const cp of credPaths) {
      if (fs.existsSync(cp)) {
        const data = JSON.parse(fs.readFileSync(cp, 'utf-8'));
        return {
          type: data.planType || data.plan || 'unknown',
          model: data.model || null
        };
      }
    }
  } catch { /* skip */ }
  return null;
}

function findFiles(dir, ext, maxDepth = 3, depth = 0) {
  const results = [];
  if (depth > maxDepth) return results;
  try {
    const entries = fs.readdirSync(dir, { withFileTypes: true });
    for (const entry of entries) {
      const fullPath = path.join(dir, entry.name);
      if (entry.isFile() && entry.name.endsWith(ext)) {
        results.push(fullPath);
      } else if (entry.isDirectory() && !entry.name.startsWith('.')) {
        results.push(...findFiles(fullPath, ext, maxDepth, depth + 1));
      }
    }
  } catch { /* skip unreadable dirs */ }
  return results;
}

function countLines(filePath) {
  try {
    const content = fs.readFileSync(filePath, 'utf-8');
    return content.split('\n').filter(l => l.trim()).length;
  } catch {
    return 0;
  }
}

module.exports = { getClaudeStats };

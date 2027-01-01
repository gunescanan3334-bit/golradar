import express from 'express';
import cors from 'cors';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { MatchSimulator } from './providers/simulator.js';
import { ApiFootballProvider } from './providers/apiFootball.js';
import { FreeFootballRapidApiProvider } from './providers/freeFootballRapidApi.js';
import { EspnLiveProvider } from './providers/espnLive.js';
import { GoalSignalEngine } from './signals/goalSignal.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const WEB_DIST_DIR = path.resolve(__dirname, '../../web/dist');

try {
  process.loadEnvFile();
} catch {
  // .env dosyası yoksa varsayılan ayarlarla devam et
}

const PORT = Number(process.env.PORT || 4000);
const RAPIDAPI_KEY = (process.env.RAPIDAPI_KEY || '').trim();
const FOOTBALL_API_KEY = (process.env.FOOTBALL_API_KEY || '').trim();

const app = express();
app.use(cors());
app.use(express.json());

const simulator = new MatchSimulator();
const espnProvider = new EspnLiveProvider();
const apiFootballProvider = RAPIDAPI_KEY
  ? new FreeFootballRapidApiProvider(RAPIDAPI_KEY)
  : FOOTBALL_API_KEY
    ? new ApiFootballProvider(FOOTBALL_API_KEY, { useRapidApi: false })
    : null;
const liveSignalEngine = new GoalSignalEngine();

// Varsayılan mod: API key varsa api-football, yoksa anahtarsız Gerçek ESPN Verisi
let activeMode = apiFootballProvider ? 'api-football' : 'espn-live';
let cachedLiveMatches = [];
let cachedLiveLeagues = [];
const streamListeners = new Set();

function broadcast(matches) {
  const payload = {
    type: 'UPDATE',
    mode: activeMode,
    timestamp: new Date().toISOString(),
    matches,
  };
  for (const listener of streamListeners) {
    listener(payload);
  }
}

function mergeMatchesAndLeagues(primary, secondary) {
  const normalize = (s) =>
    String(s || '')
      .toLowerCase()
      .replace(/[^a-z0-9]/g, '')
      .slice(0, 6);

  const seenKeys = new Set();
  const merged = [];
  const leaguesMap = new Map();

  for (const l of [...(primary.leagues || []), ...(secondary.leagues || [])]) {
    if (!leaguesMap.has(l.id)) leaguesMap.set(l.id, l);
  }

  for (const m of primary.matches || []) {
    const key = `${normalize(m.home?.name)}-${normalize(m.away?.name)}`;
    seenKeys.add(key);
    merged.push(m);
  }

  for (const m of secondary.matches || []) {
    const key = `${normalize(m.home?.name)}-${normalize(m.away?.name)}`;
    if (!seenKeys.has(key)) {
      seenKeys.add(key);
      merged.push(m);
    }
  }

  merged.sort((a, b) => (a.kickoffTs || 0) - (b.kickoffTs || 0));
  return { matches: merged, leagues: Array.from(leaguesMap.values()) };
}

async function pollRealData() {
  if (activeMode === 'simulation') return;
  try {
    if (activeMode === 'api-football' && apiFootballProvider) {
      const [apiRes, espnRes] = await Promise.allSettled([
        apiFootballProvider.fetchMatches(),
        espnProvider.fetchMatches(),
      ]);

      const espnData = espnRes.status === 'fulfilled' ? espnRes.value : { matches: [], leagues: [] };
      const apiData = apiRes.status === 'fulfilled' ? apiRes.value : { matches: [], leagues: [] };
      if (apiRes.status === 'rejected') {
        console.warn('RapidAPI/API-Football hatası, ESPN yedeği kullanılıyor:', apiRes.reason?.message);
      }

      // ESPN ücretsiz ve canlı istatistikte sınırsız olduğu için öncelikli; RapidAPI'deki ek ligleri (Mısır vb.) üzerine ekle
      const combined = mergeMatchesAndLeagues(espnData, apiData);
      for (const m of combined.matches) {
        m.goalSignal = liveSignalEngine.evaluate(m);
      }
      cachedLiveMatches = combined.matches;
      cachedLiveLeagues = combined.leagues;
    } else {
      const { matches, leagues } = await espnProvider.fetchMatches();
      for (const m of matches) {
        m.goalSignal = liveSignalEngine.evaluate(m);
      }
      cachedLiveMatches = matches;
      cachedLiveLeagues = leagues;
    }
    broadcast(cachedLiveMatches);
  } catch (err) {
    console.warn('Gerçek canlı veri çekme hatası:', err.message);
  }
}

// Simülatör her zaman hazır bekler, sadece activeMode === 'simulation' iken yayın yapar
simulator.subscribe((payload) => {
  if (activeMode === 'simulation') {
    broadcast(payload.matches);
  }
});
simulator.start(2500);

// API-Football modunda kota koruması için varsayılan 60 sn, ESPN modunda 5 sn yenileme
const pollIntervalMs = Number(
  process.env.POLL_INTERVAL_MS || (activeMode === 'api-football' ? 60_000 : 5_000)
);
pollRealData();
setInterval(pollRealData, pollIntervalMs);

function getCurrentMatches() {
  return activeMode === 'simulation' ? simulator.getMatches() : cachedLiveMatches;
}

function getCurrentLeagues() {
  if ((activeMode === 'espn-live' || activeMode === 'api-football') && cachedLiveLeagues.length > 0) {
    return cachedLiveLeagues;
  }
  return simulator.getLeagues();
}

app.get('/api/health', (_req, res) => {
  res.json({
    ok: true,
    mode: activeMode,
    signalIntervalMinutes: 5,
    matchCount: getCurrentMatches().length,
    timestamp: new Date().toISOString(),
  });
});

app.post('/api/mode', async (req, res) => {
  const { mode } = req.body || {};
  if (!['espn-live', 'simulation', 'api-football'].includes(mode)) {
    return res.status(400).json({ error: 'Geçersiz mod' });
  }
  if (mode === 'api-football' && !apiFootballProvider) {
    return res.status(400).json({ error: 'FOOTBALL_API_KEY tanımlı değil' });
  }
  activeMode = mode;
  if (activeMode !== 'simulation') {
    await pollRealData();
  } else {
    broadcast(simulator.getMatches());
  }
  res.json({
    ok: true,
    mode: activeMode,
    leagues: getCurrentLeagues(),
    matches: getCurrentMatches(),
  });
});

app.get('/api/leagues', (_req, res) => {
  res.json({ leagues: getCurrentLeagues() });
});

app.get('/api/matches', (req, res) => {
  const { leagueId, status } = req.query;
  const matches = getCurrentMatches().filter((m) => {
    if (leagueId && leagueId !== 'all' && m.leagueId !== leagueId) return false;
    if (status && status !== 'all' && m.status !== status) return false;
    return true;
  });
  res.json({ source: activeMode, matches });
});

app.get('/api/matches/:id', (req, res) => {
  const match = getCurrentMatches().find((m) => m.id === req.params.id) || null;
  if (!match) {
    return res.status(404).json({ error: 'Maç bulunamadı' });
  }
  res.json({ match });
});

app.get('/api/standings', (req, res) => {
  const { leagueId } = req.query;
  res.json({ standings: simulator.getStandings(leagueId) });
});

app.post('/api/simulate/reset', (_req, res) => {
  simulator.reset();
  if (activeMode === 'simulation') {
    broadcast(simulator.getMatches());
  }
  res.json({ ok: true, matches: simulator.getMatches() });
});

// Gerçek zamanlı SSE (Server-Sent Events) akışı
app.get('/api/stream', (req, res) => {
  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('Connection', 'keep-alive');
  res.flushHeaders?.();

  const initial = {
    type: 'INIT',
    mode: activeMode,
    timestamp: new Date().toISOString(),
    matches: getCurrentMatches(),
  };
  res.write(`data: ${JSON.stringify(initial)}\n\n`);

  const listener = (payload) => {
    res.write(`data: ${JSON.stringify(payload)}\n\n`);
  };
  streamListeners.add(listener);

  req.on('close', () => {
    streamListeners.delete(listener);
    res.end();
  });
});

// Production'da derlenmiş Web (PWA) dosyalarını aynı sunucudan sun
if (fs.existsSync(WEB_DIST_DIR)) {
  app.use(express.static(WEB_DIST_DIR));
  app.get('*', (req, res, next) => {
    if (req.path.startsWith('/api')) return next();
    res.sendFile(path.join(WEB_DIST_DIR, 'index.html'));
  });
}

app.listen(PORT, () => {
  console.log(`⚽ Canlı Maç İstatistik API çalışıyor: http://localhost:${PORT}`);
  console.log(`📡 Aktif Mod: ${activeMode}`);
});

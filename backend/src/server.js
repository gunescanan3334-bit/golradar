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
import { SignalLogger } from './signals/signalLogger.js';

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
const ADMIN_KEY = (process.env.ADMIN_KEY || 'golradar2027').trim();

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
const signalLogger = new SignalLogger();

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
  const norm = (s) =>
    String(s || '')
      .toLowerCase()
      .replace(/\b(fc|sc|cf|ac|afc|club|city|united|utd|rovers|town|wanderers|athletic)\b/g, '')
      .replace(/[^a-z0-9]/g, '');

  const teamsSimilar = (a, b) => {
    const na = norm(a);
    const nb = norm(b);
    if (!na || !nb) return false;
    return na === nb || na.includes(nb) || nb.includes(na) || na.slice(0, 5) === nb.slice(0, 5);
  };

  // Primary (ESPN) liglerini kısaltmaya (short) göre indeksle — aynı ligden 2 buton oluşmasını engelle
  const primaryLeagueById = new Map();
  for (const l of primary.leagues || []) {
    primaryLeagueById.set(l.id, l);
  }
  const secondaryLeagueById = new Map();
  for (const l of secondary.leagues || []) {
    secondaryLeagueById.set(l.id, l);
  }

  const shortToPrimaryLeague = new Map();
  for (const m of primary.matches || []) {
    if (m.leagueShort && !shortToPrimaryLeague.has(m.leagueShort)) {
      const lObj = primaryLeagueById.get(m.leagueId);
      shortToPrimaryLeague.set(m.leagueShort, {
        id: m.leagueId,
        name: lObj?.name || m.leagueName,
        flag: lObj?.flag || '🌍',
      });
    }
  }

  const merged = [...(primary.matches || [])];

  for (const m of secondary.matches || []) {
    // Aynı lig kısaltması ESPN'de zaten varsa ESPN'in leagueId & leagueName değerine eşle
    const mappedLeague = m.leagueShort ? shortToPrimaryLeague.get(m.leagueShort) : null;
    const candidate = mappedLeague
      ? { ...m, leagueId: mappedLeague.id, leagueName: mappedLeague.name }
      : m;

    // Aynı ligde ve yakın başlama saatinde ev sahibi VEYA deplasman takımı eşleşiyorsa mükerrer maçtır
    const isDuplicate = merged.some((existing) => {
      const sameLeague =
        existing.leagueId === candidate.leagueId ||
        (existing.leagueShort && existing.leagueShort === candidate.leagueShort);
      const sameTime =
        existing.kickoff === candidate.kickoff ||
        (existing.kickoffTs &&
          candidate.kickoffTs &&
          Math.abs(existing.kickoffTs - candidate.kickoffTs) <= 15 * 60_000);
      if (!sameLeague || !sameTime) return false;
      return (
        teamsSimilar(existing.home?.name, candidate.home?.name) ||
        teamsSimilar(existing.away?.name, candidate.away?.name)
      );
    });

    if (!isDuplicate) {
      merged.push(candidate);
    }
  }

  merged.sort((a, b) => (a.kickoffTs || 0) - (b.kickoffTs || 0));

  // Lig listesini yalnızca son tekrarsız maç listesinden oluştur (boş veya çift buton kalmaz)
  const finalLeaguesMap = new Map();
  for (const m of merged) {
    if (!finalLeaguesMap.has(m.leagueId)) {
      const srcLeague = primaryLeagueById.get(m.leagueId) || secondaryLeagueById.get(m.leagueId);
      finalLeaguesMap.set(m.leagueId, {
        id: m.leagueId,
        name: srcLeague?.name || m.leagueName,
        country: srcLeague?.country || '',
        flag: srcLeague?.flag || '🌍',
      });
    }
  }

  return { matches: merged, leagues: Array.from(finalLeaguesMap.values()) };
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
      signalLogger.trackMatches(combined.matches);
      cachedLiveMatches = combined.matches;
      cachedLiveLeagues = combined.leagues;
    } else {
      const { matches, leagues } = await espnProvider.fetchMatches();
      for (const m of matches) {
        m.goalSignal = liveSignalEngine.evaluate(m);
      }
      signalLogger.trackMatches(matches);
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

// Sadece yöneticiye (ADMIN_KEY) özel Gol Sinyali performans geçmişi uç noktaları
function requireAdmin(req, res, next) {
  const key = String(req.headers['x-admin-key'] || req.query.key || '').trim();
  if (!key || key !== ADMIN_KEY) {
    return res.status(401).json({ error: 'Yetkisiz erişim' });
  }
  next();
}

app.get('/api/admin/signals', requireAdmin, (_req, res) => {
  res.json({
    ok: true,
    summary: signalLogger.getSummary(),
    records: signalLogger.getRecords(),
  });
});

app.get('/api/admin/signals.csv', requireAdmin, (_req, res) => {
  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', 'attachment; filename="gol_sinyali_raporu.csv"');
  res.send(signalLogger.toCsv());
});

app.delete('/api/admin/signals', requireAdmin, (_req, res) => {
  signalLogger.clear();
  res.json({ ok: true });
});

app.post('/api/admin/test-notify', requireAdmin, async (_req, res) => {
  const result = await signalLogger.sendNtfy(
    'GolRadar Test Bildirimi',
    '⚽ Bildirim sistemi aktif! Canlı maçlarda 🔥 GOL SİNYALİ oluştuğunda telefonuna anında bildirim gelecek.'
  );
  res.json({ ok: result.sent, ...result });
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

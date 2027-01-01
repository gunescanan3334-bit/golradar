/**
 * RapidAPI "Free API Live Football Data" (free-api-live-football-data.p.rapidapi.com) adaptörü.
 * RAPIDAPI_KEY tanımlandığında:
 * - /football-get-matches-by-date?date=YYYYMMDD ile günün tüm fikstürünü (Mısır, İngiltere alt ligleri, Suudi vb.) çeker
 * - /football-get-match-all-stats?eventid=<id> ile canlı maçların şut, isabetli şut, korner, kart ve topla oynama verilerini getirir
 */
const KNOWN_LEAGUES = {
  1: { name: 'İngiltere Championship', short: 'EFL', allow: true },
  2: { name: 'İngiltere League One', short: 'EL1', allow: true },
  3: { name: 'İngiltere League Two', short: 'EL2', allow: true },
  47: { name: 'İngiltere Premier League', short: 'EPL', allow: true },
  53: { name: 'Fransa Ligue 1', short: 'FRA', allow: true },
  54: { name: 'Almanya Bundesliga', short: 'GER', allow: true },
  55: { name: 'İtalya Serie A', short: 'ITA', allow: true },
  71: { name: 'Türkiye Süper Lig', short: 'TR1', allow: true },
  87: { name: 'İspanya La Liga', short: 'ESP', allow: true },
  649: { name: 'Suudi Pro League', short: 'KSA', allow: true },
};

// Sadece izin verilen ülke/bölge kodları (Suriye, Libya, Irak, Sudan, Afrika/Mısır, Katar, BAE, İzlanda, İsrail, Asya/G.Amerika alt ligleri hariç; Şili 1-2 & Brezilya 2 dahil)
const ALLOWED_CCODES = new Set([
  'TUR', 'ENG', 'ESP', 'ITA', 'GER', 'FRA', 'POR', 'NED', 'SCO', 'WAL', 'IRL', 'NIR',
  'BEL', 'AUT', 'SUI', 'DEN', 'NOR', 'SWE', 'GRE', 'ISR', 'RUS', 'INT',
  'AUS', 'KSA', 'JPN', 'CHN', 'IND', 'IDN', 'THA',
  'ARG', 'BRA', 'CHI', 'MEX', 'USA',
]);

const BLOCKED_NAME_KEYWORDS = ['women', 'femin', 'u19', 'u20', 'u21', 'u23', 'reserve', 'youth', 'friendly'];

export class FreeFootballRapidApiProvider {
  constructor(apiKey) {
    this.apiKey = apiKey;
    this.host = 'free-api-live-football-data.p.rapidapi.com';
    this.baseUrl = `https://${this.host}`;
    this.statsCache = new Map(); // eventId -> { fetchedAt, stats }
    this.leaguesCache = null; // Tek seferlik tüm lig isimleri önbelleği
  }

  async ensureLeaguesCache() {
    if (this.leaguesCache) return;
    this.leaguesCache = new Map();
    try {
      const data = await this.request('/football-get-all-leagues');
      const list = data?.response?.leagues || [];
      for (const l of list) {
        const id = Number(l.id);
        if (!id) continue;
        const ccode = String(l.ccode || '').toUpperCase();
        const name = l.name || `Lig #${id}`;
        const short = ccode || name.slice(0, 3).toUpperCase();
        this.leaguesCache.set(id, { name, short, ccode });
      }
    } catch {
      // Hata olursa KNOWN_LEAGUES ile devam et
    }
  }

  async request(path) {
    const res = await fetch(`${this.baseUrl}${path}`, {
      headers: {
        'x-rapidapi-key': this.apiKey,
        'x-rapidapi-host': this.host,
      },
    });
    if (!res.ok) {
      throw new Error(`RapidAPI hatası: ${res.status}`);
    }
    const json = await res.json();
    if (json?.status && json.status !== 'success') {
      throw new Error(`RapidAPI yanıt hatası: ${JSON.stringify(json)}`);
    }
    return json;
  }

  parseStat(statsArr, competitorId, statName, fallback = 0) {
    const found = statsArr.find(
      (s) => Number(s.competitorId) === Number(competitorId) && s.name === statName
    );
    if (!found || found.value == null) return fallback;
    const num = Number.parseFloat(String(found.value).replace('%', ''));
    return Number.isFinite(num) ? num : fallback;
  }

  async fetchMatchStats(eventId, homeId, awayId) {
    const cached = this.statsCache.get(eventId);
    // Aylık 100 istek kotasını korumak için aynı maçın istatistiklerini 5 dk önbellekte tut
    if (cached && Date.now() - cached.fetchedAt < 300_000) {
      return cached.stats;
    }

    const data = await this.request(`/football-get-match-all-stats?eventid=${eventId}`);
    const arr = data?.response?.stats || [];

    const hPoss = this.parseStat(arr, homeId, 'Possession', 50);
    const aPoss = this.parseStat(arr, awayId, 'Possession', 100 - hPoss);
    const hShots = this.parseStat(arr, homeId, 'Total Shots', 0);
    const aShots = this.parseStat(arr, awayId, 'Total Shots', 0);
    const hOnTarget = this.parseStat(arr, homeId, 'Shots On Target', 0);
    const aOnTarget = this.parseStat(arr, awayId, 'Shots On Target', 0);
    const hCorners = this.parseStat(arr, homeId, 'Corners', 0);
    const aCorners = this.parseStat(arr, awayId, 'Corners', 0);
    const hYellow = this.parseStat(arr, homeId, 'Yellow Cards', 0);
    const aYellow = this.parseStat(arr, awayId, 'Yellow Cards', 0);
    const hRed = this.parseStat(arr, homeId, 'Red Cards', 0);
    const aRed = this.parseStat(arr, awayId, 'Red Cards', 0);
    const hXgRaw = this.parseStat(arr, homeId, 'Expected Goals', -1);
    const aXgRaw = this.parseStat(arr, awayId, 'Expected Goals', -1);

    const hXg =
      hXgRaw >= 0
        ? hXgRaw
        : Number((hOnTarget * 0.28 + Math.max(0, hShots - hOnTarget) * 0.06).toFixed(2));
    const aXg =
      aXgRaw >= 0
        ? aXgRaw
        : Number((aOnTarget * 0.28 + Math.max(0, aShots - aOnTarget) * 0.06).toFixed(2));

    const parsed = {
      possession: [hPoss, aPoss],
      shots: [hShots, aShots],
      shotsOnTarget: [hOnTarget, aOnTarget],
      xg: [hXg, aXg],
      corners: [hCorners, aCorners],
      fouls: [0, 0],
      yellowCards: [hYellow, aYellow],
      redCards: [hRed, aRed],
      dangerousAttacks: [hShots * 3 + hCorners * 2, aShots * 3 + aCorners * 2],
      passAccuracy: [0, 0],
    };

    this.statsCache.set(eventId, { fetchedAt: Date.now(), stats: parsed });
    return parsed;
  }

  mapStatus(m) {
    const text = String(m.status || '').toLowerCase();
    if (text.includes('cancel') || text.includes('postpon')) return 'SKIP';
    if (text.includes('finish') || text.includes('ft') || text.includes('full')) return 'FINISHED';
    if (
      m.statusId === 3 ||
      text.includes('half') ||
      text.includes('live') ||
      text.includes('extra') ||
      text.includes('pen')
    ) {
      return 'LIVE';
    }
    return 'UPCOMING';
  }

  estimateMinute(m, status) {
    if (status === 'FINISHED') return 90;
    if (status === 'UPCOMING') return 0;

    const text = String(m.status || '').toLowerCase();
    // "1st Half" veya "2nd Half" içindeki 1/2 rakamını dakika sanma; sadece "67'" gibi gerçek dakikayı al
    if (!text.includes('1st') && !text.includes('2nd')) {
      const explicitMin = text.match(/(\d+)\s*'/);
      if (explicitMin) return Number.parseInt(explicitMin[1], 10);
    }

    if (text.includes('half-time') || text === 'ht') {
      return 45;
    }

    if (m.timeTS) {
      const elapsedMin = Math.max(1, Math.floor((Date.now() - m.timeTS) / 60_000));
      if (text.includes('1st')) {
        return Math.min(45, elapsedMin);
      }
      if (text.includes('2nd')) {
        // 15 dakikalık devre arası molasını düş
        return Math.min(90, Math.max(46, elapsedMin - 15));
      }
      return Math.min(90, elapsedMin);
    }

    return text.includes('2nd') ? 46 : 1;
  }

  async fetchMatches(limitLiveStats = Number(process.env.LIVE_STATS_LIMIT || 3)) {
    await this.ensureLeaguesCache();
    const todayIstanbul = new Date()
      .toLocaleDateString('en-CA', { timeZone: 'Europe/Istanbul' })
      .replaceAll('-', '');

    const data = await this.request(`/football-get-matches-by-date?date=${todayIstanbul}`);
    const rawMatches = data?.response?.matches || [];

    const leaguesMap = new Map();
    const matches = [];
    let liveStatsFetched = 0;

    for (const m of rawMatches) {
      const status = this.mapStatus(m);
      if (status === 'SKIP') continue;

      const numLeagueId = Number(m.leagueId);
      const leagueId = String(m.leagueId || 'other');
      const known = KNOWN_LEAGUES[numLeagueId] || this.leaguesCache?.get(numLeagueId);
      if (!known) continue;
      if (!known.allow && !ALLOWED_CCODES.has(known.ccode)) continue;

      const lowerName = String(known.name || '').toLowerCase();
      if (BLOCKED_NAME_KEYWORDS.some((kw) => lowerName.includes(kw))) continue;

      // İsrail'de sadece en üst lig (Premier League / Ligat Ha'Al) kalsın; Liga Leumit/Alef/Bet hariç
      if (known.ccode === 'ISR') {
        if (!lowerName.includes('premier') && !lowerName.includes('ligat ha')) {
          continue;
        }
      }

      // Asya & Amerika ülkelerinde sadece ana 1. ligler (Brezilya Serie B ve Şili 1/2 hariç)
      if (['JPN', 'CHN', 'IND', 'IDN', 'THA', 'AUS', 'ARG', 'MEX', 'USA'].includes(known.ccode)) {
        if (lowerName.includes('2') || lowerName.includes('division 2') || lowerName.includes('cup')) {
          continue;
        }
      }

      const leagueName = known.name;
      const leagueShort = known.short;

      if (!leaguesMap.has(leagueId)) {
        leaguesMap.set(leagueId, {
          id: leagueId,
          name: leagueName,
          country: '',
          flag: '🌍',
        });
      }

      let stats = {
        possession: [50, 50],
        shots: [0, 0],
        shotsOnTarget: [0, 0],
        xg: [0, 0],
        corners: [0, 0],
        fouls: [0, 0],
        yellowCards: [0, 0],
        redCards: [0, 0],
        dangerousAttacks: [0, 0],
        passAccuracy: [0, 0],
      };

      if (status === 'LIVE' && liveStatsFetched < limitLiveStats) {
        liveStatsFetched += 1;
        try {
          stats = await this.fetchMatchStats(String(m.id), m.home?.id, m.away?.id);
        } catch {
          // İstatistik alınamazsa varsayılanla devam et
        }
      }

      const kickoffDate = m.timeTS ? new Date(m.timeTS) : m.time ? new Date(m.time) : null;
      const kickoff = kickoffDate
        ? kickoffDate.toLocaleTimeString('tr-TR', {
            hour: '2-digit',
            minute: '2-digit',
            timeZone: 'Europe/Istanbul',
          })
        : '';

      const homeScore = m.home?.score != null && m.home.score >= 0 ? m.home.score : 0;
      const awayScore = m.away?.score != null && m.away.score >= 0 ? m.away.score : 0;

      matches.push({
        id: String(m.id),
        leagueId,
        leagueName,
        leagueShort,
        status,
        minute: this.estimateMinute(m, status),
        kickoff,
        kickoffTs: kickoffDate ? kickoffDate.getTime() : 0,
        stadium: '',
        home: {
          name: m.home?.name || 'Ev Sahibi',
          short: (m.home?.name || 'EV').slice(0, 3).toUpperCase(),
          color: '#10b981',
          score: homeScore,
          players: [],
        },
        away: {
          name: m.away?.name || 'Deplasman',
          short: (m.away?.name || 'DEP').slice(0, 3).toUpperCase(),
          color: '#3b82f6',
          score: awayScore,
          players: [],
        },
        stats,
        events: [],
        momentum: [],
      });
    }

    matches.sort((a, b) => (a.kickoffTs || 0) - (b.kickoffTs || 0));

    return {
      leagues: Array.from(leaguesMap.values()),
      matches,
    };
  }
}

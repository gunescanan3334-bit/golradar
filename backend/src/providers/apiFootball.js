/**
 * Gerçek API-Football (v3.football.api-sports.io) adaptörü.
 * .env / Render Environment Variables içinde FOOTBALL_API_KEY tanımlandığında:
 * - Bugünün Türkiye saatine (Europe/Istanbul) göre tüm fikstürü çeker
 * - Canlı maçlar için şut, isabetli şut, korner, xG, kart ve topla oynama istatistiklerini getirir
 */
const LIVE_STATUSES = new Set(['1H', 'HT', '2H', 'ET', 'BT', 'P', 'INT', 'LIVE']);
const FINISHED_STATUSES = new Set(['FT', 'AET', 'PEN']);

export class ApiFootballProvider {
  constructor(apiKey, { useRapidApi = false } = {}) {
    this.apiKey = apiKey;
    this.useRapidApi = useRapidApi;
    this.baseUrl = useRapidApi
      ? 'https://api-football-v1.p.rapidapi.com/v3'
      : 'https://v3.football.api-sports.io';
    this.statsCache = new Map(); // fixtureId -> { fetchedAt, stats }
  }

  async request(path) {
    const headers = this.useRapidApi
      ? {
          'x-rapidapi-key': this.apiKey,
          'x-rapidapi-host': 'api-football-v1.p.rapidapi.com',
        }
      : {
          'x-apisports-key': this.apiKey,
        };

    const res = await fetch(`${this.baseUrl}${path}`, { headers });
    if (!res.ok) {
      throw new Error(`API-Football hatası: ${res.status}`);
    }
    const json = await res.json();
    const errs = json?.errors;
    if (errs && ((Array.isArray(errs) && errs.length > 0) || (!Array.isArray(errs) && Object.keys(errs).length > 0))) {
      throw new Error(`API-Football reddetti: ${JSON.stringify(errs)}`);
    }
    return json;
  }

  parseStatValue(statsList, typeName) {
    const found = statsList?.find((s) => s.type === typeName);
    if (!found || found.value == null) return 0;
    if (typeof found.value === 'string' && found.value.endsWith('%')) {
      return Number.parseInt(found.value, 10) || 0;
    }
    return Number(found.value) || 0;
  }

  async fetchFixtureStats(fixtureId) {
    const cached = this.statsCache.get(fixtureId);
    if (cached && Date.now() - cached.fetchedAt < 45_000) {
      return cached.stats;
    }

    const data = await this.request(`/fixtures/statistics?fixture=${fixtureId}`);
    const teams = data.response || [];
    const homeStats = teams[0]?.statistics || [];
    const awayStats = teams[1]?.statistics || [];

    const hShots = this.parseStatValue(homeStats, 'Total Shots');
    const aShots = this.parseStatValue(awayStats, 'Total Shots');
    const hCorners = this.parseStatValue(homeStats, 'Corner Kicks');
    const aCorners = this.parseStatValue(awayStats, 'Corner Kicks');

    const parsed = {
      possession: [
        this.parseStatValue(homeStats, 'Ball Possession') || 50,
        this.parseStatValue(awayStats, 'Ball Possession') || 50,
      ],
      shots: [hShots, aShots],
      shotsOnTarget: [
        this.parseStatValue(homeStats, 'Shots on Goal'),
        this.parseStatValue(awayStats, 'Shots on Goal'),
      ],
      xg: [
        this.parseStatValue(homeStats, 'expected_goals'),
        this.parseStatValue(awayStats, 'expected_goals'),
      ],
      corners: [hCorners, aCorners],
      fouls: [
        this.parseStatValue(homeStats, 'Fouls'),
        this.parseStatValue(awayStats, 'Fouls'),
      ],
      yellowCards: [
        this.parseStatValue(homeStats, 'Yellow Cards'),
        this.parseStatValue(awayStats, 'Yellow Cards'),
      ],
      redCards: [
        this.parseStatValue(homeStats, 'Red Cards'),
        this.parseStatValue(awayStats, 'Red Cards'),
      ],
      dangerousAttacks: [hShots * 3 + hCorners * 2, aShots * 3 + aCorners * 2],
      passAccuracy: [
        this.parseStatValue(homeStats, 'Passes %'),
        this.parseStatValue(awayStats, 'Passes %'),
      ],
    };

    this.statsCache.set(fixtureId, { fetchedAt: Date.now(), stats: parsed });
    return parsed;
  }

  async fetchMatches(limitLiveStats = 15) {
    const todayIstanbul = new Date().toLocaleDateString('en-CA', { timeZone: 'Europe/Istanbul' });
    const data = await this.request(`/fixtures?date=${todayIstanbul}&timezone=Europe/Istanbul`);
    const rawFixtures = data.response || [];

    const leaguesMap = new Map();
    const matches = [];
    let liveStatsFetched = 0;

    for (const item of rawFixtures) {
      const shortStatus = item.fixture?.status?.short || 'NS';
      if (['PST', 'CANC', 'ABD', 'AWD', 'WO'].includes(shortStatus)) continue;

      const status = LIVE_STATUSES.has(shortStatus)
        ? 'LIVE'
        : FINISHED_STATUSES.has(shortStatus)
          ? 'FINISHED'
          : 'UPCOMING';

      const id = String(item.fixture.id);
      const leagueId = String(item.league.id);
      const leagueName = item.league.country
        ? `${item.league.country} • ${item.league.name}`
        : item.league.name;
      const leagueShort = (item.league.country || item.league.name || 'LİG')
        .slice(0, 3)
        .toUpperCase();

      if (!leaguesMap.has(leagueId)) {
        leaguesMap.set(leagueId, {
          id: leagueId,
          name: leagueName,
          country: item.league.country || '',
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
          stats = await this.fetchFixtureStats(id);
        } catch {
          // İstatistik alınamazsa varsayılanla devam et
        }
      }

      const kickoffDate = item.fixture?.date ? new Date(item.fixture.date) : null;
      const kickoff = kickoffDate
        ? kickoffDate.toLocaleTimeString('tr-TR', {
            hour: '2-digit',
            minute: '2-digit',
            timeZone: 'Europe/Istanbul',
          })
        : '';

      matches.push({
        id,
        leagueId,
        leagueName,
        leagueShort,
        status,
        minute: item.fixture?.status?.elapsed || 0,
        kickoff,
        kickoffTs: kickoffDate ? kickoffDate.getTime() : 0,
        stadium: item.fixture?.venue?.name || '',
        home: {
          name: item.teams.home.name,
          short: item.teams.home.name.slice(0, 3).toUpperCase(),
          color: '#10b981',
          score: item.goals.home ?? 0,
          players: [],
        },
        away: {
          name: item.teams.away.name,
          short: item.teams.away.name.slice(0, 3).toUpperCase(),
          color: '#3b82f6',
          score: item.goals.away ?? 0,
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

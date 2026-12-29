/**
 * Gerçek API-Football (v3.football.api-sports.io) adaptörü.
 * .env içinde FOOTBALL_API_KEY tanımlandığında canlı maçları ve istatistikleri çeker.
 */
export class ApiFootballProvider {
  constructor(apiKey) {
    this.apiKey = apiKey;
    this.baseUrl = 'https://v3.football.api-sports.io';
    this.statsCache = new Map(); // fixtureId -> { fetchedAt, stats }
  }

  async request(path) {
    const res = await fetch(`${this.baseUrl}${path}`, {
      headers: {
        'x-apisports-key': this.apiKey,
      },
    });
    if (!res.ok) {
      throw new Error(`API-Football hatası: ${res.status}`);
    }
    return res.json();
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
    // Aynı maçın istatistiklerini en fazla 2.5 dakikada bir yenile (kota koruması)
    if (cached && Date.now() - cached.fetchedAt < 150_000) {
      return cached.stats;
    }

    const data = await this.request(`/fixtures/statistics?fixture=${fixtureId}`);
    const teams = data.response || [];
    const homeStats = teams[0]?.statistics || [];
    const awayStats = teams[1]?.statistics || [];

    const parsed = {
      possession: [
        this.parseStatValue(homeStats, 'Ball Possession') || 50,
        this.parseStatValue(awayStats, 'Ball Possession') || 50,
      ],
      shots: [
        this.parseStatValue(homeStats, 'Total Shots'),
        this.parseStatValue(awayStats, 'Total Shots'),
      ],
      shotsOnTarget: [
        this.parseStatValue(homeStats, 'Shots on Goal'),
        this.parseStatValue(awayStats, 'Shots on Goal'),
      ],
      xg: [
        this.parseStatValue(homeStats, 'expected_goals'),
        this.parseStatValue(awayStats, 'expected_goals'),
      ],
      corners: [
        this.parseStatValue(homeStats, 'Corner Kicks'),
        this.parseStatValue(awayStats, 'Corner Kicks'),
      ],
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
      dangerousAttacks: [
        this.parseStatValue(homeStats, 'Attacks') || this.parseStatValue(homeStats, 'Total Shots') * 3,
        this.parseStatValue(awayStats, 'Attacks') || this.parseStatValue(awayStats, 'Total Shots') * 3,
      ],
      passAccuracy: [
        this.parseStatValue(homeStats, 'Passes %'),
        this.parseStatValue(awayStats, 'Passes %'),
      ],
    };

    this.statsCache.set(fixtureId, { fetchedAt: Date.now(), stats: parsed });
    return parsed;
  }

  async fetchLiveFixtures(limitStatsForTop = 12) {
    const data = await this.request('/fixtures?live=all');
    const rawFixtures = data.response || [];

    const results = [];
    for (let i = 0; i < rawFixtures.length; i += 1) {
      const item = rawFixtures[i];
      const id = String(item.fixture.id);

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

      if (i < limitStatsForTop) {
        try {
          stats = await this.fetchFixtureStats(id);
        } catch {
          // İstatistik alınamazsa varsayılanla devam et
        }
      }

      results.push({
        id,
        leagueId: String(item.league.id),
        leagueName: `${item.league.country ? item.league.country + ' • ' : ''}${item.league.name}`,
        status: 'LIVE',
        minute: item.fixture.status.elapsed || 0,
        kickoff: item.fixture.date ? new Date(item.fixture.date).toLocaleTimeString('tr-TR', { timeZone: 'Europe/Istanbul', hour: '2-digit', minute: '2-digit' }) : '',
        stadium: item.fixture.venue?.name || '',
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

    return results;
  }
}

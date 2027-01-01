/**
 * Anahtarsız (ücretsiz) ESPN Public Soccer Scoreboard API adaptörü.
 * Dünyadaki başlıca ligleri (Süper Lig, Avustralya A-League, Premier League, La Liga,
 * Serie A, Bundesliga, Ligue 1, Portekiz, Hollanda, Şampiyonlar Ligi vb.) paralel çeker.
 */

const ESPN_LEAGUES = [
  { code: 'tur.1', name: 'Trendyol Süper Lig', short: 'TR1', flag: '🇹🇷' },
  { code: 'tur.2', name: 'Trendyol 1. Lig', short: 'TR2', flag: '🇹🇷' },
  { code: 'aus.1', name: 'Avustralya A-League', short: 'AUS', flag: '🇦🇺' },
  { code: 'eng.1', name: 'Premier League', short: 'EPL', flag: '🏴󠁧󠁢󠁥󠁮󠁧󠁿' },
  { code: 'eng.2', name: 'İngiltere Championship', short: 'EFL', flag: '🏴󠁧󠁢󠁥󠁮󠁧󠁿' },
  { code: 'eng.3', name: 'İngiltere League One', short: 'EL1', flag: '🏴󠁧󠁢󠁥󠁮󠁧󠁿' },
  { code: 'eng.4', name: 'İngiltere League Two', short: 'EL2', flag: '🏴󠁧󠁢󠁥󠁮󠁧󠁿' },
  { code: 'esp.1', name: 'La Liga', short: 'ESP', flag: '🇪🇸' },
  { code: 'esp.2', name: 'La Liga 2', short: 'ES2', flag: '🇪🇸' },
  { code: 'ita.1', name: 'Serie A', short: 'ITA', flag: '🇮🇹' },
  { code: 'ita.2', name: 'Serie B', short: 'IT2', flag: '🇮🇹' },
  { code: 'ger.1', name: 'Bundesliga', short: 'GER', flag: '🇩🇪' },
  { code: 'ger.2', name: '2. Bundesliga', short: 'DE2', flag: '🇩🇪' },
  { code: 'fra.1', name: 'Ligue 1', short: 'FRA', flag: '🇫🇷' },
  { code: 'fra.2', name: 'Ligue 2', short: 'FR2', flag: '🇫🇷' },
  { code: 'por.1', name: 'Portekiz Primeira Liga', short: 'POR', flag: '🇵🇹' },
  { code: 'por.taca.portugal', name: 'Portekiz Kupası', short: 'POR-K', flag: '🇵🇹' },
  { code: 'ned.1', name: 'Hollanda Eredivisie', short: 'NED', flag: '🇳🇱' },
  { code: 'ned.2', name: 'Hollanda Eerste Divisie', short: 'NL2', flag: '🇳🇱' },
  { code: 'sco.1', name: 'İskoçya Premiership', short: 'SCO', flag: '🏴󠁧󠁢󠁳󠁣󠁴󠁿' },
  { code: 'wal.1', name: 'Galler Premier Ligi', short: 'WAL', flag: '🏴󠁧󠁢󠁷󠁬󠁳󠁿' },
  { code: 'irl.1', name: 'İrlanda Premier', short: 'IRL', flag: '🇮🇪' },
  { code: 'nir.1', name: 'Kuzey İrlanda Premiership', short: 'NIR', flag: '🇬🇧' },
  { code: 'bel.1', name: 'Belçika Pro League', short: 'BEL', flag: '🇧🇪' },
  { code: 'aut.1', name: 'Avusturya Bundesliga', short: 'AUT', flag: '🇦🇹' },
  { code: 'sui.1', name: 'İsviçre Süper Ligi', short: 'SUI', flag: '🇨🇭' },
  { code: 'den.1', name: 'Danimarka Superliga', short: 'DEN', flag: '🇩🇰' },
  { code: 'nor.1', name: 'Norveç Eliteserien', short: 'NOR', flag: '🇳🇴' },
  { code: 'swe.1', name: 'İsveç Allsvenskan', short: 'SWE', flag: '🇸🇪' },
  { code: 'gre.1', name: 'Yunanistan Süper Ligi', short: 'GRE', flag: '🇬🇷' },
  { code: 'isr.1', name: 'İsrail Premier Ligi', short: 'ISR', flag: '🇮🇱' },
  { code: 'rus.1', name: 'Rusya Premier Ligi', short: 'RUS', flag: '🇷🇺' },
  { code: 'arg.1', name: 'Arjantin Liga Profesional', short: 'ARG', flag: '🇦🇷' },
  { code: 'bra.1', name: 'Brezilya Serie A', short: 'BRA', flag: '🇧🇷' },
  { code: 'bra.2', name: 'Brezilya Serie B', short: 'BR2', flag: '🇧🇷' },
  { code: 'chi.1', name: 'Şili Primera División', short: 'CL1', flag: '🇨🇱' },
  { code: 'chi.2', name: 'Şili 2. Lig', short: 'CL2', flag: '🇨🇱' },
  { code: 'mex.1', name: 'Meksika Liga MX', short: 'MEX', flag: '🇲🇽' },
  { code: 'usa.1', name: 'ABD MLS', short: 'MLS', flag: '🇺🇸' },
  { code: 'ksa.1', name: 'Suudi Pro League', short: 'KSA', flag: '🇸🇦' },
  { code: 'jpn.1', name: 'Japonya J1 League', short: 'JPN', flag: '🇯🇵' },
  { code: 'chn.1', name: 'Çin Süper Ligi', short: 'CHN', flag: '🇨🇳' },
  { code: 'ind.1', name: 'Hindistan Süper Ligi', short: 'IND', flag: '🇮🇳' },
  { code: 'idn.1', name: 'Endonezya Liga 1', short: 'IDN', flag: '🇮🇩' },
  { code: 'tha.1', name: 'Tayland Ligi 1', short: 'THA', flag: '🇹🇭' },
  { code: 'afc.champions', name: 'AFC Şampiyonlar Ligi', short: 'ACL', flag: '🌏' },
  { code: 'uefa.champions', name: 'UEFA Şampiyonlar Ligi', short: 'UCL', flag: '🇪🇺' },
  { code: 'uefa.europa', name: 'UEFA Avrupa Ligi', short: 'UEL', flag: '🇪🇺' },
  { code: 'all', name: 'Diğer Ligler', short: 'DİĞ', flag: '🌍' },
];

export class EspnLiveProvider {
  getStat(stats, name, fallback = 0) {
    const found = stats?.find((s) => s.name === name);
    if (!found || found.displayValue == null) return fallback;
    const num = Number.parseFloat(String(found.displayValue).replace('%', ''));
    return Number.isFinite(num) ? num : fallback;
  }

  parseMinute(clockStr, state) {
    if (state === 'post') return 90;
    if (state === 'pre') return 0;
    const match = String(clockStr || '').match(/\d+/);
    return match ? Number.parseInt(match[0], 10) : 1;
  }

  async fetchLeagueScoreboard(leagueCfg) {
    const url = `https://site.api.espn.com/apis/site/v2/sports/soccer/${leagueCfg.code}/scoreboard?_t=${Date.now()}`;
    const res = await fetch(url, {
      headers: { 'Cache-Control': 'no-cache', Pragma: 'no-cache' },
    });
    if (!res.ok) {
      throw new Error(`ESPN ${leagueCfg.code} hatası: ${res.status}`);
    }
    const data = await res.json();
    const apiLeagueName = data.leagues?.[0]?.name || leagueCfg.name;
    return {
      leagueId: leagueCfg.code === 'all' ? 'other-world' : leagueCfg.code,
      leagueName: leagueCfg.code === 'all' ? 'Diğer Ligler' : apiLeagueName,
      leagueShort: leagueCfg.short || '',
      flag: leagueCfg.flag,
      events: data.events || [],
    };
  }

  async fetchMatches() {
    const settled = await Promise.allSettled(
      ESPN_LEAGUES.map((cfg) => this.fetchLeagueScoreboard(cfg))
    );

    const seenEventIds = new Set();
    const leaguesMap = new Map();
    const matches = [];
    const todayIstanbul = new Date().toLocaleDateString('en-CA', { timeZone: 'Europe/Istanbul' });

    for (const result of settled) {
      if (result.status !== 'fulfilled') continue;
      const { leagueId, leagueName, leagueShort, flag, events } = result.value;

      for (const ev of events) {
        const eventId = String(ev.id);
        if (seenEventIds.has(eventId)) continue;
        seenEventIds.add(eventId);

        const comp = ev.competitions?.[0];
        if (!comp) continue;

        const homeComp = comp.competitors?.find((c) => c.homeAway === 'home') || comp.competitors?.[0];
        const awayComp = comp.competitors?.find((c) => c.homeAway === 'away') || comp.competitors?.[1];
        if (!homeComp || !awayComp) continue;

        const state = comp.status?.type?.state || 'pre';
        const status = state === 'in' ? 'LIVE' : state === 'post' ? 'FINISHED' : 'UPCOMING';

        const kickoffDate = ev.date ? new Date(ev.date) : null;
        const eventDateIstanbul = kickoffDate
          ? kickoffDate.toLocaleDateString('en-CA', { timeZone: 'Europe/Istanbul' })
          : '';
        // Sadece bugünün (Türkiye saati) maçlarını veya şu an canlı oynananları göster
        if (status !== 'LIVE' && eventDateIstanbul !== todayIstanbul) {
          continue;
        }

        const minute = this.parseMinute(comp.status?.displayClock, state);

        const slug = String(ev.season?.slug || '').toLowerCase();
        const evLeagueText = String(ev.league?.slug || ev.league?.name || '').toLowerCase();
        const evTitle = String(ev.name || '').toLowerCase();

        // Hazırlık maçlarını, kadınlar liglerini ve Avustralya A-League dışındaki Avustralya liglerini hariç tut
        if (
          slug.includes('friendly') ||
          evLeagueText.includes('friendly') ||
          slug.includes('women') ||
          evLeagueText.includes('women') ||
          evTitle.includes('women') ||
          (leagueId === 'other-world' &&
            (slug === 'regular-season' ||
              slug.includes('austral') ||
              slug.includes('a-league') ||
              evLeagueText.includes('aus')))
        ) {
          continue;
        }

        let resolvedLeagueName = leagueName;
        let resolvedShort = leagueShort;
        if (leagueId === 'other-world') {
          if (slug.includes('league-one')) {
            resolvedLeagueName = 'İngiltere League One';
            resolvedShort = 'EL1';
          } else if (slug.includes('league-two')) {
            resolvedLeagueName = 'İngiltere League Two';
            resolvedShort = 'EL2';
          } else {
            resolvedShort = 'DİĞ';
          }
        }

        if (!leaguesMap.has(leagueId)) {
          leaguesMap.set(leagueId, {
            id: leagueId,
            name: leagueName,
            country: '',
            flag,
          });
        }

        const hStats = homeComp.statistics || [];
        const aStats = awayComp.statistics || [];

        const hShots = this.getStat(hStats, 'totalShots', 0);
        const aShots = this.getStat(aStats, 'totalShots', 0);
        const hOnTarget = this.getStat(hStats, 'shotsOnTarget', 0);
        const aOnTarget = this.getStat(aStats, 'shotsOnTarget', 0);
        const hCorners = this.getStat(hStats, 'wonCorners', 0);
        const aCorners = this.getStat(aStats, 'wonCorners', 0);
        const hPoss = this.getStat(hStats, 'possessionPct', 50);
        const aPoss = this.getStat(aStats, 'possessionPct', 100 - hPoss);
        const hFouls = this.getStat(hStats, 'foulsCommitted', 0);
        const aFouls = this.getStat(aStats, 'foulsCommitted', 0);
        const hYellowStat = this.getStat(hStats, 'yellowCards', 0);
        const aYellowStat = this.getStat(aStats, 'yellowCards', 0);
        const hRedStat = this.getStat(hStats, 'redCards', 0);
        const aRedStat = this.getStat(aStats, 'redCards', 0);

        const hXg = Number((hOnTarget * 0.28 + Math.max(0, hShots - hOnTarget) * 0.06).toFixed(2));
        const aXg = Number((aOnTarget * 0.28 + Math.max(0, aShots - aOnTarget) * 0.06).toFixed(2));
        const hDanger = hShots * 3 + hCorners * 2;
        const aDanger = aShots * 3 + aCorners * 2;

        const kickoff = kickoffDate
          ? kickoffDate.toLocaleTimeString('tr-TR', {
              hour: '2-digit',
              minute: '2-digit',
              timeZone: 'Europe/Istanbul',
            })
          : '';
        const kickoffTs = kickoffDate ? kickoffDate.getTime() : 0;

        const parsedEvents = (comp.details || []).slice(0, 20).map((d, idx) => {
          const isHome = d.team?.id === homeComp.team?.id;
          const typeText = String(d.type?.text || '').toLowerCase();
          const type =
            d.scoringPlay || typeText.includes('goal')
              ? 'GOAL'
              : d.redCard || typeText.includes('red')
                ? 'RED'
                : 'YELLOW';
          return {
            id: `espn-ev-${eventId}-${idx}`,
            minute: this.parseMinute(d.clock?.displayValue, 'in'),
            type,
            team: isHome ? 'home' : 'away',
            player: d.athletesInvolved?.[0]?.displayName || 'Oyuncu',
          };
        });

        const hYellowEvents = parsedEvents.filter((e) => e.team === 'home' && e.type === 'YELLOW').length;
        const aYellowEvents = parsedEvents.filter((e) => e.team === 'away' && e.type === 'YELLOW').length;
        const hRedEvents = parsedEvents.filter((e) => e.team === 'home' && e.type === 'RED').length;
        const aRedEvents = parsedEvents.filter((e) => e.team === 'away' && e.type === 'RED').length;

        matches.push({
          id: eventId,
          leagueId,
          leagueName: resolvedLeagueName,
          leagueShort: resolvedShort,
          status,
          minute,
          kickoff,
          kickoffTs,
          stadium: comp.venue?.fullName || '',
          home: {
            name: homeComp.team?.shortDisplayName || homeComp.team?.displayName || 'Ev Sahibi',
            short: homeComp.team?.abbreviation || 'EV',
            color: homeComp.team?.color ? `#${homeComp.team.color}` : '#10b981',
            score: Number.parseInt(homeComp.score || '0', 10) || 0,
            players: [],
          },
          away: {
            name: awayComp.team?.shortDisplayName || awayComp.team?.displayName || 'Deplasman',
            short: awayComp.team?.abbreviation || 'DEP',
            color: awayComp.team?.color ? `#${awayComp.team.color}` : '#3b82f6',
            score: Number.parseInt(awayComp.score || '0', 10) || 0,
            players: [],
          },
          stats: {
            possession: [hPoss || 50, aPoss || 50],
            shots: [hShots, aShots],
            shotsOnTarget: [hOnTarget, aOnTarget],
            xg: [hXg, aXg],
            corners: [hCorners, aCorners],
            fouls: [hFouls, aFouls],
            yellowCards: [Math.max(hYellowStat, hYellowEvents), Math.max(aYellowStat, aYellowEvents)],
            redCards: [Math.max(hRedStat, hRedEvents), Math.max(aRedStat, aRedEvents)],
            dangerousAttacks: [hDanger, aDanger],
            passAccuracy: [0, 0],
          },
          events: parsedEvents,
          momentum: [],
        });
      }
    }

    // Kronolojik saat sırasına göre sırala (aynı saatte canlı olanlar üstte)
    matches.sort((a, b) => (a.kickoffTs || 0) - (b.kickoffTs || 0));

    return {
      leagues: Array.from(leaguesMap.values()),
      matches,
    };
  }
}

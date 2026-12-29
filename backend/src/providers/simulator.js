import { createInitialMatches, INITIAL_STANDINGS, LEAGUES } from '../data/seed.js';
import { GoalSignalEngine } from '../signals/goalSignal.js';

function clamp(val, min, max) {
  return Math.max(min, Math.min(max, val));
}

function pickRandom(arr) {
  return arr[Math.floor(Math.random() * arr.length)];
}

export class MatchSimulator {
  constructor() {
    this.signalEngine = new GoalSignalEngine();
    this.listeners = new Set();
    this.reset();
  }

  reset() {
    this.matches = createInitialMatches();
    this.standings = structuredClone(INITIAL_STANDINGS);
    this.tickCount = 0;
    this.signalEngine.reset();
    for (const match of this.matches) {
      match.goalSignal = this.signalEngine.evaluate(match, true);
    }
  }

  subscribe(listener) {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  emit() {
    const payload = {
      type: 'UPDATE',
      timestamp: new Date().toISOString(),
      matches: this.getMatches(),
    };
    for (const listener of this.listeners) {
      listener(payload);
    }
  }

  start(intervalMs = 2500) {
    if (this.timer) return;
    this.timer = setInterval(() => {
      this.tick();
    }, intervalMs);
  }

  stop() {
    if (this.timer) {
      clearInterval(this.timer);
      this.timer = null;
    }
  }

  tick() {
    this.tickCount += 1;

    for (const match of this.matches) {
      if (match.status === 'UPCOMING' && this.tickCount === 8) {
        match.status = 'LIVE';
        match.minute = 1;
        match.stats.passAccuracy = [85, 86];
        match.momentum.push(5);
        match.goalSignal = this.signalEngine.evaluate(match, true);
        continue;
      }

      if (match.status !== 'LIVE') {
        match.goalSignal = this.signalEngine.evaluate(match);
        continue;
      }

      match.minute += 1;

      if (match.minute >= 90) {
        match.minute = 90;
        match.status = 'FINISHED';
        match.goalSignal = this.signalEngine.evaluate(match, true);
        continue;
      }

      const sideIdx = Math.random() < 0.52 ? 0 : 1;
      const sideKey = sideIdx === 0 ? 'home' : 'away';
      const oppIdx = sideIdx === 0 ? 1 : 0;

      // Topla oynama yüzdesini hafifçe güncelle
      const shift = Math.random() < 0.5 ? 1 : -1;
      const homePoss = clamp(match.stats.possession[0] + shift, 30, 70);
      match.stats.possession = [homePoss, 100 - homePoss];

      // Tehlikeli atak (tempo dalgalanmalı)
      const highTempoBurst = match.minute % 7 < 3 ? 0.82 : 0.5;
      if (Math.random() < highTempoBurst) {
        match.stats.dangerousAttacks[sideIdx] += highTempoBurst > 0.7 ? 2 : 1;
      }

      // Momentum değeri (her 3 dakikada bir ekle)
      if (match.minute % 3 === 0) {
        const swing = Math.round((Math.random() * 50 - 25) + (sideIdx === 0 ? 8 : -8));
        match.momentum.push(clamp(swing, -35, 35));
        if (match.momentum.length > 24) match.momentum.shift();
      }

      // Şut ve xG simülasyonu
      if (Math.random() < (highTempoBurst > 0.7 ? 0.36 : 0.22)) {
        match.stats.shots[sideIdx] += 1;
        const xgDelta = Number((0.05 + Math.random() * 0.28).toFixed(2));
        match.stats.xg[sideIdx] = Number((match.stats.xg[sideIdx] + xgDelta).toFixed(2));

        if (Math.random() < 0.45) {
          match.stats.shotsOnTarget[sideIdx] += 1;

          // Gol olasılığı
          if (Math.random() < 0.22) {
            match[sideKey].score += 1;
            const scorer = pickRandom(match[sideKey].players);
            const others = match[sideKey].players.filter((p) => p !== scorer);
            const assist = others.length ? pickRandom(others) : undefined;
            match.events.push({
              id: `e-${match.id}-${match.minute}-${Date.now()}`,
              minute: match.minute,
              type: 'GOAL',
              team: sideKey,
              player: scorer,
              assist,
            });
          }
        }
      }

      // Korner
      if (Math.random() < (highTempoBurst > 0.7 ? 0.22 : 0.11)) {
        match.stats.corners[sideIdx] += 1;
      }

      // Faul ve kart
      if (Math.random() < 0.18) {
        match.stats.fouls[oppIdx] += 1;
        if (Math.random() < 0.18) {
          const cardSideKey = oppIdx === 0 ? 'home' : 'away';
          const isRed = Math.random() < 0.12;
          if (isRed) {
            match.stats.redCards[oppIdx] += 1;
          } else {
            match.stats.yellowCards[oppIdx] += 1;
          }
          match.events.push({
            id: `e-${match.id}-${match.minute}-${Date.now()}`,
            minute: match.minute,
            type: isRed ? 'RED' : 'YELLOW',
            team: cardSideKey,
            player: pickRandom(match[cardSideKey].players),
          });
        }
      }

      // 3 dakikada bir Gol Sinyali değerlendirmesi
      match.goalSignal = this.signalEngine.evaluate(match);
    }

    const anyLive = this.matches.some((m) => m.status === 'LIVE' || m.status === 'UPCOMING');
    if (!anyLive) {
      this.reset();
    }

    this.emit();
  }

  getLeagues() {
    return LEAGUES;
  }

  getMatches({ leagueId, status } = {}) {
    return this.matches.filter((m) => {
      if (leagueId && leagueId !== 'all' && m.leagueId !== leagueId) return false;
      if (status && status !== 'all' && m.status !== status) return false;
      return true;
    });
  }

  getMatchById(id) {
    return this.matches.find((m) => m.id === id) || null;
  }

  getStandings(leagueId) {
    if (leagueId && this.standings[leagueId]) {
      return this.standings[leagueId];
    }
    return this.standings;
  }
}

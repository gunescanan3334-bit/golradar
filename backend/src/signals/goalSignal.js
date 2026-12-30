/**
 * 5 dakikalık periyotlarla maçın gerçek şut, isabetli şut, korner ve xG ivmesini ölçüp
 * "Gol Sinyali" (HIGH / MEDIUM / NONE) üreten motor.
 * - İlk görüldüğünde hemen sinyal yakmaz; gerçek 5 dakikalık artışı bekler.
 * - Çift sayımı önlemek için Tehlikeli Atak yerine doğrudan şut, isabetli şut, korner ve xG kullanır.
 * - Gol atıldığında aktif sinyali anında kaldırır ve 5 dakikalık pencereyi sıfırlar.
 */
export class GoalSignalEngine {
  constructor() {
    // matchId -> { lastSnapshot, lastTotalGoals, lastEvaluatedMinute, lastEvaluatedAt, currentSignal }
    this.state = new Map();
  }

  reset() {
    this.state.clear();
  }

  evaluate(match, force = false) {
    if (match.status !== 'LIVE') {
      this.state.delete(match.id);
      return {
        level: 'NONE',
        label: '',
        score: 0,
        reason: '',
        updatedMinute: match.minute || 0,
      };
    }

    const prev = this.state.get(match.id);
    const totalGoals = (match.home?.score || 0) + (match.away?.score || 0);
    const totalShots = (match.stats.shots[0] || 0) + (match.stats.shots[1] || 0);
    const totalOnTarget = (match.stats.shotsOnTarget[0] || 0) + (match.stats.shotsOnTarget[1] || 0);
    const totalCorners = (match.stats.corners[0] || 0) + (match.stats.corners[1] || 0);
    const totalXg = (match.stats.xg[0] || 0) + (match.stats.xg[1] || 0);
    const now = Date.now();

    const snapshot = { totalShots, totalOnTarget, totalCorners, totalXg };

    // İlk kez görülüyorsa hemen sinyal yakma; gerçek 5 dakikalık artışı ölçmek için referans al
    if (!prev) {
      const initialSignal = {
        level: 'NONE',
        label: '',
        score: 0,
        reason: '5 dk veri toplanıyor',
        updatedMinute: match.minute,
      };
      this.state.set(match.id, {
        lastSnapshot: snapshot,
        lastTotalGoals: totalGoals,
        lastEvaluatedMinute: match.minute,
        lastEvaluatedAt: now,
        currentSignal: initialSignal,
      });
      return initialSignal;
    }

    // Gol olduysa sinyali anında kaldır ve yeni 5 dakikalık pencere başlat
    if (totalGoals > prev.lastTotalGoals) {
      const clearedSignal = {
        level: 'NONE',
        label: '',
        score: 0,
        reason: 'Gol atıldı — sinyal sıfırlandı',
        updatedMinute: match.minute,
      };
      this.state.set(match.id, {
        lastSnapshot: snapshot,
        lastTotalGoals: totalGoals,
        lastEvaluatedMinute: match.minute,
        lastEvaluatedAt: now,
        currentSignal: clearedSignal,
      });
      return clearedSignal;
    }

    // 5 maç dakikası veya 5 gerçek dakika dolmadıysa mevcut sinyali koru
    const elapsedMinutes = match.minute - prev.lastEvaluatedMinute;
    const elapsedRealMs = now - prev.lastEvaluatedAt;
    if (!force && elapsedMinutes < 5 && elapsedRealMs < 300_000) {
      return prev.currentSignal;
    }

    // Son 5 dakikadaki gerçek istatistik artışı (çift sayım yok)
    const dShots = Math.max(0, totalShots - prev.lastSnapshot.totalShots);
    const dOnTarget = Math.max(0, totalOnTarget - prev.lastSnapshot.totalOnTarget);
    const dCorners = Math.max(0, totalCorners - prev.lastSnapshot.totalCorners);
    const dXg = Math.max(0, Number((totalXg - prev.lastSnapshot.totalXg).toFixed(2)));
    const offTargetShots = Math.max(0, dShots - dOnTarget);

    const rawScore =
      dOnTarget * 24 +
      offTargetShots * 10 +
      dCorners * 12 +
      dXg * 35;

    const score = Math.min(100, Math.round(rawScore));
    const signal = this.buildSignal(score, {
      dShots,
      dOnTarget,
      dCorners,
      dXg,
      minute: match.minute,
    });

    this.state.set(match.id, {
      lastSnapshot: snapshot,
      lastTotalGoals: totalGoals,
      lastEvaluatedMinute: match.minute,
      lastEvaluatedAt: now,
      currentSignal: signal,
    });

    return signal;
  }

  buildSignal(score, { dShots, dOnTarget, dCorners, dXg, minute }) {
    const parts = [];
    if (dShots > 0) parts.push(`+${dShots} Şut (${dOnTarget} İsab.)`);
    if (dCorners > 0) parts.push(`+${dCorners} Korner`);
    if (dXg >= 0.15) parts.push(`+${dXg.toFixed(2)} xG`);

    const reason = parts.length ? `Son 5 dk: ${parts.join(', ')}` : 'Tempo düşük';

    // HIGH (GOL SİNYALİ): En az 1 isabetli şut ŞARTI (korner şart değil, destekleyici)
    const meetsHigh =
      dOnTarget >= 1 &&
      ((dOnTarget >= 2 && dShots >= 3) ||
        dShots >= 4 ||
        (dShots >= 3 && dCorners >= 2) ||
        (dXg >= 0.55 && dShots >= 2));

    if (meetsHigh) {
      return {
        level: 'HIGH',
        label: 'GOL SİNYALİ — Gol İhtimali Yüksek',
        score,
        reason,
        updatedMinute: minute,
      };
    }

    // MEDIUM (Baskı Artıyor): Korner şartı olmadan 2+ şut (1+ isabetli) veya korner desteği
    const meetsMedium =
      (dOnTarget >= 1 && (dShots >= 2 || dCorners >= 1)) ||
      (dShots >= 2 && dCorners >= 2);

    if (meetsMedium) {
      return {
        level: 'MEDIUM',
        label: 'Baskı Artıyor',
        score,
        reason,
        updatedMinute: minute,
      };
    }

    return {
      level: 'NONE',
      label: '',
      score,
      reason,
      updatedMinute: minute,
    };
  }
}

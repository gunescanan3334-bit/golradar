/**
 * 3 dakikalık periyotlarla maçın hızını ve istatistik ivmesini ölçüp
 * "Gol Sinyali" (HIGH / MEDIUM / NONE) üreten motor.
 * - Gol atıldığında aktif sinyali anında kaldırır ve 3 dakikalık pencereyi sıfırlar.
 * - Her 3 dakikada bir son 3 dakikanın istatistik artışına göre sinyali günceller veya kaldırır.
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
    const totalDangerous = (match.stats.dangerousAttacks[0] || 0) + (match.stats.dangerousAttacks[1] || 0);
    const totalXg = (match.stats.xg[0] || 0) + (match.stats.xg[1] || 0);
    const now = Date.now();

    const snapshot = { totalShots, totalOnTarget, totalCorners, totalDangerous, totalXg };

    // İlk kez görülüyorsa başlangıç anlık görüntüsünü kaydet
    if (!prev) {
      const minuteFactor = Math.max(1, match.minute || 1);
      const pacePerMin = (totalDangerous + totalShots * 2) / minuteFactor;
      const initialScore = Math.min(100, Math.round(pacePerMin * 36 + totalOnTarget * 2));
      const signal = this.buildSignal(initialScore, {
        dDangerous: Math.round(totalDangerous * 0.12),
        dShots: Math.min(3, Math.round(totalShots * 0.15)),
        dCorners: Math.min(2, Math.round(totalCorners * 0.15)),
        dXg: Number((totalXg * 0.15).toFixed(2)),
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

    // Gol olduysa sinyali anında kaldır ve yeni 3 dakikalık pencere başlat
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

    // 3 maç dakikası veya 3 gerçek dakika dolmadıysa mevcut sinyali koru
    const elapsedMinutes = match.minute - prev.lastEvaluatedMinute;
    const elapsedRealMs = now - prev.lastEvaluatedAt;
    if (!force && elapsedMinutes < 3 && elapsedRealMs < 180_000) {
      return prev.currentSignal;
    }

    // Son 3 dakikadaki istatistik artışı
    const dDangerous = Math.max(0, totalDangerous - prev.lastSnapshot.totalDangerous);
    const dShots = Math.max(0, totalShots - prev.lastSnapshot.totalShots);
    const dOnTarget = Math.max(0, totalOnTarget - prev.lastSnapshot.totalOnTarget);
    const dCorners = Math.max(0, totalCorners - prev.lastSnapshot.totalCorners);
    const dXg = Math.max(0, Number((totalXg - prev.lastSnapshot.totalXg).toFixed(2)));

    const rawScore =
      dDangerous * 10 +
      dShots * 16 +
      dOnTarget * 18 +
      dCorners * 12 +
      dXg * 55;

    const score = Math.min(100, Math.round(rawScore));
    const signal = this.buildSignal(score, {
      dDangerous,
      dShots,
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

  buildSignal(score, { dDangerous, dShots, dCorners, dXg, minute }) {
    const parts = [];
    if (dDangerous > 0) parts.push(`+${dDangerous} Tehlikeli Atak`);
    if (dShots > 0) parts.push(`+${dShots} Şut`);
    if (dCorners > 0) parts.push(`+${dCorners} Korner`);
    if (dXg >= 0.15) parts.push(`+${dXg.toFixed(2)} xG`);

    const reason = parts.length ? `Son 3 dk: ${parts.join(', ')}` : 'Tempo düşük';

    if (score >= 58) {
      return {
        level: 'HIGH',
        label: 'GOL SİNYALİ — Gol İhtimali Yüksek',
        score,
        reason,
        updatedMinute: minute,
      };
    }

    if (score >= 34) {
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

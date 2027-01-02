import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DATA_DIR = path.resolve(__dirname, '../../data');
const HISTORY_FILE = path.join(DATA_DIR, 'signal_history.json');

/**
 * Gerçek maçlarda üretilen HIGH ("GOL SİNYALİ") kayıtlarını tutar.
 * - Sinyal geldikten sonra maç bitene kadar gol olursa: HIT (✅ GOL OLDU)
 * - Maç bittiğinde gol olmadıysa: MISS (❌ GOL OLMADI)
 */
export class SignalLogger {
  constructor() {
    this.records = [];
    this.load();
  }

  load() {
    try {
      if (fs.existsSync(HISTORY_FILE)) {
        const raw = fs.readFileSync(HISTORY_FILE, 'utf8');
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) {
          this.records = parsed;
        }
      }
    } catch {
      this.records = [];
    }
  }

  save() {
    try {
      fs.mkdirSync(DATA_DIR, { recursive: true });
      fs.writeFileSync(HISTORY_FILE, JSON.stringify(this.records, null, 2), 'utf8');
    } catch {
      // Yazma hatası olursa bellekte tutmaya devam et
    }
  }

  clear() {
    this.records = [];
    this.save();
  }

  async sendNtfy(title, body) {
    const topic = (process.env.NTFY_TOPIC || '').trim();
    const token = (process.env.NTFY_TOKEN || '').trim();
    if (!topic) return { sent: false, reason: 'NTFY_TOPIC tanimli degil' };
    try {
      const safeTitle = String(title || 'GOL SINYALI').replace(/[^\x20-\x7E]/g, '');
      const headers = {
        Title: safeTitle || 'GOL SINYALI',
        Priority: 'high',
        Tags: 'soccer,fire',
      };
      if (token) {
        headers.Authorization = `Bearer ${token}`;
      }
      const res = await fetch(`https://ntfy.sh/${encodeURIComponent(topic)}`, {
        method: 'POST',
        headers,
        body: String(body || ''),
      });
      return { sent: res.ok, status: res.status, auth: Boolean(token) };
    } catch (err) {
      console.warn('ntfy bildirim hatası:', err.message);
      return { sent: false, reason: err.message, auth: Boolean(token) };
    }
  }

  trackMatches(matches) {
    let changed = false;
    const now = new Date();
    const dateTR = now.toLocaleDateString('tr-TR', { timeZone: 'Europe/Istanbul' });
    const timeTR = now.toLocaleTimeString('tr-TR', {
      hour: '2-digit',
      minute: '2-digit',
      timeZone: 'Europe/Istanbul',
    });

    for (const m of matches) {
      const totalGoals = (m.home?.score || 0) + (m.away?.score || 0);
      const currentScore = `${m.home?.score ?? 0}-${m.away?.score ?? 0}`;

      // 1. Bu maç için bekleyen (PENDING) sinyal kayıtlarını güncelle
      for (const rec of this.records) {
        if (rec.matchId !== m.id || rec.status !== 'PENDING') continue;

        if (rec.finalScore !== currentScore) {
          rec.finalScore = currentScore;
          changed = true;
        }

        if (totalGoals > rec.goalsAtSignal) {
          rec.status = 'HIT';
          rec.goalMinute = m.minute || rec.signalMinute;
          rec.minutesAfterSignal = Math.max(0, (m.minute || 0) - rec.signalMinute);
          rec.resolvedAt = now.toISOString();
          changed = true;
        } else if (m.status === 'FINISHED') {
          rec.status = 'MISS';
          rec.resolvedAt = now.toISOString();
          changed = true;
        }
      }

      // 2. Yeni HIGH Gol Sinyali geldiyse ve bu skor için açık kayıt yoksa kaydet
      if (m.status === 'LIVE' && m.goalSignal?.level === 'HIGH') {
        const alreadyOpen = this.records.some(
          (r) => r.matchId === m.id && r.status === 'PENDING' && r.goalsAtSignal === totalGoals
        );
        if (!alreadyOpen) {
          const newRec = {
            id: `${m.id}-${m.minute}-${Date.now()}`,
            matchId: m.id,
            date: dateTR,
            time: timeTR,
            league: m.leagueShort || m.leagueName || '',
            leagueName: m.leagueName || '',
            matchName: `${m.home?.name || ''} - ${m.away?.name || ''}`,
            signalMinute: m.minute || 0,
            scoreAtSignal: currentScore,
            goalsAtSignal: totalGoals,
            reason: m.goalSignal.reason || '',
            status: 'PENDING',
            goalMinute: null,
            minutesAfterSignal: null,
            finalScore: currentScore,
            createdAt: now.toISOString(),
            resolvedAt: null,
          };
          this.records.unshift(newRec);
          // Telefonuna anlık ntfy bildirimi gönder
          this.sendNtfy(
            `GOL SINYALI - ${newRec.league}`,
            `🔥 ${newRec.matchName} (${newRec.signalMinute}') | Skor: ${newRec.scoreAtSignal}\n${newRec.reason}`
          );
          // En fazla son 1000 kaydı tut
          if (this.records.length > 1000) this.records.length = 1000;
          changed = true;
        }
      }
    }

    if (changed) {
      this.save();
    }
  }

  getSummary() {
    const total = this.records.length;
    const hits = this.records.filter((r) => r.status === 'HIT').length;
    const misses = this.records.filter((r) => r.status === 'MISS').length;
    const pending = this.records.filter((r) => r.status === 'PENDING').length;
    const decided = hits + misses;
    const hitRate = decided > 0 ? Number(((hits / decided) * 100).toFixed(1)) : 0;
    return { total, hits, misses, pending, hitRate };
  }

  getRecords() {
    return this.records;
  }

  toCsv() {
    const headers = [
      'Tarih',
      'Saat',
      'Lig',
      'Mac',
      'Sinyal Dk',
      'Sinyal Skoru',
      'Sebep',
      'Sonuc',
      'Gol Dk',
      'Kac Dk Sonra',
      'Final Skoru',
    ];
    const esc = (v) => `"${String(v ?? '').replaceAll('"', '""')}"`;
    const statusLabel = (s) => (s === 'HIT' ? 'GOL OLDU' : s === 'MISS' ? 'GOL OLMADI' : 'BEKLIYOR');
    const lines = [
      headers.map(esc).join(';'),
      ...this.records.map((r) =>
        [
          r.date,
          r.time,
          r.league,
          r.matchName,
          `${r.signalMinute}'`,
          r.scoreAtSignal,
          r.reason,
          statusLabel(r.status),
          r.goalMinute != null ? `${r.goalMinute}'` : '',
          r.minutesAfterSignal != null ? `+${r.minutesAfterSignal} dk` : '',
          r.finalScore,
        ]
          .map(esc)
          .join(';')
      ),
    ];
    // Excel'in Türkçe karakterleri düzgün açması için UTF-8 BOM ekle
    return `\uFEFF${lines.join('\n')}`;
  }
}

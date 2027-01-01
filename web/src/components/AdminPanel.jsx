import React, { useEffect, useMemo, useState } from 'react';
import { Download, Lock, RefreshCw, Trash2 } from 'lucide-react';

const API_BASE = import.meta.env.VITE_API_URL || '';

export function AdminPanel({ onExit }) {
  const [adminKey, setAdminKey] = useState(() => sessionStorage.getItem('golradar_admin_key') || '');
  const [inputKey, setInputKey] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [summary, setSummary] = useState({ total: 0, hits: 0, misses: 0, pending: 0, hitRate: 0 });
  const [records, setRecords] = useState([]);
  const [filter, setFilter] = useState('ALL'); // ALL | HIT | MISS | PENDING

  const fetchSignals = async (keyToUse) => {
    const k = keyToUse || adminKey;
    if (!k) return;
    setLoading(true);
    setError('');
    try {
      const res = await fetch(`${API_BASE}/api/admin/signals`, {
        headers: { 'x-admin-key': k },
      });
      if (res.status === 401) {
        sessionStorage.removeItem('golradar_admin_key');
        setAdminKey('');
        setError('Şifre hatalı. Tekrar deneyin.');
        return;
      }
      const d = await res.json();
      if (d.ok) {
        sessionStorage.setItem('golradar_admin_key', k);
        setAdminKey(k);
        setSummary(d.summary || { total: 0, hits: 0, misses: 0, pending: 0, hitRate: 0 });
        setRecords(d.records || []);
      }
    } catch {
      setError('Sunucuya bağlanılamadı.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (adminKey) {
      fetchSignals(adminKey);
    }
  }, []);

  const handleLogin = (e) => {
    e.preventDefault();
    fetchSignals(inputKey.trim());
  };

  const handleClear = async () => {
    if (!window.confirm('Tüm sinyal geçmişi silinsin mi?')) return;
    await fetch(`${API_BASE}/api/admin/signals`, {
      method: 'DELETE',
      headers: { 'x-admin-key': adminKey },
    });
    fetchSignals(adminKey);
  };

  const handleDownloadCsv = () => {
    const url = `${API_BASE}/api/admin/signals.csv?key=${encodeURIComponent(adminKey)}`;
    window.open(url, '_blank');
  };

  const handleTestNotify = async () => {
    try {
      const res = await fetch(`${API_BASE}/api/admin/test-notify`, {
        method: 'POST',
        headers: { 'x-admin-key': adminKey },
      });
      const d = await res.json();
      if (d.ok) {
        window.alert('Test bildirimi telefonuna gönderildi!');
      } else {
        window.alert(`Bildirim gönderilemedi: ${d.reason || d.status || 'Hata'}`);
      }
    } catch {
      window.alert('Sunucuya bağlanılamadı.');
    }
  };

  const filteredRecords = useMemo(() => {
    if (filter === 'ALL') return records;
    return records.filter((r) => r.status === filter);
  }, [records, filter]);

  if (!adminKey) {
    return (
      <div style={{ maxWidth: 400, margin: '60px auto', padding: 24, background: 'var(--surface)', borderRadius: 12, border: '1px solid var(--border)' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 14, fontWeight: 800, fontSize: '1.05rem' }}>
          <Lock size={18} color="#34d399" /> Özel Gol Sinyali Raporu
        </div>
        <form onSubmit={handleLogin} style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          <input
            type="password"
            placeholder="Yönetici Şifresi (ADMIN_KEY)"
            value={inputKey}
            onChange={(e) => setInputKey(e.target.value)}
            style={{
              padding: '10px 12px',
              borderRadius: 8,
              border: '1px solid var(--border)',
              background: '#0b0f17',
              color: '#f1f5f9',
              fontSize: '0.9rem',
            }}
          />
          {error && <div style={{ color: '#fca5a5', fontSize: '0.8rem' }}>{error}</div>}
          <div style={{ display: 'flex', gap: 8 }}>
            <button type="submit" className="chip active" style={{ flex: 1, padding: '9px 12px' }} disabled={loading}>
              {loading ? 'Kontrol ediliyor...' : 'Giriş Yap'}
            </button>
            <button type="button" className="btn-ghost" onClick={onExit}>
              Siteye Dön
            </button>
          </div>
        </form>
      </div>
    );
  }

  return (
    <div style={{ maxWidth: 1320, margin: '0 auto', padding: 14 }}>
      <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 10, marginBottom: 14 }}>
        <div style={{ fontWeight: 800, fontSize: '1.05rem', display: 'flex', alignItems: 'center', gap: 8 }}>
          <Lock size={16} color="#34d399" /> Özel Gol Sinyali Performans Raporu
        </div>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <button type="button" className="btn-ghost" onClick={handleTestNotify}>
            🔔 Test Bildirimi
          </button>
          <button type="button" className="btn-ghost" onClick={() => fetchSignals(adminKey)}>
            <RefreshCw size={14} /> Yenile
          </button>
          <button type="button" className="chip active" onClick={handleDownloadCsv}>
            <Download size={13} style={{ verticalAlign: 'middle', marginRight: 4 }} />
            Excel (CSV) İndir
          </button>
          <button type="button" className="btn-ghost" onClick={handleClear}>
            <Trash2 size={14} /> Temizle
          </button>
          <button type="button" className="btn-ghost" onClick={onExit}>
            Siteye Dön
          </button>
        </div>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))', gap: 10, marginBottom: 14 }}>
        <div style={{ background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 10, padding: 14 }}>
          <div style={{ color: 'var(--muted)', fontSize: '0.75rem' }}>Toplam Sinyal</div>
          <div style={{ fontSize: '1.5rem', fontWeight: 800 }}>{summary.total}</div>
        </div>
        <div style={{ background: 'var(--surface)', border: '1px solid rgba(16,185,129,0.4)', borderRadius: 10, padding: 14 }}>
          <div style={{ color: '#34d399', fontSize: '0.75rem' }}>✅ Gol Oldu</div>
          <div style={{ fontSize: '1.5rem', fontWeight: 800, color: '#34d399' }}>{summary.hits}</div>
        </div>
        <div style={{ background: 'var(--surface)', border: '1px solid rgba(239,68,68,0.4)', borderRadius: 10, padding: 14 }}>
          <div style={{ color: '#fca5a5', fontSize: '0.75rem' }}>❌ Gol Olmadı</div>
          <div style={{ fontSize: '1.5rem', fontWeight: 800, color: '#fca5a5' }}>{summary.misses}</div>
        </div>
        <div style={{ background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 10, padding: 14 }}>
          <div style={{ color: 'var(--muted)', fontSize: '0.75rem' }}>Başarı Oranı (Bitenler)</div>
          <div style={{ fontSize: '1.5rem', fontWeight: 800, color: '#fbbf24' }}>%{summary.hitRate}</div>
        </div>
      </div>

      <div className="chip-row" style={{ marginBottom: 10 }}>
        {[
          { id: 'ALL', label: `Tümü (${records.length})` },
          { id: 'HIT', label: `✅ Gol Oldu (${summary.hits})` },
          { id: 'MISS', label: `❌ Gol Olmadı (${summary.misses})` },
          { id: 'PENDING', label: `⏳ Devam Eden (${summary.pending})` },
        ].map((f) => (
          <button
            key={f.id}
            type="button"
            className={`chip ${filter === f.id ? 'active' : ''}`}
            onClick={() => setFilter(f.id)}
          >
            {f.label}
          </button>
        ))}
      </div>

      <div className="radar-table-wrap">
        <table className="radar-table">
          <thead>
            <tr>
              <th>Tarih</th>
              <th>Lig</th>
              <th className="left">Maç</th>
              <th>Sinyal Dk</th>
              <th>Sinyal Skoru</th>
              <th className="left">Sebep</th>
              <th>Sonuç</th>
              <th>Gol Dk</th>
              <th>Final</th>
            </tr>
          </thead>
          <tbody>
            {filteredRecords.length === 0 ? (
              <tr>
                <td colSpan={9} style={{ padding: 20, color: 'var(--muted)' }}>
                  Henüz kaydedilmiş gol sinyali bulunmuyor. Canlı maçlarda HIGH sinyal oluştuğunda otomatik kaydedilecektir.
                </td>
              </tr>
            ) : (
              filteredRecords.map((r) => (
                <tr key={r.id}>
                  <td>{r.date} {r.time}</td>
                  <td><span className="league-abbr">{r.league}</span></td>
                  <td className="left"><strong>{r.matchName}</strong></td>
                  <td>{r.signalMinute}'</td>
                  <td>{r.scoreAtSignal}</td>
                  <td className="left" style={{ color: 'var(--muted)' }}>{r.reason}</td>
                  <td>
                    {r.status === 'HIT' ? (
                      <span style={{ color: '#34d399', fontWeight: 800 }}>✅ GOL OLDU</span>
                    ) : r.status === 'MISS' ? (
                      <span style={{ color: '#fca5a5', fontWeight: 800 }}>❌ GOL OLMADI</span>
                    ) : (
                      <span style={{ color: '#fbbf24', fontWeight: 700 }}>⏳ Bekliyor</span>
                    )}
                  </td>
                  <td>
                    {r.goalMinute != null ? `${r.goalMinute}' (+${r.minutesAfterSignal} dk)` : '—'}
                  </td>
                  <td><strong>{r.finalScore}</strong></td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}

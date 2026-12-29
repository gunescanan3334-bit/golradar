import React from 'react';
import { Activity, Clock, MapPin } from 'lucide-react';

function StatBar({ label, homeVal, awayVal, isPercent = false, decimals = 0 }) {
  const h = Number(homeVal) || 0;
  const a = Number(awayVal) || 0;
  const total = h + a || 1;
  const hWidth = (h / total) * 100;
  const aWidth = (a / total) * 100;

  const format = (v) => (decimals > 0 ? v.toFixed(decimals) : v) + (isPercent ? '%' : '');

  return (
    <div className="stat-row">
      <div className="stat-labels">
        <strong>{format(h)}</strong>
        <span style={{ color: 'var(--muted)' }}>{label}</span>
        <strong>{format(a)}</strong>
      </div>
      <div className="stat-bar-track">
        <div className="stat-bar-home" style={{ width: `${hWidth}%` }} />
        <div className="stat-bar-away" style={{ width: `${aWidth}%` }} />
      </div>
    </div>
  );
}

export function MatchDetail({ match }) {
  if (!match) {
    return (
      <div className="detail-panel" style={{ textAlign: 'center', color: 'var(--muted)' }}>
        Detayları görmek için soldan bir maç seçin.
      </div>
    );
  }

  const statRows = [
    { label: 'Topla Oynama', pair: match.stats.possession, isPercent: true },
    { label: 'Gol Beklentisi (xG)', pair: match.stats.xg, decimals: 2 },
    { label: 'Toplam Şut', pair: match.stats.shots },
    { label: 'İsabetli Şut', pair: match.stats.shotsOnTarget },
    { label: 'Tehlikeli Atak', pair: match.stats.dangerousAttacks },
    { label: 'Korner', pair: match.stats.corners },
    { label: 'Sarı Kart', pair: match.stats.yellowCards || [0, 0] },
    { label: 'Kırmızı Kart', pair: match.stats.redCards || [0, 0] },
    { label: 'Pas İsabeti', pair: match.stats.passAccuracy, isPercent: true },
    { label: 'Faul', pair: match.stats.fouls },
  ];

  return (
    <div className="detail-panel">
      <div className="scoreboard">
        <div className="sb-team">
          <div className="sb-badge" style={{ background: match.home.color }}>
            {match.home.short}
          </div>
          <strong>
            {match.home.name}{' '}
            {(match.stats.redCards?.[0] || 0) > 0 && (
              <span className="red-card-pill">🟥 {match.stats.redCards[0]}</span>
            )}
          </strong>
        </div>

        <div>
          <div className="sb-score">
            {match.status === 'UPCOMING'
              ? `${match.kickoff}`
              : `${match.home.score} - ${match.away.score}`}
          </div>
          <div className="sb-meta">
            {match.status === 'LIVE' && (
              <span className="status-badge status-LIVE">{match.minute}' CANLI</span>
            )}
            {match.status === 'FINISHED' && (
              <span className="status-badge status-FINISHED">Maç Sonucu</span>
            )}
            {match.status === 'UPCOMING' && (
              <span className="status-badge status-UPCOMING">Başlamadı</span>
            )}
          </div>
          <div className="sb-meta" style={{ marginTop: 8 }}>
            <MapPin size={12} style={{ verticalAlign: 'middle', marginRight: 4 }} />
            {match.stadium}
          </div>
        </div>

        <div className="sb-team">
          <div className="sb-badge" style={{ background: match.away.color }}>
            {match.away.short}
          </div>
          <strong>
            {match.away.name}{' '}
            {(match.stats.redCards?.[1] || 0) > 0 && (
              <span className="red-card-pill">🟥 {match.stats.redCards[1]}</span>
            )}
          </strong>
        </div>
      </div>

      <div className="section-title">
        <Activity size={14} style={{ verticalAlign: 'middle', marginRight: 6 }} />
        Canlı Maç İstatistikleri
      </div>
      {statRows.map((row) => (
        <StatBar
          key={row.label}
          label={row.label}
          homeVal={row.pair[0]}
          awayVal={row.pair[1]}
          isPercent={row.isPercent}
          decimals={row.decimals}
        />
      ))}

      {match.momentum.length > 0 && (
        <>
          <div className="section-title">Maç Momentumu ({match.home.short} ↑ / {match.away.short} ↓)</div>
          <div className="momentum-chart">
            {match.momentum.map((val, idx) => {
              const heightPct = Math.min(100, Math.abs(val) * 2.5);
              return (
                <div key={idx} className="momentum-col" title={`Momentum: ${val}`}>
                  {val >= 0 ? (
                    <div className="momentum-bar-up" style={{ height: `${heightPct}%` }} />
                  ) : (
                    <div className="momentum-bar-down" style={{ height: `${heightPct}%` }} />
                  )}
                </div>
              );
            })}
          </div>
        </>
      )}

      <div className="section-title">
        <Clock size={14} style={{ verticalAlign: 'middle', marginRight: 6 }} />
        Önemli Anlar
      </div>
      {match.events.length === 0 ? (
        <div style={{ color: 'var(--muted)', fontSize: '0.84rem' }}>Henüz kaydedilmiş olay yok.</div>
      ) : (
        <div className="events-list">
          {[...match.events].reverse().map((ev) => (
            <div key={ev.id} className="event-item">
              <span>
                <strong>{ev.minute}'</strong>{' '}
                {ev.type === 'GOAL' ? '⚽ GOL' : ev.type === 'YELLOW' ? '🟨 Sarı Kart' : '🟥 Kırmızı Kart'}
                {' — '}
                {ev.player}
                {ev.assist ? ` (Asist: ${ev.assist})` : ''}
              </span>
              <span style={{ color: 'var(--muted)', fontSize: '0.78rem' }}>
                {ev.team === 'home' ? match.home.short : match.away.short}
              </span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

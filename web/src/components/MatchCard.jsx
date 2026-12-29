import React from 'react';
import { Flame, Star, Zap } from 'lucide-react';
import { MatchDetail } from './MatchDetail.jsx';

export function MatchCard({ match, selected, isFavorite, onSelect, onToggleFavorite }) {
  const statusLabel =
    match.status === 'LIVE'
      ? `${match.minute}' CANLI`
      : match.status === 'FINISHED'
        ? 'MS'
        : match.kickoff;

  const signal = match.goalSignal;
  const hasSignal = signal && (signal.level === 'HIGH' || signal.level === 'MEDIUM');
  const homeYellow = match.stats.yellowCards?.[0] || 0;
  const awayYellow = match.stats.yellowCards?.[1] || 0;
  const homeRed = match.stats.redCards?.[0] || 0;
  const awayRed = match.stats.redCards?.[1] || 0;
  const hasRedCard = homeRed > 0 || awayRed > 0;

  return (
    <div className="match-row-wrap">
      <div
        className={`match-row-card ${selected ? 'selected' : ''}`}
        onClick={() => onSelect(match.id)}
        role="button"
        tabIndex={0}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') onSelect(match.id);
        }}
      >
        <div className="row-meta">
          <span className={`status-badge status-${match.status}`}>{statusLabel}</span>
          <span className="row-league" title={match.leagueName}>
            {match.leagueName}
          </span>
        </div>

        <div className="row-teams">
          <div className="team-row">
            <div className="team-info">
              <span className="team-dot" style={{ background: match.home.color }} />
              <span>{match.home.name}</span>
              {homeRed > 0 && <span className="red-card-pill">🟥 {homeRed}</span>}
            </div>
            <span className="team-score">{match.status === 'UPCOMING' ? '-' : match.home.score}</span>
          </div>

          <div className="team-row">
            <div className="team-info">
              <span className="team-dot" style={{ background: match.away.color }} />
              <span>{match.away.name}</span>
              {awayRed > 0 && <span className="red-card-pill">🟥 {awayRed}</span>}
            </div>
            <span className="team-score">{match.status === 'UPCOMING' ? '-' : match.away.score}</span>
          </div>
        </div>

        <div className="row-stats-strip">
          <span>
            Şut: <strong>{match.stats.shots[0]}({match.stats.shotsOnTarget[0]})-{match.stats.shots[1]}({match.stats.shotsOnTarget[1]})</strong>
          </span>
          <span>
            Korner: <strong>{match.stats.corners[0]}-{match.stats.corners[1]}</strong>
          </span>
          <span>
            xG: <strong>{match.stats.xg[0].toFixed(2)}-{match.stats.xg[1].toFixed(2)}</strong>
          </span>
          <span>
            Atak: <strong>{match.stats.dangerousAttacks[0]}-{match.stats.dangerousAttacks[1]}</strong>
          </span>
          <span>
            Kart: <strong>🟨{homeYellow}-{awayYellow} 🟥{homeRed}-{awayRed}</strong>
          </span>
        </div>

        <div className="row-signals">
          {hasRedCard && (
            <div className="red-card-alert" style={{ marginTop: 0, width: '100%' }}>
              <span>🟥 KIRMIZI KART</span>
              <span>
                {homeRed > 0 ? `${match.home.short}(${homeRed})` : ''}
                {homeRed > 0 && awayRed > 0 ? ' ' : ''}
                {awayRed > 0 ? `${match.away.short}(${awayRed})` : ''}
              </span>
            </div>
          )}

          {hasSignal ? (
            <div className={`signal-banner signal-${signal.level}`} style={{ marginTop: 0, width: '100%' }}>
              <div className="signal-title">
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                  {signal.level === 'HIGH' ? <Flame size={13} /> : <Zap size={13} />}
                  {signal.level === 'HIGH' ? 'GOL SİNYALİ' : 'Baskı Artıyor'}
                </span>
                <span>{signal.updatedMinute}'</span>
              </div>
              {signal.reason && <span className="signal-reason">{signal.reason}</span>}
            </div>
          ) : (
            !hasRedCard && (
              <span style={{ fontSize: '0.72rem', color: 'var(--muted)' }}>
                Oynama: %{match.stats.possession[0]}-%{match.stats.possession[1]}
              </span>
            )
          )}
        </div>

        <button
          type="button"
          className={`fav-btn ${isFavorite ? 'active' : ''}`}
          aria-label="Favorilere ekle"
          onClick={(e) => {
            e.stopPropagation();
            onToggleFavorite(match.id);
          }}
        >
          <Star size={16} fill={isFavorite ? 'currentColor' : 'none'} />
        </button>
      </div>

      {selected && <MatchDetail match={match} />}
    </div>
  );
}

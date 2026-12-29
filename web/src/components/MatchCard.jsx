import React from 'react';
import { Flame, Star, Zap } from 'lucide-react';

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
    <div
      className={`match-card ${selected ? 'selected' : ''}`}
      onClick={() => onSelect(match.id)}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') onSelect(match.id);
      }}
    >
      <div className="match-card-top">
        <span>{match.leagueName}</span>
        <span className={`status-badge status-${match.status}`}>{statusLabel}</span>
      </div>

      <div className="teams-stack">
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

      <div className="inline-stats-grid">
        <div className="inline-stat-item">
          <span className="inline-stat-label">Şut (İsabet)</span>
          <span className="inline-stat-val">
            {match.stats.shots[0]}({match.stats.shotsOnTarget[0]}) - {match.stats.shots[1]}({match.stats.shotsOnTarget[1]})
          </span>
        </div>
        <div className="inline-stat-item">
          <span className="inline-stat-label">Korner</span>
          <span className="inline-stat-val">
            {match.stats.corners[0]} - {match.stats.corners[1]}
          </span>
        </div>
        <div className="inline-stat-item">
          <span className="inline-stat-label">xG</span>
          <span className="inline-stat-val">
            {match.stats.xg[0].toFixed(2)} - {match.stats.xg[1].toFixed(2)}
          </span>
        </div>
        <div className="inline-stat-item">
          <span className="inline-stat-label">Atak</span>
          <span className="inline-stat-val">
            {match.stats.dangerousAttacks[0]} - {match.stats.dangerousAttacks[1]}
          </span>
        </div>
      </div>

      <div className="cards-row">
        <span>Kartlar</span>
        <span>
          🟨 {homeYellow} - {awayYellow} &nbsp;|&nbsp; 🟥 {homeRed} - {awayRed}
        </span>
      </div>

      {hasRedCard && (
        <div className="red-card-alert">
          <span>🟥 KIRMIZI KART VAR</span>
          <span>
            {homeRed > 0 ? `${match.home.short} (${homeRed})` : ''}
            {homeRed > 0 && awayRed > 0 ? ' • ' : ''}
            {awayRed > 0 ? `${match.away.short} (${awayRed})` : ''}
          </span>
        </div>
      )}

      {hasSignal && (
        <div className={`signal-banner signal-${signal.level}`}>
          <div className="signal-title">
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
              {signal.level === 'HIGH' ? <Flame size={14} /> : <Zap size={14} />}
              {signal.label}
            </span>
            <span>{signal.updatedMinute}'</span>
          </div>
          {signal.reason && <span className="signal-reason">{signal.reason}</span>}
        </div>
      )}

      <div className="match-card-footer">
        <span>
          Topla Oynama: %{match.stats.possession[0]} - %{match.stats.possession[1]}
        </span>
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
    </div>
  );
}

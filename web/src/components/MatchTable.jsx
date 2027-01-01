import React from 'react';
import { Flame, Star, Zap } from 'lucide-react';

const LEAGUE_ABBR = {
  'tur.1': 'TR1',
  'tur.2': 'TR2',
  'super-lig': 'TR1',
  'aus.1': 'AUS',
  'eng.1': 'EPL',
  'premier-league': 'EPL',
  'eng.2': 'EFL',
  'eng.3': 'EL1',
  'eng.4': 'EL2',
  'esp.1': 'ESP',
  'esp.2': 'ES2',
  'la-liga': 'ESP',
  'ita.1': 'ITA',
  'ita.2': 'IT2',
  'ger.1': 'GER',
  'ger.2': 'DE2',
  'fra.1': 'FRA',
  'fra.2': 'FR2',
  'por.1': 'POR',
  'por.taca.portugal': 'POR-K',
  'ned.1': 'NED',
  'ned.2': 'NL2',
  'sco.1': 'SCO',
  'wal.1': 'WAL',
  'irl.1': 'IRL',
  'nir.1': 'NIR',
  'bel.1': 'BEL',
  'aut.1': 'AUT',
  'sui.1': 'SUI',
  'den.1': 'DEN',
  'nor.1': 'NOR',
  'swe.1': 'SWE',
  'gre.1': 'GRE',
  'isr.1': 'ISR',
  'rus.1': 'RUS',
  'arg.1': 'ARG',
  'bra.1': 'BRA',
  'bra.2': 'BR2',
  'chi.1': 'CL1',
  'chi.2': 'CL2',
  'mex.1': 'MEX',
  'usa.1': 'MLS',
  'ksa.1': 'KSA',
  'jpn.1': 'JPN',
  'chn.1': 'CHN',
  'ind.1': 'IND',
  'idn.1': 'IDN',
  'tha.1': 'THA',
  'afc.champions': 'ACL',
  'uefa.champions': 'UCL',
  ucl: 'UCL',
  'uefa.europa': 'UEL',
  'other-world': 'DİĞ',
};

export function MatchTable({
  matches,
  selectedIds,
  favorites,
  onToggleSelect,
  onToggleFavorite,
  onOpenDetail,
}) {
  if (matches.length === 0) {
    return (
      <div
        style={{
          background: 'var(--surface)',
          border: '1px solid var(--border)',
          borderRadius: 8,
          padding: 20,
          color: 'var(--muted)',
          textAlign: 'center',
        }}
      >
        Seçili filtrelere uygun maç bulunamadı.
      </div>
    );
  }

  return (
    <div className="radar-table-wrap">
      <table className="radar-table">
        <thead>
          <tr>
            <th>Seç</th>
            <th>★</th>
            <th>Saat / Lig</th>
            <th className="left">Maç</th>
            <th>Sinyal / Kart</th>
            <th>Topla Oyn.</th>
            <th>Teh. Atak</th>
            <th>Şut</th>
            <th>İsab. Şut</th>
            <th>Krnr</th>
            <th>xG</th>
            <th>Kartlar</th>
            <th>Faul</th>
          </tr>
        </thead>
        <tbody>
          {matches.map((m) => {
            const isChecked = selectedIds.includes(m.id);
            const isFav = favorites.includes(m.id);
            const signal = m.goalSignal;
            const homeYellow = m.stats.yellowCards?.[0] || 0;
            const awayYellow = m.stats.yellowCards?.[1] || 0;
            const homeRed = m.stats.redCards?.[0] || 0;
            const awayRed = m.stats.redCards?.[1] || 0;
            const hasRed = homeRed > 0 || awayRed > 0;

            const timeClass =
              m.status === 'LIVE' ? 'time-live' : m.status === 'FINISHED' ? 'time-fin' : 'time-pre';
            const timeText =
              m.status === 'LIVE' ? `${m.minute}'` : m.status === 'FINISHED' ? 'MS' : m.kickoff;

            return (
              <tr key={m.id} onClick={() => onOpenDetail(m.id)}>
                <td onClick={(e) => e.stopPropagation()}>
                  <input
                    type="checkbox"
                    checked={isChecked}
                    onChange={() => onToggleSelect(m.id)}
                    aria-label="Maçı seç"
                  />
                </td>
                <td onClick={(e) => e.stopPropagation()}>
                  <button
                    type="button"
                    className={`fav-btn ${isFav ? 'active' : ''}`}
                    onClick={() => onToggleFavorite(m.id)}
                    aria-label="Yıldızla"
                  >
                    <Star size={14} fill={isFav ? 'currentColor' : 'none'} />
                  </button>
                </td>
                <td className={timeClass} title={m.leagueName}>
                  {timeText}
                  <span className="league-abbr" title={m.leagueName}>
                    {m.leagueShort || LEAGUE_ABBR[m.leagueId] || 'DİĞ'}
                  </span>
                </td>
                <td className="left">
                  <div className="match-teams-cell">
                    <span className="team-name-home" title={m.home.name}>
                      {homeRed > 0 && <span className="red-card-pill">🟥{homeRed} </span>}
                      {m.home.name}
                    </span>
                    <span className={`score-box ${m.status === 'LIVE' ? 'live' : ''}`}>
                      {m.status === 'UPCOMING' ? '-' : `${m.home.score} - ${m.away.score}`}
                    </span>
                    <span className="team-name-away" title={m.away.name}>
                      {m.away.name}
                      {awayRed > 0 && <span className="red-card-pill"> 🟥{awayRed}</span>}
                    </span>
                  </div>
                </td>
                <td>
                  {hasRed && <span className="red-card-pill" style={{ marginRight: 4 }}>🟥 KIRMIZI</span>}
                  {signal?.level === 'HIGH' && (
                    <span className="signal-pill-HIGH" title={signal.reason}>
                      <Flame size={11} /> GOL SİNYALİ
                    </span>
                  )}
                  {signal?.level === 'MEDIUM' && (
                    <span className="signal-pill-MEDIUM" title={signal.reason}>
                      <Zap size={11} /> Baskı
                    </span>
                  )}
                  {!hasRed && (!signal || signal.level === 'NONE') && (
                    <span style={{ color: '#9ca3af' }}>—</span>
                  )}
                </td>
                <td>
                  {m.stats.possession[0]}% - {m.stats.possession[1]}%
                </td>
                <td>
                  {m.stats.dangerousAttacks[0]} - {m.stats.dangerousAttacks[1]}
                </td>
                <td>
                  {m.stats.shots[0]} - {m.stats.shots[1]}
                </td>
                <td>
                  {m.stats.shotsOnTarget[0]} - {m.stats.shotsOnTarget[1]}
                </td>
                <td>
                  {m.stats.corners[0]} - {m.stats.corners[1]}
                </td>
                <td>
                  {m.stats.xg[0].toFixed(2)} - {m.stats.xg[1].toFixed(2)}
                </td>
                <td>
                  🟨{homeYellow}-{awayYellow} 🟥{homeRed}-{awayRed}
                </td>
                <td>
                  {m.stats.fouls[0]} - {m.stats.fouls[1]}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

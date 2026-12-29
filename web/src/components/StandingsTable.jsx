import React from 'react';

const STANDINGS_LEAGUES = [
  { id: 'super-lig', name: 'Trendyol Süper Lig', flag: '🇹🇷' },
  { id: 'premier-league', name: 'Premier League', flag: '🏴󠁧󠁢󠁥󠁮󠁧󠁿' },
  { id: 'la-liga', name: 'La Liga', flag: '🇪🇸' },
  { id: 'ucl', name: 'UEFA Şampiyonlar Ligi', flag: '🇪🇺' },
];

export function StandingsTable({ selectedLeague, onSelectLeague, standings }) {
  const activeLeague = standings[selectedLeague] ? selectedLeague : 'super-lig';
  const rows = standings[activeLeague] || [];

  return (
    <div>
      <div className="chip-row" style={{ marginBottom: 14 }}>
        {STANDINGS_LEAGUES.map((l) => (
          <button
            key={l.id}
            type="button"
            className={`chip ${activeLeague === l.id ? 'active' : ''}`}
            onClick={() => onSelectLeague(l.id)}
          >
            {l.flag} {l.name}
          </button>
        ))}
      </div>

      <div className="standings-card">
        <table className="standings-table">
          <thead>
            <tr>
              <th>#</th>
              <th>Takım</th>
              <th className="num">O</th>
              <th className="num">G</th>
              <th className="num">B</th>
              <th className="num">M</th>
              <th className="num">A</th>
              <th className="num">Y</th>
              <th className="num">AV</th>
              <th className="num">P</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.team}>
                <td>{r.pos}</td>
                <td>
                  <strong>{r.team}</strong>
                </td>
                <td className="num">{r.played}</td>
                <td className="num">{r.won}</td>
                <td className="num">{r.drawn}</td>
                <td className="num">{r.lost}</td>
                <td className="num">{r.gf}</td>
                <td className="num">{r.ga}</td>
                <td className="num">{r.gf - r.ga}</td>
                <td className="num">
                  <strong>{r.pts}</strong>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

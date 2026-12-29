import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Bell, BellOff, Flame, Radio, RotateCcw, Star, Trophy, Tv } from 'lucide-react';
import { MatchCard } from './components/MatchCard.jsx';
import { MatchDetail } from './components/MatchDetail.jsx';
import { StandingsTable } from './components/StandingsTable.jsx';

const API_BASE = import.meta.env.VITE_API_URL || '';

function playBeep() {
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.value = 880;
    gain.gain.value = 0.08;
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.16);
  } catch {
    // ses engellenirse yoksay
  }
}

export default function App() {
  const [matches, setMatches] = useState([]);
  const [leagues, setLeagues] = useState([]);
  const [standings, setStandings] = useState({});
  const [selectedMatchId, setSelectedMatchId] = useState(null);
  const [activeTab, setActiveTab] = useState('matches'); // 'matches' | 'standings'
  const [leagueFilter, setLeagueFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [onlyFavorites, setOnlyFavorites] = useState(false);
  const [onlySignals, setOnlySignals] = useState(false);
  const [soundEnabled, setSoundEnabled] = useState(false);
  const [dataMode, setDataMode] = useState('simulation');
  const [standingsLeague, setStandingsLeague] = useState('super-lig');
  const [connected, setConnected] = useState(false);
  const prevHighSignals = useRef(new Set());
  const [favorites, setFavorites] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem('golradar_favs') || '[]');
    } catch {
      return [];
    }
  });

  useEffect(() => {
    localStorage.setItem('golradar_favs', JSON.stringify(favorites));
  }, [favorites]);

  useEffect(() => {
    fetch(`${API_BASE}/api/health`)
      .then((r) => r.json())
      .then((d) => setDataMode(d.mode || 'simulation'))
      .catch(() => {});

    fetch(`${API_BASE}/api/leagues`)
      .then((r) => r.json())
      .then((d) => setLeagues(d.leagues || []))
      .catch(() => {});

    fetch(`${API_BASE}/api/standings`)
      .then((r) => r.json())
      .then((d) => setStandings(d.standings || {}))
      .catch(() => {});

    const es = new EventSource(`${API_BASE}/api/stream`);
    es.onopen = () => setConnected(true);
    es.onmessage = (event) => {
      try {
        const data = JSON.parse(event.data);
        if (data.mode) {
          setDataMode(data.mode);
        }
        if (Array.isArray(data.matches)) {
          setMatches(data.matches);
          setSelectedMatchId((prev) => prev || data.matches[0]?.id || null);

          const currentHigh = new Set(
            data.matches.filter((m) => m.goalSignal?.level === 'HIGH').map((m) => m.id)
          );
          for (const id of currentHigh) {
            if (!prevHighSignals.current.has(id) && soundEnabled) {
              playBeep();
              break;
            }
          }
          prevHighSignals.current = currentHigh;
        }
      } catch {
        // yoksay
      }
    };
    es.onerror = () => {
      setConnected(false);
    };

    // SSE bağlantısı kopsa bile her 5 saniyede bir canlı veriyi yedek olarak çek
    const fallbackTimer = setInterval(() => {
      fetch(`${API_BASE}/api/matches`)
        .then((r) => r.json())
        .then((d) => {
          if (Array.isArray(d.matches)) {
            setMatches(d.matches);
          }
        })
        .catch(() => {});
    }, 5_000);

    return () => {
      es.close();
      clearInterval(fallbackTimer);
    };
  }, [soundEnabled]);

  const signalCount = useMemo(
    () => matches.filter((m) => m.goalSignal?.level === 'HIGH' || m.goalSignal?.level === 'MEDIUM').length,
    [matches]
  );

  const filteredMatches = useMemo(() => {
    return matches.filter((m) => {
      if (leagueFilter !== 'all' && m.leagueId !== leagueFilter) return false;
      if (statusFilter !== 'all' && m.status !== statusFilter) return false;
      if (onlyFavorites && !favorites.includes(m.id)) return false;
      if (onlySignals && !(m.goalSignal?.level === 'HIGH' || m.goalSignal?.level === 'MEDIUM')) {
        return false;
      }
      return true;
    });
  }, [matches, leagueFilter, statusFilter, onlyFavorites, onlySignals, favorites]);

  const selectedMatch = useMemo(
    () => matches.find((m) => m.id === selectedMatchId) || filteredMatches[0] || null,
    [matches, selectedMatchId, filteredMatches]
  );

  const liveCount = useMemo(() => matches.filter((m) => m.status === 'LIVE').length, [matches]);

  const toggleFavorite = (id) => {
    setFavorites((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const handleResetSimulation = async () => {
    await fetch(`${API_BASE}/api/simulate/reset`, { method: 'POST' });
  };

  const handleToggleMode = async () => {
    const nextMode = dataMode === 'simulation' ? 'espn-live' : 'simulation';
    const res = await fetch(`${API_BASE}/api/mode`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ mode: nextMode }),
    });
    const d = await res.json();
    if (d.ok) {
      setDataMode(d.mode);
      setLeagues(d.leagues || []);
      setMatches(d.matches || []);
      setLeagueFilter('all');
      setStatusFilter('all');
      setOnlySignals(false);
      setOnlyFavorites(false);
      setSelectedMatchId(d.matches?.[0]?.id || null);
    }
  };

  return (
    <div className="app-shell">
      <header className="topbar">
        <div className="brand">
          <div className="brand-badge">
            <Radio size={18} />
          </div>
          <div>
            <span>GolRadar</span>
            <div style={{ fontSize: '0.68rem', color: 'var(--muted)', fontWeight: 500 }}>
              {dataMode === 'api-football'
                ? 'Gerçek API-Football Akışı'
                : dataMode === 'espn-live'
                  ? 'Gerçek Canlı Veri (Dünya Ligleri)'
                  : 'Demo Simülasyon Modu (3 dk Sinyal)'}
            </div>
          </div>
        </div>

        <nav className="nav-tabs">
          <button
            type="button"
            className={`nav-tab ${activeTab === 'matches' ? 'active' : ''}`}
            onClick={() => setActiveTab('matches')}
          >
            <Tv size={16} /> Canlı Radar
          </button>
          <button
            type="button"
            className={`nav-tab ${activeTab === 'standings' ? 'active' : ''}`}
            onClick={() => setActiveTab('standings')}
          >
            <Trophy size={16} /> Puan Durumu
          </button>
        </nav>

        <div className="topbar-actions">
          <div className="live-pill">
            <span className="pulse-dot" />
            {connected ? `${liveCount} Canlı` : 'Bağlanıyor...'}
          </div>
          <button type="button" className="btn-ghost" onClick={handleToggleMode}>
            {dataMode === 'simulation' ? '🌍 Gerçek Maçlara Geç' : '⚡ Demo Simülasyon'}
          </button>
          <button
            type="button"
            className="btn-ghost"
            onClick={() => setSoundEnabled((v) => !v)}
            title="Gol sinyali sesli uyarısı"
          >
            {soundEnabled ? <Bell size={14} /> : <BellOff size={14} />}
          </button>
          {dataMode === 'simulation' && (
            <button type="button" className="btn-ghost" onClick={handleResetSimulation}>
              <RotateCcw size={14} /> Sıfırla
            </button>
          )}
        </div>
      </header>

      <main className="main-container">
        {activeTab === 'matches' ? (
          <>
            <div className="filters-bar">
              <div className="chip-row">
                <button
                  type="button"
                  className={`chip ${leagueFilter === 'all' ? 'active' : ''}`}
                  onClick={() => setLeagueFilter('all')}
                >
                  Tüm Ligler
                </button>
                {leagues.map((l) => (
                  <button
                    key={l.id}
                    type="button"
                    className={`chip ${leagueFilter === l.id ? 'active' : ''}`}
                    onClick={() => setLeagueFilter(l.id)}
                  >
                    {l.flag} {l.name}
                  </button>
                ))}
              </div>

              <div className="chip-row">
                <button
                  type="button"
                  className={`chip ${onlySignals ? 'active' : ''}`}
                  onClick={() => setOnlySignals((v) => !v)}
                >
                  <Flame size={12} style={{ verticalAlign: 'middle', marginRight: 4 }} />
                  Gol Sinyali ({signalCount})
                </button>
                {[
                  { id: 'all', label: 'Tümü' },
                  { id: 'LIVE', label: 'Canlı' },
                  { id: 'UPCOMING', label: 'Başlamamış' },
                  { id: 'FINISHED', label: 'Biten' },
                ].map((s) => (
                  <button
                    key={s.id}
                    type="button"
                    className={`chip ${statusFilter === s.id ? 'active' : ''}`}
                    onClick={() => setStatusFilter(s.id)}
                  >
                    {s.label}
                  </button>
                ))}
                <button
                  type="button"
                  className={`chip ${onlyFavorites ? 'active' : ''}`}
                  onClick={() => setOnlyFavorites((v) => !v)}
                >
                  <Star size={12} style={{ verticalAlign: 'middle', marginRight: 4 }} />
                  Favoriler
                </button>
              </div>
            </div>

            <div className="dashboard-grid">
              <div className="matches-list">
                {filteredMatches.length === 0 ? (
                  <div className="detail-panel" style={{ color: 'var(--muted)' }}>
                    Seçili filtrelere uygun maç bulunamadı.
                  </div>
                ) : (
                  filteredMatches.map((m) => (
                    <MatchCard
                      key={m.id}
                      match={m}
                      selected={selectedMatch?.id === m.id}
                      isFavorite={favorites.includes(m.id)}
                      onSelect={setSelectedMatchId}
                      onToggleFavorite={toggleFavorite}
                    />
                  ))
                )}
              </div>

              <MatchDetail match={selectedMatch} />
            </div>
          </>
        ) : (
          <StandingsTable
            selectedLeague={standingsLeague}
            onSelectLeague={setStandingsLeague}
            standings={standings}
          />
        )}
      </main>

      <nav className="mobile-bottom-nav">
        <button
          type="button"
          className={`mobile-nav-btn ${activeTab === 'matches' ? 'active' : ''}`}
          onClick={() => setActiveTab('matches')}
        >
          <Tv size={18} />
          <span>Canlı Radar</span>
        </button>
        <button
          type="button"
          className={`mobile-nav-btn ${activeTab === 'standings' ? 'active' : ''}`}
          onClick={() => setActiveTab('standings')}
        >
          <Trophy size={18} />
          <span>Puan Durumu</span>
        </button>
      </nav>
    </div>
  );
}

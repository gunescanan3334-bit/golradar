import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Bell, BellOff, Flame, Radio, RotateCcw, Trophy, Tv, X } from 'lucide-react';
import { MatchTable } from './components/MatchTable.jsx';
import { MatchDetail } from './components/MatchDetail.jsx';
import { StandingsTable } from './components/StandingsTable.jsx';
import { AdminPanel } from './components/AdminPanel.jsx';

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
    // yoksay
  }
}

export default function App() {
  const [isAdminRoute, setIsAdminRoute] = useState(
    () => new URLSearchParams(window.location.search).get('panel') === 'admin'
  );
  const [matches, setMatches] = useState([]);
  const [leagues, setLeagues] = useState([]);
  const [standings, setStandings] = useState({});
  const [detailMatchId, setDetailMatchId] = useState(null);
  const [activeTab, setActiveTab] = useState('matches'); // 'matches' | 'standings'
  const [leagueFilter, setLeagueFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [onlyFavorites, setOnlyFavorites] = useState(false);
  const [onlySelected, setOnlySelected] = useState(false);
  const [onlySignals, setOnlySignals] = useState(false);
  const [soundEnabled, setSoundEnabled] = useState(false);
  const [dataMode, setDataMode] = useState('espn-live');
  const [standingsLeague, setStandingsLeague] = useState('super-lig');
  const [connected, setConnected] = useState(false);
  const [selectedIds, setSelectedIds] = useState([]);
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
      .then((d) => setDataMode(d.mode || 'espn-live'))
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
        if (data.mode) setDataMode(data.mode);
        if (Array.isArray(data.matches)) {
          setMatches(data.matches);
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
    es.onerror = () => setConnected(false);

    const fallbackTimer = setInterval(() => {
      fetch(`${API_BASE}/api/matches`)
        .then((r) => r.json())
        .then((d) => {
          if (Array.isArray(d.matches)) setMatches(d.matches);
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
      if (onlySelected && !selectedIds.includes(m.id)) return false;
      if (onlySignals && !(m.goalSignal?.level === 'HIGH' || m.goalSignal?.level === 'MEDIUM')) {
        return false;
      }
      return true;
    });
  }, [matches, leagueFilter, statusFilter, onlyFavorites, onlySelected, onlySignals, favorites, selectedIds]);

  const detailMatch = useMemo(
    () => matches.find((m) => m.id === detailMatchId) || null,
    [matches, detailMatchId]
  );

  const liveCount = useMemo(() => matches.filter((m) => m.status === 'LIVE').length, [matches]);

  const toggleFavorite = (id) => {
    setFavorites((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const toggleSelect = (id) => {
    setSelectedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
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
      setOnlySelected(false);
      setDetailMatchId(null);
    }
  };

  const todayStr = new Date().toLocaleDateString('tr-TR', { timeZone: 'Europe/Istanbul' });

  if (isAdminRoute) {
    return (
      <div className="app-shell">
        <AdminPanel
          onExit={() => {
            window.history.replaceState({}, '', '/');
            setIsAdminRoute(false);
          }}
        />
      </div>
    );
  }

  return (
    <div className="app-shell">
      <header className="topbar">
        <div className="brand">
          <div className="brand-badge">
            <Radio size={17} />
          </div>
          <span>GolRadar</span>
        </div>

        <nav className="nav-tabs">
          <button
            type="button"
            className={`nav-tab ${activeTab === 'matches' ? 'active' : ''}`}
            onClick={() => setActiveTab('matches')}
          >
            <Tv size={15} /> Canlı İstatistikler
          </button>
          <button
            type="button"
            className={`nav-tab ${activeTab === 'standings' ? 'active' : ''}`}
            onClick={() => setActiveTab('standings')}
          >
            <Trophy size={15} /> Puan Durumu
          </button>
        </nav>

        <div className="topbar-actions">
          <div className="live-pill">
            <span className="pulse-dot" />
            {connected ? `${liveCount} Canlı` : 'Bağlanıyor...'}
          </div>
          <button type="button" className="btn-ghost" onClick={handleToggleMode}>
            {dataMode === 'simulation' ? '🌍 Gerçek Maçlar' : '⚡ Demo'}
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
              <RotateCcw size={14} />
            </button>
          )}
        </div>
      </header>

      <main className="main-container">
        {activeTab === 'matches' ? (
          <>
            <div className="sub-header-bar">
              <div className="date-title">
                {todayStr} Tarihli Canlı İstatistikler{' '}
                <span style={{ fontSize: '0.75rem', color: 'var(--muted)', fontWeight: 500 }}>
                  ({dataMode === 'simulation' ? 'Demo Simülasyon' : 'Gerçek Dünya Ligleri'})
                </span>
              </div>

              <div className="check-filters">
                <label className="check-label">
                  <input
                    type="checkbox"
                    checked={onlySelected}
                    onChange={(e) => setOnlySelected(e.target.checked)}
                  />
                  Seçili
                </label>
                <label className="check-label">
                  <input
                    type="checkbox"
                    checked={onlyFavorites}
                    onChange={(e) => setOnlyFavorites(e.target.checked)}
                  />
                  Yıldızlı
                </label>
                <label className="check-label" style={{ color: '#fca5a5' }}>
                  <input
                    type="checkbox"
                    checked={onlySignals}
                    onChange={(e) => setOnlySignals(e.target.checked)}
                  />
                  <Flame size={13} /> Gol Sinyali ({signalCount})
                </label>
              </div>
            </div>

            <div className="chip-row">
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
                  onClick={() => setStatusFilter((prev) => (prev === s.id ? 'all' : s.id))}
                >
                  {s.label}
                </button>
              ))}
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
                  onClick={() => setLeagueFilter((prev) => (prev === l.id ? 'all' : l.id))}
                >
                  {l.flag} {l.name}
                </button>
              ))}
            </div>

            <MatchTable
              matches={filteredMatches}
              selectedIds={selectedIds}
              favorites={favorites}
              onToggleSelect={toggleSelect}
              onToggleFavorite={toggleFavorite}
              onOpenDetail={setDetailMatchId}
            />
          </>
        ) : (
          <StandingsTable
            selectedLeague={standingsLeague}
            onSelectLeague={setStandingsLeague}
            standings={standings}
          />
        )}
      </main>

      {detailMatch && (
        <div className="detail-modal-backdrop" onClick={() => setDetailMatchId(null)}>
          <div onClick={(e) => e.stopPropagation()} style={{ width: '100%', maxWidth: 640, position: 'relative' }}>
            <button
              type="button"
              onClick={() => setDetailMatchId(null)}
              aria-label="Kapat"
              style={{
                position: 'absolute',
                top: 10,
                right: 10,
                zIndex: 5,
                background: 'rgba(255,255,255,0.12)',
                color: '#fff',
                border: 'none',
                borderRadius: 8,
                padding: 5,
                cursor: 'pointer',
              }}
            >
              <X size={16} />
            </button>
            <MatchDetail match={detailMatch} />
          </div>
        </div>
      )}

      <nav className="mobile-bottom-nav">
        <button
          type="button"
          className={`mobile-nav-btn ${activeTab === 'matches' ? 'active' : ''}`}
          onClick={() => setActiveTab('matches')}
        >
          <Tv size={17} />
          <span>Canlı İstatistikler</span>
        </button>
        <button
          type="button"
          className={`mobile-nav-btn ${activeTab === 'standings' ? 'active' : ''}`}
          onClick={() => setActiveTab('standings')}
        >
          <Trophy size={17} />
          <span>Puan Durumu</span>
        </button>
      </nav>
    </div>
  );
}

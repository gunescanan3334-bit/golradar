import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Bell, BellOff, Flame, Radio, RotateCcw, Trophy, Tv, X } from 'lucide-react';
import { MatchTable } from './components/MatchTable.jsx';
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
    // yoksay
  }
}

export default function App() {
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
  const [modeLoading, setModeLoading] = useState(false); const prevHighSignals = useRef(new Set()); const soundEnabledRef = useRef(soundEnabled); useEffect(() => { soundEnabledRef.current = soundEnabled; }, [soundEnabled]);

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
            if (!prevHighSignals.current.has(id) && soundEnabledRef.current) {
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
  }, []);

  const signalCount = useMemo(
    () => matches.filter((m) => m.goalSignal?.level === 'HIGH' || m.goalSignal?.level === 'MEDIUM').length,
    [matches]
  );

  const filteredMatches = useMemo(() => {
    const trDateFmt = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Istanbul', year: 'numeric', month: '2-digit', day: '2-digit' }); const todayKeyTr = trDateFmt.format(new Date()); return [...matches].sort((a, b) => { const ta = a.kickoffTimestamp || 0; const tb = b.kickoffTimestamp || 0; if (ta && tb && ta !== tb) return ta - tb; const [ah = 99, am = 99] = String(a.kickoff || '').split(':').map(Number); const [bh = 99, bm = 99] = String(b.kickoff || '').split(':').map(Number); return (ah * 60 + am) - (bh * 60 + bm) || a.id.localeCompare(b.id); }).filter((m) => {
      const mTs = m.kickoffTimestamp || (m.kickoffDate ? Date.parse(m.kickoffDate) : 0); if (mTs && trDateFmt.format(new Date(mTs)) !== todayKeyTr) return false; if (leagueFilter !== 'all' && m.leagueId !== leagueFilter) return false;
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
    try { const res = await fetch(`${API_BASE}/api/simulate/reset`, { method: 'POST' }); const d = await res.json(); if (d.ok && Array.isArray(d.matches)) { setMatches(d.matches); setDetailMatchId(null); } } catch {}
  };

  const handleToggleMode = async () => { if (modeLoading) return; setModeLoading(true); try {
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
      setDetailMatchId(null);     } } finally { setModeLoading(false); }   };

  const todayStr = new Date().toLocaleDateString('tr-TR', { timeZone: 'Europe/Istanbul' });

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
          <button type="button" className="btn-ghost" onClick={handleToggleMode} disabled={modeLoading}>
            {modeLoading ? 'Yükleniyor...' : dataMode === 'simulation' ? '🌍 Gerçek Maçlar' : '⚡ Demo'}
          </button>
          <button
            type="button"
            className={`btn-ghost ${soundEnabled ? 'active' : ''}`} aria-pressed={soundEnabled} onClick={() => { const next = !soundEnabled; setSoundEnabled(next); if (next) playBeep(); }}
            title="Gol sinyali sesli uyarısı"
          >
            {soundEnabled ? <Bell size={14} /> : <BellOff size={14} />}
          </button>
          {dataMode === 'simulation' && (
            <button type="button" className="btn-ghost" onClick={handleResetSimulation} title="Simülasyonu sıfırla" aria-label="Simülasyonu sıfırla">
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
                  onClick={() => setStatusFilter(s.id)}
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
                  onClick={() => setLeagueFilter(l.id)}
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

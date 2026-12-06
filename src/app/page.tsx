'use client';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ChevronDown, ChevronRight, CloudSun, Focus, Maximize, Minimize, Moon, Palette, Pause, Play, Settings2, Timer, Waves, X } from 'lucide-react';

type View = 0 | 1 | 2 | 3;
type Theme = 'white' | 'amber' | 'blue' | 'coral' | 'mint' | 'red';
type Prefs = { use24Hour: boolean; showSeconds: boolean; nightMode: boolean; theme: Theme; city: string; chime: boolean };
type Weather = { temp: number; condition: string; high: number; low: number; city: string };
const DEFAULT: Prefs = { use24Hour: false, showSeconds: true, nightMode: false, theme: 'white', city: '', chime: false };
const THEMES: { id: Theme; label: string; color: string }[] = [
  { id: 'white', label: 'Classic White', color: '#f5f5f7' }, { id: 'amber', label: 'Warm Amber', color: '#ffbd66' },
  { id: 'blue', label: 'Electric Blue', color: '#69aaff' }, { id: 'coral', label: 'Coral Pink', color: '#ff8296' },
  { id: 'mint', label: 'Mint Green', color: '#86e3c1' }, { id: 'red', label: 'Red Night', color: '#ff3939' },
];
const CITIES = [{ name: 'Mumbai', zone: 'Asia/Kolkata', code: 'IST' }, { name: 'Cupertino', zone: 'America/Los_Angeles', code: 'PST' }, { name: 'London', zone: 'Europe/London', code: 'GMT' }, { name: 'Tokyo', zone: 'Asia/Tokyo', code: 'JST' }];
function cityTime(zone: string, date: Date, use24: boolean) {
  return new Intl.DateTimeFormat('en-US', { timeZone: zone, hour: '2-digit', minute: '2-digit', ...(use24 ? { hour12: false } : {}) }).format(date);
}
function cityOffset(zone: string, date: Date) {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: zone, year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
  }).formatToParts(date);
  const value = (type: string) => Number(parts.find((part) => part.type === type)?.value || 0);
  const cityAsUtc = Date.UTC(value('year'), value('month') - 1, value('day'), value('hour'), value('minute'));
  const cityOffsetMinutes = Math.round((cityAsUtc - date.getTime()) / 60000);
  const localOffsetMinutes = -date.getTimezoneOffset();
  const hours = Math.round(((cityOffsetMinutes - localOffsetMinutes) / 60) * 2) / 2;
  return (hours > 0 ? '+' : '') + hours + 'HRS';
}
function AnalogClock({ date }: { date: Date }) {
  const h = date.getHours() % 12; const m = date.getMinutes(); const s = date.getSeconds();
  return <div className="analog-face" aria-label="Analog clock">
    {Array.from({ length: 60 }, (_, i) => <span key={i} className={i % 5 === 0 ? 'clock-tick major' : 'clock-tick'} style={{ transform: 'translate(-50%,-50%) rotate(' + i * 6 + 'deg) translateY(var(--tick-radius))' }} />)}
    {Array.from({ length: 12 }, (_, i) => <span key={i} className="clock-number" style={{ transform: 'translate(-50%,-50%) rotate(' + i * 30 + 'deg) translateY(var(--number-radius)) rotate(' + -i * 30 + 'deg)' }}>{i || 12}</span>)}
    <span className="clock-hand hour" style={{ transform: 'translateX(-50%) rotate(' + (h * 30 + m * .5) + 'deg)' }} />
    <span className="clock-hand minute" style={{ transform: 'translateX(-50%) rotate(' + (m * 6 + s * .1) + 'deg)' }} />
    <span className="clock-hand second" style={{ transform: 'translateX(-50%) rotate(' + s * 6 + 'deg)' }} /><span className="clock-pin" />
  </div>;
}
function CalendarWidget({ date }: { date: Date }) {
  const first = new Date(date.getFullYear(), date.getMonth(), 1).getDay();
  const count = new Date(date.getFullYear(), date.getMonth() + 1, 0).getDate();
  return <div className="standby-card calendar-card">
    <div className="weekday">{date.toLocaleDateString('en-US', { weekday: 'long' })}</div><div className="calendar-date">{date.getDate()}</div>
    <div className="month-label">{date.toLocaleDateString('en-US', { month: 'long', year: 'numeric' })}</div>
    <div className="month-grid">{['S','M','T','W','T','F','S'].map((d, i) => <span className="month-weekday" key={d + i}>{d}</span>)}
      {Array.from({ length: first }, (_, i) => <span key={'b' + i} />)}
      {Array.from({ length: count }, (_, i) => <span key={i + 1} className={i + 1 === date.getDate() ? 'month-day today' : 'month-day'}>{i + 1}</span>)}
    </div>
  </div>;
}
function WeatherWidget({ weather }: { weather: Weather }) {
  return <div className="standby-card weather-card"><div className="weather-place"><i />{weather.city}</div>
    <div className="weather-main"><CloudSun className="weather-symbol" /><div className="weather-temp">{weather.temp}°</div></div>
    <div className="weather-condition">{weather.condition}</div><div className="weather-range">H:{weather.high}° <span>·</span> L:{weather.low}°</div><div className="weather-note">Local forecast</div>
  </div>;
}
function FocusWidget({ seconds, running, toggle, reset }: { seconds: number; running: boolean; toggle: () => void; reset: () => void }) {
  return <div className="standby-card focus-card"><div className="focus-label"><Focus size={17} /> FOCUS</div>
    <div className="focus-time">{String(Math.floor(seconds / 60)).padStart(2, '0')}:{String(seconds % 60).padStart(2, '0')}</div>
    <div className="focus-subtitle">A little time for you.</div><div className="focus-actions">
      <button onClick={toggle} aria-label={running ? 'Pause timer' : 'Start timer'}>{running ? <Pause /> : <Play />}</button><button onClick={reset} aria-label="Reset timer"><Timer /></button>
    </div>
  </div>;
}
export default function StandByPage() {
  const [now, setNow] = useState(new Date());
  const [view, setView] = useState<View>(0);
  const [clockStyle, setClockStyle] = useState(0);
  const [widget, setWidget] = useState(0);
  const [prefs, setPrefs] = useState<Prefs>(DEFAULT);
  const [visible, setVisible] = useState(true);
  const [settings, setSettings] = useState(false);
  const [weather, setWeather] = useState<Weather>({ temp: 27, condition: 'Partly cloudy', high: 30, low: 24, city: 'Mumbai' });
  const [remaining, setRemaining] = useState(1500);
  const [running, setRunning] = useState(false);
  const [wakeSupported, setWakeSupported] = useState(false);
  const [fullscreen, setFullscreen] = useState(false);
  const [drag, setDrag] = useState<number | null>(null);
  const hideTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const wakeLock = useRef<WakeLockSentinel | null>(null);
  const touchStart = useRef<number | null>(null);
  useEffect(() => { const id = window.setInterval(() => setNow(new Date()), 1000); return () => window.clearInterval(id); }, []);
  useEffect(() => { try { const saved = localStorage.getItem('standby-preferences'); if (saved) setPrefs({ ...DEFAULT, ...JSON.parse(saved) }); } catch { /* Defaults remain available. */ } }, []);
  useEffect(() => { try { localStorage.setItem('standby-preferences', JSON.stringify(prefs)); } catch { /* Storage may be unavailable. */ } }, [prefs]);
  const update = useCallback((patch: Partial<Prefs>) => setPrefs((old) => ({ ...old, ...patch })), []);
  const reveal = useCallback(() => {
    setVisible(true); if (hideTimer.current) clearTimeout(hideTimer.current);
    hideTimer.current = setTimeout(() => { if (!settings) setVisible(false); }, 3000);
  }, [settings]);
  useEffect(() => {
    const request = async () => {
      if (!('wakeLock' in navigator)) { setWakeSupported(false); return; }
      try { wakeLock.current = await navigator.wakeLock.request('screen'); setWakeSupported(true); wakeLock.current.addEventListener('release', () => setWakeSupported(false)); }
      catch { setWakeSupported(false); }
    };
    void request(); const onVisible = () => { if (document.visibilityState === 'visible') void request(); };
    document.addEventListener('visibilitychange', onVisible);
    return () => { document.removeEventListener('visibilitychange', onVisible); void wakeLock.current?.release(); };
  }, []);
  useEffect(() => {
    if (!running) return;
    const id = window.setInterval(() => setRemaining((n) => { if (n <= 1) { setRunning(false); return 1500; } return n - 1; }), 1000);
    return () => window.clearInterval(id);
  }, [running]);
  useEffect(() => {
    if (prefs.city.trim()) return;
    let cancelled = false;
    fetch('/api/time').then((response) => response.ok ? response.json() : null).then((payload) => {
      if (!cancelled && payload?.geo?.city) setWeather((old) => ({ ...old, city: payload.geo.city }));
    }).catch(() => undefined);
    return () => { cancelled = true; };
  }, [prefs.city]);
  useEffect(() => {
    if (!navigator.geolocation) return;
    navigator.geolocation.getCurrentPosition(async (pos) => {
      try {
        const response = await fetch('/api/weather?lat=' + pos.coords.latitude + '&lon=' + pos.coords.longitude);
        if (!response.ok) return;
        const payload = await response.json(); const data = payload.data;
        if (data) setWeather((old) => ({ ...old, temp: Math.round(data.current?.temp ?? data.main?.temp ?? old.temp), high: Math.round(data.daily?.[0]?.temp?.max ?? data.main?.temp_max ?? old.high), low: Math.round(data.daily?.[0]?.temp?.min ?? data.main?.temp_min ?? old.low), condition: data.current?.weather?.[0]?.description ?? data.weather?.[0]?.description ?? old.condition, city: prefs.city || old.city }));
      } catch { /* Keep the built-in fallback forecast. */ }
    }, () => undefined, { timeout: 5000, maximumAge: 600000 });
  }, [prefs.city]);
  useEffect(() => { if (prefs.city.trim()) setWeather((old) => ({ ...old, city: prefs.city.trim() })); }, [prefs.city]);
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.key === 'ArrowRight') { e.preventDefault(); setView((v) => ((v + 1) % 4) as View); reveal(); }
      if (e.key === 'ArrowLeft') { e.preventDefault(); setView((v) => ((v + 3) % 4) as View); reveal(); }
      if (e.key === 'Escape') setSettings(false);
    };
    window.addEventListener('keydown', key); return () => window.removeEventListener('keydown', key);
  }, [reveal]);
  useEffect(() => { const change = () => setFullscreen(Boolean(document.fullscreenElement)); document.addEventListener('fullscreenchange', change); return () => document.removeEventListener('fullscreenchange', change); }, []);
  const time = useMemo(() => new Intl.DateTimeFormat('en-US', { hour: '2-digit', minute: '2-digit', ...(prefs.showSeconds ? { second: '2-digit' } : {}), ...(prefs.use24Hour ? { hour12: false } : { hour12: true }) }).format(now), [now, prefs.showSeconds, prefs.use24Hour]);
  const nextView = (v: View) => { setView(v); reveal(); };
  const nextWidget = () => setWidget((n) => (n + 1) % 3);
  const toggleFullscreen = async () => { try { if (!document.fullscreenElement) await document.documentElement.requestFullscreen(); else await document.exitFullscreen(); } catch { /* Fullscreen may be blocked by the browser. */ } };
  const accent = prefs.nightMode ? '#ff3939' : (THEMES.find((t) => t.id === prefs.theme)?.color || '#f5f5f7');
  return <main className={'standby-shell' + (prefs.nightMode ? ' night-red' : '')} style={{ '--accent': accent } as React.CSSProperties}
    onPointerMove={reveal} onPointerDown={reveal}
    onTouchStart={(e) => { touchStart.current = e.touches[0].clientX; reveal(); }}
    onTouchEnd={(e) => { if (touchStart.current !== null) { const dx = e.changedTouches[0].clientX - touchStart.current; if (Math.abs(dx) > 55) setView((v) => ((v + (dx < 0 ? 1 : 3)) % 4) as View); touchStart.current = null; } }}
    onMouseDown={(e) => setDrag(e.clientX)} onMouseUp={(e) => { if (drag !== null && Math.abs(e.clientX - drag) > 70) setView((v) => ((v + (e.clientX < drag ? 1 : 3)) % 4) as View); setDrag(null); }}>
    <div className="ambient-glow" />
    <div className="view-track" style={{ transform: 'translateX(-' + view * 100 + 'vw)' }}>
      <section className="standby-view split-view">
        <div className="split-clock-slot" onClick={() => setClockStyle((s) => (s + 1) % 2)}>
          {clockStyle === 0 ? <AnalogClock date={now} /> : <div className="stacked-clock"><div>{now.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', hour12: !prefs.use24Hour }).replace(/ [AP]M/, '')}</div>{prefs.showSeconds && <small>{now.toLocaleTimeString('en-US', { second: '2-digit' })}</small>}<span>{now.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' })}</span></div>}
          <div className="slot-hint">Tap to change clock</div>
        </div>
        <div className="split-widget-slot" onWheel={(e) => { if (e.deltaY > 0) nextWidget(); else setWidget((n) => (n + 2) % 3); }}>
          <button className="widget-stack" onClick={nextWidget} aria-label="Next widget">
            {widget === 0 ? <CalendarWidget date={now} /> : widget === 1 ? <WeatherWidget weather={weather} /> : <FocusWidget seconds={remaining} running={running} toggle={() => setRunning((r) => !r)} reset={() => { setRunning(false); setRemaining(1500); }} />}
            <span className="stack-hint"><ChevronDown size={14} /> Tap to flip</span>
          </button><div className="widget-dots">{[0,1,2].map((i) => <span key={i} className={widget === i ? 'active' : ''} />)}</div>
        </div>
      </section>
      <section className="standby-view digital-view">
        <div className="corner-meta"><span>{now.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' })}</span><span>·</span><span>{weather.city} {weather.temp}°</span></div>
        <div className="hero-time">{time}</div><div className="digital-caption">A quieter moment.</div>
      </section>
      <section className="standby-view world-view">
        <div className="world-heading">Around the world</div>
        <div className="world-content">
          <svg className="world-map" viewBox="0 0 1000 500" role="img" aria-label="Stylized world map and day night terminator">
            <defs><pattern id="map-grid" width="50" height="50" patternUnits="userSpaceOnUse"><path d="M50 0H0V50" fill="none" stroke="currentColor" strokeOpacity=".08" /></pattern><linearGradient id="night-shade" x1="0" x2="1"><stop offset="0" stopColor="#080a10" stopOpacity=".02" /><stop offset="1" stopColor="#080a10" stopOpacity=".9" /></linearGradient></defs>
            <rect width="1000" height="500" fill="url(#map-grid)" />
            <g fill="currentColor" fillOpacity=".12" stroke="currentColor" strokeOpacity=".24" strokeWidth="2">
              <path d="M74 122l48-44 73-12 35 24 60 3 22 33-23 31-44 8-23 36-47 13-25 52-44-9-18-49-37-23-17-37z" />
              <path d="M264 272l43 8 28 46-7 64-36 69-28-24-14-65-25-48z" />
              <path d="M444 118l43-36 73 4 36 28 73-5 48 25 69-2 61 37-28 39-60 2-27 39-55 9-24 48-53 3-26-38-49-12-31-48-53-4-25-43-49-13z" />
              <path d="M524 254l55-16 54 25 17 55-34 91-50 39-39-57-28-73z" /><path d="M760 326l43-20 54 17 23 37-45 29-61-10-28-26z" />
            </g>
            <path d="M565 0 C480 100 510 190 545 260 C580 330 610 410 590 500 L1000 500 L1000 0Z" fill="url(#night-shade)" />
            <path d="M565 0 C480 100 510 190 545 260 C580 330 610 410 590 500" fill="none" stroke="var(--accent)" strokeOpacity=".5" strokeWidth="3" strokeDasharray="7 10" />
          </svg>
          <div className="city-list">{CITIES.map((c) => <div className="city-row" key={c.name}><span className="city-pin" /><div className="city-copy"><strong>{c.name}</strong><small>{c.code}</small></div><div className="city-time">{cityTime(c.zone, now, prefs.use24Hour)}</div><div className="city-offset">{cityOffset(c.zone, now)}</div></div>)}</div>
        </div><div className="world-footnote"><Waves size={14} /> Daylight moves across the globe.</div>
      </section>
      <section className="standby-view analog-view"><div className="analog-date">{now.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' })}</div><AnalogClock date={now} /><div className="analog-weather"><CloudSun size={18} /> {weather.temp}° · {weather.city}</div></section>
    </div>
    <div className={'pagination' + (visible ? ' is-visible' : '')}>{[0,1,2,3].map((i) => <button key={i} onClick={() => nextView(i as View)} className={view === i ? 'active' : ''} aria-label={'View ' + (i + 1)} />)}</div>
    <div className={'control-pill' + (visible || settings ? ' is-visible' : '')} onClick={(e) => e.stopPropagation()}>
      <button className="pill-icon" onClick={() => nextView(((view + 1) % 4) as View)} aria-label="Next view"><ChevronRight /></button><span className="pill-divider" />
      <button className={'pill-text' + (prefs.use24Hour ? ' selected' : '')} onClick={() => update({ use24Hour: !prefs.use24Hour })}>24H</button>
      <button className={'pill-text' + (prefs.showSeconds ? ' selected' : '')} onClick={() => update({ showSeconds: !prefs.showSeconds })}>SEC</button>
      <button className={'pill-icon' + (prefs.nightMode ? ' selected' : '')} onClick={() => update({ nightMode: !prefs.nightMode })} aria-label="Toggle red night mode"><Moon /></button>
      <button className="pill-icon" onClick={() => update({ theme: THEMES[(THEMES.findIndex((t) => t.id === prefs.theme) + 1) % THEMES.length].id })} aria-label="Change accent color"><Palette /></button>
      <button className="pill-icon" onClick={() => setSettings(true)} aria-label="Open settings"><Settings2 /></button>
      <button className="pill-icon" onClick={() => void toggleFullscreen()} aria-label="Toggle fullscreen">{fullscreen ? <Minimize /> : <Maximize />}</button>
    </div>
    {settings && <div className="settings-backdrop" onClick={() => setSettings(false)}><aside className="settings-panel" onClick={(e) => e.stopPropagation()}>
      <div className="settings-header"><div><span className="settings-eyebrow">STANDBY</span><h2>Settings</h2></div><button onClick={() => setSettings(false)} aria-label="Close settings"><X /></button></div>
      <label className="setting-label" htmlFor="city">Weather location</label><input id="city" className="city-input" value={prefs.city} onChange={(e) => update({ city: e.target.value })} placeholder="Use current location" /><p className="setting-help">Leave blank to use the location forecast when available.</p>
      <div className="setting-row"><div><strong>24-hour time</strong><small>Use a 24-hour clock</small></div><button className={'switch' + (prefs.use24Hour ? ' on' : '')} onClick={() => update({ use24Hour: !prefs.use24Hour })}><span /></button></div>
      <div className="setting-row"><div><strong>Show seconds</strong><small>Display seconds on digital faces</small></div><button className={'switch' + (prefs.showSeconds ? ' on' : '')} onClick={() => update({ showSeconds: !prefs.showSeconds })}><span /></button></div>
      <div className="setting-row"><div><strong>Hourly chime</strong><small>Optional; off by default</small></div><button className={'switch' + (prefs.chime ? ' on' : '')} onClick={() => update({ chime: !prefs.chime })}><span /></button></div>
      <label className="setting-label">Accent color</label><div className="theme-swatches">{THEMES.map((t) => <button key={t.id} title={t.label} aria-label={t.label} className={prefs.theme === t.id ? 'chosen' : ''} style={{ background: t.color }} onClick={() => update({ theme: t.id })} />)}</div>
      <div className="settings-foot"><span>{wakeSupported ? 'Display will stay awake' : 'Wake Lock unavailable in this browser'}</span><span>Made for the nightstand</span></div>
    </aside></div>}
  </main>;
}

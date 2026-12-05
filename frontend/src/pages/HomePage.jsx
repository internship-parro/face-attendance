import { useCallback, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import CameraView from '../components/CameraView';
import { isVoiceMuted, setVoiceMuted, speak } from '../lib/speech';

export default function HomePage() {
  const [muted, setMuted] = useState(() => isVoiceMuted());
  const [statusText, setStatusText] = useState('Looking for a face...');
  const [banner, setBanner] = useState(null);
  const [recentLogs, setRecentLogs] = useState([]);
  const lastMatchRef = useRef({ name: '', at: 0 });

  const handleToggleMute = () => {
    const next = !muted;
    setVoiceMuted(next);
    setMuted(next);
    if (!next && typeof window !== 'undefined' && window.speechSynthesis) {
      window.speechSynthesis.cancel();
      window.speechSynthesis.speak(new SpeechSynthesisUtterance('Voice guidance enabled'));
    }
  };

  const handleDescriptorReady = useCallback(async (descriptor) => {
    setStatusText('Checking match...');
    try {
      const res = await fetch('/api/recognize', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ embedding: descriptor }),
      });

      const data = await res.json().catch(() => ({}));

      if (!res.ok) {
        const errMsg = data.detail || data.message || 'Recognition failed. Please try again.';
        setBanner({ type: 'error', text: errMsg });
        setStatusText(errMsg);
        speak(errMsg, { cooldownMs: 3500 });
        return;
      }

      if (data.matched && data.full_name) {
        const staffName = data.full_name;
        const isCooldown = Boolean(data.cooldown_skipped);
        const now = Date.now();
        const isRepeatWithinCooldown =
          lastMatchRef.current.name === staffName && now - lastMatchRef.current.at < 5000;

        const msg = isCooldown
          ? `${staffName} already marked recently`
          : `Attendance marked for ${staffName}`;

        setBanner({ type: 'success', text: msg });
        setStatusText(msg);

        if (!isRepeatWithinCooldown) {
          lastMatchRef.current = { name: staffName, at: now };
          speak(msg, { cooldownMs: 3000 });
          setRecentLogs((prev) => [
            {
              id: `${staffName}-${now}`,
              name: staffName,
              time: new Date().toLocaleTimeString('en-IN', {
                timeZone: 'Asia/Kolkata',
                hour: '2-digit',
                minute: '2-digit',
                second: '2-digit',
              }),
              note: isCooldown ? 'Cooldown' : 'Logged',
            },
            ...prev.slice(0, 14),
          ]);
        }
      } else {
        const unknownMsg = 'Face not recognized. Please try again.';
        setBanner({ type: 'error', text: unknownMsg });
        setStatusText(unknownMsg);
        speak(unknownMsg, { cooldownMs: 3500 });
      }
    } catch (err) {
      const netMsg = 'Network error while connecting to attendance server.';
      setBanner({ type: 'error', text: netMsg });
      setStatusText(netMsg);
      speak(netMsg, { cooldownMs: 4000 });
    }
  }, []);

  return (
    <div className="min-h-screen bg-slate-900 text-slate-100">
      <header className="flex items-center justify-between border-b border-slate-800 px-5 py-4">
        <div>
          <h1 className="text-lg font-bold tracking-tight">Shop Face Attendance</h1>
          <p className="text-xs text-slate-400">Live camera recognition kiosk</p>
        </div>

        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={handleToggleMute}
            className="rounded-lg border border-slate-700 bg-slate-800 px-3 py-1.5 text-xs font-medium text-slate-200 hover:bg-slate-700"
          >
            {muted ? 'Voice: Off' : 'Voice: On'}
          </button>
          <Link
            to="/admin/login"
            className="rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-indigo-500"
          >
            Admin
          </Link>
        </div>
      </header>

      <main className="mx-auto grid max-w-5xl gap-6 p-5 md:grid-cols-3">
        <section className="space-y-4 md:col-span-2">
          <CameraView
            active={true}
            statusLabel={statusText}
            onDescriptorReady={handleDescriptorReady}
          />

          {banner && (
            <div
              className={`rounded-xl border px-4 py-3 text-sm font-medium ${
                banner.type === 'success'
                  ? 'border-emerald-700/60 bg-emerald-950/70 text-emerald-200'
                  : 'border-rose-700/60 bg-rose-950/70 text-rose-200'
              }`}
            >
              {banner.text}
            </div>
          )}
        </section>

        <aside className="rounded-2xl border border-slate-800 bg-slate-950/70 p-4">
          <h2 className="mb-3 text-sm font-semibold text-slate-200">Recent activity</h2>
          {recentLogs.length === 0 ? (
            <p className="text-xs text-slate-500">No scans recorded in this session yet.</p>
          ) : (
            <ul className="space-y-2.5">
              {recentLogs.map((item) => (
                <li
                  key={item.id}
                  className="flex items-center justify-between rounded-lg border border-slate-800/90 bg-slate-900 px-3 py-2 text-xs"
                >
                  <div>
                    <p className="font-semibold text-slate-100">{item.name}</p>
                    <p className="text-slate-400">{item.time}</p>
                  </div>
                  <span className="rounded bg-slate-800 px-2 py-0.5 text-[11px] text-emerald-300">
                    {item.note}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </aside>
      </main>
    </div>
  );
}
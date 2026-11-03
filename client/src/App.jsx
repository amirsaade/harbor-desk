import { useEffect, useState } from 'react';

export default function App() {
  const [health, setHealth] = useState('checking');

  useEffect(() => {
    let cancelled = false;

    fetch('/api/health')
      .then((response) => (response.ok ? response.json() : Promise.reject(new Error('offline'))))
      .then(() => {
        if (!cancelled) setHealth('ready');
      })
      .catch(() => {
        if (!cancelled) setHealth('offline');
      });

    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <main className="shell">
      <p className="eyebrow">Local desk</p>
      <h1>Harbor</h1>
      <p className="lede">Field notes stored on this machine.</p>
      <p className={`status status-${health}`} role="status">
        {health === 'ready' && 'API is ready.'}
        {health === 'checking' && 'Checking the API…'}
        {health === 'offline' && 'API is offline. Start it with npm run dev.'}
      </p>
    </main>
  );
}

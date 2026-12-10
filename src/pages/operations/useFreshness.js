import { useEffect, useState } from 'react';

const FEED_EVERY_MS = 30000;
const STALE_AFTER_MS = 2 * 60000;

// When the figures last arrived, and whether they are still fresh (audit T5, Annex 24.10). The demo "feed"
// arrives every 30 seconds while the browser is online; with no update for 2 minutes the figures are stale,
// and offline the connection is lost.
export default function useFreshness() {
  const [updatedAt, setUpdatedAt] = useState(() => new Date());
  const [now, setNow] = useState(() => new Date());
  const [online, setOnline] = useState(() => navigator.onLine);

  useEffect(() => {
    const feed = setInterval(() => { if (navigator.onLine) setUpdatedAt(new Date()); }, FEED_EVERY_MS);
    const clock = setInterval(() => setNow(new Date()), 15000);
    const goOnline = () => { setOnline(true); setUpdatedAt(new Date()); };
    const goOffline = () => setOnline(false);
    window.addEventListener('online', goOnline);
    window.addEventListener('offline', goOffline);
    return () => {
      clearInterval(feed);
      clearInterval(clock);
      window.removeEventListener('online', goOnline);
      window.removeEventListener('offline', goOffline);
    };
  }, []);

  const state = !online ? 'offline' : now - updatedAt > STALE_AFTER_MS ? 'stale' : 'live';
  return { updatedAt, now, state };
}

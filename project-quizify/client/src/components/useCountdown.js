import { useEffect, useState } from 'react';

// Counts down to a server timestamp. `serverNow` corrects for clock differences
// between the server and this browser.
export default function useCountdown(endsAt, serverNow) {
  const [left, setLeft] = useState(0);

  useEffect(() => {
    if (!endsAt) return undefined;
    const offset = serverNow ? serverNow - Date.now() : 0;
    const tick = () => setLeft(Math.max(0, Math.ceil((endsAt - (Date.now() + offset)) / 1000)));
    tick();
    const id = setInterval(tick, 250);
    return () => clearInterval(id);
  }, [endsAt, serverNow]);

  return left;
}

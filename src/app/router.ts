import { useEffect, useState } from 'react';

/** Hash-Routing (funktioniert auf GitHub Pages und offline ohne Server-Regeln). */
export function currentPath() {
  const h = location.hash.replace(/^#/, '');
  return h.startsWith('/') ? h : '/' + h;
}

export function navigate(path: string, replace = false) {
  const url = '#' + path;
  if (replace) history.replaceState(null, '', url);
  else location.hash = path;
  if (replace) window.dispatchEvent(new HashChangeEvent('hashchange'));
}

export function useRoute(): string[] {
  const [p, setP] = useState(currentPath());
  useEffect(() => {
    const h = () => setP(currentPath());
    window.addEventListener('hashchange', h);
    return () => window.removeEventListener('hashchange', h);
  }, []);
  return p.split('/').filter(Boolean).map(decodeURIComponent);
}

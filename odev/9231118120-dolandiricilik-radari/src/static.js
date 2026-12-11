// Maps a URL path to a public file name. Pure string logic (no OS path module), so it works
// the same on Windows, where path.normalize('/style.css') would give '\\style.css'.
export const PUBLIC_FILES = new Set(['index.html', 'app.js', 'style.css', 'catalog.json']);

export function resolveStatic(pathname) {
  const name = String(pathname || '/').replace(/^\/+/, '') || 'index.html';
  return PUBLIC_FILES.has(name) ? name : null;
}

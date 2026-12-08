// Applies the saved theme before first paint (external file: the CSP forbids inline scripts).
try {
  const saved = localStorage.getItem('kd-theme');
  if (saved === 'light' || saved === 'dark') document.documentElement.dataset.theme = saved;
} catch {}

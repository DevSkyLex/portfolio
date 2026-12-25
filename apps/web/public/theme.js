// Applies the saved theme and display before the first paint: a blocking external script (the CSP forbids inline ones).
// Same rule as ThemeService: "dark" by default, "system" follows the device.
(() => {
  let theme = 'dark';
  try {
    const mode = localStorage.getItem('theme');
    if (mode === 'light') theme = 'light';
    else if (mode === 'system' && matchMedia('(prefers-color-scheme: light)').matches)
      theme = 'light';
  } catch {
    // Storage refused (private mode): dark, as the service does.
  }
  const root = document.documentElement;
  root.setAttribute('data-theme', theme);
  // The display that the reader asked for, with the values of AccessibilityService.
  const display = {
    motion: ['less'],
    text: ['125', '150'],
    spacing: ['wide'],
    font: ['legible'],
    contrast: ['more'],
    links: ['underlined'],
    focus: ['strong'],
  };
  let asked = {};
  try {
    asked = JSON.parse(localStorage.getItem('display')) || {};
  } catch {
    // Storage refused, or not ours: the design, and what the device asks for.
  }
  for (const setting in display) {
    if (display[setting].includes(asked[setting]))
      root.setAttribute('data-' + setting, asked[setting]);
  }
  if (matchMedia('(prefers-contrast: more)').matches) root.setAttribute('data-contrast', 'more');
  // Successful router activation sets data-app. A failed script or public snapshot leaves this unset, so prerendered
  // content becomes readable even when Angular cannot activate the public route. The wait starts once the page has
  // loaded, its scripts included: on a slow connection the answers would unfold, then fold back when Angular starts.
  root.setAttribute('data-js', '');
  const reveal = () => {
    if (!root.hasAttribute('data-app')) root.removeAttribute('data-js');
  };
  addEventListener('load', () => setTimeout(reveal, 4000));
  setTimeout(reveal, 15000);
})();

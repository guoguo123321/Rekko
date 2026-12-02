// Global page mask. Keep native navigation and let every new document reveal itself.
(() => {
  const root = document.documentElement;
  const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
  if (motion.matches) return;

  const entering = 'joyo-page-transition--entering';
  const leaving = 'joyo-page-transition--leaving';
  let releaseTimer;
  let released = false;

  const reveal = () => {
    released = true;
    clearTimeout(releaseTimer);
    // Entrance readiness must never uncover an outgoing page during navigation.
    root.classList.remove(entering);
  };

  const restore = () => {
    root.classList.remove(leaving);
    reveal();
  };

  root.classList.add('joyo-page-transition');
  root.classList.add(entering);
  // A third-party resource must never leave the storefront covered indefinitely.
  releaseTimer = setTimeout(reveal, 800);
  const ready = () => {
    if (released) return;
    // Allow the initial covered frame to paint, then reveal without waiting for media or apps.
    requestAnimationFrame(() => requestAnimationFrame(reveal));
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', ready, { once: true });
  else ready();
  window.addEventListener('pageshow', (event) => {
    if (event.persisted) restore();
  });
  // Recover on a cancelled/failed navigation, rather than guessing with a timer.
  window.navigation?.addEventListener('navigateerror', restore);
  motion.addEventListener('change', () => {
    if (motion.matches) restore();
  });

  // Show the veil while a regular same-origin link loads; never delay or hijack it.
  window.addEventListener('click', (event) => {
    if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || motion.matches) return;
    const link = event.target instanceof Element ? event.target.closest('a[href]') : null;
    if (!(link instanceof HTMLAnchorElement) || link.hasAttribute('download') || link.relList.contains('external')) return;
    const target = link.getAttribute('target') || document.querySelector('base[target]')?.getAttribute('target');
    if (target && target !== '_self') return;
    const url = new URL(link.href);
    if (url.origin !== location.origin || !/^https?:$/.test(url.protocol)) return;
    if (url.pathname === location.pathname && url.search === location.search) return;
    // Transaction and account endpoints keep their own platform navigation behavior.
    if (/^\/(?:checkouts?|account|customer_authentication)(?:\/|$)/.test(url.pathname) || /\/cart\/(?:add|change|update|clear)(?:\.|\/|$)/.test(url.pathname)) return;
    root.classList.add(leaving);
  });
})();

// Keeps the game inside the REAL visible area of the screen.
//
// On phones, 100vh / h-screen is the "large" viewport: it can be taller than what
// you actually see when the browser's address bar is showing, so the bottom of the
// page (our touch buttons) ends up hidden. window.visualViewport tells us the size
// of the part that is really on screen, so we copy it into CSS variables:
//   --vvw / --vvh          visible width / height in px
//   --vv-top / --vv-left   where the visible part starts (when the page is pinch-scrolled)
// CSS falls back to 100dvh (dynamic viewport height) if JavaScript hasn't run yet.

export function installViewportTracking(): void {
  if (typeof window === 'undefined') return;
  const root = document.documentElement;

  const update = () => {
    const vv = window.visualViewport;
    // Ignore pinch-zoom scale: we only care about the layout size.
    const w = vv ? vv.width : window.innerWidth;
    const h = vv ? vv.height : window.innerHeight;
    const top = vv ? vv.offsetTop : 0;
    const left = vv ? vv.offsetLeft : 0;
    root.style.setProperty('--vvw', `${Math.round(w)}px`);
    root.style.setProperty('--vvh', `${Math.round(h)}px`);
    root.style.setProperty('--vv-top', `${Math.round(top)}px`);
    root.style.setProperty('--vv-left', `${Math.round(left)}px`);
  };

  update();
  window.addEventListener('resize', update);
  window.addEventListener('orientationchange', () => {
    update();
    // Some browsers report the old size during the rotation; re-check shortly after.
    window.setTimeout(update, 150);
    window.setTimeout(update, 500);
  });
  const vv = window.visualViewport;
  if (vv) {
    vv.addEventListener('resize', update);
    vv.addEventListener('scroll', update);
  }
  document.addEventListener('fullscreenchange', () => {
    update();
    window.setTimeout(update, 200);
  });
}

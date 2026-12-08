import {createRoot} from 'react-dom/client';
import '@fontsource/silkscreen/400.css';
import '@fontsource/silkscreen/700.css';
import '@fontsource/space-grotesk/400.css';
import '@fontsource/space-grotesk/600.css';
import '@fontsource/space-grotesk/700.css';
import './index.css';
import App from './App';
import {installViewportTracking} from './viewport';

installViewportTracking();

// Mobile: no pinch-zoom, double-tap zoom or rubber-band scrolling while playing.
// (iOS Safari ignores the viewport "user-scalable" flag, so we block gestures.)
const stop = (e: Event) => e.preventDefault();
document.addEventListener('gesturestart', stop);
document.addEventListener('gesturechange', stop);
document.addEventListener('gestureend', stop);
document.addEventListener(
  'touchmove',
  (e: TouchEvent) => {
    if (e.touches.length > 1) e.preventDefault();
  },
  {passive: false},
);
let lastTouchEnd = 0;
document.addEventListener(
  'touchend',
  (e: TouchEvent) => {
    const now = Date.now();
    if (now - lastTouchEnd < 300) e.preventDefault();
    lastTouchEnd = now;
  },
  {passive: false},
);
document.addEventListener('contextmenu', (e) => {
  if ('ontouchstart' in window) e.preventDefault();
});

const root = createRoot(document.getElementById('root')!);

root.render(
  <div
    style={{
      position: 'relative',
      width: 'var(--vvw, 100dvw)',
      height: 'var(--vvh, 100dvh)',
      overflow: 'hidden',
    }}>
    <App />
  </div>,
);

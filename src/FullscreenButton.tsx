import React, {useEffect, useState} from 'react';
import {Maximize, Minimize} from 'lucide-react';

// Fullscreen toggle. On phones, fullscreen hides the browser's address bar and the
// status bar, which gives the game the whole screen. Where the browser allows it
// (Android Chrome, inside fullscreen) we also lock the screen to landscape.
// iPhone Safari can't do fullscreen for web pages, so the button hides itself there;
// "Add to Home Screen" (the web app manifest) is the chrome-less option on iPhone.

type FsDoc = Document & {
  webkitFullscreenElement?: Element | null;
  webkitExitFullscreen?: () => Promise<void> | void;
};
type FsEl = HTMLElement & {
  webkitRequestFullscreen?: () => Promise<void> | void;
};

const fsElement = () => {
  const d = document as FsDoc;
  return d.fullscreenElement ?? d.webkitFullscreenElement ?? null;
};

export const fullscreenSupported = () => {
  if (typeof document === 'undefined') return false;
  const el = document.documentElement as FsEl;
  return typeof el.requestFullscreen === 'function' || typeof el.webkitRequestFullscreen === 'function';
};

export async function toggleFullscreen(): Promise<void> {
  const d = document as FsDoc;
  try {
    if (fsElement()) {
      if (d.exitFullscreen) await d.exitFullscreen();
      else if (d.webkitExitFullscreen) await d.webkitExitFullscreen();
      try {
        (screen.orientation as ScreenOrientation & {unlock?: () => void})?.unlock?.();
      } catch {
        /* ignore */
      }
      return;
    }
    const el = d.documentElement as FsEl;
    if (el.requestFullscreen) await el.requestFullscreen({navigationUI: 'hide'});
    else if (el.webkitRequestFullscreen) await el.webkitRequestFullscreen();
    const orientation = screen.orientation as ScreenOrientation & {
      lock?: (o: string) => Promise<void>;
    };
    if (orientation && typeof orientation.lock === 'function') {
      try {
        await orientation.lock('landscape');
      } catch {
        /* Not allowed on this device/browser: that's fine. */
      }
    }
  } catch {
    /* Fullscreen refused (e.g. not from a user tap): ignore. */
  }
}

export function FullscreenButton({className = ''}: {className?: string}) {
  const [isFs, setIsFs] = useState(false);
  const [supported, setSupported] = useState(false);

  useEffect(() => {
    setSupported(fullscreenSupported());
    const onChange = () => setIsFs(Boolean(fsElement()));
    document.addEventListener('fullscreenchange', onChange);
    document.addEventListener('webkitfullscreenchange', onChange);
    return () => {
      document.removeEventListener('fullscreenchange', onChange);
      document.removeEventListener('webkitfullscreenchange', onChange);
    };
  }, []);

  if (!supported) return null;
  return (
    <button
      type="button"
      data-testid="fullscreen-button"
      aria-label={isFs ? 'Leave fullscreen' : 'Fullscreen'}
      onClick={() => {
        void toggleFullscreen();
      }}
      className={`min-h-[48px] px-3 py-2 rounded-lg bg-[#1B1438] hover:bg-[#39286E] text-[#E0F7FF] border border-[#39286E] font-bold text-xs sm:text-sm flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${className}`}>
      {isFs ? <Minimize size={15} /> : <Maximize size={15} />}
      <span className="whitespace-nowrap">{isFs ? 'Exit Fullscreen' : 'Fullscreen'}</span>
    </button>
  );
}

/** What kind of browser this is, for the few things that differ. Browser only. */

/** Opened from the home screen rather than in a tab. */
export function isStandalone(): boolean {
  return (
    window.matchMedia("(display-mode: standalone)").matches ||
    // iOS Safari's non-standard flag for home-screen apps
    (window.navigator as Navigator & { standalone?: boolean }).standalone === true
  );
}

export function isIos(): boolean {
  const nav = window.navigator;
  // iPadOS 13+ Safari reports a desktop (Macintosh) UA, so also detect an iPad
  // by its touch capability — otherwise the hint stays hidden on iPads.
  return /iPad|iPhone|iPod/.test(nav.userAgent) || (nav.platform === "MacIntel" && nav.maxTouchPoints > 1);
}

export function isIosSafari(): boolean {
  const ua = window.navigator.userAgent;
  // Exclude in-app browsers that can't add to home screen
  return isIos() && /Safari/.test(ua) && !/CriOS|FxiOS|EdgiOS|OPiOS/.test(ua);
}

/** 16.4 was the first iOS to give home-screen apps notifications. */
export function iosCanNotify(): boolean {
  const v = /Version\/(\d+)\.(\d+)/.exec(window.navigator.userAgent);
  return !!v && Number(v[1]) * 100 + Number(v[2]) >= 1604;
}

export const isAndroid = () => /Android/.test(window.navigator.userAgent);

/** They asked their phone to spare their data: send nothing they didn't ask for. */
export const savesData = (): boolean =>
  !!(window.navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData;

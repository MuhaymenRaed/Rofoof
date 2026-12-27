/**
 * Run `fn` once the browser has nothing better to do — after hydration and the
 * first paint, so nothing optional competes with the page for its first second.
 * The timeout is the cap: a phone that is never idle still gets to it.
 */
export function whenIdle(fn: () => void, timeout = 1500): () => void {
  const w = window as Window & {
    requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number;
    cancelIdleCallback?: (id: number) => void;
  };
  if (w.requestIdleCallback) {
    const id = w.requestIdleCallback(fn, { timeout });
    return () => w.cancelIdleCallback?.(id);
  }
  const id = window.setTimeout(fn, 350);
  return () => window.clearTimeout(id);
}

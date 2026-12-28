/**
 * Hearts this device has changed and the account hasn't confirmed yet.
 *
 * A signed-in customer's favourites are the account's (the `favorites` table);
 * the list in localStorage is only what to show until they arrive. Merging that
 * list into the account is how a removed product used to come back: any other
 * phone still holding the old list wrote it in again each time it opened the
 * shop. So a device sends what was tapped on it, and nothing else — which is
 * also what lets a tap lost to a dropped connection be sent again.
 */

const KEY = "rofoof.wish.changes";

export interface WishChanges {
  /** whose they are: an account, or null for a guest, who takes them along when signing in */
  of: string | null;
  /** product id → hearted (true) or un-hearted (false) */
  set: Record<string, boolean>;
}

export function readWishChanges(): WishChanges | null {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) ?? "null") as Partial<WishChanges> | null;
    if (!raw || typeof raw !== "object") return null;
    return {
      of: typeof raw.of === "string" ? raw.of : null,
      set: raw.set && typeof raw.set === "object" ? raw.set : {},
    };
  } catch {
    return null;
  }
}

export function writeWishChanges(next: WishChanges | null) {
  try {
    if (next) localStorage.setItem(KEY, JSON.stringify(next));
    else localStorage.removeItem(KEY);
  } catch {
    /* storage blocked: the tap still counts, it just can't be sent twice */
  }
}

/** Forget the ones the account now has, unless they were changed again since. */
export function wishChangesSent(of: string, sent: Record<string, boolean>) {
  const now = readWishChanges();
  if (now?.of !== of) return;
  const set = Object.fromEntries(Object.entries(now.set).filter(([id, on]) => sent[id] !== on));
  writeWishChanges({ of, set });
}

export function applyWishChanges(ids: string[], set: Record<string, boolean>): string[] {
  const kept = ids.filter((id) => set[id] !== false);
  const added = Object.keys(set).filter((id) => set[id] && !kept.includes(id));
  return [...added, ...kept];
}

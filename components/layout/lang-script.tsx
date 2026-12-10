import "server-only";

/**
 * Applies the saved language/direction during <head> parsing, so an English
 * visitor never sees a flash of RTL before hydration. next-themes handles the
 * theme the same way.
 *
 * This is a Server Component (no "use client"): the tag is emitted only in the
 * server HTML and never re-rendered on the client, which is what avoids React's
 * "Encountered a script tag while rendering React component" warning — the
 * sibling <JsonLd> server component is warning-free for the same reason.
 *
 * It also marks weak phones with `data-fx="lite"` before anything paints, so
 * the glass surfaces are solid from the first frame instead of being switched
 * off after hydration (see LITE MODE in globals.css). Memory first: Chrome
 * reports it in steps (…, 2, 4, 8), and ≤ 2 GB is where a scroll under a blur
 * starts dropping frames. Cores ≤ 2 catches what doesn't report memory.
 * Safari reports neither honestly and is never marked, which is right for the
 * iPhones that use it.
 */
const CODE = `
(function () {
  try {
    var l = localStorage.getItem('rofoof.lang') || 'ar';
    document.documentElement.lang = l;
    document.documentElement.dir = l === 'ar' ? 'rtl' : 'ltr';
  } catch (e) {}
  try {
    var n = navigator, c = n.connection;
    if ((n.deviceMemory && n.deviceMemory <= 2) ||
        (n.hardwareConcurrency && n.hardwareConcurrency <= 2) ||
        (c && c.saveData)) {
      document.documentElement.setAttribute('data-fx', 'lite');
    }
  } catch (e) {}
})();
`;

export function LangScript() {
  return <script suppressHydrationWarning dangerouslySetInnerHTML={{ __html: CODE }} />;
}

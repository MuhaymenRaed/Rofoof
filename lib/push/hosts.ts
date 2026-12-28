/** The push services browsers really use: Chrome, Edge and Samsung on Android,
 *  Firefox, Safari, Edge on Windows. */
const SERVICES = /^(fcm\.googleapis\.com|([\w-]+\.)*(push\.services\.mozilla\.com|push\.apple\.com|notify\.windows\.com))$/;

/**
 * An address a browser gave us to send its notifications to, or null.
 *
 * Anyone may register one, and the server then posts to it, so it has to be a
 * push service and nothing else: never an address of the caller's own choosing.
 */
export function pushUrl(endpoint: string): URL | null {
  let url: URL;
  try {
    url = new URL(endpoint);
  } catch {
    return null;
  }
  const plain = url.protocol === "https:" && !url.port && !url.username && !url.password;
  return plain && SERVICES.test(url.hostname) ? url : null;
}

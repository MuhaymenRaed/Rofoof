/**
 * The last few orders placed or looked up on this device, by someone without an
 * account: what lets the bell tell them their order has shipped. Each is the
 * same pair the tracking page asks for, a code and the phone it was placed with,
 * so nothing here opens more than its owner could already open by hand.
 */

const KEY = "rofoof.orders";
/** Fired on the window when the list changes. */
export const DEVICE_ORDERS_EVENT = "rofoof:orders";
/** The bell's request takes no more than this; see app/api/bell. */
export const MAX_DEVICE_ORDERS = 5;
/** An order this old has long since arrived. */
const KEEP_MS = 45 * 24 * 60 * 60 * 1000;

export interface DeviceOrder {
  code: string;
  phone: string;
  at: number;
}

const isOrder = (o: unknown): o is DeviceOrder => {
  const x = o as DeviceOrder | null;
  return !!x && typeof x.code === "string" && typeof x.phone === "string" && typeof x.at === "number";
};

export function deviceOrders(): DeviceOrder[] {
  try {
    const list: unknown = JSON.parse(localStorage.getItem(KEY) ?? "[]");
    if (!Array.isArray(list)) return [];
    return list.filter(isOrder).filter((o) => Date.now() - o.at < KEEP_MS).slice(0, MAX_DEVICE_ORDERS);
  } catch {
    return [];
  }
}

export function rememberOrder(code: string, phone: string) {
  const rest = deviceOrders().filter((o) => o.code !== code);
  try {
    localStorage.setItem(
      KEY,
      JSON.stringify([{ code, phone, at: Date.now() }, ...rest].slice(0, MAX_DEVICE_ORDERS)),
    );
  } catch {
    /* storage blocked: they can still track it by hand */
  }
  window.dispatchEvent(new Event(DEVICE_ORDERS_EVENT));
}

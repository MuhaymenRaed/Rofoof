import type { BellMessage } from "./bell";

/** An account a message can be sent to. */
export interface Recipient {
  id: string;
  name: string;
  phone: string;
}

export interface SentNotification {
  message: BellMessage;
  /** null = everyone */
  to: Recipient | null;
}

/** The same limits as the table's CHECKs. */
export const NOTIFICATION_TITLE_MAX = 120;
export const NOTIFICATION_BODY_MAX = 600;

/** A path inside the shop, or nothing: "//other-site" is another site too, and
 *  so is "/<tab>/other-site" once a browser has dropped the tab. */
export const NOTIFICATION_LINK_RE = /^(\/([^/\\\s]\S*)?)?$/;

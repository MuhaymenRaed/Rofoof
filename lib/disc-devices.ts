import type { DictKey } from "./i18n";

/**
 * Everything a disc goes into, for the list a disc medal is ordered from. The
 * names are the makers' own, the same in both languages, and an order keeps the
 * name itself: nothing here has to stay for an old order to be read.
 */
export const DISC_DEVICES: { group: string | DictKey; devices: string[] }[] = [
  {
    group: "PlayStation",
    devices: ["PlayStation 1", "PlayStation 2", "PlayStation 3", "PlayStation 4", "PlayStation 5", "PSP"],
  },
  { group: "Xbox", devices: ["Xbox", "Xbox 360", "Xbox One", "Xbox Series X"] },
  {
    // The Switch takes cards, not discs, but people do ask for its games.
    group: "Nintendo",
    devices: ["GameCube", "Wii", "Wii U", "Nintendo Switch", "Nintendo Switch 2"],
  },
  { group: "special.disc.group.computer", devices: ["PC", "Mac"] },
  { group: "Sega", devices: ["Dreamcast", "Sega Saturn", "Sega CD"] },
  {
    group: "special.disc.group.old",
    devices: [
      "3DO",
      "Neo Geo CD",
      "TurboGrafx-CD (PC Engine)",
      "PC-FX",
      "Atari Jaguar CD",
      "Amiga CD32",
      "Philips CD-i",
      "FM Towns Marty",
      "Apple Pippin",
    ],
  },
  {
    group: "special.disc.group.players",
    devices: ["Blu-ray", "4K Ultra HD Blu-ray", "DVD", "HD DVD", "VCD", "LaserDisc", "Music CD"],
  },
];

/** Not on the list: the customer names it in the notes. */
export const OTHER_DEVICE = "Other";

/** A disc order's device in words, or that there is none to go by. */
export const deviceLabel = (device: string, t: (key: DictKey) => string) =>
  device === OTHER_DEVICE ? t("special.disc.deviceOther") : device || t("special.disc.deviceNone");

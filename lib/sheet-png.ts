import { variantUrlFor } from "@/lib/media";
import { SHEET, type PieceSize } from "@/lib/special";

/**
 * A sticker sheet as a picture to keep or to print: the paper the order window
 * shows, header, trim line, crop marks and all, without the outlines of its free
 * places. Drawn in the browser from the pictures themselves.
 *
 * The measures are SheetPreview's (components/special/pieces.tsx), in parts of
 * the paper: what the customer saw is what is saved. Change them together.
 */

export interface SheetArt {
  size: PieceSize;
  designs: { src: string; copies: number }[];
}

/** Across an A4 page: at 300 dots an inch for the printer, half that to keep. */
const PAPER_PX = { print: 2480, keep: 1240 } as const;
/** The stored width that fills one place on it. */
const PICTURE_PX = { print: 800, keep: 400 } as const;
const RATIO = 0.71;

type Pen = CanvasRenderingContext2D;

/** A box with its corners rounded by a share of each side, as CSS does it. */
function rounded(pen: Pen, x: number, y: number, w: number, h: number, rx: number, ry: number) {
  const quarter = Math.PI / 2;
  pen.beginPath();
  pen.ellipse(x + rx, y + ry, rx, ry, 0, 2 * quarter, 3 * quarter);
  pen.ellipse(x + w - rx, y + ry, rx, ry, 0, 3 * quarter, 4 * quarter);
  pen.ellipse(x + w - rx, y + h - ry, rx, ry, 0, 0, quarter);
  pen.ellipse(x + rx, y + h - ry, rx, ry, 0, quarter, 2 * quarter);
  pen.closePath();
}

/** A design, tried again a few times: any request can drop on the way. */
async function loadPicture(src: string, width: number): Promise<HTMLImageElement> {
  const url = variantUrlFor(src, width);
  for (let turn = 0; ; turn++) {
    try {
      const res = await fetch(url);
      if (!res.ok) throw new Error(`picture ${res.status}`);
      const local = URL.createObjectURL(await res.blob());
      const img = new Image();
      img.src = local;
      await img.decode().finally(() => URL.revokeObjectURL(local));
      return img;
    } catch (error) {
      if (turn === 3) throw error;
      await new Promise((resolve) => window.setTimeout(resolve, 500 * 2 ** turn));
    }
  }
}

/** Rejects when a design won't load: a sheet with holes in it is worse than none. */
export async function sheetPng(
  { size, designs }: SheetArt,
  { use, brand, title, rtl }: { use: keyof typeof PAPER_PX; brand: string; title: string; rtl: boolean },
): Promise<Blob> {
  const family = getComputedStyle(document.body).fontFamily;
  const pictures = new Map<string, HTMLImageElement>();
  await Promise.all([
    ...[...new Set(designs.map((d) => d.src))].map(async (src) =>
      pictures.set(src, await loadPicture(src, PICTURE_PX[use])),
    ),
    ...[900, 700].map((weight) => document.fonts.load(`${weight} 40px ${family}`, brand + title)),
  ]);

  const W = PAPER_PX[use];
  const H = Math.round(W / RATIO);
  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const pen = canvas.getContext("2d");
  if (!pen) throw new Error("no canvas");
  pen.imageSmoothingQuality = "high";
  pen.fillStyle = "#fff";
  pen.fillRect(0, 0, W, H);

  // The header: the shop's name at the reading side, what this is opposite.
  const purple = pen.createLinearGradient(0, 0, W, 0);
  purple.addColorStop(0, "#7e22ce");
  purple.addColorStop(1, "#c026d3");
  pen.fillStyle = purple;
  pen.fillRect(0, 0, W, H * 0.085);
  pen.fillStyle = "#fff";
  pen.direction = rtl ? "rtl" : "ltr";
  const write = (text: string, weight: number, height: number, atStart: boolean) => {
    pen.font = `${weight} ${height * W}px ${family}`;
    pen.textAlign = atStart ? "start" : "end";
    const { fontBoundingBoxAscent: up, fontBoundingBoxDescent: down } = pen.measureText(text);
    pen.fillText(text, W * (atStart === rtl ? 0.95 : 0.05), (H * 0.085 + up - down) / 2);
  };
  write(brand, 900, 0.054, true);
  write(title, 700, 0.042, false);

  // Where the paper is trimmed, and the marks at its corners.
  pen.strokeStyle = "#d4d4d8";
  pen.lineWidth = W * 0.0025;
  pen.setLineDash([W * 0.01, W * 0.007]);
  rounded(pen, W * 0.015, H * 0.015, W * 0.97, H * 0.97, W * 0.0194, H * 0.0194);
  pen.stroke();
  pen.setLineDash([]);
  pen.strokeStyle = "#18181b";
  pen.lineWidth = W * 0.003;
  for (const [x, inX] of [[W * 0.035, 1], [W * 0.965, -1]])
    for (const [y, inY] of [[H * 0.11, 1], [H * 0.965, -1]]) {
      pen.beginPath();
      pen.moveTo(x + inX * W * 0.045, y);
      pen.lineTo(x, y);
      pen.lineTo(x, y + inY * H * 0.035);
      pen.stroke();
    }

  // The stickers, copy by copy, from the reading side.
  const { cols, rows, capacity } = SHEET[size];
  const [gridW, gridH] = [W * 0.86, H * 0.79];
  const gap = size === "large" ? 0.022 : 0.03;
  const w = (gridW * (1 - gap * (cols - 1))) / cols;
  const h = (gridH * (1 - gap * (rows - 1))) / rows;
  const edge = W * 0.006;
  const places = designs.flatMap((d) => Array.from({ length: d.copies }, () => d.src)).slice(0, capacity);
  places.forEach((src, i) => {
    const col = i % cols;
    const x = W * 0.07 + (rtl ? cols - 1 - col : col) * (w + gridW * gap);
    const y = H * 0.14 + Math.floor(i / cols) * (h + gridH * gap);
    pen.save();
    pen.shadowColor = "rgb(0 0 0 / 0.28)";
    pen.shadowBlur = W * 0.009;
    pen.shadowOffsetY = W * 0.003;
    pen.fillStyle = "#fff";
    rounded(pen, x, y, w, h, w * 0.18, h * 0.18);
    pen.fill();
    pen.restore();

    // The picture fills its place, inside the white edge it is cut with.
    const [iw, ih] = [w - 2 * edge, h - 2 * edge];
    const img = pictures.get(src)!;
    const zoom = Math.max(iw / img.naturalWidth, ih / img.naturalHeight);
    const [pw, ph] = [img.naturalWidth * zoom, img.naturalHeight * zoom];
    pen.save();
    rounded(pen, x + edge, y + edge, iw, ih, w * 0.18 - edge, h * 0.18 - edge);
    pen.clip();
    pen.drawImage(img, x + (w - pw) / 2, y + (h - ph) / 2, pw, ph);
    pen.restore();
  });

  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/png"));
  // An iPhone counts canvases against the tab until they are gone.
  canvas.width = canvas.height = 0;
  if (!blob) throw new Error("no png");
  return blob;
}

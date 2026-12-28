"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { toWebpVariants, MAX_UPLOAD_BYTES, type SizedResult, type WebpResult } from "@/lib/webp";

export interface Artwork {
  id: string;
  full: WebpResult;
  variants: SizedResult[];
  preview: string;
}

/**
 * The customer's pictures for one request, converted in the browser the moment
 * they're picked (lib/webp.ts) and uploaded only when they press Add — so a
 * design tried and discarded never reaches the bucket.
 */
export function useArtworks() {
  const [arts, setArts] = useState<Artwork[]>([]);
  const [converting, setConverting] = useState(false);
  const [tooBig, setTooBig] = useState(false);
  const live = useRef<Artwork[]>([]);
  useEffect(() => {
    live.current = arts;
  }, [arts]);
  useEffect(() => () => live.current.forEach((a) => URL.revokeObjectURL(a.preview)), []);

  const add = useCallback(async (files: File[], room: number): Promise<string[]> => {
    setTooBig(false);
    setConverting(true);
    const ids: string[] = [];
    try {
      for (const f of files.slice(0, room)) {
        if (!f.type.startsWith("image/") && f.type !== "") continue;
        if (f.size > MAX_UPLOAD_BYTES) {
          setTooBig(true);
          continue;
        }
        const { full, variants } = await toWebpVariants(f);
        const art: Artwork = {
          id: crypto.randomUUID(),
          full,
          variants,
          // The smallest variant: a sheet can show thirty of these at once.
          preview: URL.createObjectURL((variants[0] ?? full).blob),
        };
        ids.push(art.id);
        // One at a time, so a preview appears as soon as its picture is ready
        // rather than all of them after the last.
        setArts((prev) => [...prev, art]);
      }
    } finally {
      setConverting(false);
    }
    return ids;
  }, []);

  const remove = useCallback((ids: string[]) => {
    if (ids.length === 0) return;
    live.current.forEach((a) => ids.includes(a.id) && URL.revokeObjectURL(a.preview));
    setArts((prev) => prev.filter((a) => !ids.includes(a.id)));
  }, []);

  const previewOf = useMemo(() => {
    const m = new Map(arts.map((a) => [a.id, a.preview]));
    return (id: string) => m.get(id) ?? "";
  }, [arts]);

  return { arts, add, remove, previewOf, converting, tooBig };
}

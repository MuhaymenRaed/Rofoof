import { CUSTOM_TYPE_ICON } from "@/components/icons";
import type { SpecialKind } from "@/lib/special";

/** A special product kind's badge: its icon on the custom-order gradient. */
export function KindMark({ kind, size = 18 }: { kind: SpecialKind; size?: number }) {
  const Icon = CUSTOM_TYPE_ICON[kind];
  return (
    <span
      className="grid h-10 w-10 shrink-0 place-items-center rounded-2xl text-white shadow-[0_8px_18px_-10px_var(--c)]"
      style={{ background: "linear-gradient(150deg, var(--c), #7e22ce)" }}
    >
      <Icon size={size} />
    </span>
  );
}

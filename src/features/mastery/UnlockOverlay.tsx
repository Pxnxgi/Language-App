"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { Chibi, CosmeticIcon, type Loadout, type WornCosmetic } from "@/features/avatar/Chibi";
import { equipCosmetic } from "@/features/avatar/actions";

export function UnlockOverlay({ cosmetic, loadout, worn }: { cosmetic: WornCosmetic & { id: string; name: string; rarity: string }; loadout: Partial<Loadout>; worn: WornCosmetic[] }) {
  const [open, setOpen] = useState(true);
  const [equipped, setEquipped] = useState(false);
  const [pending, start] = useTransition();
  if (!open) return null;
  const preview = [...worn.filter((w) => w.slot !== cosmetic.slot), cosmetic];
  return (
    <div role="dialog" aria-modal="true" aria-labelledby="unlock-title" className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4" data-testid="unlock-overlay">
      <div className="card flex w-full max-w-sm flex-col items-center gap-3 text-center">
        <p className="text-sm font-bold tracking-widest text-amber-600 uppercase">{cosmetic.rarity} unlocked</p>
        <div className="animate-pop rounded-3xl bg-gradient-to-b from-amber-100 to-white p-4">
          <CosmeticIcon c={cosmetic} size={110} />
        </div>
        <h2 id="unlock-title" className="h1">
          {cosmetic.name}
        </h2>
        <div className="rounded-3xl bg-sky p-1">
          <Chibi loadout={loadout} cosmetics={equipped ? preview : worn} size={130} />
        </div>
        <button
          className="btn-primary w-full"
          disabled={pending || equipped}
          onClick={() => start(async () => { await equipCosmetic(cosmetic.id); setEquipped(true); })}
          data-testid="equip-now"
        >
          {equipped ? "Equipped! ✨" : "Equip now"}
        </button>
        <div className="flex w-full gap-2">
          <Link href="/avatar" className="btn-secondary flex-1">
            Wardrobe
          </Link>
          <button className="btn-secondary flex-1" onClick={() => setOpen(false)}>
            Close
          </button>
        </div>
      </div>
    </div>
  );
}

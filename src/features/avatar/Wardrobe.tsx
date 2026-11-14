"use client";

import { useState, useTransition } from "react";
import { CosmeticIcon } from "./Chibi";
import { equipCosmetic, setTitle, unequipSlot } from "./actions";

export interface WardrobeItem {
  id: string;
  name: string;
  slot: string;
  shape: string;
  color: string;
  rarity: string;
  owned: boolean;
  equipped: boolean;
  unlockHint: string;
}

const SLOT_LABEL: Record<string, string> = { HEAD: "Head", FACE: "Face", BODY: "Body", HAND: "Hand", BACK: "Back", AURA: "Aura" };
const RARITY_RING: Record<string, string> = { COMMON: "ring-slate-300", RARE: "ring-sky-400", EPIC: "ring-violet-500", LEGENDARY: "ring-amber-400" };

export function Wardrobe({ items }: { items: WardrobeItem[] }) {
  const [slot, setSlot] = useState("ALL");
  const [ownedOnly, setOwnedOnly] = useState(false);
  const [pending, start] = useTransition();
  const shown = items.filter((i) => (slot === "ALL" || i.slot === slot) && (!ownedOnly || i.owned));
  return (
    <section aria-labelledby="wardrobe-h" className="flex flex-col gap-3">
      <div className="flex items-center justify-between">
        <h2 id="wardrobe-h" className="h2">
          Wardrobe ({items.filter((i) => i.owned).length}/{items.length})
        </h2>
        <label className="flex items-center gap-1 text-sm">
          <input type="checkbox" checked={ownedOnly} onChange={(e) => setOwnedOnly(e.target.checked)} /> Owned only
        </label>
      </div>
      <div className="flex flex-wrap gap-1" role="tablist" aria-label="Slots">
        {["ALL", ...Object.keys(SLOT_LABEL)].map((s) => (
          <button key={s} role="tab" aria-selected={slot === s} className="chip aria-selected:bg-brand aria-selected:text-white" onClick={() => setSlot(s)}>
            {s === "ALL" ? "All" : SLOT_LABEL[s]}
          </button>
        ))}
      </div>
      <ul className="grid grid-cols-3 gap-2">
        {shown.map((c) => (
          <li key={c.id} className={`card flex flex-col items-center gap-1 p-2 text-center ${c.equipped ? "ring-4" : "ring-2"} ${RARITY_RING[c.rarity]}`} data-testid={`cosmetic-${c.id}`} data-owned={c.owned}>
            <CosmeticIcon c={c} size={56} locked={!c.owned} />
            <p className="text-xs leading-tight font-bold">{c.name}</p>
            {c.owned ? (
              <button
                className={`chip text-xs ${c.equipped ? "bg-brand text-white" : ""}`}
                disabled={pending}
                onClick={() => start(() => (c.equipped ? unequipSlot(c.slot) : equipCosmetic(c.id)))}
                data-testid={`equip-${c.id}`}
              >
                {c.equipped ? "Equipped" : "Equip"}
              </button>
            ) : (
              <p className="text-[10px] text-slate-500">🔒 {c.unlockHint}</p>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}

export function TitlePicker({ titles, current }: { titles: string[]; current: string | null }) {
  const [pending, start] = useTransition();
  return (
    <div>
      <label htmlFor="title-pick" className="text-sm font-semibold">
        Displayed title
      </label>
      <select
        id="title-pick"
        className="input mt-1 text-base"
        value={current ?? ""}
        disabled={pending}
        onChange={(e) => start(() => setTitle(e.target.value || null))}
      >
        <option value="">(none)</option>
        {titles.map((t) => (
          <option key={t} value={t}>
            {t}
          </option>
        ))}
      </select>
    </div>
  );
}

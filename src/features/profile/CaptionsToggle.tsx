"use client";

import { useSettings } from "@/features/exercises/settings-store";

export function CaptionsToggle() {
  const { captions, toggleCaptions } = useSettings();
  return (
    <section className="card">
      <label className="flex items-center gap-2">
        <input type="checkbox" checked={captions} onChange={toggleCaptions} /> Show captions (CC) on audio
      </label>
    </section>
  );
}

"use client";

import { create } from "zustand";
import { persist } from "zustand/middleware";

interface SettingsState {
  captions: boolean;
  sound: boolean;
  toggleCaptions: () => void;
  toggleSound: () => void;
}

/** Client-only preferences (persisted in localStorage). */
export const useSettings = create<SettingsState>()(
  persist(
    (set) => ({
      captions: true,
      sound: true,
      toggleCaptions: () => set((s) => ({ captions: !s.captions })),
      toggleSound: () => set((s) => ({ sound: !s.sound })),
    }),
    { name: "lq-settings" },
  ),
);

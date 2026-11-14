"use client";

import { useActionState } from "react";
import { updateProfile } from "./actions";

export function ProfileForm(p: {
  displayName: string;
  isPublic: boolean;
  showStats: boolean;
  reducedMotion: boolean;
  showMature: boolean;
  under13: boolean;
  canMature: boolean;
}) {
  const [state, action, pending] = useActionState(updateProfile, {});
  return (
    <form action={action} className="card flex flex-col gap-3">
      <label htmlFor="displayName" className="font-semibold">
        Display name
      </label>
      <input id="displayName" name="displayName" className="input" defaultValue={p.displayName} maxLength={24} required />
      <label className="flex items-center gap-2">
        <input type="checkbox" name="isPublic" defaultChecked={p.isPublic} disabled={p.under13} /> Public player card in the Plaza
      </label>
      {p.under13 && <p className="text-xs text-slate-500">Accounts under 13 always stay private.</p>}
      <label className="flex items-center gap-2">
        <input type="checkbox" name="showStats" defaultChecked={p.showStats} /> Show my stats on my player card
      </label>
      <label className="flex items-center gap-2">
        <input type="checkbox" name="reducedMotion" defaultChecked={p.reducedMotion} /> Reduce motion (no animations)
      </label>
      <label className="flex items-center gap-2">
        <input type="checkbox" name="showMature" defaultChecked={p.showMature} disabled={!p.canMature} /> Show MATURE Plaza quizzes
      </label>
      {!p.canMature && <p className="text-xs text-slate-500">Mature content is only available to verified adult accounts.</p>}
      {state.error && (
        <p role="alert" className="text-bad">
          {state.error}
        </p>
      )}
      {state.ok && (
        <p role="status" className="text-good">
          Saved!
        </p>
      )}
      <button className="btn-primary" disabled={pending}>
        {pending ? "Saving…" : "Save"}
      </button>
    </form>
  );
}

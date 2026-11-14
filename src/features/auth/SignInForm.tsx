"use client";

import { useActionState } from "react";
import { requestMagicLink, type LinkState } from "./actions";

export function SignInForm() {
  const [state, action, pending] = useActionState<LinkState, FormData>(requestMagicLink, {});
  return (
    <form action={action} className="flex flex-col gap-3">
      <label htmlFor="email" className="font-semibold">
        Email
      </label>
      <input
        id="email"
        name="email"
        type="email"
        autoComplete="email"
        required
        defaultValue={state.email}
        className="input"
        placeholder="you@example.com"
      />
      {state.error && (
        <p role="alert" className="text-sm text-bad">
          {state.error}
        </p>
      )}
      <button className="btn-primary w-full" disabled={pending}>
        {pending ? "Sending…" : "Email me a sign-in link"}
      </button>
      {state.sent && !state.devLink && <p className="text-sm text-good">Check your inbox for a sign-in link.</p>}
      {state.devLink && (
        <div className="rounded-2xl bg-amber-50 p-3 text-sm">
          <p className="font-semibold">Development mode: no email provider is configured.</p>
          <a href={state.devLink} className="btn-primary mt-2 w-full" data-testid="magic-link">
            Open magic link
          </a>
        </div>
      )}
    </form>
  );
}

"use client";

import { useActionState } from "react";
import { useFormStatus } from "react-dom";
import {
  sendPasswordReset,
  signIn,
  signUp,
  updatePassword,
  type FormState,
} from "./actions";

function Submit({ label, busy }: { label: string; busy: string }) {
  const { pending } = useFormStatus();
  return (
    <button className="btn-pink mt-2" disabled={pending}>
      {pending ? busy : label}
    </button>
  );
}

function Feedback({ state }: { state: FormState }) {
  if (state.error) return <p className="text-red-400">{state.error}</p>;
  if (state.message) return <p className="text-[#ff808b]">{state.message}</p>;
  return null;
}

export function AuthForm({ mode, next, initialError }: { mode: "login" | "signup"; next: string; initialError?: string }) {
  const [state, action] = useActionState(mode === "signup" ? signUp : signIn, { error: initialError });
  return (
    <form action={action} className="mt-8 grid gap-4">
      <input type="hidden" name="next" value={next} />
      {mode === "signup" && (
        <label className="grid gap-2 text-sm">
          Your name
          <input className="site-input" name="name" autoComplete="name" required />
        </label>
      )}
      <label className="grid gap-2 text-sm">
        Email
        <input className="site-input" type="email" name="email" autoComplete="email" required />
      </label>
      <label className="grid gap-2 text-sm">
        Password
        <input
          className="site-input"
          type="password"
          name="password"
          minLength={mode === "signup" ? 8 : undefined}
          autoComplete={mode === "signup" ? "new-password" : "current-password"}
          required
        />
      </label>
      <Feedback state={state} />
      <Submit label={mode === "signup" ? "Create account" : "Sign in"} busy="One moment..." />
    </form>
  );
}

export function ForgotForm() {
  const [state, action] = useActionState(sendPasswordReset, {});
  return (
    <form action={action} className="mt-8 grid gap-4">
      <label className="grid gap-2 text-sm">
        Email
        <input className="site-input" type="email" name="email" autoComplete="email" required />
      </label>
      <Feedback state={state} />
      <Submit label="Send reset link" busy="Sending..." />
    </form>
  );
}

export function ResetForm() {
  const [state, action] = useActionState(updatePassword, {});
  return (
    <form action={action} className="mt-8 grid gap-4">
      <label className="grid gap-2 text-sm">
        New password
        <input className="site-input" type="password" name="password" minLength={8} autoComplete="new-password" required />
      </label>
      <Feedback state={state} />
      <Submit label="Save password" busy="Saving..." />
    </form>
  );
}

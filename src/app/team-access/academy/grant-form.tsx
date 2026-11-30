"use client";

import { useActionState } from "react";
import { useFormStatus } from "react-dom";
import { grantAccess, type GrantState } from "./actions";

function Submit() {
  const { pending } = useFormStatus();
  return (
    <button className="btn-pink" disabled={pending}>
      {pending ? "Adding..." : "Give access"}
    </button>
  );
}

export function GrantForm() {
  const [state, action] = useActionState<GrantState, FormData>(grantAccess, {});
  return (
    <form action={action} className="mt-6 grid gap-4">
      <label className="grid gap-2 text-sm">
        Client&rsquo;s email
        <input className="site-input" type="email" name="email" required placeholder="name@theirbusiness.co.uk" />
      </label>
      <label className="grid gap-2 text-sm">
        Note (optional)
        <input className="site-input" name="note" maxLength={120} placeholder="Business name, e.g. Supercharged: Waldron’s" />
      </label>
      {state.error && <p className="text-red-400">{state.error}</p>}
      {state.message && <p className="text-[#ff808b]">{state.message}</p>}
      <div>
        <Submit />
      </div>
    </form>
  );
}

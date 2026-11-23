"use client";

import { useActionState, useRef, useState, type ChangeEvent } from "react";
import { useFormStatus } from "react-dom";
import { updateProfile, type FormState } from "../actions";

const SIZE = 320;

/** Crops the chosen image to a centred square and shrinks it to a small JPEG. */
async function toSquareJpeg(file: File): Promise<string> {
  const bitmap = await createImageBitmap(file);
  const side = Math.min(bitmap.width, bitmap.height);
  const canvas = document.createElement("canvas");
  canvas.width = SIZE;
  canvas.height = SIZE;
  const ctx = canvas.getContext("2d")!;
  ctx.drawImage(bitmap, (bitmap.width - side) / 2, (bitmap.height - side) / 2, side, side, 0, 0, SIZE, SIZE);
  bitmap.close();
  return canvas.toDataURL("image/jpeg", 0.85);
}

function Save() {
  const { pending } = useFormStatus();
  return (
    <button className="btn-pink" disabled={pending}>
      {pending ? "Saving..." : "Save profile"}
    </button>
  );
}

export function ProfileForm({ name, avatar, initials }: { name: string; avatar: string | null; initials: string }) {
  const [state, action] = useActionState<FormState, FormData>(updateProfile, {});
  const [preview, setPreview] = useState<string | null>(avatar);
  const [data, setData] = useState("");
  const [removed, setRemoved] = useState(false);
  const [pictureError, setPictureError] = useState("");
  const input = useRef<HTMLInputElement>(null);

  async function onPick(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setPictureError("");
    try {
      const jpeg = await toSquareJpeg(file);
      setData(jpeg);
      setPreview(jpeg);
      setRemoved(false);
    } catch {
      setPictureError("That file couldn't be read. Please choose a JPG or PNG photo.");
    }
  }

  return (
    <form action={action} className="mt-8 grid gap-6">
      <input type="hidden" name="avatar" value={data} />
      <input type="hidden" name="removeAvatar" value={removed ? "1" : ""} />

      <div className="flex flex-wrap items-center gap-5">
        {preview ? (
          // eslint-disable-next-line @next/next/no-img-element -- local preview or Supabase-hosted avatar
          <img src={preview} alt="Your profile picture" style={{ width: 96, height: 96 }} className="rounded-full object-cover" />
        ) : (
          <span className="inline-flex h-24 w-24 items-center justify-center rounded-full bg-[#ff808b] text-3xl font-bold text-white">
            {initials}
          </span>
        )}
        <div className="flex flex-wrap gap-3">
          <button type="button" className="btn-outline" onClick={() => input.current?.click()}>
            {preview ? "Change picture" : "Add a picture"}
          </button>
          {preview && (
            <button
              type="button"
              className="btn-outline"
              onClick={() => {
                setPreview(null);
                setData("");
                setRemoved(true);
                if (input.current) input.current.value = "";
              }}
            >
              Remove
            </button>
          )}
        </div>
        <input ref={input} type="file" accept="image/*" className="hidden" onChange={onPick} />
      </div>
      {pictureError && <p className="text-red-400">{pictureError}</p>}

      <label className="grid gap-2 text-sm">
        Your name
        <input className="site-input" name="name" defaultValue={name} maxLength={80} autoComplete="name" required />
      </label>

      {state.error && <p className="text-red-400">{state.error}</p>}
      {state.message && <p className="text-[#ff808b]">{state.message}</p>}
      <div>
        <Save />
      </div>
    </form>
  );
}

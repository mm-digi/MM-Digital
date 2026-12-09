"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { brandUploadUrl, recordBrandFile } from "../../actions";

const MAX = 50 * 1024 * 1024;

// Files go straight from the browser to Supabase storage, so big brand guides are fine.
export function BrandUpload({ clientId }: { clientId: string }) {
  const input = useRef<HTMLInputElement>(null);
  const router = useRouter();
  const [over, setOver] = useState(false);
  const [note, setNote] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function upload(files: FileList | null) {
    if (!files?.length) return;
    setBusy(true);
    setNote(null);
    let done = 0;
    for (const file of Array.from(files)) {
      if (file.size > MAX) {
        setNote(`${file.name} is over 50 MB. Pop it in Drive and add the link instead.`);
        continue;
      }
      setNote(`Uploading ${file.name}…`);
      const start = await brandUploadUrl(clientId, file.name);
      if ("error" in start && start.error) {
        setNote(start.error);
        continue;
      }
      const { signedUrl, path } = start as { signedUrl: string; path: string };
      const response = await fetch(signedUrl, {
        method: "PUT",
        headers: { "content-type": file.type || "application/octet-stream", "x-upsert": "false" },
        body: file,
      });
      if (!response.ok) {
        setNote(`${file.name} didn’t upload (${response.status}). Try again?`);
        continue;
      }
      const saved = await recordBrandFile(clientId, path, file.name, file.type, file.size);
      if (saved?.error) setNote(saved.error);
      else done += 1;
    }
    setBusy(false);
    if (done) {
      setNote(`${done} file${done === 1 ? "" : "s"} added. Looking sharp. ✨`);
      router.refresh();
    }
    if (input.current) input.current.value = "";
  }

  return (
    <div
      className={`ax-drop ${over ? "is-over" : ""}`}
      onDragOver={(e) => {
        e.preventDefault();
        setOver(true);
      }}
      onDragLeave={() => setOver(false)}
      onDrop={(e) => {
        e.preventDefault();
        setOver(false);
        upload(e.dataTransfer.files);
      }}
    >
      <p>🖼️ Drop logos, fonts or brand guidelines here</p>
      <p className="ax-joke" style={{ fontStyle: "normal" }}>or</p>
      <button type="button" className="ax-btn ax-btn-sm" disabled={busy} onClick={() => input.current?.click()}>
        {busy ? "Uploading…" : "Choose files"}
      </button>
      <input ref={input} type="file" multiple hidden onChange={(e) => upload(e.target.files)} />
      {note && <p className="ax-why" style={{ marginTop: 10 }}>{note}</p>}
    </div>
  );
}

"use client";

import { useEffect, useState } from "react";

// People on the client's website right now, from their own cookie-free
// counter. Refreshes every 30 seconds while the page is open and visible.

type Page = { path: string; name: string; people: number };
type Visitors = { now: number; last30: number; today: number; yesterday: number; pagesNow: Page[]; pagesToday: Page[]; at: string };

export default function LiveVisitors({ slug }: { slug: string }) {
  const [data, setData] = useState<Visitors | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let stop = false;
    const load = async () => {
      if (document.visibilityState !== "visible") return;
      try {
        const res = await fetch(`/api/live-visitors?slug=${encodeURIComponent(slug)}`, { cache: "no-store" });
        if (!res.ok) throw new Error(String(res.status));
        const json = (await res.json()) as Visitors;
        if (!stop) {
          setData(json);
          setFailed(false);
        }
      } catch {
        if (!stop) setFailed(true);
      }
    };
    load();
    const id = setInterval(load, 30_000);
    return () => {
      stop = true;
      clearInterval(id);
    };
  }, [slug]);

  // Feed not set up or down: the rest of the dashboard carries on without it.
  if (!data && failed) return null;

  const stats: [string, number | undefined][] = [
    ["On the website now", data?.now],
    ["In the last 30 minutes", data?.last30],
    ["Today", data?.today],
    ["Yesterday", data?.yesterday],
  ];
  const time = data ? new Date(data.at).toLocaleTimeString("en-GB", { hour: "numeric", minute: "2-digit" }) : null;
  const lists: [string, Page[], string][] = data
    ? [
        ["Looking at now", data.pagesNow, "Nobody is on the website at the moment."],
        ["Most visited today", data.pagesToday, "No visits yet today."],
      ]
    : [];

  return (
    <section className="px-6 pb-2 pt-10">
      <div className="mx-auto max-w-[1600px] space-y-6">
        <div>
          <span className="eyebrow mb-2 block">Right now</span>
          <h2 className="font-serif text-3xl">Live website visitors</h2>
          <p className="mt-3 text-sm text-white/50">
            {time ? `Updates every 30 seconds, last at ${time}.` : "Loading…"}
          </p>
        </div>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {stats.map(([label, value], i) => (
            <div key={label} className={`mm-card p-6 ${i === 0 ? "border-[#ff808b]" : ""}`}>
              <p className="text-sm text-white/60">{label}</p>
              <p className={`mt-2 font-serif text-4xl ${i === 0 ? "text-[#ff808b]" : ""}`}>{value ?? "–"}</p>
            </div>
          ))}
        </div>
        {lists.length > 0 && (
          <div className="grid gap-4 lg:grid-cols-2">
            {lists.map(([title, pages, empty]) => (
              <div key={title} className="mm-card p-6">
                <p className="mb-3 font-semibold">{title}</p>
                {pages.length === 0 ? (
                  <p className="text-sm text-white/60">{empty}</p>
                ) : (
                  <ul className="space-y-2">
                    {pages.slice(0, 8).map((p) => (
                      <li key={p.path} className="flex justify-between gap-4 text-[#cfcfcf]">
                        <span>{p.name}</span>
                        <span className="font-semibold text-white">{p.people}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}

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

  // Same cards and type as the Performance snapshot below, so the panel reads
  // as part of the dashboard rather than a separate widget.
  return (
    <section className="px-6 pb-0 pt-10">
      <div className="mx-auto max-w-[1600px] space-y-10">
        <div>
          <span className="eyebrow mb-2 block">Right now</span>
          <h2 className="font-serif text-3xl">Live website visitors</h2>
          <p className="mt-4 max-w-4xl text-[1.08rem] leading-8 text-[#cfcfcf]">
            Everyone on the website and booking pages, counted without cookies, so these are higher than Google Analytics.
          </p>
          <p className="mt-3 text-sm text-white/50">
            {time ? `Updates every 30 seconds, last at ${time}.` : "Loading…"}
          </p>
        </div>
        <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
          {stats.map(([label, value]) => (
            <div key={label} className="mm-card p-4 sm:p-5">
              <div className="text-xs text-[#cfcfcf] sm:text-sm">{label}</div>
              <div className="mt-2 text-xl font-bold text-[#ff808b] sm:text-2xl">{value ?? "–"}</div>
            </div>
          ))}
        </div>
        {lists.length > 0 && (
          <div className="grid gap-4 lg:grid-cols-2">
            {lists.map(([title, pages, empty]) => (
              <div key={title} className="mm-card p-5">
                <h3 className="mb-4 font-serif text-xl">{title}</h3>
                {pages.length === 0 ? (
                  <p className="text-sm text-[#cfcfcf]">{empty}</p>
                ) : (
                  <dl className="space-y-1.5 text-sm" style={{ margin: 0 }}>
                    {pages.slice(0, 8).map((p) => (
                      <div key={p.path} className="flex items-baseline justify-between gap-3">
                        <dt className="text-[#cfcfcf]">{p.name}</dt>
                        <dd className="font-bold text-[#ff808b]" style={{ margin: 0 }}>{p.people}</dd>
                      </div>
                    ))}
                  </dl>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}

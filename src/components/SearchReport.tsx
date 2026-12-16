import Link from "next/link";
import { formatDateRange } from "@/lib/metrics/dates";
import { formatNumber } from "@/lib/metrics/summary";
import {
  getClientSearchReport,
  REPORT_RANGES,
  type ReportRange,
  type Section,
} from "@/lib/metrics/search-report";

type Config = { ga4PropertyId?: string; searchConsoleSite?: string };

function Tile({ label, value, note }: { label: string; value: string; note?: string }) {
  return (
    <div className="mm-card p-4 sm:p-5">
      <div className="text-xs text-[#cfcfcf] sm:text-sm">{label}</div>
      <div className="mt-2 text-xl font-bold text-[#ff808b] sm:text-2xl">{value}</div>
      {note ? <div className="mt-1 text-xs text-white/60">{note}</div> : null}
    </div>
  );
}

function Notice({ children }: { children: React.ReactNode }) {
  return <div className="mm-card p-5 text-sm leading-7 text-[#cfcfcf]">{children}</div>;
}

function problem<T>(section: Section<T>, what: string) {
  if (!section || !("error" in section)) return null;
  if (section.error === "not-connected") {
    return <Notice>{what} isn’t connected yet. Figures will show here as soon as it is.</Notice>;
  }
  if (section.error === "no-access") {
    return <Notice>{what} is connected, but our login can’t read this property yet. Figures will show once access is granted.</Notice>;
  }
  return <Notice>{what} couldn’t be loaded just now. Please try again shortly.</Notice>;
}

function RangePicker({ range }: { range: ReportRange }) {
  return (
    <nav aria-label="Date range" className="flex flex-wrap gap-2">
      {REPORT_RANGES.map((days) => {
        const active = days === range;
        return (
          <Link
            key={days}
            href={`?range=${days}#search-report`}
            scroll={false}
            aria-current={active ? "page" : undefined}
            // Inline colours: the site's global link styles would otherwise win.
            style={{ color: active ? "#000" : "#fff", textDecoration: "none" }}
            className={`rounded-full border px-4 py-1.5 text-sm font-bold transition ${
              active ? "border-[#ff808b] bg-[#ff808b]" : "border-white/20 hover:border-[#ff808b]"
            }`}
          >
            Last {days} days
          </Link>
        );
      })}
    </nav>
  );
}

function Table({
  title,
  columns,
  rows,
  empty,
}: {
  title: string;
  columns: string[];
  rows: (string | number)[][];
  empty: string;
}) {
  return (
    <div className="mm-card p-5">
      <h3 className="mb-4 font-serif text-xl">{title}</h3>
      {rows.length ? (
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="text-[#cfcfcf]">
                {columns.map((column, index) => (
                  <th key={column} className={`pb-2 font-normal ${index ? "text-right" : ""}`}>
                    {column}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={String(row[0])} className="border-t border-white/10">
                  {row.map((cell, index) => (
                    <td
                      key={index}
                      className={`py-2 ${index ? "text-right font-bold text-[#ff808b]" : "break-all pr-3 text-white"}`}
                    >
                      {typeof cell === "number" ? formatNumber(cell) : cell}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <p className="text-sm leading-7 text-[#cfcfcf]">{empty}</p>
      )}
    </div>
  );
}

export default async function SearchReport({ config, range }: { config: Config; range: ReportRange }) {
  // Nothing to show until the Google login for these reports is saved in Vercel.
  if (!process.env.GOOGLE_SEARCH_REFRESH_TOKEN) return null;
  const report = await getClientSearchReport(config, range);
  const { ga4, search } = report;

  return (
    <section id="search-report" className="scroll-mt-24 px-6 pb-8 pt-10">
      <div className="mx-auto max-w-[1600px] space-y-8">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <span className="eyebrow mb-2 block">Live from Google</span>
            <h2 className="font-serif text-3xl">Website &amp; Google search</h2>
            <p className="mt-3 text-sm text-[#cfcfcf]">{formatDateRange(report.from, report.to)}</p>
          </div>
          <RangePicker range={range} />
        </div>

        {ga4 ? (
          <div className="space-y-4">
            <h3 className="font-serif text-2xl">Website visitors</h3>
            {"data" in ga4 ? (
              <>
                <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-3">
                  <Tile label="Visitors" value={formatNumber(ga4.data.users)} />
                  <Tile label="Sessions" value={formatNumber(ga4.data.sessions)} />
                  <Tile label="Page views" value={formatNumber(ga4.data.pageviews)} />
                </div>
                <Table
                  title="Top pages"
                  columns={["Page", "Views", "Visitors"]}
                  rows={ga4.data.topPages.map((page) => [page.path, page.views, page.users])}
                  empty="No visits recorded in this period yet. Website tracking was set up recently, so figures will build up over the coming days."
                />
              </>
            ) : (
              problem(ga4, "Google Analytics")
            )}
          </div>
        ) : null}

        {search ? (
          <div className="space-y-4">
            <h3 className="font-serif text-2xl">Google search</h3>
            {"data" in search ? (
              <>
                <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
                  <Tile label="Clicks from Google" value={formatNumber(search.data.clicks)} />
                  <Tile label="Times shown in Google" value={formatNumber(search.data.impressions)} />
                  <Tile
                    label="Click-through rate"
                    value={search.data.impressions ? `${(search.data.ctr * 100).toFixed(1)}%` : "–"}
                  />
                  <Tile
                    label="Average position"
                    value={search.data.impressions ? search.data.position.toFixed(1) : "–"}
                    note="Lower is better; 1 is the top result."
                  />
                </div>
                <Table
                  title="Top searches"
                  columns={["Search", "Clicks", "Shown", "Position"]}
                  rows={search.data.topQueries.map((row) => [
                    row.query,
                    row.clicks,
                    row.impressions,
                    row.position.toFixed(1),
                  ])}
                  empty="No Google searches recorded in this period yet. Search figures arrive two to three days late, and Google hides very rare searches for privacy."
                />
                <p className="text-xs text-white/50">Google search figures run two to three days behind.</p>
              </>
            ) : (
              problem(search, "Google Search Console")
            )}
          </div>
        ) : null}
      </div>
    </section>
  );
}

import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { londonToday } from "@/lib/admin/data";
import { BLOG_LABEL, BLOG_STATUSES, loadBlog, nextBlogDay, type BlogRow } from "@/lib/admin/notion-extra";
import { requireStaff } from "@/lib/admin/staff";
import { saveBlogForm } from "../../actions";
import { Submit } from "../../ui";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Blog · Team HQ", robots: { index: false, follow: false } };

type Props = { params: Promise<{ id: string }>; searchParams: Promise<{ client?: string }> };

const HINTS: Record<string, string> = {
  "Not started": "Nobody’s touched it yet.",
  Drafting: "Being written.",
  "Ready to publish": "Written and scheduled to go live.",
  Published: "Live on their website.",
};

export default async function BlogPage({ params, searchParams }: Props) {
  const { id } = await params;
  const { client: newClient } = await searchParams;
  await requireStaff(`/team-access/blogs/${id}/`);
  const blogDay = nextBlogDay(londonToday());

  let blog: BlogRow | null;
  if (id === "new") {
    const client = (newClient ?? "").trim().slice(0, 120);
    if (!client) notFound();
    blog = { id: "", client, title: "", status: "Not started", about: "", scheduled: null, published: null, url: null, notionUrl: "" };
  } else {
    if (!/^[0-9a-f-]{32,36}$/i.test(id)) notFound();
    blog = await loadBlog(id);
    if (!blog) notFound();
  }

  return (
    <div className="ax">
      <Link className="ax-crumb" href="/team-access/#blogs">← Team HQ</Link>

      <div className="ax-hero">
        <div>
          <span className="ax-eyebrow">{blogDay.month} blog</span>
          <h1 className="ax-serif">{blog.client}</h1>
          <div className="ax-facts">
            <span>{blog.title ? `“${blog.title}”` : "No title yet"}</span>
            <span>{BLOG_LABEL[blog.status]}</span>
            {blog.url && (
              <a href={blog.url} target="_blank" rel="noreferrer">See it live ↗</a>
            )}
          </div>
        </div>
      </div>

      <section className="ax-card ax-section">
        <form action={saveBlogForm} className="ax-form">
          <input type="hidden" name="id" value={blog.id} />
          <input type="hidden" name="client" value={blog.client} />
          <label className="ax-label">
            Blog title
            <input className="ax-input" name="title" defaultValue={blog.title} placeholder="5 ways to get more from your garden room" />
          </label>
          <label className="ax-label">
            What’s it about? <small>A line or two so everyone knows the angle</small>
            <textarea className="ax-textarea" name="about" rows={4} defaultValue={blog.about} />
          </label>
          <div className="ax-form-2">
            <label className="ax-label">
              Where is it?
              <select className="ax-select" name="status" defaultValue={blog.status}>
                {BLOG_STATUSES.map((s) => (
                  <option key={s} value={s}>
                    {BLOG_LABEL[s]} · {HINTS[s]}
                  </option>
                ))}
              </select>
            </label>
            <label className="ax-label">
              Goes live on <small>usually the 2nd</small>
              <input className="ax-input" type="date" name="scheduled" defaultValue={blog.scheduled ?? blogDay.date} />
            </label>
            <label className="ax-label">
              Published on <small>once it’s live</small>
              <input className="ax-input" type="date" name="published" defaultValue={blog.published ?? ""} />
            </label>
            <label className="ax-label">
              Link to the blog
              <input className="ax-input" name="url" defaultValue={blog.url ?? ""} placeholder="https://their-site.co.uk/blog/…" />
            </label>
          </div>
          <div className="ax-row">
            <Submit className="ax-btn ax-btn-pink" busy="Saving…">Save blog</Submit>
            <Link className="ax-btn" href="/team-access/#blogs">Cancel</Link>
          </div>
          <p className="ax-why">Saves to the Monthly Blog Tracker in Notion too, so both stay the same.</p>
        </form>
      </section>
    </div>
  );
}

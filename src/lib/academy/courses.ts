import fs from "node:fs";
import path from "node:path";

// Each course is a folder in content/academy/<course-slug>/ holding a
// course.json (title, price, lesson list) and one HTML file per lesson in
// lessons/<lesson-slug>.html. Lesson HTML is only ever read on the server,
// after the student's access has been checked.

export type Lesson = {
  slug: string;
  title: string;
  minutes?: number;
  /** Free to watch without buying, to give people a taste. */
  preview?: boolean;
  /** Embed URL for the lesson video (Vimeo, Bunny, Mux or YouTube embed link). */
  video?: string;
};

/** A template file in content/academy/<course>/downloads/, for students with access. */
export type Download = {
  file: string;
  title: string;
  description?: string;
  /** Lesson slug where the template is offered. */
  lesson?: string;
};

export type Course = {
  slug: string;
  title: string;
  /** Result-led line for the top of the sales page. */
  headline?: string;
  summary: string;
  description: string;
  pricePence: number;
  level?: string;
  category?: string;
  /** Unpublished courses only show on the local dev server. */
  published: boolean;
  /** "This course is for you if..." points. */
  forWho?: string[];
  /** What students finish the course with. */
  outcomes?: { title: string; text: string }[];
  faq?: { q: string; a: string }[];
  downloads?: Download[];
  /** Set automatically when public/academy/covers/<slug>.webp exists. */
  cover?: string;
  lessons: Lesson[];
};

const ROOT = path.join(process.cwd(), "content", "academy");

function readCourse(slug: string): Course | null {
  const file = path.join(ROOT, slug, "course.json");
  if (!fs.existsSync(file)) return null;
  const data = JSON.parse(fs.readFileSync(file, "utf8")) as Omit<Course, "slug">;
  const coverFile = path.join(process.cwd(), "public", "academy", "covers", `${slug}.webp`);
  const cover = fs.existsSync(coverFile) ? `/academy/covers/${slug}.webp` : undefined;
  return { ...data, slug, cover, published: data.published !== false, lessons: data.lessons || [] };
}

function visible(course: Course) {
  return course.published || process.env.NODE_ENV !== "production";
}

export function listCourses(): Course[] {
  if (!fs.existsSync(ROOT)) return [];
  return fs
    .readdirSync(ROOT, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => readCourse(entry.name))
    .filter((course): course is Course => !!course && visible(course))
    // Free courses first: they're the front door.
    .sort((a, b) => Number(a.pricePence > 0) - Number(b.pricePence > 0) || a.title.localeCompare(b.title, "en-GB"));
}

export function getCourse(slug: string): Course | null {
  if (!/^[a-z0-9-]+$/.test(slug)) return null;
  const course = readCourse(slug);
  return course && visible(course) ? course : null;
}

export function getLesson(course: Course, lessonSlug: string) {
  const index = course.lessons.findIndex((lesson) => lesson.slug === lessonSlug);
  if (index === -1) return null;
  return {
    lesson: course.lessons[index],
    previous: course.lessons[index - 1] || null,
    next: course.lessons[index + 1] || null,
    number: index + 1,
  };
}

export function readLessonHtml(courseSlug: string, lessonSlug: string) {
  if (!/^[a-z0-9-]+$/.test(courseSlug) || !/^[a-z0-9-]+$/.test(lessonSlug)) return "";
  const file = path.join(ROOT, courseSlug, "lessons", `${lessonSlug}.html`);
  return fs.existsSync(file) ? fs.readFileSync(file, "utf8") : "";
}

export function formatPrice(pence: number) {
  if (pence === 0) return "Free";
  return new Intl.NumberFormat("en-GB", {
    style: "currency",
    currency: "GBP",
    minimumFractionDigits: pence % 100 === 0 ? 0 : 2,
  }).format(pence / 100);
}

export function totalMinutes(course: Course) {
  return course.lessons.reduce((sum, lesson) => sum + (lesson.minutes || 0), 0);
}

/**
 * The membership is built but stays hidden until ACADEMY_MEMBERSHIP=on, so it
 * can launch once there's a library worth subscribing to.
 */
export function membershipEnabled() {
  return process.env.ACADEMY_MEMBERSHIP === "on";
}

/** Membership price shown on the site. Set ACADEMY_MEMBERSHIP_PRICE_PENCE to change it. */
export function membershipPricePence() {
  const value = Number(process.env.ACADEMY_MEMBERSHIP_PRICE_PENCE);
  return Number.isFinite(value) && value > 0 ? value : 1900;
}

const DOWNLOAD_TYPES: Record<string, string> = {
  ".xlsx": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  ".docx": "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  ".pdf": "application/pdf",
};

/** Finds a course's listed download and its file on disk. Only listed files can be served. */
export function getDownload(course: Course, file: string) {
  const download = course.downloads?.find((d) => d.file === file);
  if (!download || file.includes("/") || file.includes("\\")) return null;
  const full = path.join(ROOT, course.slug, "downloads", download.file);
  if (!fs.existsSync(full)) return null;
  const type = DOWNLOAD_TYPES[path.extname(full).toLowerCase()] || "application/octet-stream";
  return { download, full, type };
}

export function fileKind(file: string) {
  const ext = path.extname(file).toLowerCase();
  return ext === ".xlsx" ? "Spreadsheet" : ext === ".docx" ? "Word document" : ext === ".pdf" ? "PDF" : "File";
}

// ---------------------------------------------------------------- Bundles

/** Several courses sold together for less. Defined in content/academy/bundles.json. */
export type Bundle = {
  slug: string;
  title: string;
  headline?: string;
  pricePence: number;
  courses: Course[];
};

type BundleFile = { slug: string; title: string; headline?: string; pricePence: number; courses: string[] }[];

function readBundles(): Bundle[] {
  const file = path.join(ROOT, "bundles.json");
  if (!fs.existsSync(file)) return [];
  const raw = JSON.parse(fs.readFileSync(file, "utf8")) as BundleFile;
  return raw
    .map((b) => ({ ...b, courses: b.courses.map((slug) => getCourse(slug)) }))
    // Only offer a bundle when every course in it is visible (so drafts keep it hidden on the live site).
    .filter((b): b is Bundle => b.courses.length > 1 && b.courses.every(Boolean));
}

export function listBundles() {
  return readBundles();
}

export function getBundle(slug: string) {
  return readBundles().find((b) => b.slug === slug) || null;
}

/** What the courses would cost bought one by one. */
export function bundleFullPrice(bundle: Bundle) {
  return bundle.courses.reduce((sum, c) => sum + c.pricePence, 0);
}

/**
 * What this student pays for the bundle. Courses they already own are taken
 * off at their normal price, so nobody pays twice for the same course.
 */
export function bundlePriceFor(bundle: Bundle, owned: Set<string>) {
  const ownedCourses = bundle.courses.filter((c) => owned.has(c.slug));
  const remaining = bundle.courses.filter((c) => !owned.has(c.slug));
  const credit = ownedCourses.reduce((sum, c) => sum + c.pricePence, 0);
  const remainingFull = remaining.reduce((sum, c) => sum + c.pricePence, 0);
  const price = Math.min(remainingFull, bundle.pricePence - credit);
  // Only worth offering when it costs something and saves money against buying the rest one by one.
  const offer = remaining.length > 1 && price > 0 && price < remainingFull;
  return { price, credit, remaining, remainingFull, offer };
}

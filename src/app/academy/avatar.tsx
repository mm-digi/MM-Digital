import type { User } from "@supabase/supabase-js";

export function studentName(student: User) {
  return (student.user_metadata?.full_name as string | undefined)?.trim() || student.email || "Student";
}

export function avatarUrl(student: User) {
  const url = student.user_metadata?.avatar_url;
  return typeof url === "string" && url ? url : null;
}

function initials(name: string) {
  const parts = name.replace(/@.*/, "").split(/[\s._-]+/).filter(Boolean);
  return ((parts[0]?.[0] || "") + (parts[1]?.[0] || "")).toUpperCase() || "?";
}

/** Round profile picture, falling back to the student's initials. */
export function Avatar({ name, url, size = 36 }: { name: string; url: string | null; size?: number }) {
  const style = { width: size, height: size, fontSize: Math.round(size * 0.4) };
  if (url) {
    // eslint-disable-next-line @next/next/no-img-element -- small Supabase-hosted avatar
    return <img src={url} alt="" style={style} className="shrink-0 rounded-full object-cover" />;
  }
  return (
    <span
      aria-hidden="true"
      style={style}
      className="inline-flex shrink-0 items-center justify-center rounded-full bg-[#ff808b] font-bold text-white"
    >
      {initials(name)}
    </span>
  );
}

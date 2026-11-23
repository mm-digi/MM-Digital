import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";

// Student accounts use Supabase Auth. This is separate from the client
// dashboard login (lib/auth.ts), which has its own cookie and user list.

export function supabaseEnv() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL || process.env.SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key) throw new Error("Supabase URL or publishable key is missing");
  return { url, key };
}

export async function createAcademyClient() {
  const jar = await cookies();
  const { url, key } = supabaseEnv();
  return createServerClient(url, key, {
    cookies: {
      getAll: () => jar.getAll(),
      setAll: (list) => {
        try {
          list.forEach(({ name, value, options }) => jar.set(name, value, options));
        } catch {
          // Server components can't set cookies. The proxy refreshes the
          // session on every academy request, so this is safe to ignore.
        }
      },
    },
  });
}

export async function getStudent() {
  try {
    const supabase = await createAcademyClient();
    const { data } = await supabase.auth.getUser();
    return data.user;
  } catch {
    return null;
  }
}

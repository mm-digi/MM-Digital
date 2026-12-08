import { useCallback, useEffect, useState } from "react";
import { fetchContent, type MobileContent } from "@/lib/api";

// The Explore pages share one copy of the content, fetched once per app open.
let cache: MobileContent | null = null;

export function useContent() {
  const [content, setContent] = useState<MobileContent | null>(cache);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(!cache);

  const load = useCallback(async () => {
    setLoading(true);
    const result = await fetchContent();
    if (result.ok) {
      const { ok: _ok, ...rest } = result;
      cache = rest;
      setContent(rest);
      setError("");
    } else {
      setError(result.error);
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    if (!cache) load();
  }, [load]);

  return { content, error, loading, reload: load };
}

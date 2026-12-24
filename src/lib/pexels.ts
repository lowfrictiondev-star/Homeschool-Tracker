import { useEffect, useState } from 'react';

const FALLBACK: Record<string, string> = {
  default:
    'https://images.pexels.com/photos/4867386/pexels-photo-4867386.jpeg?auto=compress&cs=tinysrgb&h=650&w=940',
};

/** Returns a single image URL for a query using the curated Pexels mapping. */
export function usePexels(query: string, count?: number): string | null {
  const [url, setUrl] = useState<string | null>(null);
  useEffect(() => {
    let mounted = true;
    import.meta.env; // no-op to keep env typing referenced
    (async () => {
      try {
        const { default: client } = await import('./pexelsClient');
        const results = await client.search(query, count ?? 1);
        if (mounted && results.length > 0) setUrl(results[0]);
      } catch {
        if (mounted) setUrl(FALLBACK[query] ?? FALLBACK.default);
      }
    })();
    return () => {
      mounted = false;
    };
  }, [query, count]);
  return url;
}

export function usePexelsList(query: string, count: number): string[] {
  const [urls, setUrls] = useState<string[]>([]);
  useEffect(() => {
    let mounted = true;
    (async () => {
      try {
        const { default: client } = await import('./pexelsClient');
        const results = await client.search(query, count);
        if (mounted) setUrls(results);
      } catch {
        if (mounted) setUrls([FALLBACK.default]);
      }
    })();
    return () => {
      mounted = false;
    };
  }, [query, count]);
  return urls;
}

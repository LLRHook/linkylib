const TRACKING = ['utm_*', 'fbclid', 'gclid', 'igshid', 'mc_cid', 'mc_eid'];

/** The address when it is absolute, http or https, and free of sign-in data. */
export function parseAddress(value: unknown): URL | undefined {
  if (typeof value !== 'string') return undefined;
  const raw = value.trim();
  // biome-ignore lint/suspicious/noControlCharactersInRegex: control characters hide the real target
  if (!/^https?:\/\//i.test(raw) || /[\u0000-\u001f\u007f-\u009f]/.test(value) || !URL.canParse(raw)) return;
  const url = new URL(raw);
  if (url.username || url.password) return undefined;
  return url;
}

/** The address without its fragment and without tracking parameters. The rest stays as written. */
export function cleanAddress(url: URL, extra: readonly string[] = []): string {
  const names = [...TRACKING, ...extra].map((name) => name.toLowerCase());
  const tracked = (parameter: string): boolean => {
    let name = parameter.split('=', 1)[0] as string;
    try {
      name = decodeURIComponent(name);
    } catch {
      // Not decodable: compare as written.
    }
    name = name.toLowerCase();
    return names.some((entry) =>
      entry.endsWith('*') ? name.startsWith(entry.slice(0, -1)) : name === entry,
    );
  };
  const clean = new URL(url);
  clean.hash = '';
  const kept = url.search
    .slice(1)
    .split('&')
    .filter((parameter) => parameter && !tracked(parameter));
  clean.search = kept.join('&');
  return clean.href;
}

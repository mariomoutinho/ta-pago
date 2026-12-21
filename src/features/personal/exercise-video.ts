export type ExerciseVideoSource = { kind: "youtube" | "file"; url: string; portrait?: boolean };

/** Retorna somente o caminho de um vídeo privado na origem esperada. */
export function exerciseVideoPrivatePath(value: string, origin: string): string | null {
  try { const url = new URL(value); return url.origin === origin && !url.username && !url.password && !url.search && !url.hash && /^\/api\/exercise-videos\/[a-f0-9]{64}\/[a-f0-9]{32}\.mp4$/.test(url.pathname) ? url.pathname : null; } catch { return null; }
}

/** Identifica o site que incorpora o player, inclusive em WebViews. */
export function exerciseVideoPlaybackUrl(source: ExerciseVideoSource, origin: string): string {
  if (source.kind !== 'youtube') return source.url;
  const url = new URL(source.url);
  try {
    const page = new URL(origin);
    if (['http:', 'https:'].includes(page.protocol) && !page.username && !page.password) url.searchParams.set('origin', page.origin);
  } catch { /* O player mantém a URL original quando não existe origem web. */ }
  return url.href;
}

export function exerciseVideoWatchUrl(source: ExerciseVideoSource): string {
  return source.kind === 'youtube' ? `https://www.youtube.com/watch?v=${new URL(source.url).pathname.split('/')[2]}` : source.url;
}

/** Aceita a navegação do mesmo player sem liberar páginas externas na WebView. */
export function exerciseVideoNavigationAllowed(value: string, source: ExerciseVideoSource, origin: string): boolean {
  if (value === 'about:blank' || value === `${origin}/` || value === source.url) return true;
  if (source.kind !== 'youtube') return false;
  try {
    const url = new URL(value), video = new URL(source.url);
    return url.protocol === 'https:' && !url.username && !url.password && ['www.youtube.com', 'www.youtube-nocookie.com'].includes(url.hostname) && url.pathname === video.pathname;
  } catch { return false; }
}
/** Converte somente hosts/formatos conhecidos; nunca incorpora páginas arbitrárias. */
export function exerciseVideoSource(value: string): ExerciseVideoSource | null {
  try {
    const url = new URL(value);
    if (
      !["http:", "https:"].includes(url.protocol) ||
      url.username ||
      url.password
    )
      return null;
    const host = url.hostname.toLowerCase();
    let id: string | null = null;
    if (["youtu.be", "www.youtu.be"].includes(host))
      id = url.pathname.split("/")[1];
    if (
      [
        "youtube.com",
        "www.youtube.com",
        "m.youtube.com",
        "youtube-nocookie.com",
        "www.youtube-nocookie.com",
      ].includes(host)
    ) {
      const parts = url.pathname.split("/");
      id =
        url.pathname === "/watch"
          ? url.searchParams.get("v")
          : ["embed", "shorts", "live"].includes(parts[1])
            ? parts[2]
            : null;
    }
    if (id && /^[a-zA-Z0-9_-]{11}$/.test(id)) {
      return {
        kind: "youtube",
        url: `https://www.youtube-nocookie.com/embed/${id}?playsinline=1&rel=0`,
        ...(url.pathname.startsWith('/shorts/') ? { portrait: true } : {}),
      };
    }
    if (/\.(mp4|webm|ogv|m4v|mov)$/i.test(url.pathname))
      return { kind: "file", url: url.href };
    return null;
  } catch {
    return null;
  }
}

/** Miniatura estática: não carrega o player enquanto o exercício está recolhido. */
export function exerciseVideoThumbnail(value: string): string | null {
  const source = exerciseVideoSource(value);
  if (source?.kind !== "youtube") return null;
  const id = new URL(source.url).pathname.split("/")[2];
  return `https://i.ytimg.com/vi/${id}/mqdefault.jpg`;
}

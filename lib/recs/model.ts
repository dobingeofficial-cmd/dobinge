import { makeTaste } from './taste'
export type Kind = 'movie' | 'tv'
export type Title = {
  id: number
  kind: Kind
  name: string
  year: string
  genres: string[]
  lang: string
  poster: string
  backdrop: string
  rating: number
  plot: string
  creators?: string[]
  relatedTo?: string[]
  minutes?: number
  time?: string
  cast?: string[]
  trailer?: string
}
export const tabs = ['Home', 'Search', 'Swipe', 'Saved', 'Profile'] as const
export type Tab = (typeof tabs)[number]
export const categories = ['All', 'Movies', 'Series', 'Anime'] as const
export type Category = (typeof categories)[number]
export const lists = ['watchlist', 'liked', 'watched', 'disliked'] as const
export type List = (typeof lists)[number]
export const listNames: Record<List, string> = {
  watchlist: 'Watchlist',
  liked: 'Liked',
  watched: 'History',
  disliked: 'Unliked',
}
export const regions: Record<string, string> = {
  IN: 'India',
  US: 'United States',
  GB: 'United Kingdom',
  CA: 'Canada',
  AU: 'Australia',
  JP: 'Japan',
}
export const moods: Record<string, string[]> = {
  'Any mood': [],
  'Feel good': ['Comedy', 'Family', 'Music'],
  Thrilling: ['Thriller', 'Crime', 'Action'],
  'Mind-bending': ['Mystery', 'Sci-Fi'],
  'Date night': ['Romance', 'Comedy'],
  Emotional: ['Drama', 'Romance'],
  Adventurous: ['Adventure', 'Fantasy', 'Action'],
  Spooky: ['Horror', 'Thriller'],
  Cozy: ['Animation', 'Family'],
  Epic: ['History', 'War', 'Adventure'],
  Curious: ['Documentary', 'Mystery'],
  Nostalgic: [],
}
export const genreMap: Record<number, string> = {
  28: 'Action',
  12: 'Adventure',
  16: 'Animation',
  35: 'Comedy',
  80: 'Crime',
  99: 'Documentary',
  18: 'Drama',
  10751: 'Family',
  14: 'Fantasy',
  36: 'History',
  27: 'Horror',
  10402: 'Music',
  9648: 'Mystery',
  10749: 'Romance',
  878: 'Sci-Fi',
  10770: 'TV Movie',
  53: 'Thriller',
  10752: 'War',
  37: 'Western',
  10759: 'Action',
  10762: 'Kids',
  10765: 'Sci-Fi',
  10766: 'Soap',
  10767: 'Talk',
  10768: 'War',
}
export const keyOf = (t: Pick<Title, 'id' | 'kind'>) => t.kind + '-' + t.id
export const source = (t: Title) => 'https://www.themoviedb.org/' + t.kind + '/' + t.id
export const anime = (t: Title) => t.lang === 'ja' && t.genres.includes('Animation')
export const typeName = (t: Title) => (anime(t) ? 'Anime' : t.kind === 'movie' ? 'Movie' : 'Series')
export function match(t: Title, c: Category, mood = 'Any mood') {
  return (
    (c === 'All' ||
      (c === 'Anime' ? anime(t) : c === 'Series' ? t.kind === 'tv' : t.kind === 'movie')) &&
    (mood === 'Nostalgic'
      ? !!t.year && +t.year < 2006
      : !moods[mood]?.length || t.genres.some((g) => moods[mood].includes(g)))
  )
}
export function unique(items: Title[]) {
  const seen = new Set<string>()
  return items.filter((t) => {
    const k = keyOf(t)
    if (seen.has(k)) return false
    seen.add(k)
    return true
  })
}
export type Vault = Record<List, Title[]>
export const emptyVault = (): Vault => ({ watchlist: [], liked: [], watched: [], disliked: [] })
export function restoreVault(value: Partial<Vault> | null): Vault {
  const out = emptyVault()
  for (const list of lists) {
    const saved = value?.[list]
    if (Array.isArray(saved))
      out[list] = unique(
        saved.filter(
          (t) =>
            t &&
            Number.isSafeInteger(t.id) &&
            Array.isArray(t.genres) &&
            typeof t.name === 'string',
        ),
      )
  }
  return out
}
export function contains(items: Title[], item: Title) {
  return items.some((t) => keyOf(t) === keyOf(item))
}
export function change(v: Vault, list: List, item: Title, added: boolean): Vault {
  const rest = v[list].filter((t) => keyOf(t) !== keyOf(item))
  return { ...v, [list]: added ? [item, ...rest] : rest }
}
export function rank(pool: Title[], v: Vault, genres: string[], skipped: string[]) {
  return makeTaste(v, genres, skipped).rank(pool)
}
const fold = (str: string) =>
  str
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim()
export function searchLocal(pool: Title[], q: string) {
  const terms = fold(q).split(' ').filter(Boolean)
  const find = (t: Title) =>
    fold([t.name, ...t.genres, ...(t.cast || []), typeName(t), t.year].join(' '))
  return pool
    .filter((t) => terms.every((term) => find(t).includes(term)))
    .sort(
      (a, b) => Number(fold(b.name).startsWith(fold(q))) - Number(fold(a.name).startsWith(fold(q))),
    )
}
export function layout(width: number, height: number) {
  const rail = width >= 720 && height >= 480
  const landscape = width > height && height < 510
  const body = width - (rail ? 94 : 0)
  const pad = rail ? 28 : width < 365 ? 16 : 20
  const cols = Math.max(width < 350 ? 2 : 3, Math.floor((body - pad * 2 + 12) / (rail ? 155 : 121)))
  return {
    width,
    height,
    body,
    rail,
    landscape,
    wide: body >= 725,
    pad,
    cols,
    posterW: Math.round(
      Math.min(
        rail && width > height ? 166 : 185,
        Math.max(105, (body - pad * 2) / (rail ? 4.65 : 2.85)),
      ),
    ),
    cell: Math.floor((body - 2 * pad - (cols - 1) * 12) / cols),
  }
}
export function safeUrl(value: unknown) {
  if (typeof value !== 'string' || !value.startsWith('https://')) return
  try {
    const u = new URL(value)
    if (
      !u.username &&
      !u.password &&
      [
        'themoviedb.org',
        'justwatch.com',
        'netflix.com',
        'primevideo.com',
        'amazon.com',
        'amazon.in',
        'apple.com',
        'hotstar.com',
        'disneyplus.com',
        'max.com',
        'hulu.com',
        'youtube.com',
        'crunchyroll.com',
        'zee5.com',
        'sonyliv.com',
        'peacocktv.com',
        'paramountplus.com',
      ].some((host) => u.hostname === host || u.hostname.endsWith('.' + host))
    )
      return value
  } catch {}
}
export const hasTitle = (t: Title | null): t is Title => !!t
const path = (v: unknown) => (typeof v === 'string' && /^\/[\w.-]+$/.test(v) ? v : '')
export function normalize(raw: any, kind?: Kind): Title | null {
  if (!raw || raw.adult || raw.media_type === 'person') return null
  const id = Number(raw.id ?? raw.media_id ?? raw.tmdbId)
  const name = raw.title || raw.name
  if (!Number.isSafeInteger(id) || id <= 0 || typeof name !== 'string' || !name.trim()) return null
  const type =
    raw.media_type || raw.mediaType || kind || (raw.first_air_date || raw.name ? 'tv' : 'movie')
  const lang = raw.original_language || ''
  const gs = raw.genres || raw.genre_ids || []
  const genres: string[] = Array.isArray(gs)
    ? gs
        .map((x: any) => genreMap[x?.id ?? x] ?? x?.name ?? (typeof x === 'string' ? x : ''))
        .filter(Boolean)
    : []
  const vids = (raw.videos?.results || []).filter(
    (v: any) => v.site === 'YouTube' && /^[\w-]{11}$/.test(v.key),
  )
  const minutes = Number(raw.runtime || raw.episode_run_time?.[0])
  return {
    id,
    kind: type === 'tv' || type === 'series' ? 'tv' : 'movie',
    name,
    year: String(raw.release_date || raw.first_air_date || raw.year || '').slice(0, 4),
    genres,
    lang,
    poster: path(raw.poster_path),
    backdrop: path(raw.backdrop_path),
    rating: Math.round((Number(raw.vote_average) || 0) * 10) / 10,
    plot: typeof raw.overview === 'string' ? raw.overview : '',
    creators: [
      ...(Array.isArray(raw.created_by) ? raw.created_by : []),
      ...(Array.isArray(raw.credits?.crew)
        ? raw.credits.crew.filter((c: any) => c?.job === 'Director' || c?.job === 'Screenplay')
        : []),
    ]
      .map((c: any) => c?.name)
      .filter((n: any) => typeof n === 'string' && n)
      .slice(0, 6),
    minutes: minutes > 0 ? minutes : undefined,
    time:
      minutes && type !== 'tv' && type !== 'series'
        ? [
            Math.floor(minutes / 60) ? Math.floor(minutes / 60) + 'h' : '',
            minutes % 60 ? (minutes % 60) + 'm' : '',
          ]
            .filter(Boolean)
            .join(' ')
        : raw.number_of_seasons
          ? raw.number_of_seasons + ' season' + (raw.number_of_seasons === 1 ? '' : 's')
          : undefined,
    cast: raw.credits?.cast
      ?.slice(0, 6)
      .map((c: any) => c.name)
      .filter(Boolean),
    trailer: (
      vids.find((v: any) => v.official && v.type === 'Trailer') ||
      vids.find((v: any) => v.type === 'Trailer') ||
      vids.find((v: any) => v.type === 'Teaser')
    )?.key,
  }
}

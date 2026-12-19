import {
  type Category,
  type Title,
  type Kind,
  match,
  normalize,
  hasTitle,
  keyOf,
  unique,
} from './model'
import { type makeTaste } from './taste'

export const services: [number, string][] = [
  [0, 'Any service'],
  [8, 'Netflix'],
  [119, 'Prime Video'],
  [350, 'Apple TV+'],
  [337, 'Disney+'],
  [2336, 'JioHotstar'],
  [283, 'Crunchyroll'],
]
export const company: Record<string, string[]> = {
  'Just me': [],
  Friends: ['Comedy', 'Thriller', 'Action', 'Horror'],
  Family: ['Animation', 'Family', 'Adventure'],
  Partner: ['Romance', 'Drama', 'Comedy'],
}
export const budgets = [0, 30, 60, 90, 120, 180]
export type Filters = {
  type: Category
  feeling: string
  region: string
  service: number
  limit: number
  group: string
}
type Get = (route: string) => Promise<any>
export function runtime(t: Title) {
  if (t.minutes && t.minutes > 0) return t.minutes
  const m = t.time?.match(/^(?:(\d+)h)?\s*(?:(\d+)m)?$/)
  return m ? Number(m[1] || 0) * 60 + Number(m[2] || 0) : 0
}
export function eligible(
  pool: Title[],
  options: Filters,
  taste: ReturnType<typeof makeTaste>,
  previous: string[],
) {
  const { group, type, feeling } = options
  const available = unique(pool).filter(
    (t) => !previous.includes(keyOf(t)) && match(t, type, feeling),
  )
  const ranked = taste.rank(available)
  const wanted = company[group] || []
  // Company nudges close picks. It is not a parental rating.
  return ranked
    .map((t, i) => ({ t, order: i - (t.genres.some((g) => wanted.includes(g)) ? 5 : 0) }))
    .sort((a, b) => a.order - b.order)
    .map((r) => r.t)
}
export async function pickTonight(
  pool: Title[],
  opts: Filters,
  taste: ReturnType<typeof makeTaste>,
  previous: string[],
  get: Get,
) {
  const { type, limit, service, region } = opts
  let candidates = pool
  if (service || limit) {
    const formats: Kind[] =
      type === 'Movies' ? ['movie'] : type === 'Series' ? ['tv'] : ['movie', 'tv']
    const params =
      (limit ? '&with_runtime.lte=' + limit + '&with_runtime.gte=1' : '') +
      (service
        ? '&with_watch_providers=' +
          service +
          '&watch_region=' +
          encodeURIComponent(region) +
          '&with_watch_monetization_types=flatrate'
        : '') +
      (type === 'Anime' ? '&with_original_language=ja&with_genres=16' : '')
    const pages = await Promise.allSettled(
      formats.map(async (kind) => {
        const data = await get(
          'discover/' + kind + '?include_adult=false&sort_by=popularity.desc&page=1' + params,
        )
        if (!Array.isArray(data?.results)) throw Error('Unavailable')
        return data.results
          .map((raw: any) => normalize(raw, kind))
          .filter(hasTitle)
          .filter((t: Title) => !!t.poster) as Title[]
      }),
    )
    candidates = pages.flatMap((p) => (p.status === 'fulfilled' ? p.value : []))
    if (service && pages.every((p) => p.status === 'rejected'))
      throw Error('Couldn’t check subscriptions. Try again or choose Any service.')
    // Discovery can return stale listings. Confirm regional subscriptions and durations below.
    if (!service) candidates = [...pool, ...candidates]
  }
  const ranked = eligible(candidates, opts, taste, previous)
  if (!limit && !service) return ranked[0]
  const checked = ranked.filter((t) => !limit || !runtime(t) || runtime(t) <= limit)
  // Query at most two batches, keeping the original rank even when a slower request wins.
  const known = service ? undefined : checked.find((t) => runtime(t) > 0)
  const pending = checked.slice(0, Math.min(6, known ? checked.indexOf(known) : checked.length))
  for (let i = 0; i < pending.length; i += 3) {
    const matches = await Promise.all(
      pending.slice(i, i + 3).map(async (candidate) => {
        try {
          const raw = await get(
            candidate.kind +
              '/' +
              candidate.id +
              '?language=en-US' +
              (service ? '&append_to_response=watch/providers' : ''),
          )
          const t = normalize(raw, candidate.kind)
          if (!t || keyOf(t) !== keyOf(candidate)) return undefined
          if (limit && (!runtime(t) || runtime(t) > limit)) return undefined
          if (service) {
            const offers = raw['watch/providers']?.results?.[region]?.flatrate
            if (!Array.isArray(offers) || !offers.some((p) => p?.provider_id === service))
              return undefined
          }
          return { ...candidate, minutes: t.minutes, time: t.time || candidate.time }
        } catch {
          // Only return a pick when the selected filters can be verified.
        }
        return undefined
      }),
    )
    const match = matches.find((item) => item !== undefined)
    if (match) return match
  }
  return known
}

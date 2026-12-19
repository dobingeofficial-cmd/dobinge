// This module is shared by DoBinge's native and web clients. No network or storage.
import type { Title, Vault } from './model'

export const titleId = (t: Pick<Title, 'kind' | 'id'>) => t.kind + '-' + t.id
export type Snoozes = Record<string, number>
export const night = 12 * 60 * 60 * 1000
export function activeSnoozes(raw: unknown, now = Date.now()): Snoozes {
  if (!raw || typeof raw !== 'object') return {}
  return Object.fromEntries(
    Object.entries(raw).filter(
      ([k, v]) =>
        /^(movie|tv)-[1-9]\d*$/.test(k) && Number.isFinite(v) && v > now && v <= now + night,
    ),
  )
}

const motifs: [string, RegExp][] = [
  [
    'Time travel',
    /\b(?:time travel|time loop|time machine|through time|time traveller|timelines?|back in time)\b/i,
  ],
  [
    'Space exploration',
    /\b(?:outer space|deep space|spacecraft|interstellar|astronauts?|galaxy|spaceships?|space station|space travel|wormhole)\b/i,
  ],
  [
    'Parallel worlds',
    /\b(?:multiverse|parallel (?:worlds?|universes?)|alternate reality|other dimensions?)\b/i,
  ],
  [
    'Artificial intelligence',
    /\b(?:robots?|artificial intelligence|androids?|sentient machines?|cyborgs?)\b/i,
  ],
  ['Heists', /\b(?:heists?|robber(?:y|ies)|bank robbers?|thieves|safecracker)\b/i],
  ['Survival', /\b(?:surviv(?:e|al|ing|ors?)|stranded|shipwrecked|post-apocalyptic)\b/i],
  ['Revenge', /\b(?:avenge|revenge|vengeance|vendetta)\b/i],
  [
    'Investigations',
    /\b(?:detectives?|unsolved|investigation|serial killer|murder mystery|investigates?)\b/i,
  ],
  ['Espionage', /\b(?:espionage|spies|spy|undercover|secret agents?)\b/i],
  ['Coming of age', /\b(?:coming.of.age|high school|teenagers?|adolescen(?:ce|t))\b/i],
  ['Second chances', /\b(?:second chance|fresh start|redemption|start over)\b/i],
  ['Magic', /\b(?:wizards?|sorcer(?:y|ers?)|magic(?:al)?|witches|enchanted)\b/i],
  ['Supernatural', /\b(?:ghosts?|supernatural|haunting|haunted|paranormal|demons?)\b/i],
  ['Forbidden love', /\b(?:star.crossed|forbidden love|forbidden romance|rival families)\b/i],
  ['Sports', /\b(?:boxing|cricket|football|basketball|wrestling|championship|racing)\b/i],
  ['Organised crime', /\b(?:mafia|cartels?|gangsters?|crime families|underworld|mob boss)\b/i],
]
function features(t: Title) {
  const plot = typeof t.plot === 'string' ? t.plot : ''
  const terms = Array.from(
    new Set(
      (plot.toLowerCase().match(/[a-z]{5,}/g) || []).filter(
        (w) =>
          ![
            'their',
            'there',
            'about',
            'after',
            'before',
            'through',
            'across',
            'between',
            'other',
            'under',
            'during',
            'whose',
            'together',
            'young',
            'first',
            'world',
            'where',
            'finds',
            'family',
            'becomes',
            'again',
            'himself',
            'herself',
            'while',
            'which',
            'against',
            'unexpected',
            'story',
            'everything',
            'starts',
            'takes',
            'lives',
            'never',
            'along',
            'years',
            'something',
            'still',
            'turns',
            'follows',
          ].includes(w),
      ),
    ),
  ).slice(0, 45)
  return {
    t,
    genres: new Set(t.genres),
    terms: new Set(terms),
    themes: motifs.filter(([, rx]) => rx.test(plot)).map(([name]) => name),
    cast: new Set(t.cast || []),
  }
}
type Features = ReturnType<typeof features>
function shared(a: Set<string>, b: Set<string>) {
  const result: string[] = []
  for (const s of a) if (b.has(s)) result.push(s)
  return result
}
export function makeTaste(v: Vault, favourites: string[] = [], hidden: string[] = []) {
  const exclude = new Set([...hidden, ...Object.values(v).flat().map(titleId)])
  const preferences = new Set(favourites)
  const seeds: { f: Features; weight: number; source: 'liked' | 'watchlist' | 'disliked' }[] = []
  const seen = new Set<string>()
  const counts = new Map<string, number>(),
    themeCounts = new Map<string, number>()
  let positives = 0
  for (const source of ['disliked', 'liked', 'watchlist'] as const) {
    for (const [index, item] of v[source].slice(0, 40).entries()) {
      const k = titleId(item)
      if (seen.has(k)) continue
      seen.add(k)
      const f = features(item)
      if (source !== 'disliked') {
        positives++
        for (const n of f.genres) counts.set(n, (counts.get(n) || 0) + 1)
        for (const n of f.themes) themeCounts.set(n, (themeCounts.get(n) || 0) + 1)
      }
      seeds.push({
        f,
        weight: { liked: 1, watchlist: 0.48, disliked: -0.8 }[source] / Math.sqrt(1 + index / 12),
        source,
      })
    }
  }
  const sorted = (counts: Map<string, number>) =>
    [...counts.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
  const dna = {
    count: positives,
    genres: sorted(counts).slice(0, 5),
    themes: sorted(themeCounts).slice(0, 3),
  }
  const cache = new WeakMap<Title, ReturnType<typeof evaluate>>()
  function evaluate(t: Title) {
    const a = features(t)
    const preferred = shared(a.genres, preferences)
    let positive = 0,
      negative = 0,
      best = 0,
      reason = ''
    for (const { f: b, weight, source } of seeds) {
      if (titleId(t) === titleId(b.t)) continue
      const genres = shared(a.genres, b.genres)
      const themes = a.themes.filter((n) => b.themes.includes(n))
      const actor = shared(a.cast, b.cast)[0]
      const creator = t.creators?.find((n) => b.t.creators?.includes(n))
      const plot = shared(a.terms, b.terms).length
      const related = t.relatedTo?.includes(titleId(b.t))
      const affinity = genres.length / Math.sqrt(Math.max(1, a.genres.size * b.genres.size))
      const language = t.lang && t.lang === b.t.lang ? 0.18 : 0
      const similarity =
        1.7 * affinity +
        1.85 * Math.min(2, themes.length) +
        (creator ? 2 : 0) +
        (actor?.length ? 1.15 : 0) +
        (related ? 1.6 : 0) +
        Math.min(0.85, plot * 0.18) +
        (affinity || themes.length ? language : 0)
      const strength = weight * similarity
      if (strength < 0) {
        negative -= strength
        continue
      }
      positive += strength
      if (strength <= best || !b.t.name) continue
      const feature = creator
        ? 'Both feature work by ' + creator
        : themes.length
          ? 'Both explore ' + themes[0].toLowerCase()
          : actor
            ? 'Both feature ' + actor
            : related
              ? 'TMDB lists this as a similar title'
              : genres.length
                ? 'Both are in ' + genres.slice(0, 2).join(' and ')
                : ''
      if (feature) {
        reason =
          (source === 'liked' ? 'You liked ' : 'You saved ') + b.t.name + '. ' + feature + '.'
        best = strength
      }
    }
    const rating = Number.isFinite(t.rating) && t.rating > 0 ? Math.min(t.rating, 10) : 5
    const score =
      rating * 0.26 +
      Math.min(2, preferred.length) * 2.4 +
      2.6 * Math.log1p(positive) -
      2.2 * Math.log1p(negative)
    if (!reason && preferred.length) reason = preferred[0] + ' is one of your favourite genres.'
    if (!reason)
      reason =
        t.rating > 0
          ? 'Rated ' + rating.toFixed(1) + '/10 on TMDB.'
          : t.genres.length
            ? 'From the ' + t.genres[0] + ' collection.'
            : 'A discovery from the current catalogue.'
    return { score, reason }
  }
  function assess(t: Title) {
    let data = cache.get(t)
    if (!data) {
      data = evaluate(t)
      cache.set(t, data)
    }
    return data
  }
  function rank(pool: Title[]) {
    const used = new Set(exclude)
    const rows = pool
      .filter((t) => {
        const k = titleId(t)
        if (used.has(k)) return false
        used.add(k)
        return true
      })
      .map((t) => ({ t, score: assess(t).score }))
      .sort((a, b) => b.score - a.score)
    // Diversify the first screen without changing the strongest result.
    const chosen: Title[] = []
    while (rows.length && chosen.length < 16) {
      const recent = chosen.slice(-3)
      let bestIndex = 0,
        max = -Infinity
      for (let i = 0; i < Math.min(rows.length, 20); i++) {
        const { t, score } = rows[i]
        const penalty = recent.reduce(
          (sum, r) =>
            sum +
            (t.genres[0] && r.genres[0] === t.genres[0] ? 0.44 : 0) +
            (r.lang && r.lang === t.lang ? 0.08 : 0),
          0,
        )
        if (score - penalty > max) {
          max = score - penalty
          bestIndex = i
        }
      }
      chosen.push(rows.splice(bestIndex, 1)[0].t)
    }
    return chosen.concat(rows.map((r) => r.t))
  }
  return { dna, rank, exclude, why: (t: Title) => assess(t).reason }
}

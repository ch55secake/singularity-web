import type { Game, LanePairings, LaneStats, MatchDetail, MatchSession, MatchSummary, PlayerAverage, ResourceReparseStatus, Tracking } from './types'

async function get<T>(path: string, notFoundMessage = 'This match isn’t on the server. Check the link, or it may not have been processed yet.'): Promise<T> {
  const res = await fetch(path, { headers: { Accept: 'application/json' } })
  if (res.status === 404) throw new Error(notFoundMessage)
  if (!res.ok) throw new Error(`The server answered ${res.status}. Try again in a minute.`)
  return res.json() as Promise<T>
}

async function post<T>(path: string): Promise<T> {
  const res = await fetch(path, {
    method: 'POST',
    headers: { Accept: 'application/json' },
  })
  if (!res.ok) throw new Error(`The server answered ${res.status}. Try again in a minute.`)
  return res.json() as Promise<T>
}

// Share a short-lived snapshot between history, player pages and quick search.
// Filtering one page at a time would hide older games and less frequent picks.
let archive: { loaded: number; data: Promise<MatchSummary[]> } | undefined
async function readArchive() {
  const games = new Map<number, MatchSummary>()
  for (let offset = 0; offset <= 10_000; offset += 100) {
    const page = await get<MatchSummary[]>(`/api/matches?limit=100&offset=${offset}`)
    const before = games.size
    for (const match of page) games.set(match.match_id, match)
    if (page.length < 100 || games.size === before) break
  }
  return [...games.values()]
}
export function listMatches() {
  if (!archive || Date.now() - archive.loaded > 30_000) {
    const data = readArchive().catch(error => {
      if (archive?.data === data) archive = undefined
      throw error
    })
    archive = { loaded: Date.now(), data }
  }
  return archive.data
}
export const listSessions = () => get<MatchSession[]>('/api/sessions')
export const getMatch = (uuid: string) => get<MatchDetail>(`/api/matches/${encodeURIComponent(uuid)}`)
export const requestResourceReparse = (uuid: string) =>
  post<ResourceReparseStatus>(`/api/matches/${encodeURIComponent(uuid)}/resources/reparse`)
export const getResourceReparseStatus = (uuid: string) =>
  get<ResourceReparseStatus>(`/api/matches/${encodeURIComponent(uuid)}/resources/reparse`)
export const getLaneStats = (uuid: string) => get<LaneStats>(
  `/api/matches/${encodeURIComponent(uuid)}/lane-stats`,
  'Lane stats aren’t available for this match yet.',
)
export const getLanePairings = () => get<LanePairings>(
  '/api/lane-pairings',
  'Lane pairing data isn’t available yet.',
)
export const getPlayer = (name: string) => get<PlayerAverage>(`/api/players/by-name/${encodeURIComponent(name)}`)
export const getTracking = () => get<Tracking>('/api/tracking')
export const getRecords = (id: number) =>
  get<Record<number, { personal:string[]; hero:string[]; streak:number }>>(`/api/matches/${id}/records`)
export const getGames = (name: string) => get<Game[]>(`/api/players/by-name/${encodeURIComponent(name)}/games`)
export const getFavourites = (name: string) =>
  get<{ hero: string; item: string; icon: string | null; games: number }[]>(`/api/players/by-name/${encodeURIComponent(name)}/favourites`)

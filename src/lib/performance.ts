import type { Game } from './types'

export const won = (g: Game) => g.team === g.winner
export const wins = (games: Game[]) => games.filter(won).length
export const record = (games: Game[]) => games.length
  ? `${wins(games)}W ${games.length-wins(games)}L · ${Math.round(100*wins(games)/games.length)}%` : 'No games'

export function metrics(games: Game[]) {
  const sum = (value: (g: Game) => number) => games.reduce((total,g) => total + value(g), 0)
  const mean = (value: (g: Game) => number | null) => {
    const rows = games.map(value).filter(v => v !== null)
    return rows.length ? rows.reduce((a,b) => a+b, 0)/rows.length : null
  }
  // Match Discord /compare: count only minutes with a recorded value.
  const perMinute = (key: 'damage' | 'souls') => {
    const seconds = sum(g => g[key] === null ? 0 : g.seconds)
    return seconds ? 60 * sum(g => g[key] ?? 0) / seconds : null
  }
  const shots = sum(g => g.hits + g.misses)
  return [
    mean(g => won(g) ? 100 : 0),
    games.length ? sum(g => g.kills+g.assists)/Math.max(1,sum(g => g.deaths)) : null,
    perMinute('damage'),
    perMinute('souls'),
    shots ? 100*sum(g => g.hits)/shots : null,
    mean(g => g.impact),
  ]
}

export function pairGames(a: Game[], b: Game[]) {
  const ids = new Set(a.map(g => g.id))
  const others = new Map(b.map(g => [g.id, g]))
  const together = a.filter(g => others.get(g.id)?.team === g.team)
  const combos = new Map<string,Game[]>()
  for (const game of together) {
    const key = `${game.hero} + ${others.get(game.id)!.hero}`
    if (!combos.has(key)) combos.set(key, [])
    combos.get(key)!.push(game)
  }
  return {
    together, aloneA: a.filter(g => !others.has(g.id)), aloneB: b.filter(g => !ids.has(g.id)),
    combos: [...combos].sort((a,b) => b[1].length - a[1].length || wins(b[1])-wins(a[1])),
  }
}

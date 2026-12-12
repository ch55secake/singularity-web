import type { MatchDetail, ObjectiveEvent, Path } from './types'

// Only compare complete team snapshots, including when a player missed a tick.
export function economies(match: MatchDetail) {
  const totals = new Map<number, { t: number; souls: [number,number]; count: number }>()
  for (const player of match.players) {
    const { t, souls } = player.timeline
    const samples = new Map(t.map((time,i) => [time,souls[i]]))
    for (const [time,value] of samples) {
      if (!Number.isFinite(value)) continue
      const row = totals.get(time) ?? {t:time, souls:[0,0] as [number,number], count:0}
      row.souls[player.team] += value
      row.count++
      totals.set(time,row)
    }
  }
  return [...totals.values()].filter(r => r.count === match.players.length).sort((a,b) => a.t-b.t)
}

export function nearby(path: Path | undefined, dt: number, event: ObjectiveEvent) {
  if (!path || !event.position || !(dt > 0)) return null
  const end = Math.floor(event.t / dt)
  if (end >= path.health.length) return null
  for (let i=Math.max(0,Math.ceil((event.t-10)/dt)); i<=end; i++) {
    if (path.health[i]>0 && Math.hypot(path.x[i]-event.position[0],path.y[i]-event.position[1])<=1500) return true
  }
  return false
}

// An entity index can be reused. Only the final disappearance of an observed
// group counts; this cannot identify who cleared the camp.
export function campClears(match: MatchDetail) {
  const camps: {x:number; y:number; alive:number; start:number}[] = []
  const active = new Map<number,number>()
  const clears: {camp:number; time:number; seconds:number}[] = []
  const events = [...(match.resources ?? [])].sort((a,b) => a.t-b.t || a.event_index-b.event_index)
  for (const e of events) {
    if (e.kind !== 'neutral' || e.t<0 || e.t>match.duration_s) continue
    const index = active.get(e.entity_index)
    if (e.active && index===undefined) {
      const [x,y] = e.position
      let i = camps.findIndex(c => Math.hypot(c.x-x,c.y-y)<=450)
      if (i<0) i=camps.push({x,y,alive:0,start:e.t})-1
      if (!camps[i].alive) camps[i].start=e.t
      camps[i].alive++
      active.set(e.entity_index,i)
    } else if (!e.active && index!==undefined) {
      active.delete(e.entity_index)
      const camp = camps[index]
      if (--camp.alive===0) clears.push({camp:index+1,time:Math.ceil(e.t),seconds:e.t-camp.start})
    }
  }
  return clears
}

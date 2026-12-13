<script lang="ts">
  import { onDestroy } from 'svelte'
  import HeroIcon from './HeroIcon.svelte'
  import PlayerPicker from './PlayerPicker.svelte'
  import Icon from './Icon.svelte'
  import { uniqueItemPurchases } from '../lib/build'
  import { mmss, TEAMS } from '../lib/format'
  import type { BuildEntry, MatchDetail, ObjectiveEvent, Path, Player, ReplayResourceEvent, ResourceReparseStatus } from '../lib/types'

  let { match, focus = $bindable(), t = $bindable(), resourceReparseStatus = null }: {
    match: MatchDetail
    focus: number | null
    t: number
    resourceReparseStatus?: ResourceReparseStatus | null
  } = $props()

  const TEAM_COLOURS = ['#e8a33a', '#4b93f2']
  const TRAIL_S = 12
  const KILL_FLASH_S = 6
  const LANE_PHASE_END_S = 600
  const LANE_ZOOM = 2.4

  let playing = $state(false)
  let laneOnly = $state(false)
  let speed = $state(16)
  let showTrails = $state(true)
  let showDeaths = $state(true)
  let showObjectives = $state(true)
  let showJungle = $state(true)
  let showSinners = $state(true)
  let showHeat = $state(false)

  const bySlot = $derived(new Map(match.players.map((p) => [p.slot, p])))
  const samples = $derived(Math.max(0, ...Object.values(match.paths.players).map((p) => p.x.length)))
  const pathReplayEnd = $derived(
    samples === 0 ? 0 : (samples - 1) * match.paths.interval_s,
  )
  const resourceReplayEnd = $derived(Math.max(0, ...(match.resources ?? []).map((event) => event.t)))
  const replayEnd = $derived(match.deaths.length || match.objectives.length ? match.duration_s
    : Math.min(match.duration_s, Math.max(pathReplayEnd, resourceReplayEnd)))
  const playbackEnd = $derived(laneOnly ? Math.min(replayEnd, LANE_PHASE_END_S) : replayEnd)
  const deathsSoFar = $derived(match.deaths.filter((d) => d.t <= t))
  const focusedPlayer = $derived(focus === null ? null : bySlot.get(focus) ?? null)
  const lanePlayerSlots = $derived.by(() => {
    if (!laneOnly) return new Set(match.players.map((player) => player.slot))
    if (focusedPlayer?.assigned_lane == null) return new Set(focusedPlayer ? [focusedPlayer.slot] : [])
    return new Set(match.players
      .filter((player) => player.assigned_lane === focusedPlayer.assigned_lane)
      .map((player) => player.slot))
  })
  const playersInView = $derived(match.players.filter((player) => lanePlayerSlots.has(player.slot)))
  const deathsInView = $derived(deathsSoFar.filter((death) =>
    lanePlayerSlots.has(death.killer) || lanePlayerSlots.has(death.victim),
  ))
  type KeyMoment =
    | { id: string; t: number; kind: 'kill'; killer: Player | null; victim: Player | null }
    | { id: string; t: number; kind: 'purchase'; player: Player; item: BuildEntry }
    | { id: string; t: number; kind: 'objective'; objective: ObjectiveEvent }
  const allKeyMoments = $derived.by(() => {
    const kills: KeyMoment[] = match.deaths.map((death, index) => ({
      id: `kill-${index}`,
      t: death.t,
      kind: 'kill',
      killer: bySlot.get(death.killer) ?? null,
      victim: bySlot.get(death.victim) ?? null,
    }))
    const purchases: KeyMoment[] = match.players.flatMap((player) =>
      uniqueItemPurchases(player.build).map((entry, index) => ({
        id: `purchase-${player.slot}-${index}`,
        t: entry.t,
        kind: 'purchase',
        player,
        item: entry,
      })),
    )
    const objectives: KeyMoment[] = match.objectives.map((objective, index) => ({
      id: `objective-${index}`,
      t: objective.t,
      kind: 'objective',
      objective,
    }))
    return [...kills, ...purchases, ...objectives].sort((a, b) => a.t - b.t)
  })
  const keyMoments = $derived.by(() => {
    if (!laneOnly) return allKeyMoments
    return allKeyMoments.filter((moment) => {
      if (moment.kind === 'purchase') return lanePlayerSlots.has(moment.player.slot)
      if (moment.kind === 'kill') {
        return (moment.killer !== null && lanePlayerSlots.has(moment.killer.slot))
          || (moment.victim !== null && lanePlayerSlots.has(moment.victim.slot))
      }
      return false
    })
  })
  let feedFilter = $state<'all' | 'kill' | 'purchase' | 'objective'>('all')
  const liveMoments = $derived(keyMoments.filter(moment =>
    moment.t <= t && (feedFilter === 'all' || moment.kind === feedFilter)
  ).reverse())
  const tracks = $derived((['kill','objective','purchase'] as const)
    .filter(kind=>(feedFilter==='all'||feedFilter===kind) && !(laneOnly && kind==='objective'))
    .map(kind=>({kind,events:keyMoments.filter(e=>e.kind===kind && e.t>=0 && e.t<=playbackEnd)})))
  let preview = $state<KeyMoment>()
  function nearest(events:KeyMoment[],e:MouseEvent) {
    const rect=(e.currentTarget as HTMLElement).getBoundingClientRect()
    const at=(e.clientX-rect.left)/rect.width*playbackEnd
    return events.reduce((best,event)=>Math.abs(event.t-at)<Math.abs(best.t-at)?event:best)
  }
  function eventText(event:KeyMoment) {
    if(event.kind==='purchase') return `${event.player.hero.name} · ${event.item.name}`
    if(event.kind==='objective') return `${TEAMS[event.objective.team].short} · ${objectiveLabel(event.objective)}`
    return `${event.killer?.hero.name ?? 'World'} → ${event.victim?.hero.name ?? 'World'}`
  }
  const followedName = $derived(focusedPlayer?.member?.name ?? focusedPlayer?.hero.name ?? 'Player')

  const objectiveLabel = (objective: ObjectiveEvent) => ({
    guardian: 'Guardian',
    walker: 'Walker',
    shrine: 'Shrine',
    base_guardian: 'Base Guardian',
    patron: 'Patron',
    patron_core: 'Patron Core',
    mid_boss: 'Mid Boss',
  })[objective.kind]
  const objectiveSymbol = (kind: ObjectiveEvent['kind']) => ({
    guardian: 'G',
    walker: 'W',
    shrine: 'S',
    base_guardian: 'B',
    patron: 'P',
    patron_core: 'C',
    mid_boss: 'M',
  })[kind]
  const objectiveKindForKey = (key: string): ObjectiveEvent['kind'] | null => {
    if (key === 'mid_boss') return 'mid_boss'
    if (key.endsWith('_core')) return 'patron_core'
    if (key.endsWith('_titan')) return 'patron'
    if (/_tier1_\d+$/.test(key)) return 'guardian'
    if (/_tier2_\d+$/.test(key)) return 'walker'
    return null
  }
  const objectiveMarkers = $derived.by(() =>
    Object.entries(match.map.objective_positions ?? {}).flatMap(([key, position]) => {
      const kind = objectiveKindForKey(key)
      if (!kind) return []
      const capturedAt = match.objectives.find((event) => event.position_key === key)?.t ?? null
      return [{
        key,
        kind,
        team: key === 'mid_boss' ? null : key.startsWith('team1_') ? 1 : 0,
        position,
        capturedAt,
      }]
    }),
  )
  const standingObjectives = $derived(
    objectiveMarkers.filter((objective) => objective.capturedAt === null || t < objective.capturedAt),
  )
  const resources = $derived([...(match.resources ?? [])].sort((a, b) => a.t - b.t || a.event_index - b.event_index))
  const activeResources = $derived.by(() => {
    const active = new Map<string, ReplayResourceEvent>()
    for (const event of resources) {
      if (event.t > t) break
      const key = `${event.kind}-${event.entity_index}`
      if (event.active) active.set(key, event)
      else active.delete(key)
    }
    return [...active.values()]
  })
  const hasNoResourceEvents = $derived((match.resources?.length ?? 0) === 0)
  const jungleCamps = $derived.by(() => {
    const clusters: { x: number; y: number; count: number }[] = []
    const campRadius = 450
    for (const resource of activeResources
      .filter((event) => event.kind === 'neutral')
      .sort((a, b) => a.entity_index - b.entity_index)) {
      const [x, y] = resource.position
      const cluster = clusters.find((candidate) =>
        (candidate.x - x) ** 2 + (candidate.y - y) ** 2 <= campRadius ** 2,
      )
      if (cluster) {
        cluster.x = (cluster.x * cluster.count + x) / (cluster.count + 1)
        cluster.y = (cluster.y * cluster.count + y) / (cluster.count + 1)
        cluster.count += 1
      } else {
        clusters.push({ x, y, count: 1 })
      }
    }
    return clusters
  })
  const activeSinners = $derived(activeResources.filter((event) => event.kind === 'sinner'))

  let canvas: HTMLCanvasElement
  let box: HTMLDivElement
  let size = $state(600)
  let img: HTMLImageElement | null = $state(null)
  let imgFailed = $state(false)

  $effect(() => {
    const i = new Image()
    i.onload = () => (img = i)
    i.onerror = () => (imgFailed = true)
    i.src = match.map.image
  })

  $effect(() => {
    const ro = new ResizeObserver(([e]) => (size = Math.floor(e.contentRect.width)))
    ro.observe(box)
    return () => ro.disconnect()
  })

  // Animation loop for playback.
  let raf = 0
  let last = 0
  function tick(now: number) {
    if (!playing) return
    if (last) t = Math.min(playbackEnd, t + ((now - last) / 1000) * speed)
    last = now
    if (t >= playbackEnd) playing = false
    else raf = requestAnimationFrame(tick)
  }
  function toggle() {
    if (playing) { playing = false; cancelAnimationFrame(raf); return }
    if (t >= playbackEnd) t = 0
    playing = true
    last = 0
    raf = requestAnimationFrame(tick)
  }
  onDestroy(() => cancelAnimationFrame(raf))

  function worldToPx(x: number, y: number): [number, number] {
    const r = match.map.radius
    return [((x + r) / (2 * r)) * size, ((r - y) / (2 * r)) * size]
  }

  function lastAlivePosition(path: Path | undefined, index: number): [number, number] | null {
    if (!path) return null
    for (let sample = Math.min(index, path.x.length - 1); sample >= 0; sample--) {
      if (path.health[sample] && Number.isFinite(path.x[sample]) && Number.isFinite(path.y[sample])) {
        return [path.x[sample], path.y[sample]]
      }
    }
    return null
  }

  function draw() {
    if (!canvas) return
    const dpr = window.devicePixelRatio || 1
    canvas.width = size * dpr
    canvas.height = size * dpr
    const ctx = canvas.getContext('2d')!
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    ctx.fillStyle = '#11141a'
    ctx.fillRect(0, 0, size, size)
    const i = Math.floor(t / match.paths.interval_s)
    const followedPath = focusedPlayer ? match.paths.players[focusedPlayer.slot] : undefined
    const cameraPosition = laneOnly ? lastAlivePosition(followedPath, i) : null
    const zoom = cameraPosition ? LANE_ZOOM : 1
    const cameraCenter = cameraPosition ? worldToPx(cameraPosition[0], cameraPosition[1]) : [size / 2, size / 2]
    const imageLeft = cameraPosition
      ? Math.max(size - size * zoom, Math.min(0, size / 2 - cameraCenter[0] * zoom))
      : 0
    const imageTop = cameraPosition
      ? Math.max(size - size * zoom, Math.min(0, size / 2 - cameraCenter[1] * zoom))
      : 0
    const project = (x: number, y: number): [number, number] => {
      const [px, py] = worldToPx(x, y)
      return cameraPosition ? [imageLeft + px * zoom, imageTop + py * zoom] : [px, py]
    }
    if (img) {
      // The minimap art is very dark; lift it so the lanes read on the dark page.
      ctx.filter = 'brightness(2.6) contrast(1.1)'
      ctx.drawImage(img, imageLeft, imageTop, size * zoom, size * zoom)
      ctx.filter = 'none'
    }

    if (showHeat && focusedPlayer && followedPath) {
      const path = followedPath
      ctx.fillStyle = TEAM_COLOURS[focusedPlayer.team]
      ctx.globalAlpha = 0.05
      for (let j = 0; j <= i && j < path.x.length; j++) {
        if (!path.health[j]) continue
        const [px, py] = project(path.x[j], path.y[j])
        ctx.beginPath(); ctx.arc(px, py, Math.max(4, size / 90), 0, Math.PI * 2); ctx.fill()
      }
      ctx.globalAlpha = 1
    }

    if (showDeaths) {
      for (const d of deathsInView) {
        const victim = bySlot.get(d.victim)
        if (!victim) continue
        const [vx, vy] = project(d.victim_pos[0], d.victim_pos[1])
        const recent = t - d.t < KILL_FLASH_S
        if (recent) {
          const [kx, ky] = project(d.killer_pos[0], d.killer_pos[1])
          ctx.strokeStyle = 'rgba(255,255,255,0.7)'
          ctx.lineWidth = 1.5
          ctx.setLineDash([4, 3])
          ctx.beginPath(); ctx.moveTo(kx, ky); ctx.lineTo(vx, vy); ctx.stroke()
          ctx.setLineDash([])
        }
        const s = recent ? 7 : 4
        ctx.strokeStyle = TEAM_COLOURS[victim.team]
        ctx.globalAlpha = recent ? 1 : 0.6
        ctx.lineWidth = recent ? 3 : 2
        ctx.beginPath(); ctx.moveTo(vx - s, vy - s); ctx.lineTo(vx + s, vy + s); ctx.moveTo(vx + s, vy - s); ctx.lineTo(vx - s, vy + s); ctx.stroke()
        ctx.globalAlpha = 1
      }
    }

    for (const p of playersInView) {
      const path = match.paths.players[p.slot]
      if (!path || i >= path.x.length || !path.health[i]) continue
      const colour = TEAM_COLOURS[p.team]
      if (showTrails) {
        ctx.strokeStyle = colour
        ctx.lineWidth = 2
        ctx.globalAlpha = 0.45
        ctx.beginPath()
        let started = false
        for (let j = Math.max(0, i - TRAIL_S); j <= i; j++) {
          if (!path.health[j]) { started = false; continue }
          const [px, py] = project(path.x[j], path.y[j])
          if (!started) { ctx.moveTo(px, py); started = true } else ctx.lineTo(px, py)
        }
        ctx.stroke()
        ctx.globalAlpha = 1
      }
      const [px, py] = project(path.x[i], path.y[i])
      const r = p.slot === focus ? 8 : 6
      ctx.beginPath(); ctx.arc(px, py, r, 0, Math.PI * 2)
      ctx.fillStyle = colour; ctx.fill()
      ctx.lineWidth = 2
      ctx.strokeStyle = p.slot === focus ? '#ffffff' : p.member ? '#c3a8ff' : '#11141a'
      ctx.stroke()
      if (p.slot === focus || p.member) {
        ctx.font = '600 11px "Public Sans", system-ui, sans-serif'
        ctx.fillStyle = '#ffffff'
        ctx.strokeStyle = '#11141a'
        ctx.lineWidth = 3
        const label = p.member?.name ?? p.hero.name
        ctx.strokeText(label, px + r + 4, py + 4)
        ctx.fillText(label, px + r + 4, py + 4)
      }
    }

    if (showObjectives) {
      for (const objective of standingObjectives) {
        if (!objective.position || match.map.radius <= 0) continue
        const [px, py] = project(objective.position[0], objective.position[1])
        const colour = objective.team === null ? '#d7d3ca' : TEAM_COLOURS[objective.team]
        ctx.beginPath()
        ctx.arc(px, py, 9, 0, Math.PI * 2)
        ctx.fillStyle = '#11141a'
        ctx.fill()
        ctx.strokeStyle = colour
        ctx.lineWidth = 2.5
        ctx.stroke()
        ctx.fillStyle = colour
        ctx.font = '700 10px "Public Sans", system-ui, sans-serif'
        ctx.textAlign = 'center'
        ctx.textBaseline = 'middle'
        ctx.fillText(objectiveSymbol(objective.kind), px, py)
        ctx.textAlign = 'start'
        ctx.textBaseline = 'alphabetic'
      }
    }

    if (showJungle) {
      for (const camp of jungleCamps) {
        const [px, py] = project(camp.x, camp.y)
        ctx.beginPath()
        ctx.arc(px, py, 8, 0, Math.PI * 2)
        ctx.fillStyle = '#11141a'
        ctx.fill()
        ctx.strokeStyle = '#e0b84a'
        ctx.lineWidth = 2
        ctx.stroke()
        ctx.beginPath()
        ctx.moveTo(px, py - 4)
        ctx.lineTo(px + 4, py + 3)
        ctx.lineTo(px - 4, py + 3)
        ctx.closePath()
        ctx.fillStyle = '#e0b84a'
        ctx.fill()
        if (camp.count > 1) {
          ctx.font = '700 8px "Public Sans", system-ui, sans-serif'
          ctx.textAlign = 'center'
          ctx.textBaseline = 'middle'
          ctx.fillStyle = '#11141a'
          ctx.fillText(String(camp.count), px, py + 0.5)
          ctx.textAlign = 'start'
          ctx.textBaseline = 'alphabetic'
        }
      }
    }

    if (showSinners) {
      for (const sinner of activeSinners) {
        const [px, py] = project(sinner.position[0], sinner.position[1])
        ctx.beginPath()
        ctx.arc(px, py, 9, 0, Math.PI * 2)
        ctx.fillStyle = '#11141a'
        ctx.fill()
        ctx.strokeStyle = '#bd91f0'
        ctx.lineWidth = 2.5
        ctx.stroke()
        ctx.font = '700 10px "Public Sans", system-ui, sans-serif'
        ctx.textAlign = 'center'
        ctx.textBaseline = 'middle'
        ctx.fillStyle = '#e4d0ff'
        ctx.fillText('S', px, py)
        ctx.textAlign = 'start'
        ctx.textBaseline = 'alphabetic'
      }
    }
  }

  $effect(() => {
    // Redraw whenever anything the drawing reads changes.
    void [t, size, img, focus, laneOnly, lanePlayerSlots, playersInView, deathsInView, showTrails, showDeaths, showObjectives, standingObjectives, activeResources, jungleCamps, activeSinners, showJungle, showSinners, showHeat]
    draw()
  })

  function setLaneOnly(enabled: boolean) {
    playing = false
    if (enabled && feedFilter === 'objective') feedFilter = 'all'
    laneOnly = enabled
    const end = enabled ? Math.min(replayEnd, LANE_PHASE_END_S) : replayEnd
    t = Math.min(t, end)
  }
  function jump(to: number) { t = Math.max(0, Math.min(playbackEnd, to)); playing = false }
  const name = (p: Player | null | undefined) => p ? (p.member ? `${p.member.name} (${p.hero.name})` : p.hero.name) : 'World'
  let theatre=$state(false)
  let collapsed=$state(false)
  let screen:HTMLElement
  let fullscreen=$state(false)
  $effect(()=>{
    if(!theatre) return
    const outside:HTMLElement[]=[]
    for(let node:HTMLElement|null=screen;node && node!==document.body;node=node.parentElement){
      for(const sibling of node.parentElement?.children??[]){
        if(sibling instanceof HTMLElement && sibling!==node && !sibling.inert){
          sibling.inert=true
          outside.push(sibling)
        }
      }
    }
    return ()=>outside.forEach(el=>el.inert=false)
  })
  function leave(){
    if(document.fullscreenElement===screen) void document.exitFullscreen()
    theatre=false
  }
  async function expand(){
    theatre=true
    try {await screen.requestFullscreen()} catch { /* Theatre remains available. */ }
  }
</script>

<svelte:document onfullscreenchange={()=>fullscreen=document.fullscreenElement===screen}/>
<svelte:window onkeydown={e=>{if(e.key==='Escape' && theatre) leave()}}/>

<section class="panel" bind:this={screen} class:theatre class:collapsed>
  <div class="panel-head">
    <h2>Map replay</h2>
    <div class="tools">
      <button aria-expanded={!collapsed} onclick={()=>collapsed=!collapsed}>{collapsed?'Show':'Hide'} feed</button>
      <button onclick={()=>theatre?leave():theatre=true}>{theatre?'Exit theatre':'Theatre'}</button>
      {#if document.fullscreenEnabled && !fullscreen}<button onclick={expand}>Fullscreen</button>{/if}
    </div>
    {#if theatre}
      <details><summary>Follow · {followedName}</summary><PlayerPicker players={match.players} bind:focus/></details>
    {:else}
      <PlayerPicker players={match.players} bind:focus />
    {/if}
  </div>

  <div class="layout">
    <div class="stage">
      <div class="controls">
        <div class="range" role="group" aria-label="Replay range">
          <button class:active={!laneOnly} aria-pressed={!laneOnly} onclick={() => setLaneOnly(false)}>Full match</button>
          <button class:active={laneOnly} aria-pressed={laneOnly} onclick={() => setLaneOnly(true)}>Lane view · 10m</button>
        </div>
        <button class="play" onclick={toggle} aria-label={playing ? 'Pause' : 'Play'}><Icon name={playing ? 'pause' : 'play'} size={16} /></button>
        <span class="time num">{mmss(t)} / {mmss(playbackEnd)}</span>
        <label class="speed">Speed
          <select id="map-speed" bind:value={speed}>
            {#each [4, 8, 16, 32, 64] as s (s)}<option value={s}>{s}×</option>{/each}
          </select>
        </label>
      </div>
      <div class="timeline">
        <input type="range" id="map-time" min="0" max={playbackEnd} step="1" bind:value={t} oninput={() => (playing = false)} aria-label="Match time" />
        <div class="tracks">
          {#each tracks as track (track.kind)}
            {#if track.events.length}
              <button class="track {track.kind}" aria-label="Seek to {track.kind}, use arrow keys to step through events"
                onpointermove={e=>preview=nearest(track.events,e)} onpointerleave={()=>preview=undefined}
                onblur={()=>preview=undefined}
                onkeydown={e=>{
                  if(e.key!=='ArrowLeft' && e.key!=='ArrowRight') return
                  e.preventDefault()
                  const next=e.key==='ArrowLeft' ? track.events.findLast(m=>m.t<t) : track.events.find(m=>m.t>t)
                  if(next){preview=next;jump(next.t)}
                }}
                onclick={e=>{
                  preview=e.detail ? nearest(track.events,e) : track.events.find(m=>m.t>=t) ?? track.events[0]
                  jump(preview.t)
                }}>
                {#each track.events as event (event.id)}
                  <i style:left={`${event.t/Math.max(1,playbackEnd)*100}%`}></i>
                {/each}
              </button>
            {/if}
          {/each}
          <span class="cursor" style:left={`${100*t/Math.max(1,playbackEnd)}%`}></span>
        </div>
        <div class="keyline">
          {#if preview && tracks.some(track=>track.events.includes(preview!))}
            {mmss(preview.t)} · {eventText(preview)}
          {:else}
            {#each tracks as track (track.kind)}
              {#if track.events.length}<span class={track.kind}>{track.kind}s</span>{/if}
            {/each}
          {/if}
        </div>
      </div>
      <div class="canvas-box" bind:this={box}>
        <canvas bind:this={canvas} style:width="{size}px" style:height="{size}px" aria-label={laneOnly ? `Zoomed lane view following ${followedName} at ${mmss(t)}` : `Map of player positions and replay-time jungle resources at ${mmss(t)}.`}></canvas>
        {#if imgFailed}<p class="imgnote">Map image unavailable. Positions still shown.</p>{/if}
      </div>
      <div class="toggles">
        <label><input id="map-trails" type="checkbox" bind:checked={showTrails} /> Trails</label>
        <label><input id="map-deaths" type="checkbox" bind:checked={showDeaths} /> Deaths</label>
        <label><input id="map-objectives" type="checkbox" bind:checked={showObjectives} /> Objectives</label>
        <label><input id="map-jungle" type="checkbox" bind:checked={showJungle} /> Jungle</label>
        <label><input id="map-sinners" type="checkbox" bind:checked={showSinners} /> Sinner’s Sacrifice</label>
        <label><input id="map-heat" type="checkbox" bind:checked={showHeat} /> Heatmap for {focusedPlayer?.hero.name ?? 'selected player'}</label>
      </div>
      {#if samples === 0}
        <p class="lane-context" role="status">Player position history isn’t available for this match.</p>
      {/if}
      {#if laneOnly}
        <p class="lane-context">
          {#if focusedPlayer?.assigned_lane == null}
            No assigned lane · Following {followedName} only
          {:else}
            Lane {focusedPlayer.assigned_lane} · Following {followedName}
          {/if}
        </p>
      {/if}
      <details class="notes">
        <summary>Map key</summary>
        <div class="key">
          {#each ['G Guardian','W Walker','B Base Guardian','S Shrine','P Patron','C Core','M Mid Boss'] as entry (entry)}
            <span><b>{entry[0]}</b>{entry.slice(2)}</span>
          {/each}
          <span><b class="camp">△</b>Jungle camp</span>
          <span><b class="sinner">S</b>Sinner’s Sacrifice</span>
        </div>
        <p>Team colours show ownership. Mid Boss is neutral. Taken objectives disappear. Resource markers show presence in the replay, not readiness.</p>
      </details>
      {#if hasNoResourceEvents && resourceReparseStatus?.status === 'pending'}
        <p class="lane-context" role="status">Resource markers are missing; a replay reparse is queued. This map will refresh when it completes.</p>
      {:else if hasNoResourceEvents && resourceReparseStatus?.status === 'unavailable'}
        <p class="lane-context" role="status">This match’s replay is no longer available to reparse, so resource markers can’t be recovered.</p>
      {:else if hasNoResourceEvents && resourceReparseStatus?.status === 'completed'}
        <p class="lane-context" role="status">Replay reparse finished, but it produced no resource markers for this match.</p>
      {:else if hasNoResourceEvents && resourceReparseStatus?.status === 'failed'}
        <p class="lane-context" role="status">The replay reparse could not be queued. Try reloading this match later.</p>
      {/if}
    </div>

    <aside class="feed">
      <div class="feed-head">
        <h3>{laneOnly ? `${followedName}’s lane` : 'Events'} · {liveMoments.length}</h3>
        <select aria-label="Event type" bind:value={feedFilter}>
          <option value="all">All events</option>
          <option value="kill">Kills</option>
          <option value="purchase">Purchases</option>
          {#if !laneOnly}<option value="objective">Objectives</option>{/if}
        </select>
      </div>
      <ol aria-live="polite" aria-relevant="additions">
        {#each liveMoments as d (d.id)}
          <li class:recent={Math.abs(t - d.t) < KILL_FLASH_S}>
            <button onclick={() => jump(d.kind === 'kill' ? d.t - 4 : d.t)} title={d.kind === 'kill' ? 'Jump to 4 seconds before this kill' : d.kind === 'objective' ? 'Jump to when this objective was taken' : 'Jump to this item purchase'}>
              <span class="ft num">{mmss(d.t)}</span>
              {#if d.kind === 'kill'}
                {#if d.killer}<HeroIcon hero={d.killer.hero} team={d.killer.team} size={22} />{/if}
                <span class="kn">{name(d.killer)}</span>
                <span class="arrow"><Icon name="arrow-right" size={13} /></span>
                {#if d.victim}<HeroIcon hero={d.victim.hero} team={d.victim.team} size={22} />{/if}
                <span class="kn">{name(d.victim)}</span>
              {:else if d.kind === 'purchase'}
                <HeroIcon hero={d.player.hero} team={d.player.team} size={22} />
                {#if d.item.icon}
                  <img class="item-icon" src={d.item.icon} alt="" loading="lazy" />
                {:else}
                  <span class="item-icon item-placeholder" aria-hidden="true">{d.item.name.slice(0, 2)}</span>
                {/if}
                <span class="purchase-copy">
                  <span class="kn">{d.item.name}</span>
                  <small>{d.player.member?.name ?? d.player.hero.name}</small>
                </span>
              {:else}
                <b class="objective-symbol team-{d.objective.team}">{objectiveSymbol(d.objective.kind)}</b>
                <span class="objective-name">{TEAMS[d.objective.team].short} {d.objective.kind==='mid_boss' ? 'took' : 'lost'} {objectiveLabel(d.objective)}</span>
              {/if}
            </button>
          </li>
        {:else}
          <li class="empty"><Icon name="inbox" size={18} />No matching events yet.</li>
        {/each}
      </ol>
    </aside>
  </div>
</section>

<style>
  .tools {display:flex;flex-wrap:wrap;gap:.4rem;font-size:.84rem}
  .panel-head summary {padding:.45rem 0;cursor:pointer;color:var(--member)}
  .panel-head details[open] {flex-basis:100%}
  .theatre {position:fixed;inset:0;z-index:1000;overflow:auto;background:var(--panel);border-radius:0;overscroll-behavior:contain}
  :global(body:has(.theatre)) {overflow:hidden}
  .theatre .canvas-box {max-width:85dvh}
  .theatre .controls {position:sticky;top:0;z-index:5;background:var(--panel);padding:.45rem;box-shadow:0 6px 20px #0005}
  .collapsed .layout {grid-template-columns:minmax(0,1fr)}
  .collapsed .feed {display:none}
  @media(max-width:65.99rem){
    .theatre .canvas-box {grid-row:1;max-width:62dvh}
    .theatre .controls {top:auto;bottom:0}
  }
  @media(min-width:66rem){
    .theatre .stage {grid-template-columns:minmax(0,1fr) 16rem}
    .theatre .canvas-box {grid-column:1;grid-row:1/12}
    .theatre .stage > :not(.canvas-box) {grid-column:2}
  }
  .layout { display: grid; grid-template-columns: minmax(0, 1fr) 20rem; gap: 1.25rem; }
  .stage { display: grid; grid-template-columns:minmax(0,1fr); gap: 0.75rem; align-content: start; min-width: 0; }
  .canvas-box { width:100%;max-width:min(44rem,70vh);aspect-ratio:1;position:relative;justify-self:center }
  canvas { display: block; max-width:100%; max-height:100%; border-radius: 6px; }
  .imgnote { position: absolute; left: 0.75rem; bottom: 0.75rem; font-size: 0.8rem; color: var(--muted); }
  .controls { display:flex;align-items:center;gap:.7rem;flex-wrap:wrap }
  .range { display: inline-flex; gap: 2px; padding: 2px; border: 1px solid var(--line); border-radius: 7px; background: var(--panel-2); }
  .range button { padding: 0.35rem 0.55rem; border: 0; border-radius: 5px; background: transparent; color: var(--muted); font: inherit; font-size: 0.72rem; cursor: pointer; white-space: nowrap; }
  .range button:hover { color: var(--fg); }
  .range button.active { background: var(--panel); color: var(--fg); box-shadow: 0 1px 3px rgb(0 0 0 / 0.25); }
  .play { width: 2.4rem; height: 2.4rem; display: grid; place-items: center; border-radius: 50%; border: 1px solid var(--line); background: var(--panel-2); cursor: pointer; font-size: 0.85rem; transition: border-color var(--duration-fast) ease, background var(--duration-fast) ease, transform var(--duration-fast) var(--ease-out); }
  .play:hover { border-color: var(--faint); background: color-mix(in srgb, var(--panel-2) 92%, var(--sapphire)); transform: scale(1.04); }
  .play:active { transform: scale(0.98); }
  .timeline {min-width:0}
  input[type='range'] {width:100%;accent-color:var(--fg);margin:0;display:block}
  .tracks {position:relative;margin:0 8px}
  .track {position:relative;display:block;width:100%;padding:0;height:1.5rem;background:none;cursor:crosshair;border:0}
  .track:hover {background:var(--panel-2)}
  .track i,.cursor {position:absolute;top:24%;height:52%;width:3px;transform:translateX(-50%);background:currentColor;border-radius:3px}
  .cursor {top:0;height:100%;width:1px;pointer-events:none}
  .kill {color:var(--bad)}
  .objective {color:var(--amber)}
  .purchase {color:var(--member)}
  .keyline {display:flex;gap:.75rem;font-size:.8rem;margin-top:.25rem;text-transform:capitalize}
  .time { color: var(--muted); font-size: 0.85rem; min-width: 6.5rem; }
  .speed { font-size: 0.85rem; color: var(--muted); display: inline-flex; gap: 0.4rem; align-items: center; }
  select { min-height: 2rem; background: var(--panel-2); color: var(--fg); border: 1px solid var(--line); border-radius: 7px; padding: 0.25rem 0.45rem; transition: border-color var(--duration-fast) ease; }
  select:hover { border-color: var(--faint); }
  input[type='checkbox'] { accent-color: var(--sapphire); }
  .toggles { display: flex; flex-wrap: wrap; gap: 0.4rem 1.2rem; font-size: 0.88rem; color: var(--muted); }
  .toggles label { display: inline-flex; gap: 0.4rem; align-items: center; cursor: pointer; }
  .key {display:flex;flex-wrap:wrap;gap:.65rem 1rem;margin-bottom:.75rem}
  .key span {display:flex;align-items:center;gap:.4rem}
  .key b, .objective-symbol {display:inline-grid;place-items:center;width:1.5rem;height:1.5rem;flex:none;border:1px solid;border-radius:50%;color:var(--team,var(--fg))}
  .key .camp {color:var(--amber)}
  .key .sinner {color:var(--member)}
  .lane-context { max-width: 44rem; color: var(--muted); font-size: 0.75rem; }
  .feed { display: grid; gap: 0.5rem; align-content: start; min-width: 0; }
  .feed-head {display:flex;align-items:center;justify-content:space-between;gap:.5rem;flex-wrap:wrap}
  .feed-head h3 {font-size:.95rem}
  .feed ol { list-style:none;margin:0;padding:0;display:grid;grid-template-columns:minmax(0,1fr);gap:2px;max-height:min(44rem,70vh);overflow-y:auto }
  .feed button {width:100%;display:flex;align-items:center;gap:.45rem;background:none;border:0;padding:.55rem .4rem;border-radius:5px;cursor:pointer;font-size:.86rem;text-align:left}
  .feed button:hover { background: var(--panel-2); }
  .recent button { background: var(--panel-2); }
  .ft { color: var(--muted); min-width: 2.6rem; }
  .kn { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; min-width: 0; flex: 1; }
  .arrow { color: var(--faint); }
  .item-icon { width: 1.45rem; height: 1.45rem; flex: none; border: 1px solid var(--line); border-radius: 4px; background: var(--panel-2); object-fit: contain; }
  .item-placeholder { display: grid; place-items: center; color: var(--muted); font-size: 0.52rem; font-weight: 700; }
  .purchase-copy { display: grid; min-width: 0; flex: 1; }
  .purchase-copy small { overflow:hidden;color:var(--muted);font-size:.76rem;text-overflow:ellipsis;white-space:nowrap }
  @media(max-width:42rem) {
    .range {order:3}
    .time {order:2}
    .speed {order:4}
    .controls {gap:.5rem;justify-content:space-between}
    input[type=range] {min-width:4rem;margin:0}
    .play {flex:none}
    .time {min-width:0;font-size:.78rem}
    .feed .kn {white-space:normal;overflow-wrap:anywhere}
  }
  .empty { display: flex; align-items: center; gap: 0.5rem; color: var(--muted); font-size: 0.85rem; padding: 0.65rem; border: 1px dashed var(--line); border-radius: 6px; }
  @media (max-width: 60rem) { .layout { grid-template-columns: minmax(0,1fr); } .feed ol { max-height: 18rem; } }
</style>

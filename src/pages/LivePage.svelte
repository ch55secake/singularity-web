<script lang="ts">
  import { onMount } from 'svelte'
  import { getTracking, listMatches } from '../lib/api'
  import { ago, TEAMS, when } from '../lib/format'
  import type { Tracking, Hero } from '../lib/types'
  import HeroIcon from '../components/HeroIcon.svelte'
  import StatePanel from '../components/StatePanel.svelte'
  const ranks=['','Initiate','Seeker','Acolyte','Sentinel','Mystic','Ritualist','Emissary','Oracle','Phantom','Ascendant','Eternus']
  let heroes=$state.raw(new Map<string,Hero>())
  import LoadingSkeleton from '../components/LoadingSkeleton.svelte'

  const labels = { live: 'In game', waiting: 'Waiting for replay', processing: 'Processing', unconfirmed: 'End unconfirmed' }
  let snapshot = $state.raw<Tracking>()
  let completed = $state.raw(new Map<number,string>())
  let busy = $state(false)
  let failed = $state(false)
  async function refresh() {
    if (busy) return
    busy = true
    try {
      const data = await getTracking()
      const games = data.games.length ? await listMatches() : []
      completed = new Map(games.map(m => [m.match_id, m.uuid]))
      heroes=new Map(games.flatMap(m=>m.players.map(p=>[p.hero.name,p.hero] as const)))
      snapshot = data
      failed = false
    } catch { failed = true }
    finally { busy = false }
  }
  onMount(() => {
    void refresh()
    const timer = setInterval(() => { if (!document.hidden) void refresh() }, 30000)
    return () => clearInterval(timer)
  })
  function record(pair: [number,number] | null) {
    return pair?.[0] ? `${pair[1]}W ${pair[0]-pair[1]}L` : '—'
  }
</script>
<svelte:head><title>Live · Singularity</title></svelte:head>
<div class="insights">
  <header class="intro"><h1>Live tracking</h1><p>Last 24 hours · Updates every 30 seconds</p></header>
  <div class="panel-head">
    <p role="status">{failed ? 'Refresh failed. Showing last known status.' : snapshot ? `Updated ${when(snapshot.now)}` : 'Connecting…'}</p>
    <button disabled={busy} onclick={refresh}>{busy ? 'Refreshing…' : 'Refresh'}</button>
  </div>
  {#if snapshot}
    <section class="panel health">
      <div><span class="label">Collectors online</span><strong class:up={snapshot.online > 0} class:down={!snapshot.online}>{snapshot.online} / {snapshot.collectors}</strong></div>
      {#each ['metadata','replay','parser'] as key (key)}
        {@const at = snapshot.workers[key]}
        <div><span class="label">{key}</span><strong class:down={!at || snapshot.now - at >= 900}>{at ? ago(at) : 'No report'}</strong></div>
      {/each}
    </section>
    {#if !snapshot.games.some(g => g.phase === 'live' && !completed.has(g.id))}
      <StatePanel title="No live matches" message="Team scouting appears here when a tracked lobby is found." actionLabel="Browse matches" actionHref="/matches"/>
    {/if}
    {#each [...snapshot.games].sort((a,b) => b.start-a.start) as game (game.id)}
      {@const uuid = completed.get(game.id)}
      <section class="panel">
        <div class="panel-head">
          <h2>Match {game.id}</h2>
          {#if uuid}<a class="up" href="/m/{uuid}">Ready · Review match →</a>
          {:else}<strong class:up={game.phase==='live'}>{labels[game.phase]}</strong>{/if}
        </div>
        <p>Reported {when(game.start)}{game.end ? ` · Ended ${when(game.end)}` : ''}</p>
        {#if !uuid && game.phase==='live'}
          {#if game.scout?.length}
            <div class="columns">
              {#each [0,1] as const as team (team)}
                <div class="team-{team}">
                  <h3>{TEAMS[team].name}</h3>
                  <div class="line"><span>Hero / Rank</span><span>On hero</span><span>Recent</span></div>
                  {#each game.scout.filter(card => card.team === team) as card, i (i)}
                    {@const hero=heroes.get(card.hero)}
                    {@const tier=ranks.indexOf(card.rank.split(' ')[0])}
                    <div class="line">
                      <div class="hero">
                        {#if hero}<HeroIcon {hero} {team}/>{/if}
                        <div><strong class:up={card.friend}>{card.hero}{card.stack ? ` · ${card.stack}` : ''}</strong>
                          <p>{#if tier>0}<img width="24" height="24" alt="" src="https://assets-bucket.deadlock-api.com/assets-api-res/images/ranks/rank{String(tier).padStart(2,'0')}_lg.webp" onerror={e=>e.currentTarget.setAttribute('hidden','')}/>{/if}{card.rank}</p>
                        </div>
                      </div>
                      <span>{record(card.hero_games)}</span><span>{record(card.recent)}</span>
                    </div>
                  {/each}
                </div>
              {/each}
            </div>
            <small>Green marks friends · Matching letters indicate likely parties</small>
          {:else}<p>Waiting for team scouting…</p>{/if}
        {/if}
      </section>
    {/each}
  {:else if busy}<LoadingSkeleton variant="cards" label="Checking tracking status"/>{/if}
</div>
<style>
  .health {display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,8rem),1fr));gap:1rem}
  .health strong {display:block;margin-top:.35rem;font-size:1.35rem}
  h3 {margin:1rem 0 .5rem;color:var(--team)}
  .hero,.hero p {display:flex;gap:.3rem;align-items:center;overflow-wrap:anywhere}
  .hero p {font-size:.75rem}
  .line {display:grid;grid-template-columns:2fr 1fr 1fr;gap:.25rem;font-size:.85rem}
  @media(max-width:25rem){.hero {flex-direction:column;align-items:start}}
  .line span {text-align:right}
</style>

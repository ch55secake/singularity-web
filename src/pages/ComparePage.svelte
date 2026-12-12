<script lang="ts">
  import { getGames, listMatches } from '../lib/api'
  import { pairGames, record, wins } from '../lib/performance'
  import { route } from '../lib/router.svelte'
  import Comparison from '../components/Comparison.svelte'
  import LoadingSkeleton from '../components/LoadingSkeleton.svelte'
  import StatePanel from '../components/StatePanel.svelte'
  import type { Game } from '../lib/types'
  let { duos }: { duos: boolean } = $props()
  let first = $state('')
  let second = $state('')
  let hero = $state('')
  let last = $state(0)
  function select(a: string, b: string) { first = a; second = b }
  async function loadGroup() {
    const matches = await listMatches()
    const names = new Set(matches.flatMap(m => m.players.flatMap(p => p.member ? [p.member.name] : [])))
    const players = await Promise.all([...names].map(async name => ({name, games: await getGames(name)})))
    players.sort((a,b) => b.games.length - a.games.length)
    const pairs = players.flatMap((x,i) => players.slice(i+1).map(y => {
      const games = pairGames(x.games,y.games).together
      return { first:x.name, second:y.name, games, rate:wins(games)/Math.max(1,games.length) }
    })).filter(pair => pair.games.length>=5).sort((a,b) => b.rate-a.rate || b.games.length-a.games.length)
    const initial = players.find(p => encodeURIComponent(p.name)===route.hash) ?? players[0]
    if (initial) select(initial.name, players.find(p => p!==initial)?.name ?? '')
    return {players,pairs}
  }
  const group = loadGroup()
  function filter(games: Game[]) {
    return games.filter(g => !hero || g.hero===hero).slice(0,last || undefined)
  }
</script>
<svelte:head><title>{duos ? 'Duos' : 'Compare'} · Singularity</title></svelte:head>
<div class="insights">
  <header class="intro"><h1>{duos ? 'Duos' : 'Compare players'}</h1>
    <p>{duos ? 'Together and apart · Games on opposing teams excluded' : 'Hero filters apply before the recent game limit.'}</p>
  </header>
  {#await group}
    <LoadingSkeleton variant="cards" label="Loading player history"/>
  {:then data}
    {@const a = data.players.find(p => p.name===first)}
    {@const b = data.players.find(p => p.name===second)}
    {#if a && b}
      <div class="panel filters">
        <label>First<select bind:value={first}>{#each data.players as p (p.name)}<option disabled={p.name===second}>{p.name}</option>{/each}</select></label>
        <button onclick={() => select(second,first)} aria-label="Swap players">⇄</button>
        <label>Second<select bind:value={second}>{#each data.players as p (p.name)}<option disabled={p.name===first}>{p.name}</option>{/each}</select></label>
        {#if !duos}
          <label>Hero<select aria-label="Hero" bind:value={hero}><option value="">All heroes</option>{#each [...new Set(data.players.flatMap(p => p.games.map(g => g.hero)))].sort() as h (h)}<option>{h}</option>{/each}</select></label>
          <label>Per player<select aria-label="Per player" bind:value={last}>{#each [0,5,10,20,50] as n (n)}<option value={n}>{n ? `Last ${n}` : 'All games'}</option>{/each}</select></label>
        {/if}
      </div>
      {#if duos}
        {@const duo = pairGames(a.games,b.games)}
        <div class="columns">
          <section class="panel">
            <div class="panel-head"><h2>{first} + {second}</h2><small>{duo.together.length} together</small></div>
            <div class="line"><b>As teammates</b><strong class="up">{record(duo.together)}</strong></div>
            <div class="line">{first} without {second}<span>{record(duo.aloneA)}</span></div>
            <div class="line">{second} without {first}<span>{record(duo.aloneB)}</span></div>
          </section>
          <section class="panel">
            <div class="panel-head"><h2>Synergy ranking</h2><small>Win rate · 5+ together</small></div>
            {#each data.pairs as pair (pair.first+' / '+pair.second)}
              <button class="line pair" aria-pressed={pair.games.length>0 && [first,second].includes(pair.first) && [first,second].includes(pair.second)} onclick={() => select(pair.first,pair.second)}>{pair.first} + {pair.second}<small>{record(pair.games)}</small></button>
            {:else}<p>No pair has played five games together yet.</p>{/each}
          </section>
        </div>
        <section class="panel">
          <div class="panel-head"><h2>Hero combinations</h2><a href="/lanes">Explore shared lanes →</a></div>
          {#each duo.combos as [label,games] (label)}
            <div class="line">{label}<small>{record(games)}</small></div>
          {:else}<p>No teammate games recorded.</p>{/each}
        </section>
      {:else}
        <Comparison {first} {second} a={filter(a.games)} b={filter(b.games)}/>
      {/if}
    {:else}<StatePanel title="More players needed" message="Two friends with recorded games are required."/>{/if}
  {:catch error}<StatePanel kind="error" title="Couldn’t load players" message={error.message} actionLabel="Retry" onaction={() => location.reload()}/>{/await}
</div>
<style>
  .filters {display:flex;flex-wrap:wrap;gap:.75rem;align-items:end}
  label {display:grid;grid-template-columns:minmax(0,1fr);gap:.35rem;color:var(--muted);font-size:.82rem;flex:1 1 7rem;min-width:0}
  .pair {width:100%;padding:.7rem;margin-top:.3rem;text-align:left}
  .pair[aria-pressed=true] {border-color:var(--member);background:#242138}
  .line span,.line small {text-align:right}
  @media(max-width:30rem){label {flex-basis:35%}}
</style>

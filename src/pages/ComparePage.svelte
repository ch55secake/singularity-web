<script lang="ts">
  import { getGames, listMatches } from '../lib/api'
  import { pairGames, wins } from '../lib/performance'
  import { route } from '../lib/router.svelte'
  import Comparison from '../components/Comparison.svelte'
  import HeroIcon from '../components/HeroIcon.svelte'
  import WinRing from '../components/WinRing.svelte'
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
    const heroes = new Map(matches.flatMap(m => m.players.map(p => [p.hero.name, p.hero] as const)))
    return {players,pairs,heroes}
  }
  const group = loadGroup()
  function filter(games: Game[]) {
    return games.filter(g => !hero || g.hero===hero).slice(0,last || undefined)
  }
</script>

{#snippet result(games: Game[])}
  {@const count = wins(games)}
  {#if games.length}
    <span class="score">{count}W {games.length-count}L</span>
    <span class="meter"><i style:width={`${100*count/games.length}%`}></i></span>
    <b class="pct">{Math.round(100*count/games.length)}%</b>
  {:else}<small>No games</small>{/if}
{/snippet}

<svelte:head><title>{duos ? 'Duos' : 'Compare'} · Singularity</title></svelte:head>
<div class="insights">
  <header class="intro"><h1>{duos ? 'Duos' : 'Compare players'}</h1></header>
  {#await group}
    <LoadingSkeleton variant="cards" label="Loading player history"/>
  {:then data}
    {@const a = data.players.find(p => p.name===first)}
    {@const b = data.players.find(p => p.name===second)}
    {#if a && b}
      <div class="filters">
        <select aria-label="First player" bind:value={first}>{#each data.players as p (p.name)}<option disabled={p.name===second}>{p.name}</option>{/each}</select>
        <button onclick={() => select(second,first)} aria-label="Swap players">⇄</button>
        <select aria-label="Second player" bind:value={second}>{#each data.players as p (p.name)}<option disabled={p.name===first}>{p.name}</option>{/each}</select>
        {#if !duos}
          <select aria-label="Hero" bind:value={hero}><option value="">All heroes</option>{#each [...new Set(data.players.flatMap(p => p.games.map(g => g.hero)))].sort() as h (h)}<option>{h}</option>{/each}</select>
          <select aria-label="Per player" bind:value={last}>{#each [0,5,10,20,50] as n (n)}<option value={n}>{n ? `Last ${n}` : 'All games'}</option>{/each}</select>
        {/if}
      </div>
      {#if duos}
        {@const duo = pairGames(a.games,b.games)}
        {@const won = wins(duo.together)}
        <div class="duos">
          <section class="panel duo" aria-live="polite">
            <div class="panel-head"><h2>{first} + {second}</h2><small>{duo.together.length} together</small></div>
            <div class="together">
              <WinRing rate={duo.together.length ? won/duo.together.length : null}/>
              <strong><span class="up">{won}W</span> <span class="down">{duo.together.length-won}L</span></strong>
            </div>
            <div class="row"><span>{first} without {second}</span>{@render result(duo.aloneA)}</div>
            <div class="row"><span>{second} without {first}</span>{@render result(duo.aloneB)}</div>
            <small>Opposing games excluded</small>
          </section>
          <section class="panel ranking">
            <div class="panel-head"><h2>Synergy ranking</h2><small>5+ games</small></div>
            {#each data.pairs as pair, i (pair.first+' / '+pair.second)}
              <button class="row pair" aria-pressed={[first,second].includes(pair.first) && [first,second].includes(pair.second)} onclick={() => select(pair.first,pair.second)}>
                <span><small>{i+1}</small>{pair.first} + {pair.second}</span>{@render result(pair.games)}
              </button>
            {:else}<p>No pair has played five games together yet.</p>{/each}
          </section>
          <section class="panel">
            <div class="panel-head"><h2>Hero combinations</h2><a href="/lanes">Lanes →</a></div>
            {#snippet combo(label: string,games: Game[])}
              <div class="row">
                <span class="heroes">
                  {#each label.split(' + ') as name, i (i)}
                    {@const portrait = data.heroes.get(name)}
                    {#if portrait}<HeroIcon hero={portrait} size={29}/>{/if}
                  {/each}
                  <span>{label}</span>
                </span>
                {@render result(games)}
              </div>
            {/snippet}
            {#key first+' / '+second}
              {#each duo.combos.slice(0,4) as [label,games] (label)}
                {@render combo(label,games)}
              {:else}<p>No teammate games recorded.</p>{/each}
              {#if duo.combos.length>4}
                <details class="notes">
                  <summary>{duo.combos.length-4} more combinations</summary>
                  {#each duo.combos.slice(4) as [label,games] (label)}
                    {@render combo(label,games)}
                  {/each}
                </details>
              {/if}
            {/key}
          </section>
        </div>
      {:else}
        <Comparison {first} {second} a={filter(a.games)} b={filter(b.games)}/>
      {/if}
    {:else}<StatePanel title="More players needed" message="Two friends with recorded games are required."/>{/if}
  {:catch error}<StatePanel kind="error" title="Couldn’t load players" message={error.message} actionLabel="Retry" onaction={() => location.reload()}/>{/await}
</div>
<style>
  .filters {display:flex;flex-wrap:wrap;gap:.55rem;align-items:stretch}
  select {flex:1 1 7.5rem;min-width:0;max-width:16rem}
  .duos {display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:1rem;align-items:start}
  .ranking {grid-area:1/2/3/3}
  .together {display:flex;align-items:center;gap:1.5rem;--ring-size:6rem;margin-bottom:1rem}
  .together strong {font-size:clamp(1.5rem,3vw,2.3rem);letter-spacing:-.04em}
  .row {display:grid;grid-template-columns:minmax(0,1fr) auto 18% 3rem;align-items:center;gap:.65rem;padding:.75rem 0;border-top:1px solid var(--line);overflow-wrap:anywhere;color:var(--fg)}
  .score {color:var(--muted);font-size:.8rem}
  .pct {text-align:right}
  .heroes {display:flex;align-items:center;gap:.25rem}
  .heroes span {margin-left:.35rem}
  .pair {width:100%;padding:.92rem .6rem;margin-top:.3rem;text-align:left;background:none;border-color:transparent}
  .pair small {display:inline-block;min-width:1.6rem}
  .pair[aria-pressed=true] {border-color:var(--member);background:var(--panel-2)}
  @media(max-width:75rem) {
    .duos {grid-template-columns:minmax(0,1fr)}
    .ranking {grid-area:auto}
    .pair {padding:.6rem}
  }
  @media(max-width:40rem) {
    select {flex-basis:34%}
    .row {grid-template-columns:minmax(0,1fr) auto auto;gap:.35rem .6rem;font-size:.84rem}
    .row .meter {grid-column:1/-1;grid-row:2;height:4px}
    .row .score {font-size:.76rem}
    .heroes {flex-wrap:wrap}
    .heroes span {margin-left:0;width:100%}
    .together {--ring-size:5rem;gap:.85rem}
  }
</style>

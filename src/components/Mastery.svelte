<script lang="ts">
  import { getFavourites, getGames, listMatches } from '../lib/api'
  import { metrics, record } from '../lib/performance'
  import type { Game, PlayerAverage } from '../lib/types'
  import HeroIcon from './HeroIcon.svelte'
  import { fmt } from '../lib/format'

  let { player }: {player: PlayerAverage} = $props()
  let pick = $state('')
  const hero = $derived(pick || player.heroes[0]?.name)
  const load = $derived(Promise.all([getGames(player.name), listMatches()]))
  const items = $derived(getFavourites(player.name).catch(() => null))
  const records = ['kills','assists','damage','souls','impact'] as const
  function trend(games: Game[]) {
    if (games.length < 10) return '—'
    const delta = metrics(games.slice(0,5))[0]! - metrics(games.slice(5,10))[0]!
    return `${delta>0 ? '+' : ''}${delta} pp`
  }
</script>
<div class="insights">
  {#await load}
    <p>Loading hero history…</p>
  {:then [history, archive]}
    <section class="panel">
      <div class="panel-head"><h2>Hero mastery</h2><small>Form · Last 5 vs previous 5 win rate</small></div>
      <div class="choices">
        {#each player.heroes as h (h.id)}
          {@const games = history.filter(g => g.hero === h.name)}
          <button aria-pressed={hero===h.name} onclick={() => pick = h.name}>
            <HeroIcon hero={{...h,card:null}} size={36}/>
            <span><b>{h.name}</b><small>{record(games)}</small></span>
            <span>{trend(games)}<small>{metrics(games)[5]?.toFixed(1) ?? '—'} impact</small></span>
          </button>
        {/each}
      </div>
    </section>
    <div class="columns">
      <section class="panel">
        <div class="panel-head"><h2>{hero} · Favourite build</h2></div>
        <p>Most frequent purchases · Counted once per game</p>
        {#await items}
          <p>Loading purchases…</p>
        {:then rows}
          {#each rows?.filter(row => row.hero === hero) ?? [] as row (row.item)}
            <div class="line">{#if row.icon}<img src={row.icon} alt="" width="27" height="27"/>{/if}{row.item}<small>{row.games} games</small></div>
          {:else}<p>No purchase history available.</p>{/each}
        {/await}
      </section>
      <section class="panel">
        <div class="panel-head"><h2>Personal records</h2><small>All heroes</small></div>
        {#each records as key (key)}
          {@const best = history.filter(g => g[key] !== null).sort((a,b) => b[key]! - a[key]!)[0]}
          {#if best}
            {@const match = archive.find(m => m.match_id === best.id)}
            <a class="line" href={match ? `/m/${match.uuid}` : '/matches'}><b>{fmt(best[key]!)} {key}</b><small>{best.hero} · {best.id} →</small></a>
          {/if}
        {/each}
        <a class="line" href="/compare#{encodeURIComponent(player.name)}">Compare {player.name} with a friend →</a>
      </section>
    </div>
  {:catch}<p>Detailed hero history is unavailable.</p>{/await}
</div>
<style>
  .choices {display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,17rem),1fr));gap:.65rem}
  .choices button {display:flex;align-items:center;text-align:left;gap:.65rem;padding:.8rem}
  .choices button[aria-pressed=true] {border-color:var(--member);background:#242138}
  .choices span:last-child {margin-left:auto;text-align:right}
  .choices small {display:block;font-size:.76rem}
  .line small {text-align:right}
  img {border-radius:5px}
  p {margin-bottom:.8rem}
</style>

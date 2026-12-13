<script lang="ts">
  import { getFavourites, getGames, listMatches } from '../lib/api'
  import { metrics, record } from '../lib/performance'
  import type { Game, PlayerAverage } from '../lib/types'
  import HeroIcon from './HeroIcon.svelte'
  import Icon from './Icon.svelte'
  import ItemTip from './ItemTip.svelte'
  import HeroArt from './HeroArt.svelte'
  import Career from './Career.svelte'
  import LoadingSkeleton from './LoadingSkeleton.svelte'
  import { fmt } from '../lib/format'

  let { player }: {player: PlayerAverage} = $props()
  let pick = $state('')
  let showAll = $state(false)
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
    <LoadingSkeleton variant="cards" label="Loading hero history"/>
  {:then [history, archive]}
    {@const selected = history.filter(g => g.hero === hero)}
    <Career games={history}/>
    {@const goals=[1,5,10,25,50,100,250,500,1000]}
    {@const next=goals.find(n=>n>selected.length)??(Math.floor(selected.length/500)+1)*500}
    {@const heroes = new Map(archive.flatMap(m => m.players.map(p => [p.hero.name, p.hero] as const)))}
    <section class="panel">
      <div class="panel-head">
        <h2>Hero mastery</h2>
        {#if player.heroes.length>6}
          <button class="expand" aria-expanded={showAll} onclick={()=>showAll=!showAll}>{showAll ? 'Show fewer' : `All ${player.heroes.length} heroes`}</button>
        {/if}
      </div>
      <div class="choices">
        {#each player.heroes.filter((h,i)=>showAll || i<6 || hero===h.name) as h (h.id)}
          <button aria-pressed={hero===h.name} onclick={() => pick = h.name}>
            <HeroIcon hero={{...h,card:null}} size={36}/>
            <span><b>{h.name}</b><small>{h.matches} {h.matches===1?'game':'games'}</small></span>
          </button>
        {/each}
      </div>
      <div class="selection illustrated" aria-live="polite">
        <HeroArt src={heroes.get(hero)?.card}/>
        <strong>{hero}</strong>
        <span>{record(selected)} · {metrics(selected)[5]?.toFixed(1) ?? '—'} impact</span>
        {#if selected.length>=10}<span>Win rate · Last 5 vs prior 5: {trend(selected)}</span>{/if}
        <div class="progress">
          <b>{selected.length} / {next} games</b>
          <span class="meter"><i style:width={`${100*selected.length/next}%`}></i></span>
          <small>{goals.filter(n=>n<=selected.length).map(n=>`✓ ${n}`).join('  ·  ')}</small>
        </div>
      </div>
    </section>
    <div class="columns">
      <section class="panel">
        <div class="panel-head"><h2>{hero} · Favourite build</h2><small>Games bought</small></div>
        {#await items}
          <p>Loading purchases…</p>
        {:then rows}
          <div class="purchases">
            {#each rows?.filter(row => row.hero === hero) ?? [] as row (row.item)}
              <div class="item">
                <ItemTip name={row.item}>
                {#if row.icon}<img src={row.icon} alt="" width="32" height="32"/>{/if}
                <span class="item-name">{row.item}<span class="meter"><i style:width={`${100*row.games/Math.max(selected.length,row.games,1)}%`}></i></span></span>
                <b>{row.games}</b>
                </ItemTip>
              </div>
            {:else}<p>No purchase history available.</p>{/each}
          </div>
        {/await}
      </section>
      <section class="panel">
        <div class="panel-head"><h2>Personal records</h2><small>All heroes</small></div>
        {#each records as key (key)}
          {@const best = history.filter(g => g[key] !== null).sort((a,b) => b[key]! - a[key]!)[0]}
          {#if best}
            {@const match = archive.find(m => m.match_id === best.id)}
            {@const portrait = heroes.get(best.hero)}
            <a class="line" title="Match {best.id}" href={match ? `/m/${match.uuid}` : '/matches'}>
              {#if portrait}<HeroIcon hero={portrait} size={28}/>{/if}
              <b>{fmt(best[key]!)} {key}</b><small>{best.hero}</small><Icon name="chevron-right" size={15}/>
            </a>
          {/if}
        {/each}
        <a class="line" href="/compare#{encodeURIComponent(player.name)}">Compare {player.name} with a friend →</a>
      </section>
    </div>
  {:catch}<p>Detailed hero history is unavailable.</p>{/await}
</div>
<style>
  .choices {display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,9rem),1fr));gap:.5rem}
  .choices button {display:flex;align-items:center;text-align:left;gap:.6rem;padding:.6rem;overflow-wrap:anywhere}
  .choices button[aria-pressed=true] {border-color:var(--member);background:var(--panel-2)}
  .choices small {display:block;font-size:.8rem}
  .selection {display:grid;gap:.35rem;margin-top:1rem;padding:1.25rem 30% 1.25rem 1rem;border-radius:.65rem;text-shadow:0 1px 4px black;--art-width:38%}
  .selection strong {font-size:1.5rem}
  .progress {max-width:24rem;margin-top:.5rem}
  .progress small {display:block;margin-top:.55rem;color:var(--good)}
  .purchases {display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,13rem),1fr));gap:.7rem 1.5rem}
  .item {display:flex;align-items:center;gap:.65rem;font-size:.84rem;min-height:3.5rem}
  .item-name {flex:1}
  .meter {height:4px;margin-top:.5rem}
  .meter i {background:var(--member)}
  @media(max-width:28rem) {
    .choices {grid-template-columns:repeat(2,minmax(0,1fr))}
    .choices button {padding:.45rem;gap:.35rem;font-size:.8rem}
  }
  .line small {text-align:right}
  img {border-radius:5px}
  p {margin-bottom:.8rem}
</style>

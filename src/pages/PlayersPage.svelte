<script lang="ts">
  import { listMatches } from '../lib/api'
  import { ago } from '../lib/format'
  import LoadingSkeleton from '../components/LoadingSkeleton.svelte'
  import StatePanel from '../components/StatePanel.svelte'
  import Icon from '../components/Icon.svelte'
  import HeroIcon from '../components/HeroIcon.svelte'
  import Identity from '../components/Identity.svelte'
  import type { MatchSummary } from '../lib/types'

  const load = listMatches()
  let sort=$state('Name')

  type PlayerCard = {
    name: string
    matches: number
    wins: number
    lastPlayed: number
    mostPlayedHero: string | null
    form: boolean[]
  }

  function summarize(matches: MatchSummary[]): PlayerCard[] {
    const players = new Map<string, {
      matches: number
      wins: number
      lastPlayed: number
      heroes: Map<string, number>
      form: boolean[]
    }>()

    for (const match of matches) {
      const seen = new Set<string>()
      for (const player of match.players) {
        const name = player.member?.name
        if (!name || seen.has(name)) continue
        seen.add(name)

        const stats = players.get(name) ?? { matches: 0, wins: 0, lastPlayed: 0, heroes: new Map<string, number>(), form: [] as boolean[] }
        if(stats.form.length<10) stats.form.unshift(player.team===match.winning_team)
        stats.matches += 1
        if (player.team === match.winning_team) stats.wins += 1
        stats.lastPlayed = Math.max(stats.lastPlayed, match.start_time)
        stats.heroes.set(player.hero.name, (stats.heroes.get(player.hero.name) ?? 0) + 1)
        players.set(name, stats)
      }
    }

    return [...players].map(([name, stats]) => ({
      name,
      matches: stats.matches,
      wins: stats.wins,
      form:stats.form,
      lastPlayed: stats.lastPlayed,
      mostPlayedHero: [...stats.heroes].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))[0]?.[0] ?? null,
    })).sort((a, b) => a.name.localeCompare(b.name))
  }
  function ordered(players:PlayerCard[],key:string){
    const value=(p:PlayerCard)=>key==='Games'?p.matches:key==='Win rate'?p.wins/p.matches:key==='Last played'?p.lastPlayed:0
    return [...players].sort((a,b)=>value(b)-value(a))
  }
</script>

<svelte:head><title>Players · Singularity</title></svelte:head>

{#await load}
  <LoadingSkeleton variant="cards" label="Loading players" />
{:then matches}
  {@const players = summarize(matches)}
  {@const heroes = new Map(matches.flatMap(m => m.players.map(p => [p.hero.name,p.hero] as const)))}
  <div class="page">
    <header class="intro">
      <h1>Players</h1>
      {#if players.length}
        <nav class="count"><a href="/compare">Compare <Icon name="arrow-right" size={15}/></a><a href="/duos">Duo rankings <Icon name="arrow-right" size={15}/></a></nav>
      {/if}
    </header>

    {#if players.length}
      <div class="toolbar">
        <span>{players.length} players</span>
        <label>Sort by <select bind:value={sort}><option>Name</option><option>Games</option><option>Win rate</option><option>Last played</option></select></label>
      </div>
      <div class="headings label" aria-hidden="true">
        <span>Player</span><span>Most played</span><span>Games</span><span>Win rate</span><span>Last 10 →</span>
      </div>
      <ul class="player-list">
        {#each ordered(players,sort) as player (player.name)}
          {@const hero=heroes.get(player.mostPlayedHero ?? '')}
          <li>
            <a class="player-card" href="/p/{encodeURIComponent(player.name)}">
              <span class="who"><strong><Identity name={player.name}/></strong><small>{ago(player.lastPlayed)}</small></span>
              <span class="hero">{#if hero}<HeroIcon {hero} size={34}/>{/if}{player.mostPlayedHero}</span>
              <span class="played">{player.matches}<small>games</small></span>
              <span class="rate">
                <strong>{Math.round(player.wins/player.matches*100)}%</strong>
                <small>{player.wins}W · {player.matches-player.wins}L</small>
              </span>
              <span class="form" title="Recent matches, latest on the right">
                {#each player.form as win,i (i)}<i class:win>{win?'W':'L'}</i>{/each}
              </span>
              <span class="arrow"><Icon name="chevron-right" size={17}/></span>
            </a>
          </li>
        {/each}
      </ul>
    {:else}
      <StatePanel title="No player profiles yet" message="Profiles appear when a configured group member has a collected match." />
    {/if}
  </div>
{:catch err}
  <StatePanel kind="error" title="Couldn’t load players" message={err.message} actionLabel="Try again" onaction={() => location.reload()} />
{/await}

<style>
  .page { display: grid; grid-template-columns: minmax(0, 1fr); gap: 1rem; }
  .intro,.toolbar {display:flex;align-items:center;justify-content:space-between;gap:.7rem;flex-wrap:wrap}
  .toolbar {font-size:.85rem;color:var(--muted);margin-top:.7rem}
  select {font:inherit;padding:.55rem .7rem;background:var(--panel);border:1px solid var(--line);color:var(--fg);border-radius:6px;margin-left:.4rem}
  .count {display:flex;flex-wrap:wrap;gap:1.2rem}
  .count a {display:flex;align-items:center;gap:.4rem;color:var(--member);text-decoration:none;padding:.3rem 0}
  .player-list {margin:0;padding:0;list-style:none;border-bottom:1px solid var(--line)}
  .headings,.player-card {display:grid;align-items:center;grid-template-columns:1.3fr 1fr .55fr .8fr 1.35fr 1.1rem;gap:1rem;padding:0 1rem}
  .player-card {padding-block:1.15rem;text-decoration:none;border-top:1px solid var(--line);font-size:1rem}
  .player-card:hover,.player-card:focus-visible {background:var(--panel)}
  .who,.rate {display:grid;gap:.1rem;overflow-wrap:anywhere}
  .who strong,.rate strong {font-size:1.14rem;letter-spacing:-.025em}
  .who small {margin-left:2.2rem}
  small,.arrow {color:var(--muted);font-size:.8rem}
  .hero,.form {display:flex;align-items:center;gap:.55rem;font-size:.9rem}
  .form {gap:.25rem}
  .form i {font:600 .7rem var(--body);color:var(--bad);border-bottom:3px solid;padding:.4rem 0;text-align:center;flex:0 1 10%}
  .form .win {color:var(--good)}
  .played small {display:none}
  @media(max-width:64rem){
    .headings {display:none}
    .player-card {grid-template-columns:minmax(0,1fr) 3.35rem 5rem;gap:.55rem .5rem;padding:.95rem 0}
    .hero {grid-row:2;grid-column:1;font-size:.8rem;color:var(--muted);gap:.4rem}
    .played,.rate {text-align:right}
    .played small {display:block}
    .form {grid-column:2/4;gap:2px}
    .form i {font-size:.64rem}
    .arrow {display:none}
  }
  @media(min-width:34rem) and (max-width:64rem){
    .player-card {grid-template-columns:minmax(0,1fr) 1fr 4rem 6rem;gap:.6rem 1rem}
    .hero {grid-column:2;grid-row:1}
    .form {grid-column:1/-1}
  }
</style>

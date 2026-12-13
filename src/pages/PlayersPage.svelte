<script lang="ts">
  import { listMatches } from '../lib/api'
  import { ago } from '../lib/format'
  import LoadingSkeleton from '../components/LoadingSkeleton.svelte'
  import StatePanel from '../components/StatePanel.svelte'
  import Icon from '../components/Icon.svelte'
  import HeroArt from '../components/HeroArt.svelte'
  import Identity from '../components/Identity.svelte'
  import type { MatchSummary } from '../lib/types'

  const load = listMatches()

  type PlayerCard = {
    name: string
    matches: number
    wins: number
    lastPlayed: number
    mostPlayedHero: string | null
  }

  function summarize(matches: MatchSummary[]): PlayerCard[] {
    const players = new Map<string, {
      matches: number
      wins: number
      lastPlayed: number
      heroes: Map<string, number>
    }>()

    for (const match of matches) {
      const seen = new Set<string>()
      for (const player of match.players) {
        const name = player.member?.name
        if (!name || seen.has(name)) continue
        seen.add(name)

        const stats = players.get(name) ?? { matches: 0, wins: 0, lastPlayed: 0, heroes: new Map<string, number>() }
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
      lastPlayed: stats.lastPlayed,
      mostPlayedHero: [...stats.heroes].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))[0]?.[0] ?? null,
    })).sort((a, b) => a.name.localeCompare(b.name))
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
    </header>

    {#if players.length}
      <nav class="count"><a href="/compare">Compare <Icon name="arrow-right" size={15}/></a><a href="/duos">Duo rankings <Icon name="arrow-right" size={15}/></a></nav>
      <ul class="player-list">
        {#each players as player (player.name)}
          <li>
            <a class="player-card panel illustrated" href="/p/{encodeURIComponent(player.name)}">
              <HeroArt src={heroes.get(player.mostPlayedHero ?? '')?.card}/>
              <strong class="card-heading"><Identity name={player.name}/></strong>
              <span class="sub" title="Most played hero · Last played">{player.mostPlayedHero} · {ago(player.lastPlayed)}</span>
              <span class="stats">
                <span><strong>{player.matches}</strong> Games</span>
                <span><strong>{Math.round((player.wins / player.matches) * 100)}%</strong> Win rate</span>
              </span>
              <span class="meter"><i style:width={`${player.wins/player.matches*100}%`}></i></span>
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
  .intro { display: grid; gap: 0.35rem; }
  h1 { font-family: var(--display); font-weight: 800; font-size: clamp(2.2rem, 5vw, 3rem); line-height: 1; text-transform: uppercase; letter-spacing: 0.02em; }
  .sub { color: var(--muted); font-size:.84rem }
  .count {display:flex;flex-wrap:wrap;gap:1.2rem}
  .count a {display:flex;align-items:center;gap:.4rem;color:var(--member);text-decoration:none;padding:.3rem 0}
  .player-list { display:grid;grid-template-columns:repeat(auto-fill,minmax(min(100%,19rem),1fr));gap:1rem;margin:0;padding:0;list-style:none }
  .player-card { display:grid;gap:.25rem;text-decoration:none;transition:border-color var(--duration-fast),transform var(--duration-fast);text-shadow:0 1px 4px #000 }
  .player-card:hover,.player-card:focus-visible { border-color:var(--member);transform:translateY(-2px) }
  .card-heading {font-size:1.6rem;letter-spacing:-.04em}
  .stats { display:flex;gap:1.4rem;color:var(--muted);font-size:.8rem;margin:1.35rem 0 .55rem }
  .stats strong { display:block;color:var(--fg);font-size:1.2rem }
  .meter {width:8.5rem}
</style>

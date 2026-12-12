<script lang="ts">
  import { getGames, listMatches } from '../lib/api'
  import type { MatchSummary } from '../lib/types'
  import { ago, mmss } from '../lib/format'
  import HeroIcon from '../components/HeroIcon.svelte'
  import HeroArt from '../components/HeroArt.svelte'
  import WinRing from '../components/WinRing.svelte'
  import LoadingSkeleton from '../components/LoadingSkeleton.svelte'
  import StatePanel from '../components/StatePanel.svelte'
  import Icon from '../components/Icon.svelte'

  const week = 604800
  const now = Math.floor(Date.now()/1000)
  const sunday = now - (now - 331200) % week // Sunday 20:00 UTC, same as Discord
  let previous = $state(false)
  const friends = (m: MatchSummary) => m.players.filter(p => p.member)
  function result(m: MatchSummary) {
    const teams = new Set(friends(m).map(p => p.team))
    return teams.size !== 1 ? 'Split' : teams.has(m.winning_team) ? 'Win' : 'Loss'
  }
  async function loadGroup() {
    const matches = (await listMatches()).filter(m => friends(m).length)
    const settled = matches.filter(m => result(m) !== 'Split')
    const same = settled.findIndex(m => result(m) !== result(settled[0]))
    return { matches, settled, streak: same < 0 ? settled.length : same }
  }
  const load = loadGroup()
  function inWeek(games: MatchSummary[], past: boolean) {
    const start = sunday - (past ? week : 0)
    return games.filter(m => m.start_time + m.duration_s >= start && m.start_time + m.duration_s < start + week)
  }
  async function ranking(games: MatchSummary[]) {
    const ids = new Set(games.map(m => m.match_id))
    const names = new Set(games.flatMap(m => friends(m).map(p => p.member!.name)))
    const rows = await Promise.all([...names].map(async name => {
      const played = (await getGames(name)).filter(g => ids.has(g.id) && g.impact !== null)
      return { name, count: played.length, impact: played.reduce((sum, g) => sum + g.impact!, 0) }
    }))
    return rows.filter(r => r.count).sort((a,b) => b.impact - a.impact)
  }
</script>

<svelte:head><title>Overview · Singularity</title></svelte:head>
<div class="insights">
  <header class="intro"><h1>Overview</h1></header>
  {#await load}
    <LoadingSkeleton variant="cards" label="Loading group results"/>
  {:then group}
    {@const games = inWeek(group.settled, previous)}
    {@const wins = games.filter(m => result(m) === 'Win').length}
    {@const latest = group.matches[0]}
    {@const minutes = Math.floor(games.reduce((total,m) => total+m.duration_s,0)/60)}
    {#if latest}
      <div class="columns">
        <section class="panel summary">
          <div class="panel-head">
            <h2>Weekly record</h2>
            <select aria-label="Week" bind:value={previous}><option value={false}>This week</option><option value={true}>Last week</option></select>
          </div>
          <div class="week">
            <WinRing rate={games.length ? wins/games.length : null}/>
            <div>
              <div class="record"><span class="up">{wins}W</span> <span class="down">{games.length-wins}L</span></div>
              <p>{games.length ? `${games.length} games · ${Math.floor(minutes/60)}h ${minutes%60}m` : 'No results yet'}</p>
            </div>
          </div>
          <details class="notes">
            <summary>Weekly scoring</summary>
            <p>Weeks reset Sunday at 20:00 UTC. Split teams don’t count. MVP goes to the highest total impact.</p>
          </details>
        </section>
        <article class="panel latest illustrated">
          <HeroArt src={friends(latest)[0].hero.card}/>
          <span class="label">Latest match · {ago(latest.start_time)}</span>
          <h2><span class:up={result(latest)==='Win'} class:down={result(latest)==='Loss'}>{result(latest)}</span> <small>{mmss(latest.duration_s)}</small></h2>
          {#each friends(latest) as p (p.slot)}
            <div class="line"><HeroIcon hero={p.hero} team={p.team} size={30}/><strong>{p.member?.name}</strong><span>{p.kills} / {p.deaths} / {p.assists}</span></div>
          {/each}
          <a class="action" href="/m/{latest.uuid}" aria-label="Review match {latest.match_id}">Review match <Icon name="arrow-right"/></a>
        </article>
      </div>
      <section class="panel">
        <div class="panel-head">
          <h2>Recent form</h2>
          {#if group.streak>1}
            {@const winning = result(group.settled[0])==='Win'}
            <strong class:up={winning} class:down={!winning}>{group.streak} {winning?'wins':'losses'} in a row</strong>
          {:else}<small>Latest →</small>{/if}
        </div>
        <div class="form" aria-label="Recent games, oldest to newest">
          {#each group.settled.slice(0, 15).reverse() as game (game.uuid)}
            <a href="/m/{game.uuid}" class:up={result(game)==='Win'} class:down={result(game)==='Loss'} title="{result(game)} · {game.match_id}" aria-label="{result(game)} · {game.match_id}">{result(game)[0]}</a>
          {:else}<p>No shared results yet.</p>{/each}
        </div>
      </section>
      <div class="columns">
        <section class="panel">
          <div class="panel-head"><h2>Weekly MVP</h2><span class="label">Total impact</span></div>
          {#await ranking(games)}
            <p>Adding up impact…</p>
          {:then leaders}
            {@const scale = Math.max(1,...leaders.map(row => Math.abs(row.impact)))}
            {#each leaders.slice(0, 5) as row, i (row.name)}
              {@const player=games.flatMap(friends).find(p=>p.member?.name===row.name)}
              <a class="line rank" href="/p/{encodeURIComponent(row.name)}">
                <strong class:leader={i === 0}>{i+1}</strong>
                {#if player}<HeroIcon hero={player.hero} size={36}/>{/if}
                <span><strong>{row.name}</strong><small>{row.count} games</small></span>
                <span class="impact" aria-hidden="true"><i class:negative={row.impact<0} style:width={`${Math.abs(row.impact)/scale*50}%`}></i></span>
                <b class:up={row.impact>0} class:down={row.impact<0}>{row.impact > 0 ? '+' : ''}{row.impact.toFixed(1)}</b>
              </a>
            {:else}<p>No scored games this week.</p>{/each}
          {:catch}<p>Impact scores are unavailable right now.</p>{/await}
        </section>
        <section class="panel">
          <div class="panel-head"><h2>Previous games</h2><a href="/matches">Full history →</a></div>
          {#each group.matches.slice(1,6) as game (game.uuid)}
            <a class="line" href="/m/{game.uuid}">
              <strong class:up={result(game)==='Win'} class:down={result(game)==='Loss'}>{result(game)}</strong>
              <span class="portraits">{#each friends(game) as p (p.slot)}<HeroIcon hero={p.hero} size={26}/>{/each}</span>
              <small>{ago(game.start_time)}</small><span>{mmss(game.duration_s)}</span>
            </a>
          {/each}
        </section>
      </div>
    {:else}<StatePanel title="No group games yet" message="Tracked games will appear here once processed." />{/if}
  {:catch error}<StatePanel kind="error" title="Couldn’t load results" message={error.message} actionLabel="Retry" onaction={() => location.reload()}/>{/await}
</div>

<style>
  .record {font-size:clamp(1.9rem,4vw,3.3rem);letter-spacing:-.055em;font-weight:700}
  .week {display:flex;gap:clamp(.9rem,3vw,2rem);align-items:center;flex:1;padding:.2rem 0 1rem;--ring-size:clamp(5.4rem,12vw,8.5rem)}
  .summary {display:flex;flex-direction:column;background:linear-gradient(125deg,#102522,#0c0d0f 74%)}
  .rank small {display:block}
  .rank b {width:3rem;text-align:right}
  .rank span:has(small) {min-width:24%}
  .impact {flex:1;height:.55rem;position:relative;border-radius:1rem;background:var(--panel-2)}
  .impact::before {content:"";position:absolute;left:50%;inset-block:-.3rem;border-left:1px solid var(--faint)}
  .impact i {position:absolute;left:50%;height:100%;background:var(--good);border-radius:1rem}
  .impact .negative {left:auto;right:50%;background:var(--bad)}
  .leader {color:var(--amber)}
  .form {display:flex;gap:clamp(2px,.5vw,9px)}
  .form a {flex:1;display:grid;place-items:center;background:color-mix(in srgb,currentColor 13%,transparent);border-bottom:2px solid;border-radius:5px;padding:.5rem 0;font-size:clamp(.72rem,2vw,.95rem);font-weight:700}
  .form a:hover {transform:translateY(-3px)}
  .latest {display:flex;flex-direction:column;align-items:start}
  .latest h2 {font-size:2rem;margin:.4rem 0}
  .latest h2 small {font-weight:500}
  .latest .line {justify-content:start;border:0;gap:.6rem;padding:.22rem 0}
  .latest .line strong {min-width:5rem}
  .action {display:inline-flex;gap:.7rem;align-items:center;margin-top:auto;padding-top:1rem;color:var(--member);font-weight:600}
  .portraits {display:flex;flex-wrap:wrap;gap:.22rem}
  @media (max-width:30rem) {
    .latest {--art-width:42%;text-shadow:0 1px 4px #000}
    .rank {gap:.4rem}
    .week p {font-size:.8rem}
  }
</style>

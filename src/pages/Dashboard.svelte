<script lang="ts">
  import { getGames, listMatches } from '../lib/api'
  import type { MatchSummary } from '../lib/types'
  import { ago, mmss } from '../lib/format'
  import HeroIcon from '../components/HeroIcon.svelte'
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
  <header class="intro"><h1>Overview</h1><p>Group results · Weeks reset Sunday at 20:00 UTC</p></header>
  {#await load}
    <LoadingSkeleton variant="cards" label="Loading group results"/>
  {:then group}
    {@const games = inWeek(group.settled, previous)}
    {@const wins = games.filter(m => result(m) === 'Win').length}
    {@const latest = group.matches[0]}
    {#if latest}
      <div class="columns">
        <section class="panel summary">
          <div class="panel-head">
            <h2>Weekly record</h2>
            <select aria-label="Week" bind:value={previous}><option value={false}>This week</option><option value={true}>Last week</option></select>
          </div>
          <div class="record num"><span class="up">{wins}W</span> <span class="down">{games.length-wins}L</span></div>
          <div class="ratio" class:empty={!games.length}><i style:width={`${games.length ? wins/games.length*100 : 0}%`}></i></div>
          <p>{games.length ? `${Math.round(wins/games.length*100)}% wins · ${games.length} games` : 'No results yet'} · Split teams excluded</p>
        </section>
        <section class="panel">
          <div class="panel-head"><h2>Weekly MVP</h2><span class="label">Total impact</span></div>
          {#await ranking(games)}
            <p>Adding up impact…</p>
          {:then leaders}
            {#each leaders.slice(0, 5) as row, i (row.name)}
              <a class="line" href="/p/{encodeURIComponent(row.name)}"><strong class:leader={i === 0}>{i+1}. {row.name}</strong><small>{row.count} games</small><b class="num">{row.impact > 0 ? '+' : ''}{row.impact.toFixed(1)}</b></a>
            {:else}<p>No scored games this week.</p>{/each}
          {:catch}<p>Impact scores are unavailable right now.</p>{/await}
        </section>
      </div>
      <section class="panel">
        <div class="panel-head"><h2>Recent form</h2>{#if group.streak}<strong>{group.streak} {result(group.settled[0]).toLowerCase()} streak</strong>{/if}</div>
        <div class="form">
          {#each group.settled.slice(0, 15).reverse() as game (game.uuid)}
            <a href="/m/{game.uuid}" class:up={result(game)==='Win'} class:down={result(game)==='Loss'} title="{result(game)} · {game.match_id}" aria-label="{result(game)} · {game.match_id}">{result(game)[0]}</a>
          {/each}
        </div>
        <small>Oldest → newest · Select a result to open the match</small>
      </section>
      <div class="columns">
        <article class="panel latest">
          {#if friends(latest)[0].hero.card}<img src={friends(latest)[0].hero.card} alt=""/>{/if}
          <span class="label">Latest match · {ago(latest.start_time)}</span>
          <h2>{result(latest)} · {mmss(latest.duration_s)}</h2>
          {#each friends(latest) as p (p.slot)}
            <div class="line"><HeroIcon hero={p.hero} team={p.team} size={28}/><strong>{p.member?.name}</strong><span>{p.kills}/{p.deaths}/{p.assists}</span></div>
          {/each}
          <a class="action" href="/m/{latest.uuid}">Review {latest.match_id} <Icon name="arrow-right"/></a>
        </article>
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
  .record {font-size:clamp(2.6rem,5vw,4.4rem);letter-spacing:-.065em;font-weight:700;margin-top:1.5rem}
  .ratio {height:7px;background:var(--bad);border-radius:9px;overflow:hidden;margin:1rem 0}
  .ratio.empty {background:var(--line)}
  .ratio i {display:block;background:var(--good);height:100%;transition:width .25s}
  .summary {background:linear-gradient(125deg,#112321,#0c0d0f 64%)}
  .leader {color:var(--amber)}
  .form {display:flex;gap:clamp(2px,.5vw,9px);margin-bottom:.7rem}
  .form a {flex:1;display:grid;place-items:center;background:color-mix(in srgb,currentColor 13%,transparent);border-bottom:2px solid;border-radius:5px;padding:.8rem 0;font-size:clamp(.68rem,2vw,.95rem);font-weight:700}
  .form a:hover {transform:translateY(-3px)}
  .latest {isolation:isolate;position:relative;overflow:hidden;background:#111521}
  .latest img {position:absolute;right:0;top:0;height:100%;width:50%;object-fit:cover;object-position:center 22%;opacity:.62;mask-image:linear-gradient(90deg,transparent,#000);z-index:-1}
  .latest h2 {font-size:1.9rem;margin:.8rem 0}
  .latest .line {justify-content:start;border:0;gap:.6rem;padding:.22rem 0}
  .latest .line strong {min-width:5rem}
  .action {display:inline-flex;gap:.7rem;align-items:center;margin-top:1rem;color:var(--member)}
  .portraits {display:flex;flex-wrap:wrap;gap:.22rem}
</style>

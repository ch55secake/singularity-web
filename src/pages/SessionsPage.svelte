<script lang="ts">
  import { listSessions } from '../lib/api'
  import { mmss, when } from '../lib/format'
  import LoadingSkeleton from '../components/LoadingSkeleton.svelte'
  import StatePanel from '../components/StatePanel.svelte'
  import Icon from '../components/Icon.svelte'
  import WinRing from '../components/WinRing.svelte'

  const load = listSessions()
  const duration = (seconds: number) => {
    const hours = Math.floor(seconds / 3600)
    const minutes = Math.floor(seconds / 60) % 60
    return hours ? `${hours}h ${minutes}m` : `${minutes}m`
  }
</script>

<svelte:head><title>Sessions · Singularity</title></svelte:head>

{#snippet impact(score: number)}
  <b class:up={score > 0} class:down={score < 0}>{score > 0 ? '+' : ''}{score.toFixed(2)}</b>
{/snippet}

<div class="insights">
  <header class="intro"><h1>Sessions</h1></header>
  {#await load}
    <LoadingSkeleton variant="cards" label="Loading sessions" />
  {:then sessions}
    {@const matches = sessions.flatMap(s => s.matches)}
    {#if !matches.length}
      <StatePanel title="No sessions yet" message="Sessions appear after a friend plays a recorded match." />
    {:else}
      {@const wins = sessions.reduce((n,s) => n + s.wins, 0)}
      {@const losses = sessions.reduce((n,s) => n + s.losses, 0)}
      {@const splits = matches.length - wins - losses}
      <section class="panel totals" aria-label="Session overview">
        <WinRing rate={wins / matches.length}/>
        <div>
          <strong><span class="up">{wins}W</span> <span class="down">{losses}L</span>{#if splits} {splits}S{/if}</strong>
          {matches.length} games
        </div>
        <div><strong>{duration(matches.reduce((n,m) => n + m.duration_s, 0))}</strong>In game</div>
        <div><strong>{@render impact(matches.reduce((n,m) => n + m.impact_score, 0) / matches.length)}</strong>Avg. impact</div>
      </section>
      <section class="panel rankings" aria-label="Session history">
        <div class="headings" aria-hidden="true">
          <span>{sessions.length} sessions</span><span>Players</span><span>Results</span><span>Record</span><span>Impact</span>
        </div>
        {#each sessions as s (s.matches[0].uuid)}
          <details>
            <summary aria-label="{when(s.start_time)}, {duration(s.duration_s)}, {s.members.join(', ')}, {s.wins} wins, {s.losses} losses, {s.splits} splits, impact {s.impact_score}">
              <span class="date"><b>{when(s.start_time)}</b><small>{duration(s.duration_s)} · {s.matches.length} {s.matches.length === 1 ? 'game' : 'games'}</small></span>
              <span class="players">{s.members.join(', ')}</span>
              <span class="run">
                {#each s.matches as m, i (m.uuid)}
                  <span class:up={m.result==='win'} class:down={m.result==='loss'} title="Game {i+1}: {m.result}">{m.result[0].toUpperCase()}</span>
                {/each}
              </span>
              <span class="record">{s.wins}W {s.losses}L{#if s.splits} {s.splits}S{/if}</span>
              <span class="impact"><small>Impact </small>{@render impact(s.impact_score)}</span>
              <Icon name="chevron-right" size={16}/>
            </summary>
            <div class="expanded">
              <p>{s.wins}W {s.losses}L{#if s.splits} {s.splits}S{/if} · {Math.round(s.win_rate*100)}% wins · Ended {when(s.end_time)}</p>
              {#each s.matches as m (m.uuid)}
                <a class="match" href="/m/{m.uuid}">
                  <b class:up={m.result==='win'} class:down={m.result==='loss'}>{m.result}</b>
                  <span>#{m.match_id}<small>{when(m.start_time)} · {mmss(m.duration_s)}</small></span>
                  <span class="players">{m.members.join(', ')}</span>
                  {@render impact(m.impact_score)}
                  <Icon name="arrow-right" size={16}/>
                </a>
              {/each}
            </div>
          </details>
        {/each}
      </section>
      <details class="notes">
        <summary>Session rules</summary>
        <p>A break of two hours starts a new session. S means friends played on both sides. Win rate counts wins divided by all games, including splits. An impact of zero is lobby average.</p>
      </details>
    {/if}
  {:catch err}
    <StatePanel kind="error" title="Couldn’t load sessions" message={err.message} actionLabel="Try again" onaction={() => location.reload()} />
  {/await}
</div>

<style>
  .totals {--ring-size:5.6rem}
  .headings, summary {grid-template-columns:1.1fr 1.25fr 1.6fr 6rem 4rem 1rem}
  .impact small {display:none}
  .date small, .match small {display:block;font-size:.8rem}
  .players {color:var(--member);overflow-wrap:anywhere}
  .run {display:flex;flex-wrap:wrap;gap:.25rem}
  .run span {display:grid;place-items:center;width:1.6rem;height:1.85rem;border-radius:5px;background:color-mix(in srgb,currentColor 14%,transparent);font-size:.78rem;font-weight:700}
  .expanded {padding:.8rem 1rem;margin-bottom:1rem;background:var(--panel-2);border-radius:8px}
  .expanded p {margin-bottom:.6rem}
  .match {display:grid;align-items:center;grid-template-columns:3rem 1fr 1fr 4rem 1rem;gap:.65rem;padding:.6rem 0;border-top:1px solid var(--line)}
  .match b:first-child {text-transform:capitalize}
  @media(max-width:55rem) {
    summary {grid-template-columns:minmax(0,1fr) auto 1rem}
    summary .players {grid-area:2/1/3/3}
    .run {grid-area:3/1/4/4}
    .impact {grid-area:4/1/5/3}
    .impact small {display:inline;margin-right:.35rem}
    .match {grid-template-columns:minmax(0,1fr) auto 1rem;gap:.35rem}
    .match span {grid-column:1/-1}
    .match b:last-of-type {grid-area:1/2}
    .match :global(svg) {grid-area:1/3}
  }
  @media(max-width:26rem) {
    .record {display:none}
    summary {grid-template-columns:1fr 1rem}
    .run {grid-column:1/-1}
  }
</style>

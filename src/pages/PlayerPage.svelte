<script lang="ts">
  import { getPlayer } from '../lib/api'
  import { ago, fmt, mmss, when } from '../lib/format'
  import type { RecentPlayerMatch } from '../lib/types'
  import HeroIcon from '../components/HeroIcon.svelte'
  import HeroArt from '../components/HeroArt.svelte'
  import Identity from '../components/Identity.svelte'
  import WinRing from '../components/WinRing.svelte'
  import Mastery from '../components/Mastery.svelte'
  import LoadingSkeleton from '../components/LoadingSkeleton.svelte'
  import StatePanel from '../components/StatePanel.svelte'
  import Icon from '../components/Icon.svelte'

  let { name }: { name: string } = $props()
  const load = $derived(getPlayer(name))
  let order = $state('Recent')
  let metric = $state('Impact')
  let selected = $state<string>()
  const percent = (value: number) => `${Math.round(value * 100)}%`
  const kda = (m: RecentPlayerMatch) => (m.kills + m.assists) / Math.max(m.deaths, 1)
  const impact = (value: number) => `${value >= .05 ? '+' : ''}${Math.abs(value)<.05 ? '0.0' : value.toFixed(1)}`
  function sorted(games: RecentPlayerMatch[], order: string, metric:string) {
    if (order === 'Recent') return games
    const score=(game:RecentPlayerMatch)=>metric==='Impact'?game.impact_score:kda(game)
    return [...games].sort((a,b) => (order === 'Best' ? -1 : 1) * (score(a)-score(b)))
  }
</script>

<svelte:head><title>{name} · Singularity</title></svelte:head>

{#await load}
  <LoadingSkeleton variant="profile" label="Loading player profile" />
{:then player}
  {@const games = sorted(player.recent, order,metric)}
  {@const current = games.find(m => m.uuid === selected) ?? games[0]}
  {@const index=games.indexOf(current)}
  {@const peak = Math.max(1, ...games.map(kda))}
  {@const extent=Math.max(1,...games.map(g=>Math.ceil(Math.abs(g.impact_score))))}
  <div class="insights">
    <header class="panel illustrated profile">
      <HeroArt src={(player.recent.find(m=>m.hero.id===player.heroes[0]?.id) ?? player.recent[0])?.hero.card}/>
      <nav class="breadcrumb" aria-label="Breadcrumb"><a href="/players">Players</a><Icon name="chevron-right" size={14} /><span class="current">{player.matches} games</span></nav>
      <h1><Identity name={player.name || name}/></h1>
      {#if player.heroes.length}<p class="signature">Signature · {player.heroes[0].name} · {player.heroes[0].matches} games</p>{/if}
      <div class="stats">
        <WinRing rate={player.win_rate}/>
        <span><strong>{player.kda.toFixed(2)}</strong>KDA</span>
        <span><strong class:up={player.average_impact_score > 0} class:down={player.average_impact_score < 0}>{impact(player.average_impact_score)}</strong>Impact</span>
        <span><strong>{fmt(Math.round(player.damage_per_minute))}</strong>Damage/min</span>
      </div>
    </header>
    <section class="combat" aria-label="Combat averages">
      <span>KDR <b>{player.kdr.toFixed(2)}</b></span>
      <span>Accuracy <span class="meter"><i style:width={percent(player.accuracy)}></i></span> <b>{percent(player.accuracy)}</b></span>
      <span>Crit rate <span class="meter"><i style:width={percent(player.crit_rate)}></i></span> <b>{percent(player.crit_rate)}</b></span>
      <details class="notes">
        <summary>Stat guide</summary>
        <p>KDR counts kills per death. KDA includes assists. Zero deaths count as one. Accuracy covers all shots; crit rate covers hero hits.</p>
        <p>Damage/min averages each match’s hero damage rate. Impact averages {player.impact_score_matches} scored matches (v{player.impact_score_version}). Zero is the lobby average.</p>
      </details>
    </section>
    <section class="trends">
      <div class="panel-head">
        <div class="title">
          <h2>Recent form</h2>
          {#if games.length>1}
            <div class="step">
              <button aria-label="Previous bar" disabled={!index} onclick={()=>selected=games[index-1].uuid}><Icon name="chevron-left"/></button>
              <small>{index+1} / {games.length}</small>
              <button aria-label="Next bar" disabled={index===games.length-1} onclick={()=>selected=games[index+1].uuid}><Icon name="chevron-right"/></button>
            </div>
          {/if}
        </div>
        <div class="controls">
          {#each ['Impact','KDA'] as label (label)}
            <button aria-pressed={metric===label} onclick={()=>metric=label}>{label}</button>
          {/each}
          <select aria-label="Order by {metric}" bind:value={order} onchange={()=>selected=undefined}>
            <option value="Recent">Newest first</option><option>Best</option><option>Worst</option>
          </select>
        </div>
      </div>
      {#if current}
        <div class="plot">
        <div class="scale" aria-hidden="true">
          <span>{metric==='Impact'?`+${extent}`:Math.ceil(peak)}</span>
          {#if metric==='Impact'}<span>0</span>{/if}
          <span>{metric==='Impact'?`−${extent}`:0}</span>
        </div>
        <div class="chart" class:signed={metric==='Impact'} role="group" aria-label="{metric} per match, {order==='Recent' ? 'newest first' : `${order} ${metric} first`}">
          {#each games as game (game.uuid)}
            {@const value = metric==='Impact' ? game.impact_score : kda(game)}
            {@const label = `${game.hero.name} · ${when(game.start_time)} · ${game.team===game.winning_team ? 'Win' : 'Loss'} · ${value.toFixed(2)} ${metric}`}
            <button title={label} aria-label={label} aria-pressed={current===game} onclick={()=>selected=game.uuid}
              onpointerenter={e=>{if(e.pointerType==='mouse') selected=game.uuid}} onfocus={()=>selected=game.uuid}>
              <i class:negative={value<0} class:loss={metric==='KDA' && game.team!==game.winning_team}
                style:height={`${100*Math.abs(value)/(metric==='Impact'?extent*2:Math.ceil(peak))}%`}></i>
            </button>
          {/each}
        </div>
        </div>
        <a class="match" href="/m/{current.uuid}">
          <HeroIcon hero={current.hero} size={32}/>
          <b class:up={current.team===current.winning_team} class:down={current.team!==current.winning_team}>{current.team===current.winning_team?'Win':'Loss'}</b>
          <span>{current.kills} / {current.deaths} / {current.assists}</span>
          <strong>{(metric==='Impact' ? current.impact_score : kda(current)).toFixed(2)} {metric}</strong>
          <small>{ago(current.start_time)}</small>
          <Icon name="arrow-right" size={16}/>
        </a>
        <details class="notes">
          <summary>Match history ({games.length})</summary>
          <div class="scroll-x data-scroll" role="region" aria-label="Recent match history">
            <table>
              <thead><tr><th>Result</th><th>Match</th><th>Hero</th><th>K/D/A</th><th>KDA</th><th>Impact</th><th>Length</th><th>Date</th></tr></thead>
              <tbody>
                {#each games as m (m.uuid)}
                  <tr>
                    <td class:up={m.team===m.winning_team} class:down={m.team!==m.winning_team}>{m.team===m.winning_team?'W':'L'}</td>
                    <td><a href="/m/{m.uuid}">{m.match_id}</a></td>
                    <td class="hero-cell"><HeroIcon hero={m.hero} team={m.team} size={26}/>{m.hero.name}</td>
                    <td>{m.kills}/{m.deaths}/{m.assists}</td>
                    <td>{kda(m).toFixed(2)}</td>
                    <td class:up={m.impact_score>0} class:down={m.impact_score<0}>{impact(m.impact_score)}</td>
                    <td>{mmss(m.duration_s)}</td>
                    <td title={when(m.start_time)}>{ago(m.start_time)}</td>
                  </tr>
                {/each}
              </tbody>
            </table>
          </div>
        </details>
      {:else}<p>No recent matches.</p>{/if}
    </section>
    <Mastery {player}/>
  </div>
{:catch err}
  <StatePanel kind="error" title="Couldn’t load this player" message={err.message} actionLabel="Try again" onaction={() => location.reload()} />
{/await}

<style>
  .profile { --ring-size:6rem;--art-width:40%;padding:1.5rem;text-shadow:0 2px 5px #000 }
  .profile :global(img) {filter:grayscale(1) sepia(.2);object-position:50% 38%}
  .profile :global(.breadcrumb) {margin-bottom:.6rem}
  .signature {margin-bottom:.85rem}
  h1 {font-size:clamp(2.4rem,5vw,3.5rem);letter-spacing:-.05em;margin-bottom:.6rem}
  .stats {display:flex;align-items:center;gap:clamp(1.2rem,4vw,3.7rem)}
  .stats > span {color:var(--muted);font-size:.85rem}
  .stats strong {display:block;color:var(--fg);font-size:clamp(1.4rem,3vw,2rem);letter-spacing:-.04em}
  .combat {display:flex;align-items:center;justify-content:space-between;gap:.65rem 1.6rem;flex-wrap:wrap;border-bottom:1px solid var(--line);padding-bottom:1rem}
  .combat > span {display:flex;gap:.65rem;align-items:center;color:var(--muted)}
  .combat b {color:var(--fg)}
  .combat .meter {width:5rem}
  .meter i {background:var(--member)}
  .combat details[open] {flex-basis:100%}
  .controls {display:flex;align-items:center;gap:.3rem}
  .controls :is(button,select) {font-size:.84rem;padding:.45rem .65rem}
  .controls button:not([aria-pressed=true]) {background:none;border-color:transparent;color:var(--muted)}
  .trends .panel-head {align-items:center}
  .title,.step {display:flex;align-items:center;justify-content:space-between}
  .step {display:none}
  .step button {background:none;border:0;display:grid;place-items:center;padding:.3rem;width:2.5rem;height:2.75rem}
  .step small {text-align:center;min-width:3.2rem}
  @media(pointer:coarse),(max-width:42rem){.step {display:flex}}
  .plot {display:grid;grid-template-columns:auto minmax(0,1fr);gap:.8rem;margin-bottom:1.1rem}
  .scale {display:flex;flex-direction:column;justify-content:space-between;text-align:right;font-size:.76rem;line-height:1;color:var(--faint)}
  .chart {display:flex;position:relative;height:8rem;border-block:1px dashed var(--line)}
  .chart.signed::before {content:'';position:absolute;top:50%;width:100%;border-top:1px solid var(--line)}
  .chart button {flex:1;min-width:0;padding:0;position:relative;border:0;background:transparent}
  .chart button:is(:hover,[aria-pressed=true]) {background-color:var(--panel-2);box-shadow:inset 0 -2px var(--member)}
  .chart i {display:block;position:absolute;bottom:0;width:min(62%,2.1rem);left:50%;transform:translateX(-50%);background:var(--good);border-radius:3px;min-height:2px}
  .signed i {bottom:50%}
  .signed .negative {top:50%;bottom:auto}
  .chart .negative,.chart .loss {background:var(--bad)}
  .stats .up {color:var(--good)}
  .stats .down {color:var(--bad)}
  .match,.hero-cell {display:flex;align-items:center;gap:.8rem}
  .match {padding-bottom:.8rem;border-bottom:1px solid var(--line);margin-bottom:.4rem}
  .match strong {margin-left:auto}
  table {width:100%;border-collapse:collapse;text-align:right;color:var(--fg)}
  th,td {padding:.6rem;white-space:nowrap;border-bottom:1px solid var(--line)}
  th {background:var(--panel);position:sticky;top:0;color:var(--muted)}
  @media (max-width:42rem) {
    .profile {--ring-size:5rem;--art-width:55%;padding:1rem}
    .profile::after {content:'';position:absolute;inset:0;z-index:-1;background:linear-gradient(transparent 25%,var(--panel) 92%)}
    .stats {gap:.5rem;justify-content:space-between}
    .stats strong {font-size:1.25rem}
    .stats > span {font-size:.77rem}
    .combat,.match {gap:.55rem;font-size:.82rem}
    .combat .meter,.match small {display:none}
    .chart {height:6.5rem}
    .chart button {border-radius:0}
    .chart i {border-radius:2px}
    .controls {justify-content:space-between}
    .controls select {margin-left:auto}
    .trends .panel-head {display:grid;grid-template-columns:minmax(0,1fr)}
  }
  @media(max-width:24rem) {
    .stats {display:grid;grid-template-columns:auto auto;justify-content:start;column-gap:2rem}
    .match {flex-wrap:wrap}
  }
</style>

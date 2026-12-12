<script lang="ts">
  import { getLanePairings } from '../lib/api'
  import { fmt, mmss } from '../lib/format'
  import LanePairingDetails from '../components/LanePairingDetails.svelte'
  import LoadingSkeleton from '../components/LoadingSkeleton.svelte'
  import StatePanel from '../components/StatePanel.svelte'
  import Icon from '../components/Icon.svelte'
  import type { LanePairing } from '../lib/types'

  const load = getLanePairings()
  const sorts = {
    average_net_worth_lead: 'Average lane lead',
    lane_lead_rate: 'Lane lead rate',
    match_win_rate: 'Match win rate',
    matches: 'Games played',
  }
  let sortBy = $state<keyof typeof sorts>('average_net_worth_lead')
  let player = $state('')
  function compare(a: LanePairing, b: LanePairing) {
    const x = a[sortBy], y = b[sortBy]
    if (x === null && y !== null) return 1
    if (y === null && x !== null) return -1
    return (y ?? 0) - (x ?? 0) || (sortBy === 'matches' ? 0 : b.lane_samples - a.lane_samples)
      || a.members.join('\0').localeCompare(b.members.join('\0'))
  }
  const average = (n: number | null) => n?.toFixed(1) ?? '—'
</script>

<svelte:head><title>Lanes · Singularity</title></svelte:head>

{#snippet lead(n: number | null)}
  {@const v = n === null ? null : Math.round(n)}
  <b class:up={v !== null && v>0} class:down={v !== null && v<0}>{v === null ? '—' : `${v>0 ? '+' : ''}${fmt(v)}`}</b>
{/snippet}

{#snippet rate(label: string, value: number | null)}
  <span class="rate">
    <small class="context">{label} </small>{value === null ? '—' : `${Math.round(value*100)}%`}
    <span class="meter"><i style:width={`${(value ?? 0)*100}%`}></i></span>
  </span>
{/snippet}

<div class="insights">
  <header class="intro"><h1>Lane pairings</h1></header>
  {#await load}
    <LoadingSkeleton variant="cards" label="Loading lane pairings" />
  {:then data}
    {@const time = mmss(data.lane_phase_end_s)}
    {@const members = [...new Set(data.pairings.flatMap(p => p.members))].sort()}
    {@const pairs = data.pairings.filter(p => !player || p.members.includes(player)).sort(compare)}
    {@const samples = pairs.reduce((n,p) => n + p.lane_samples, 0)}
    {@const leads = pairs.reduce((n,p) => n + p.lane_leads, 0)}
    {@const total = pairs.reduce((n,p) => n + (p.average_net_worth_lead ?? 0) * p.lane_samples, 0)}
    {#if !data.pairings.length}
      <StatePanel title="No lane duos yet" message="Pairings appear when two friends share a lane."/>
    {:else}
      <div class="controls">
        <select aria-label="Player" bind:value={player}>
          <option value="">All players</option>
          {#each members as name (name)}<option>{name}</option>{/each}
        </select>
        <select aria-label="Rank by" bind:value={sortBy}>
          {#each Object.entries(sorts) as [key, label] (key)}<option value={key}>{label}</option>{/each}
        </select>
      </div>
      <section class="panel totals" aria-label="Lane pairing overview">
        <div><strong>{pairs.length}</strong>Duos</div>
        <div><strong>{fmt(pairs.reduce((n,p) => n + p.matches, 0))}</strong>Duo appearances</div>
        <div><strong>{leads} / {samples}</strong>Lanes ahead</div>
        <div><strong>{@render lead(samples ? total / samples : null)}</strong>Avg. lead at {time}</div>
      </section>
      <section class="panel rankings" aria-label="Duo performance">
        <div class="headings" aria-hidden="true">
          <span>Duo</span><span>Games</span><span>Avg. lead</span><span>Ahead at {time}</span><span>Match wins</span>
        </div>
        {#each pairs as p, i (p.members.join('\0'))}
          <details>
            <summary>
              <span class="names"><small>{i+1}</small><b>{p.members.join(' + ')}</b></span>
              <span class="games">{p.matches}<small class="context"> games</small></span>
              <span class="lead"><small class="context">Avg. lead </small>{@render lead(p.average_net_worth_lead)}
                {#if p.lane_samples>0 && p.lane_samples<3}<em>Small sample</em>{/if}
              </span>
              {@render rate('Ahead',p.lane_lead_rate)}
              {@render rate('Wins',p.match_win_rate)}
              <Icon name="chevron-right" size={16}/>
            </summary>
            <div class="averages">
              <span>Ahead / even / behind<b>{p.lane_leads} / {p.lane_ties} / {p.lane_trails}</b>{p.lane_samples} lanes</span>
              <span>Match wins<b>{p.wins} / {p.result_matches}</b></span>
              <span>Avg. K / D / A<b>{average(p.average_kills)} / {average(p.average_deaths)} / {average(p.average_assists)}</b>{p.stats_samples} games</span>
              <span>Farm / denies<b>{average(p.average_creep_kills)} / {average(p.average_denies)}</b>{p.economy_samples} games</span>
              <span>Hero damage<b>{p.average_hero_damage===null ? '—' : fmt(Math.round(p.average_hero_damage))}</b>{p.damage_samples} games</span>
            </div>
            <LanePairingDetails pairing={p}/>
          </details>
        {/each}
      </section>
      <details class="notes">
        <summary>How lanes are scored</summary>
        <p>Lead is the duo’s combined net worth minus their opponents’ at {time}. It takes a full 2v2 with a snapshot for each player at or before that time. Combat and farm use the latest available lane snapshots. Wins refer to the whole match.</p>
      </details>
    {/if}
  {:catch err}
    <StatePanel kind="error" title="Couldn’t load lane pairings" message={err.message} actionLabel="Try again" onaction={() => location.reload()} />
  {/await}
</div>

<style>
  .controls {display:flex;gap:.6rem;flex-wrap:wrap}
  .headings, summary {grid-template-columns:1.6fr .65fr .85fr 1fr 1fr 1rem}
  .names {display:flex;align-items:center;gap:.6rem}
  .names small {min-width:1.5rem}
  em {display:block;color:var(--amber);font-size:.76rem}
  .rate {display:flex;align-items:center;gap:.65rem}
  .rate .meter {flex:1;max-width:6rem}
  .lead + .rate .meter i {background:var(--member)}
  .averages {display:flex;flex-wrap:wrap;justify-content:space-between;gap:1rem;font-size:.8rem;color:var(--muted);padding:1rem;background:var(--panel-2);border-radius:8px;margin-bottom:1rem}
  .averages b {display:block;color:var(--fg);font-size:.94rem}
  @media(max-width:55rem) {
    summary {grid-template-columns:minmax(0,1fr) minmax(0,1fr) 1rem}
    .names {grid-column:1/3}
    summary :global(svg) {grid-area:1/3}
    .lead + .rate {grid-column:1}
    .rate {display:block}
    .rate .meter {max-width:none;margin-top:.3rem}
    .lead small,.rate small {display:inline;margin-right:.35rem}
    .games small {display:inline;margin-left:.35rem}
  }
</style>

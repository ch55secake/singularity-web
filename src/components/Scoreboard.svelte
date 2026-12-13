<script lang="ts">
  import ItemTip from './ItemTip.svelte'
  import HeroIcon from './HeroIcon.svelte'
  import { TEAMS, fmt, pct, ratio, mmss } from '../lib/format'
  import { getRecords } from '../lib/api'
  import { uniqueItemPurchases } from '../lib/build'
  import Icon from './Icon.svelte'
  import type { MatchDetail, Player } from '../lib/types'

  let { match, focus = $bindable() }: { match: MatchDetail; focus: number | null } = $props()

  const minutes = $derived(Math.max(1,match.duration_s) / 60)
  const records = $derived(getRecords(match.match_id).catch(() => null))
  let expanded = $state<number|null>(null)
  function toggle(slot:number) {
    focus=slot
    expanded=expanded===slot ? null : slot
  }
  const impactValue = (value: number) => {
    const rounded = Math.abs(value) < 0.05 ? 0 : value
    return `${rounded > 0 ? '+' : ''}${rounded.toFixed(1)}`
  }
  type Col = { key: string; label: string; title: string; value: (p: Player) => number; show: (p: Player) => string; best?: 'max' | 'min' }
  const cols: Col[] = [
    { key: 'k', label: 'K', title: 'Kills', value: (p) => p.kills, show: (p) => String(p.kills), best: 'max' },
    { key: 'd', label: 'D', title: 'Deaths', value: (p) => p.deaths, show: (p) => String(p.deaths), best: 'min' },
    { key: 'a', label: 'A', title: 'Assists', value: (p) => p.assists, show: (p) => String(p.assists), best: 'max' },
    { key: 'kdr', label: 'KDR', title: 'Kills per death', value: (p) => p.kills / Math.max(p.deaths, 1), show: (p) => ratio(p.kills, p.deaths), best: 'max' },
    { key: 'kda', label: 'KDA', title: '(Kills + assists) per death', value: (p) => (p.kills + p.assists) / Math.max(p.deaths, 1), show: (p) => ratio(p.kills + p.assists, p.deaths), best: 'max' },
    { key: 'souls', label: 'Souls', title: 'Net worth at the end', value: (p) => p.souls, show: (p) => fmt(p.souls), best: 'max' },
    { key: 'dmg', label: 'Hero dmg', title: 'Damage to enemy heroes', value: (p) => p.hero_damage, show: (p) => fmt(p.hero_damage), best: 'max' },
    { key: 'dpm', label: 'Dmg/min', title: 'Hero damage per minute', value: (p) => p.hero_damage / minutes, show: (p) => fmt(Math.round(p.hero_damage / minutes)), best: 'max' },
    { key: 'heal', label: 'Healing', title: 'Healing done', value: (p) => p.healing, show: (p) => fmt(p.healing), best: 'max' },
    { key: 'lh', label: 'LH', title: 'Last hits', value: (p) => p.last_hits, show: (p) => String(p.last_hits), best: 'max' },
    { key: 'acc', label: 'Acc', title: 'Shots hit', value: (p) => pct(p.aim.shots_hit, p.aim.shots_hit + p.aim.shots_missed), show: (p) => `${Math.round(pct(p.aim.shots_hit, p.aim.shots_hit + p.aim.shots_missed))}%`, best: 'max' },
    { key: 'impact', label: 'Impact', title: 'Lobby-relative impact score, from -5 to +5; zero is average', value: (p) => p.impact.score, show: (p) => impactValue(p.impact.score), best: 'max' },
  ]

  const bests = $derived(Object.fromEntries(cols.map((c) => {
    const vals = match.players.map(c.value)
    return [c.key, c.best === 'min' ? Math.min(...vals) : Math.max(...vals)]
  })))
  const mvps = $derived(match.players.filter(p => p.impact.score===bests.impact && bests.impact>0))

  const teams = $derived(([match.winning_team, 1 - match.winning_team] as (0 | 1)[]).map((t) => ({
    t, players: match.players.filter((p) => p.team === t).sort((a, b) => b.souls - a.souls),
  })))
</script>

<section class="panel">
  <div class="panel-head">
    <h2>Scoreboard</h2>
    <span class="hint"><strong>Bold</strong> · Match best</span>
  </div>
  <div class="scroll-x data-scroll" role="region" aria-label="Scoreboard statistics">
    <table class="num">
      <thead>
        <tr><th class="who">Player</th>{#each cols as c (c.key)}<th data-key={c.key} title={c.title}>{c.label}</th>{/each}</tr>
      </thead>
      {#each teams as { t, players } (t)}
        <tbody class="team-{t}">
          <tr class="team-row"><th colspan={cols.length + 1}><span class="swatch"></span>{TEAMS[t].name}{t === match.winning_team ? ' · Victory' : ' · Defeat'}</th></tr>
          {#each players as p (p.slot)}
            {@const items = uniqueItemPurchases(p.build)}
            {@const open = expanded===p.slot}
            <tr class:focus={focus === p.slot} class:member={!!p.member} onclick={() => toggle(p.slot)}>
              <td class="who">
                <button class="who-btn" aria-expanded={open} onclick={e => { e.stopPropagation(); toggle(p.slot) }}>
                  <span class:open><Icon name="chevron-right" size={13}/></span>
                  <HeroIcon hero={p.hero} team={t} size={32} />
                  <span class="names">
                    <span class="hero">{p.hero.name}{#if mvps.includes(p)} <b class="mvp">{mvps.length>1 ? 'Co-MVP' : 'MVP'}</b>{/if}</span>
                    <span class="tag">{p.member?.name ?? ''}
                      {#await records then rows}
                        {@const awards = rows?.[p.slot]}
                        {#if awards?.personal.length}<b class="award"> ★ Personal best</b>{:else if awards?.hero.length} · Hero best{/if}
                      {/await}
                    </span>
                  </span>
                  <span class="loadout" aria-hidden="true">
                    {#each items.filter(item=>item.icon && item.sold_t===null).slice(-4) as item,i (i)}
                      <img src={item.icon ?? undefined} alt="" title={item.name} loading="lazy"/>
                    {/each}
                  </span>
                </button>
              </td>
              {#each cols as c (c.key)}
                <td data-key={c.key} class:best={c.value(p) === bests[c.key]}
                  class:positive={c.key === 'impact' && p.impact.score > 0}
                  class:negative={c.key === 'impact' && p.impact.score < 0}
                  title={c.key === 'impact' ? `Combat ${impactValue(p.impact.combat)} · Economy ${impactValue(p.impact.economy)} · Utility ${impactValue(p.impact.utility)} · Survival ${impactValue(p.impact.survival)} · v${match.impact_score_version}` : undefined}>{c.show(p)}</td>
              {/each}
            </tr>
            {#if open}
              <tr class="detail"><td colspan={cols.length+1}>
                <div class="breakdown">
                  <div class="split">
                    {#each ['combat','economy','utility','survival'] as const as key (key)}
                      <span>{key} <strong>{impactValue(p.impact[key])}</strong></span>
                    {/each}
                  </div>
                  <div class="split extra">
                    {#each cols.slice(3,-1) as col (col.key)}
                      <span>{col.label} <strong>{col.show(p)}</strong></span>
                    {/each}
                  </div>
                  {#await records}
                    <small>Checking earlier games…</small>
                  {:then rows}
                    {@const awards = rows?.[p.slot]}
                    {#if !rows}<small>Record history unavailable.</small>{/if}
                    {#if awards?.personal.length}<b class="award">Personal best · {awards.personal.join(' · ')}</b>{/if}
                    {#if awards?.hero.length}<b class="award">{p.hero.name} best · {awards.hero.join(' · ')}</b>{/if}
                    {#if awards?.streak}<b class="award">{awards.streak} consecutive wins</b>{/if}
                  {/await}
                  <span class="label">Item purchases · {items.length}</span>
                  <div class="items">
                    {#each items as item,i (i)}
                      <div>
                        <ItemTip name={item.name} id={item.id}>
                        {#if item.icon}<img src={item.icon} alt="" width="32" height="32" loading="lazy"/>{/if}
                        <span>{item.name}<small>{mmss(item.t)}{item.sold_t ? ` · Sold ${mmss(item.sold_t)}` : ''}</small></span>
                        </ItemTip>
                      </div>
                    {:else}<small>No items recorded.</small>{/each}
                  </div>
                </div>
              </td></tr>
            {/if}
          {/each}
        </tbody>
      {/each}
    </table>
  </div>
</section>

<style>
  .hint { font-size: 0.82rem; color: var(--muted); }
  .hint strong {color:var(--fg)}
  table { width: 100%; border-collapse: separate; border-spacing: 0; font-size: 0.9rem; min-width: 52rem; }
  th, td { padding: 0.45rem 0.55rem; text-align: right; white-space: nowrap; }
  thead th { position: sticky; top: 0; z-index: 3; background: var(--panel); font-size: 0.7rem; letter-spacing: 0.08em; text-transform: uppercase; color: var(--muted); font-weight: 600; }
  .who { position: sticky; left: 0; z-index: 2; min-width: 10.5rem; text-align: left; background: var(--panel); box-shadow: 1px 0 0 var(--line); }
  thead .who { z-index: 4; }
  .team-row th { position: sticky; left: 0; z-index: 2; text-align: left; padding-top: 1rem; background: var(--panel); box-shadow: 0 1px 0 var(--line); font-size: 0.8rem; font-weight: 700; letter-spacing: 0.04em; color: var(--team); text-transform: uppercase; }
  .swatch { display: inline-block; width: 0.6rem; height: 0.6rem; border-radius: 2px; background: var(--team); margin-right: 0.5rem; }
  tbody tr:not(.team-row) { border-top: 1px solid var(--line); cursor: pointer; }
  tbody tr:not(.team-row):hover, tr.focus { background: var(--panel-2); }
  tbody tr:not(.team-row):hover .who, tr.focus .who { background: var(--panel-2); }
  tr.focus .who { box-shadow: inset 3px 0 0 var(--team), 1px 0 0 var(--line); }
  td { color: var(--muted); }
  td.best { color: var(--team); font-weight: 750; background:color-mix(in srgb,var(--team) 7%,transparent) }
  .loadout {display:grid;grid-template-columns:repeat(2,18px);gap:1px;margin-left:auto}
  .loadout img {width:18px;height:18px;border-radius:3px}
  @media(max-width:80rem){.loadout {display:none}}
  td.positive { color: var(--good); }
  td.negative { color: var(--bad); }
  .who-btn { display: flex; width: 100%; align-items: center; gap: 0.45rem; background: none; border: 0; padding: 0; cursor: pointer; text-align: left; }
  .who-btn > span:first-child {display:grid;transition:transform var(--duration-fast)}
  .open {transform:rotate(90deg)}
  .mvp,.award {color:var(--amber)}
  .mvp {font-size:.68rem;letter-spacing:.04em}
  .detail td {white-space:normal;text-align:left;cursor:default;background:var(--panel-2);border-left:3px solid var(--team)}
  .breakdown {display:grid;gap:.85rem;padding:.75rem;animation:reveal .2s var(--ease-out)}
  .split {display:flex;gap:.5rem 1.3rem;flex-wrap:wrap;text-transform:capitalize}
  .split strong {color:var(--fg)}
  .extra {display:none}
  .items {display:grid;grid-template-columns:repeat(auto-fill,minmax(min(100%,9rem),1fr));gap:.6rem}
  .items div {display:flex;align-items:center;gap:.5rem;font-size:.8rem;color:var(--fg)}
  .items small {display:block;color:var(--muted);margin-top:.2rem}
  .items img {border-radius:6px}
  @keyframes reveal {from {opacity:0;transform:translateY(-3px)}}
  .names { display: grid; line-height: 1.2; }
  .hero { color: var(--fg); font-weight: 600; }
  .tag { color: var(--member); font-size: 0.78rem; font-weight: 600; }
  @media (max-width:80rem) {
    table {min-width:0;table-layout:fixed}
    [data-key]:not([data-key=k],[data-key=d],[data-key=a],[data-key=impact],[data-key=souls],[data-key=dmg]) {display:none}
    .extra {display:flex}
    .who {width:30%;min-width:0;white-space:normal;overflow-wrap:anywhere}
    [data-key=k],[data-key=d],[data-key=a] {width:7%}
  }
  @media (max-width:60rem) {
    .data-scroll {max-height:none;overflow:visible}
    thead th {top:0}
    [data-key=souls],[data-key=dmg] {display:none}
    .who {width:48%}
    [data-key=k],[data-key=d],[data-key=a] {width:10%}
    th,td {padding:.6rem .22rem}
    .who-btn {gap:.24rem}
    .hero,.tag {font-size:.77rem}
    .team-row th {white-space:normal}
    .breakdown {padding:.5rem}
  }
  @media(max-width:52rem){thead th {top:3.35rem}}
  @media(max-width:32rem) {
    section {padding:.75rem}
    .who-btn > span:first-child {display:none}
    .mvp {display:block}
    thead th {letter-spacing:0;font-size:.65rem}
    .items {grid-template-columns:repeat(2,minmax(0,1fr))}
    .items div {font-size:.74rem;overflow-wrap:anywhere}
  }
</style>

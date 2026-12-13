<script lang="ts">
  import HeroIcon from './HeroIcon.svelte'
  import type { MatchDetail,Player } from '../lib/types'
  import { TEAMS,fmt } from '../lib/format'
  let {match}:{match:MatchDetail}=$props()
  let team=$state<0|1>(0)
  let kills=$state(false)
  let pair=$state<[Player,Player]>()
  const attackers=$derived(match.players.filter(p=>p.team===team))
  const targets=$derived(match.players.filter(p=>p.team!==team))
  function value(a:Player,b:Player){
    return kills?match.deaths.filter(d=>d.killer===a.slot && d.victim===b.slot).length:
      a.damage_by_source.reduce((sum,s)=>sum+(s.by_target[b.slot]??0),0)
  }
  const peak=$derived(Math.max(1,...attackers.flatMap(a=>targets.map(b=>value(a,b)))))
</script>
<section class="panel team-{team}">
  <div class="panel-head"><h2>Head to head</h2>
    <select aria-label="Attacking team" bind:value={team} onchange={()=>pair=undefined}>
      {#each [0,1] as const as t (t)}<option value={t}>{TEAMS[t].short} attacks</option>{/each}
    </select>
    <select aria-label="Combat metric" bind:value={kills}><option value={false}>Damage</option><option value={true}>Kills</option></select>
  </div>
  <div class="scroll-x">
    <table>
      <thead><tr><th>From ↓</th>{#each targets as b (b.slot)}<th><HeroIcon hero={b.hero} size={28}/></th>{/each}</tr></thead>
      <tbody>
        {#each attackers as a (a.slot)}
          <tr><th><HeroIcon hero={a.hero} size={28}/></th>
            {#each targets as b (b.slot)}
              {@const n=value(a,b)}
              <td><button style:background={`color-mix(in srgb,var(--team) ${n/peak*48}%,var(--panel-2))`}
                aria-label="{a.hero.name} to {b.hero.name}: {fmt(n)}" onfocus={()=>pair=[a,b]} onclick={()=>pair=[a,b]} onpointerenter={()=>pair=[a,b]}>{fmt(n)}</button></td>
            {/each}
          </tr>
        {/each}
      </tbody>
    </table>
  </div>
  <p aria-live="polite">{#if pair}{pair[0].hero.name} → {pair[1].hero.name} · {fmt(value(...pair))} {kills?'kills':'damage'}{:else}Select a matchup{/if}</p>
</section>
<style>
  table {width:100%;text-align:center;font-size:.85rem}
  th {color:var(--muted);min-width:3rem}
  tbody th {position:sticky;left:0;background:var(--panel)}
  button {width:100%;padding:.6rem .35rem;border:0;font-variant-numeric:tabular-nums}
  button:is(:hover,:focus) {outline:1px solid var(--team)}
  p {margin-top:.6rem;color:var(--team)}
</style>

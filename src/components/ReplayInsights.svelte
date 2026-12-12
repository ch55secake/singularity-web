<script lang="ts">
  import PlayerPicker from './PlayerPicker.svelte'
  import { mmss, fmt, TEAMS } from '../lib/format'
  import { nearby, campClears } from '../lib/replay'
  import type { MatchDetail } from '../lib/types'
  let { match, focus=$bindable(), jump }: { match: MatchDetail; focus:number|null; jump:(t:number)=>void } = $props()
  const player=$derived(match.players.find(p=>p.slot===focus))
  const deaths=$derived(match.deaths.filter(d=>d.victim===focus))
  const radius=$derived(match.map.radius)
  const clears=$derived(campClears(match))
  const objectives=$derived(match.objectives.map(o => ({ ...o, close:nearby(match.paths.players[String(focus)],match.paths.interval_s,o) })))
  const value=(n?:number|null) => n==null ? '—' : fmt(n)
  const pos=(v:number) => 50 + 50*v/radius
</script>
<div class="insights">
  <section class="panel">
    <div class="panel-head"><h2>Replay · {player?.hero.name}</h2><PlayerPicker players={match.players} bind:focus/></div>
    {#if player}
      <div class="metrics">
        <div><span class="label">Jungle souls</span><strong>{value(player.timeline.jungle)}</strong></div>
        <div><span class="label">Neutral kills</span><strong>{value(player.timeline.neutrals)}</strong></div>
        <div><span class="label">Lost on death</span><strong>{value(player.timeline.death_loss)}</strong></div>
        <div><span class="label">Near objectives</span><strong>{objectives.filter(o=>o.close).length} / {objectives.filter(o=>o.close!==null).length}</strong></div>
      </div>
    {/if}
  </section>
  <div class="columns">
    <section class="panel">
      <div class="panel-head"><h2>Death heatmap</h2><small>{deaths.length} events</small></div>
      {#if deaths.length}
        <div class="map">
          {#if radius>0}
            <svg viewBox="0 0 100 100" role="img" aria-label="Death locations for {player?.hero.name}">
              <defs><radialGradient id="hot"><stop stop-color="#ffba67"/><stop offset=".4" stop-color="#ff5050" stop-opacity=".64"/><stop offset="1" stop-color="#ff3050" stop-opacity="0"/></radialGradient></defs>
              <image href={match.map.image} width="100" height="100"/>
              {#each deaths as d,i (i)}
                <circle cx={pos(d.victim_pos[0])} cy={pos(-d.victim_pos[1])} r="7" fill="url(#hot)"/>
              {/each}
            </svg>
          {/if}
          <div class="events deaths">
            {#each deaths as d,i (i)}
              <button onclick={() => jump(d.t)}>{mmss(d.t)} · {match.players.find(p=>p.slot===d.killer)?.hero.name ?? 'World'} →</button>
            {/each}
          </div>
        </div>
      {:else}<p>No deaths recorded for this player.</p>{/if}
    </section>
    <section class="panel">
      <div class="panel-head"><h2>Objectives</h2><small>Select a time to replay</small></div>
      <p>Near = alive within 1,500 units in the preceding 10s. This measures proximity, not capture credit.</p>
      <div class="events objectives">
        {#each objectives as o,i (i)}
          <button class="line" onclick={() => jump(o.t)}>
            {mmss(o.t)} · {TEAMS[o.team].short} · {o.kind.replaceAll('_',' ')}
            <b class:up={o.close}>{o.close===null ? 'Unknown' : o.close ? 'Near' : 'Away'}</b>
          </button>
        {:else}<p>No objectives recorded.</p>{/each}
      </div>
    </section>
  </div>
  <section class="panel">
    <div class="panel-head"><h2>Camp clear timeline</h2><small>{clears.length} estimated clears · All players</small></div>
    <p>Time when the last observed neutral disappeared, and elapsed time since spawn. The replay doesn’t identify who cleared it.</p>
    <div class="events camps">
      {#each clears as c,i (i)}
        <button onclick={() => jump(c.time)}>{mmss(c.time)} · Camp {c.camp}<small>{mmss(c.seconds)} to empty</small></button>
      {:else}<p>No complete camp transitions. Check the Map tab for replay availability.</p>{/each}
    </div>
  </section>
</div>
<style>
  .metrics {display:grid;gap:.8rem;grid-template-columns:repeat(auto-fit,minmax(min(100%,8rem),1fr))}
  .metrics strong {display:block;font-size:1.6rem;margin-top:.3rem}
  .map {display:flex;align-items:center;flex-wrap:wrap;gap:1rem}
  svg {flex:1.5 1 12rem;max-width:100%;background:var(--panel-2);border-radius:.6rem}
  image {filter:brightness(2)}
  .events {display:grid;grid-template-columns:minmax(0,1fr);gap:.5rem;align-content:start;overflow-y:auto;max-height:15rem}
  .deaths {flex:1 1 9rem}
  .objectives,.camps {margin-top:.9rem}
  .objectives button {text-align:left;padding:.65rem}
  .camps {grid-template-columns:repeat(auto-fill,minmax(min(100%,10rem),1fr));max-height:13rem}
  .camps small {display:block}
</style>

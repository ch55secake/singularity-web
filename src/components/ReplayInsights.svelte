<script lang="ts">
  import PlayerPicker from './PlayerPicker.svelte'
  import HeroIcon from './HeroIcon.svelte'
  import Icon from './Icon.svelte'
  import { mmss, fmt, TEAMS } from '../lib/format'
  import { nearby, campClears } from '../lib/replay'
  import type { MatchDetail } from '../lib/types'
  let { match, focus=$bindable(), jump }: { match: MatchDetail; focus:number|null; jump:(t:number)=>void } = $props()
  const player=$derived(match.players.find(p=>p.slot===focus))
  const deaths=$derived(match.deaths.filter(d=>d.victim===focus))
  const radius=$derived(match.map.radius)
  const clears=$derived(campClears(match))
  const buckets=$derived(Array.from({length:Math.floor(match.duration_s/300)+1},(_,i)=>
    clears.filter(c=>Math.floor(c.time/300)===i)))
  const peak=$derived(Math.max(1,...buckets.map(b=>b.length)))
  let bucket=$state<number|null>(null)
  let nearOnly=$state(false)
  const objectives=$derived(match.objectives.map(o => ({ ...o, close:nearby(match.paths.players[String(focus)],match.paths.interval_s,o) })))
  const near=$derived(objectives.filter(o=>o.close))
  const known=$derived(objectives.filter(o=>o.close!==null).length)
  const value=(n?:number|null) => n==null ? '—' : fmt(n)
  const pos=(v:number) => 50 + 50*v/radius
</script>
<div class="insights">
  <section class="panel">
    <div class="panel-head"><h2>Replay · {player?.hero.name}</h2><PlayerPicker players={match.players} bind:focus/></div>
    {#if player}
      <div class="metrics totals">
        <div><strong>{value(player.timeline.jungle)}</strong>Jungle souls</div>
        <div><strong>{value(player.timeline.neutrals)}</strong>Neutral kills</div>
        <div><strong>{value(player.timeline.death_loss)}</strong>Lost on death</div>
        <div><strong>{known ? `${near.length} / ${known}` : '—'}</strong>Near objectives</div>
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
              {@const killer = match.players.find(p=>p.slot===d.killer)}
              <button onclick={() => jump(d.t)}>
                <time>{mmss(d.t)}</time>
                {#if killer}<HeroIcon hero={killer.hero} size={24}/>{/if}
                <span>{killer?.hero.name ?? 'World'}</span>
                <Icon name="play" size={14}/>
              </button>
            {/each}
          </div>
        </div>
      {:else}<p>No deaths recorded for this player.</p>{/if}
    </section>
    <section class="panel">
      <div class="panel-head">
        <h2>Objectives</h2>
        <label><input type="checkbox" bind:checked={nearOnly}/> Nearby only ({near.length})</label>
      </div>
      <div class="events objectives">
        {#each nearOnly ? near : objectives as o,i (i)}
          <button class="team-{o.team}" onclick={() => jump(o.t)}>
            <time>{mmss(o.t)}</time>
            <span class="objective">{o.kind.replaceAll('_',' ')}<small>{TEAMS[o.team].short}</small></span>
            <b class:up={o.close}>{o.close===null ? 'Unknown' : o.close ? 'Near' : 'Away'}</b>
            <Icon name="play" size={14}/>
          </button>
        {:else}<p>{nearOnly ? 'No nearby objectives recorded.' : 'No objectives recorded.'}</p>{/each}
      </div>
      <details class="notes">
        <summary>What counts as near?</summary>
        <p>Alive within 1,500 units during the previous 10 seconds. Proximity doesn’t mean capture credit. Team names show the structure owner or the team that took Mid Boss.</p>
      </details>
    </section>
  </div>
  <section class="panel">
    <div class="panel-head"><h2>Camp clears</h2><small>{clears.length} estimated · All players</small></div>
    {#if clears.length}
      <div class="buckets scroll-x" role="group" aria-label="Estimated camp clears per five minutes">
        {#each buckets as events,i (i)}
          <button disabled={!events.length} aria-label="{i*5} to {(i+1)*5} minutes: {events.length} clears"
            aria-pressed={bucket===i} onclick={() => bucket=bucket===i ? null : i}>
            <b>{events.length}</b>
            <i style:height={`${events.length/peak*3.5}rem`}></i>
            <small>{i*5}m</small>
          </button>
        {/each}
      </div>
      <button class="show" aria-expanded={bucket!==null} onclick={()=>bucket=bucket===null ? -1 : null}>
        {bucket===null ? 'Show clear times' : 'Hide clear times'}
      </button>
      {#if bucket!==null}
        {#if bucket>=0}<button class="show" onclick={()=>bucket=-1}>All times</button>{/if}
        {#key bucket}
          <div class="events camps">
            {#each bucket===-1 ? clears : buckets[bucket] as c,i (i)}
              <button onclick={() => jump(c.time)}>
                <time>{mmss(c.time)}</time>
                <span>Camp {c.camp}<small>{mmss(c.seconds)} to empty</small></span>
                <Icon name="play" size={14}/>
              </button>
            {/each}
          </div>
        {/key}
        <p>Times are estimated from the last neutral disappearing. The replay doesn’t identify who cleared the camp.</p>
      {/if}
    {:else}<p>No complete camp transitions. Check the Map tab for replay availability.</p>{/if}
  </section>
</div>
<style>
  label {color:var(--muted);cursor:pointer}
  input {accent-color:var(--member)}
  .map {display:flex;align-items:center;flex-wrap:wrap;gap:1rem}
  svg {flex:1.5 1 12rem;max-width:100%;background:var(--panel-2);border-radius:.6rem}
  image {filter:brightness(2)}
  .events {display:grid;grid-template-columns:minmax(0,1fr);gap:.5rem;align-content:start;overflow-y:auto;max-height:15rem}
  .deaths {flex:1 1 12rem}
  .events button {display:flex;align-items:center;text-align:left;gap:.65rem;padding:.6rem;background:none}
  .events button:hover {background:var(--panel-2)}
  .events button > span {flex:1;overflow-wrap:anywhere}
  .events :global(svg) {flex:none;color:var(--muted)}
  .events small {display:block;font-size:.78rem}
  .events time {min-width:2.8rem;color:var(--muted)}
  .objectives button {border-left:3px solid var(--team)}
  .objective {text-transform:capitalize}
  .objective small {color:var(--team)}
  .notes {margin-top:.5rem}
  .buckets {display:flex;gap:.4rem}
  .buckets button {flex:1;min-width:2.8rem;height:7.6rem;display:flex;flex-direction:column;justify-content:end;align-items:center;gap:.3rem;background:none;border-color:transparent;padding:.5rem .25rem}
  .buckets button[aria-pressed=true] {background:var(--panel-2);border-color:var(--member)}
  .buckets button:disabled {opacity:.65;cursor:default}
  .buckets i {width:min(80%,4rem);background:var(--member);border-radius:4px 4px 0 0}
  .panel .show {border-color:transparent;background:none;color:var(--member);margin-top:.5rem;padding-inline:.4rem}
  .camps {grid-template-columns:repeat(auto-fill,minmax(min(100%,13rem),1fr));max-height:14rem;margin-block:.75rem}
</style>

<script lang="ts">
  import { metrics } from '../lib/performance'
  import type { Game } from '../lib/types'
  let { first, second, a, b }: { first:string; second:string; a:Game[]; b:Game[] } = $props()
  const labels = ['Win rate %','KDA','Damage/min','Souls/min','Accuracy %','Impact']
  const values = $derived([metrics(a), metrics(b)])
  let metric=$state(0)
  let offset=$state(0)
  const periods=$derived(Array.from({length:Math.min(6,Math.ceil(Math.max(a.length,b.length)/5))},(_,i)=>
    [a,b].map(games=>metrics(games.slice(i*5,i*5+5))[metric])).reverse())
  const scale=$derived(Math.max(.01,...periods.flat().map(n=>Math.abs(n??0))))
  const selected=$derived(periods[Math.max(0,periods.length-1-offset)])
  const display=(v:number|null)=>v===null?'—':v.toFixed(2)
  const point = (i: number, r: number) => {
    const angle = i*Math.PI/3
    return `${180 + r*Math.sin(angle)},${150 - r*Math.cos(angle)}`
  }
  function polygon(side: number) {
    return values[side].map((value,i) => {
      const scale = i===5 ? ((value ?? -5) + 5)/10 : (value ?? 0)/Math.max(.01,values[0][i] ?? 0,values[1][i] ?? 0)
      return point(i,104*scale)
    }).join(' ')
  }
</script>
{#if a.length && b.length}
  <div class="columns">
    <section class="panel">
      <div class="panel-head"><h2>Performance</h2><span class="a">{first}</span><span class="b">{second}</span></div>
      <svg viewBox="0 0 360 300" role="img" aria-label="Relative performance. Values listed in the comparison table.">
        {#each [26,52,78,104] as r (r)}
          <polygon points={labels.map((_,i)=>point(i,r)).join(' ')} fill="none" stroke="var(--line)"/>
        {/each}
        {#each labels as label, i (label)}
          <text x={180+136*Math.sin(i*Math.PI/3)} y={154-130*Math.cos(i*Math.PI/3)} text-anchor="middle" fill="var(--fg)" font-size="14">{label}</text>
        {/each}
        {#each values as row, i (i)}
          <polygon class:a={!i} class:b={i===1} points={polygon(i)} stroke="currentColor" stroke-width="2" fill="currentColor" fill-opacity=".18"><title>{row.join(' · ')}</title></polygon>
        {/each}
      </svg>
    </section>
    <section class="panel">
      <div class="panel-head"><h2>Side by side</h2></div>
      <table>
        <thead><tr><th>Metric</th><th class="a">{first}</th><th class="b">{second}</th><th>Δ</th></tr></thead>
        <tbody>
          <tr><th>Games</th><td>{a.length}</td><td>{b.length}</td><td>{a.length-b.length}</td></tr>
          {#each labels as label, i (label)}
            {@const x=values[0][i]}
            {@const y=values[1][i]}
            {@const n=i===1 || i===5 ? 2 : 1}
            <tr><th><button class="metric" aria-pressed={metric===i} onclick={()=>metric=i}>{label}</button></th><td class:a={x!==null && y!==null && x>y}>{x?.toFixed(n) ?? '—'}</td><td class:b={x!==null && y!==null && x<y}>{y?.toFixed(n) ?? '—'}</td>
              <td class:a={x!==null && y!==null && x>y} class:b={x!==null && y!==null && x<y}>{x===null || y===null ? '—' : `${x>y?'+':''}${(x-y).toFixed(n)}`}</td></tr>
          {/each}
        </tbody>
      </table>
    </section>
  </div>
  <section class="panel">
    <div class="panel-head"><h2>Recent trends</h2>
      <select aria-label="Trend metric" bind:value={metric}>{#each labels as label,i (label)}<option value={i}>{label}</option>{/each}</select>
    </div>
    <div class="periods" class:signed={metric===5}>
      {#each periods as pair,i (i)}
        {@const index=periods.length-1-i}
        <button aria-pressed={index===Math.min(offset,periods.length-1)}
          aria-label="Games {index*5+1}–{Math.min(index*5+5,Math.max(a.length,b.length))} from latest: {first} {display(pair[0])}, {second} {display(pair[1])}"
          onpointerenter={e=>{if(e.pointerType==='mouse') offset=index}} onclick={()=>offset=index} onfocus={()=>offset=index}>
          {#each pair as v,j (j)}
            {#if v!==null}<i class:a={!j} class:b={j===1} class:negative={v<0} style:height={`${Math.abs(v)/scale*(metric===5?48:96)}%`}></i>{/if}
          {/each}
        </button>
      {/each}
    </div>
    <div class="readout" aria-live="polite"><small>Oldest → latest · Up to 5 games per bar</small>
      <b class="a">{first} {display(selected[0])}</b><b class="b">{second} {display(selected[1])}</b>
    </div>
  </section>
  <details class="notes">
    <summary>Reading the comparison</summary>
    <p>Δ is {first} minus {second}. The higher value reaches the outer ring, except impact which runs from −5 to +5. Missing values sit at the centre.</p>
    <p>Hero filters apply before the game limit. Damage and souls per minute use total recorded playtime.</p>
  </details>
{:else}
  <p class="panel">Both friends need matching games. Try another hero or clear the filter.</p>
{/if}
<style>
  .a {color:var(--amber)}
  .b {color:var(--sapphire)}
  svg {width:100%;max-height:20rem}
  table {border-collapse:collapse;width:100%;text-align:right;font-size:clamp(.77rem,2vw,.94rem);overflow-wrap:anywhere}
  td {white-space:nowrap}
  @media(max-width:24rem) { .panel {padding:.8rem} }
  th:first-child {text-align:left;width:32%}
  th,td {padding:.68rem .12rem;border-bottom:1px solid var(--line)}
  td.a,td.b {font-weight:650}
  th .metric {color:inherit;background:none;padding:0;border:none;font-size:inherit;text-align:left}
  th .metric[aria-pressed=true] {color:var(--member)}
  .periods {display:flex;height:7rem;gap:.3rem}
  .periods button {flex:1;position:relative;border:0;padding:0;background:none;min-width:0}
  .periods button[aria-pressed=true] {background:var(--panel-2)}
  .periods i {position:absolute;bottom:0;width:min(30%,2rem);background:currentColor;border-radius:4px;min-height:2px;transition:height .2s}
  .periods .a {right:52%}
  .periods .b {left:52%}
  .signed button {background-image:linear-gradient(transparent 49%,var(--line) 49% 51%,transparent 51%)}
  .signed i {bottom:50%}
  .signed i.negative {bottom:auto;top:50%}
  .readout {display:flex;justify-content:space-between;gap:.5rem;flex-wrap:wrap;margin-top:.8rem}
</style>

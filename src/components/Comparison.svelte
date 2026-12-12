<script lang="ts">
  import { metrics } from '../lib/performance'
  import type { Game } from '../lib/types'
  let { first, second, a, b }: { first:string; second:string; a:Game[]; b:Game[] } = $props()
  const labels = ['Win rate %','KDA','Damage/min','Souls/min','Accuracy %','Impact']
  const values = $derived([metrics(a), metrics(b)])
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
            <tr><th>{label}</th><td class:a={x!==null && y!==null && x>y}>{x?.toFixed(n) ?? '—'}</td><td class:b={x!==null && y!==null && x<y}>{y?.toFixed(n) ?? '—'}</td>
              <td class:a={x!==null && y!==null && x>y} class:b={x!==null && y!==null && x<y}>{x===null || y===null ? '—' : `${x>y?'+':''}${(x-y).toFixed(n)}`}</td></tr>
          {/each}
        </tbody>
      </table>
    </section>
  </div>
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
</style>

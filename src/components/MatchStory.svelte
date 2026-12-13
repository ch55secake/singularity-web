<script lang="ts">
  import { economies } from '../lib/replay'
  import { fmt, mmss, TEAMS } from '../lib/format'
  import type { MatchDetail } from '../lib/types'
  let {match,jump}:{match:MatchDetail;jump:(time:number)=>void}=$props()
  const moments=$derived.by(()=>{
    const points=economies(match)
    const story:{t:number;title:string;detail:string}[]=[]
    const swings=points.slice(1).map(({t,souls},i)=>{
      const prev=points[i]
      return {t:prev.t,end:t,delta:souls[0]-souls[1]-prev.souls[0]+prev.souls[1]}
    })
    const swing=swings.sort((a,b)=>Math.abs(b.delta)-Math.abs(a.delta))[0]
    if(swing?.delta) story.push({t:swing.t,title:'Biggest economy swing',detail:`${TEAMS[swing.delta>0?0:1].short} +${fmt(Math.abs(swing.delta))} relative souls by ${mmss(swing.end)}`})
    const kills=match.deaths.filter(d=>match.players.some(p=>p.slot===d.killer && p.slot!==d.victim)).sort((a,b)=>a.t-b.t)
    const first=kills[0]
    if(first) story.push({t:first.t,title:'First kill',detail:`${match.players.find(p=>p.slot===first.killer)?.hero.name} → ${match.players.find(p=>p.slot===first.victim)?.hero.name??'Unknown'}`})
    const burst=kills.map(({t})=>({t,count:kills.filter(k=>k.t>=t && k.t<t+30).length})).sort((a,b)=>b.count-a.count)[0]
    if(burst?.count>=3) story.push({t:burst.t,title:'Busiest 30 seconds',detail:`${burst.count} kills across the map`})
    return story.sort((a,b)=>a.t-b.t)
  })
</script>
{#if moments.length}
  <section class="panel">
    <h2>Match story</h2>
    <div>
      {#each moments as m (m.title)}
        <button onclick={()=>jump(m.t)}><b>▶ {mmss(m.t)}</b><strong>{m.title}</strong>{m.detail}</button>
      {/each}
    </div>
  </section>
{/if}
<style>
  div {display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,13rem),1fr));gap:.8rem;margin-top:.8rem}
  button {display:grid;gap:.3rem;background:none;text-align:left;align-content:start;color:var(--muted);border:0;border-left:2px solid var(--member);border-radius:0;font-size:.85rem}
  b {color:var(--member)}
  strong {color:var(--fg);font-size:1rem}
</style>

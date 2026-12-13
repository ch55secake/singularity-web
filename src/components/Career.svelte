<script lang="ts">
  import type { Game } from '../lib/types'
  import { won,wins } from '../lib/performance'
  let {games}:{games:Game[]}=$props()
  const days=Array.from({length:84},(_,i)=>{
    const date=new Date()
    date.setDate(date.getDate()-83+i)
    return date
  })
  let selected=$state(83)
  const calendar=$derived.by(()=>{
    const counts=new Map<string,Game[]>()
    for(const game of games){
      const key=new Date(game.start*1000).toDateString()
      const list=counts.get(key)??[]
      list.push(game)
      counts.set(key,list)
    }
    return days.map(d=>counts.get(d.toDateString())??[])
  })
  const streak=$derived.by(()=>{
    let best=0,run=0
    for(const game of games){
      run=won(game)?run+1:0
      best=Math.max(best,run)
    }
    return best
  })
  const awards=$derived([
    ['Career wins',wins(games)],['Best win streak',streak],['Heroes played',new Set(games.map(g=>g.hero)).size],
    ['Deathless wins',games.filter(g=>won(g)&&!g.deaths).length]
  ])
  const label=(i:number)=>`${days[i].toLocaleDateString(undefined,{month:'short',day:'numeric'})} · ${calendar[i].length} games · ${wins(calendar[i])} wins`
</script>
<section class="panel">
  <div class="panel-head"><h2>Career</h2><small>{games.length} games</small></div>
  <div class="columns">
    <div class="awards">
      {#each awards as [name,count] (name)}
        <div><strong>{count}</strong>{name}</div>
      {/each}
    </div>
    <div>
      <small>Last 12 weeks · {label(selected)}</small>
      <div class="calendar">
        {#each calendar as rows,i (i)}
          <button aria-label={label(i)} title={label(i)} aria-pressed={selected===i} tabindex={selected===i?0:-1}
            onkeydown={e=>{
              const step=({ArrowDown:1,ArrowUp:-1,ArrowRight:7,ArrowLeft:-7} as Record<string,number>)[e.key]
              if(!step) return
              e.preventDefault()
              const next=e.currentTarget.parentElement?.children[i+step]
              if(next instanceof HTMLButtonElement) next.focus()
            }}
            style:background={`color-mix(in srgb,var(--member) ${Math.min(100,rows.length*20)}%,var(--panel-2))`}
            onclick={()=>selected=i} onfocus={()=>selected=i} onpointerenter={e=>{if(e.pointerType==='mouse') selected=i}}></button>
        {/each}
      </div>
    </div>
  </div>
</section>
<style>
  .awards {display:grid;grid-template-columns:1fr 1fr;gap:.65rem;color:var(--muted);font-size:.88rem}
  .awards div {padding:.8rem;background:linear-gradient(135deg,#ffb46b12,transparent);border-radius:.6rem}
  strong {display:block;font-size:1.65rem;color:var(--amber)}
  .calendar {display:grid;grid-template-rows:repeat(7,1fr);grid-auto-flow:column;gap:3px;margin-top:.6rem}
  button {border:0;padding:0;height:1.35rem;border-radius:4px}
  button[aria-pressed=true] {outline:1px solid var(--fg)}
</style>

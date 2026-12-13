<script module lang="ts">
  type Attribute = {properties?:string[];important_properties?:string[];elevated_properties?:string[];loc_string?:string}
  type Upgrade = {
    class_name:string;component_items?:string[]
    name:string; id:number; cost:number; item_tier:number; description?:{desc?:string}
    properties?:Record<string,{value:string|number|null;label?:string;postfix?:string}>
    tooltip_sections?:{section_attributes?:Attribute[]}[]
  }
  let catalogue:Promise<Upgrade[]>|undefined
  async function lookup(name:string,id?:number) {
    catalogue ??= fetch('https://api.deadlock-api.com/v1/assets/items/by-type/upgrade',{signal:AbortSignal.timeout(8000)})
      .then(r=>{if(!r.ok) throw Error();return r.json()})
      .catch(()=>{catalogue=undefined;return []})
    const rows=await catalogue!
    const item=rows.find(row=>row.id===id) ?? rows.find(row=>row.name===name)
    if(!item) return
    return {...item,
      from:rows.filter(row=>item.component_items?.includes(row.class_name)).map(r=>r.name),
      into:rows.filter(row=>row.component_items?.includes(item.class_name)).map(r=>r.name)}
  }
  function describe(item:Upgrade) {
    const attrs=item.tooltip_sections?.flatMap(s=>s.section_attributes??[])??[]
    const text=item.description?.desc || attrs.find(a=>a.loc_string)?.loc_string || ''
    const stats=new Set<string>()
    for(const a of attrs) {
      for(const key of [...a.elevated_properties??[],...a.important_properties??[],...a.properties??[]]) {
        const p=item.properties?.[key]
        if(!p?.label || p.value==null || !Number.isFinite(parseFloat(String(p.value)))) continue
        const unit=p.postfix?.trim()??''
        stats.add(`${p.label} ${p.value}${String(p.value).endsWith(unit)?'':unit}`)
      }
    }
    return {text:text.replace(/<[^>]*>/g,'').replaceAll('&amp;','&'),stats:[...stats]}
  }
</script>

<script lang="ts">
  import { tick, type Snippet } from 'svelte'
  let {name,id,children,context}: {name:string;id?:number;children:Snippet;context?:string}=$props()
  let button:HTMLButtonElement
  let tip:HTMLSpanElement
  let info=$state<ReturnType<typeof lookup>>()
  const uid=$props.id()
  async function open() {
    if(tip.matches(':popover-open')) return
    const rect=button.getBoundingClientRect()
    tip.style.left=`${Math.max(8,Math.min(rect.left,innerWidth-320))}px`
    const above=rect.top>innerHeight/2
    tip.style.top=above?'auto':`${rect.bottom+6}px`
    tip.style.bottom=above?`${innerHeight-rect.top+6}px`:'auto'
    info=lookup(name,id)
    await tick()
    if(tip?.isConnected) tip.showPopover()
  }
</script>

<button type="button" class="item-tip" bind:this={button} aria-describedby={uid}
  onpointerenter={e=>{if(e.pointerType==='mouse') void open()}}
  onpointerleave={e=>{if(e.pointerType==='mouse') tip.hidePopover()}}
  onfocus={()=>{if(button.matches(':focus-visible')) void open()}}
  onblur={()=>tip.hidePopover()} onclick={open}>
  {@render children()}
</button>
<span class="tip" id={uid} role="tooltip" popover="auto" bind:this={tip}>
  <strong>{name}</strong>
  {#if context}<span>{context}</span>{/if}
  {#if info}
    {#await info}Loading stats…
    {:then item}
      {#if item}
        {@const data=describe(item)}
        <span>Current shop · Tier {item.item_tier} · {item.cost} souls</span>
        {#if item.from.length}<span>Requires · {item.from.join(' + ')}</span>{/if}
        {#if item.into.length}<span>Upgrades to · {item.into.join(' / ')}</span>{/if}
        {data.text}
        <span class="stats">{#each data.stats as stat (stat)}<b>{stat}</b>{/each}</span>
      {:else}Current shop stats unavailable.{/if}
    {:catch}Current shop stats unavailable.{/await}
  {/if}
</span>

<style>
  button.item-tip {display:flex;align-items:center;justify-content:inherit;flex-direction:inherit;text-align:inherit;gap:inherit;width:100%;font:inherit;color:inherit;padding:0;background:none;border:0;cursor:help}
  button.item-tip:hover {color:var(--member)}
  .tip {position:fixed;inset:auto;margin:0;width:min(19rem,calc(100vw - 16px));max-height:40dvh;overflow:auto;background:#171a22;border:1px solid #444653;color:var(--fg);padding:1rem;box-shadow:0 8px 30px #0009;border-radius:.8rem;text-align:left;font:.87rem/1.45 var(--body);white-space:normal}
  .tip:popover-open {display:grid;gap:.5rem}
  .tip strong {font-size:1rem}
  .tip span {color:var(--muted)}
  .stats {display:flex;flex-wrap:wrap;gap:.4rem}
  .stats b {color:var(--member);background:var(--panel-2);border-radius:4px;padding:.2rem .4rem;font-size:.79rem}
</style>

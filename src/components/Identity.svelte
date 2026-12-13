<script lang="ts">
  let { name }: { name:string } = $props()
  const hue = $derived([...name.toLowerCase()].reduce((n,c)=>(n*31+c.charCodeAt(0))%360,0))
</script>

<span style:--tint={`hsl(${hue} 76% 76%)`}>
  <b aria-hidden="true">{name.slice(0,1).toUpperCase()}</b>{name}
</span>

<style>
  span {display:inline-flex;align-items:center;gap:.42em;color:var(--tint);overflow-wrap:anywhere}
  b {display:grid;place-items:center;flex:none;background:color-mix(in srgb,var(--tint) 14%,#101216);border:1px solid color-mix(in srgb,var(--tint) 45%,transparent);border-radius:50%;font-size:clamp(.85rem,.7em,1.4rem);width:2em;height:2em;letter-spacing:0}
</style>

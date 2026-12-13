<script lang="ts">
  let { name }: { name:string } = $props()
  const tones=['#d4ad72','#9bb7c8','#b1c59e','#d89f86','#d5cbb3']
  const tone=$derived([...name.toLowerCase()].reduce((n,c)=>(n*31+c.charCodeAt(0))%tones.length,0))
</script>

<span style:--tint={tones[tone]}>
  <b aria-hidden="true">{name.slice(0,1).toUpperCase()}</b>{name}
</span>

<style>
  span {display:inline-flex;align-items:center;gap:.42em;color:var(--fg);overflow-wrap:anywhere}
  b {display:grid;place-items:center;flex:none;color:var(--tint);background:color-mix(in srgb,var(--tint) 13%,var(--bg));border-radius:50%;font-size:clamp(.85rem,.7em,1.4rem);width:2em;height:2em;letter-spacing:0}
</style>

<script lang="ts">
  let { rate }: { rate: number | null } = $props()
</script>

<div class="ring num">
  <svg viewBox="0 0 100 100" aria-hidden="true">
    <circle cx="50" cy="50" r="44" stroke="var(--line)"/>
    {#if rate !== null}
      <circle cx="50" cy="50" r="44" stroke="var(--good)" pathLength="100"
        stroke-dasharray="{rate * 100} 100" transform="rotate(-90 50 50)"/>
    {/if}
  </svg>
  <strong>{rate === null ? '—' : `${Math.round(rate * 100)}%`}</strong>
  <span>Win rate</span>
</div>

<style>
  .ring { display:grid; place-items:center; align-content:center; width:var(--ring-size,7.5rem); aspect-ratio:1; position:relative; flex:none }
  svg { position:absolute; inset:0; width:100%; fill:none; stroke-width:7 }
  strong { font-size:calc(var(--ring-size,7.5rem) * .235); line-height:1.15; letter-spacing:-.04em }
  span { color:var(--muted); font-size:.76rem }
</style>

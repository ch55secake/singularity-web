<script lang="ts">
  let { src }: { src?: string | null } = $props()
  let failed = $state<string>()
</script>

{#if src && src !== failed}
  <img src={src} alt="" loading="lazy" onerror={() => failed = src ?? undefined} />
{/if}

<style>
  img {
    position:absolute; z-index:-1; inset:0 0 0 auto; width:var(--art-width,53%); height:100%;
    object-fit:cover; object-position:center 24%; pointer-events:none;
    mask-image:linear-gradient(90deg,transparent,#000 80%); opacity:.82;
  }
</style>

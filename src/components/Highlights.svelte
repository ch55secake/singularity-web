<script lang="ts">
  import { economies } from '../lib/replay'
  import { fmt, mmss, TEAMS } from '../lib/format'
  import type { MatchDetail, Player } from '../lib/types'
  import HeroArt from './HeroArt.svelte'
  import Icon from './Icon.svelte'

  let { match, jump, focus=$bindable() }: { match: MatchDetail; jump:(t:number)=>void; focus:number|null } = $props()
  const cards = $derived.by(()=>{
    const results: {title:string; value:string; players:Player[]}[]=[]
    function award(title:string, score:(p:Player)=>number, unit:string) {
      const best=Math.max(...match.players.map(score))
      if(best<=0) return
      const players=match.players.filter(p=>score(p)===best)
      results.push({title,value:`${fmt(best)} ${unit}`,players})
    }
    award('MVP',p=>p.impact.score,'impact')
    award('Top damage',p=>p.hero_damage,'damage')
    award('Most assists',p=>p.assists,'assists')
    return results
  })
  const comeback=$derived(economies(match).map(row=>({
    t:row.t, deficit:row.souls[1-match.winning_team]-row.souls[match.winning_team]
  })).filter(row=>row.deficit>0).sort((a,b)=>b.deficit-a.deficit)[0])
</script>

<section aria-label="Match highlights">
  {#each cards as card (card.title)}
    {@const p=card.players[0]}
    {@const active=card.players.findIndex(w=>w.slot===focus)}
    <button class="illustrated team-{p.team}" aria-pressed={active>=0} onclick={()=>focus=card.players[(active+1)%card.players.length].slot}>
      {#if card.players.length===1}<HeroArt src={p.hero.card}/>{/if}
      <small>{card.title}</small>
      <strong>{card.players.map(w=>w.member?.name ?? w.hero.name).join(' + ')}</strong>
      <span>{card.value}</span>
    </button>
  {/each}
  {#if comeback}
    <button class="comeback team-{match.winning_team}" onclick={()=>jump(comeback.t)}>
      <small>Comeback <Icon name="play" size={13}/></small>
      <strong>{fmt(comeback.deficit)} behind</strong>
      <span>{TEAMS[match.winning_team].short} · {mmss(comeback.t)}</span>
    </button>
  {/if}
</section>

<style>
  section {display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,12rem),1fr));gap:.65rem}
  section:empty {display:none}
  button {text-align:left;padding:.9rem;border:none;border-radius:.65rem;overflow-wrap:anywhere;cursor:pointer;text-shadow:0 1px 4px black;box-shadow:inset 0 -2px color-mix(in srgb,var(--team) 55%,transparent)}
  button:hover {transform:translateY(-2px)}
  button[aria-pressed=true] {outline:1px solid var(--team)}
  small {display:flex;align-items:center;gap:.4rem;color:var(--team);font-size:.81rem;font-weight:650}
  strong {display:block;font-size:1.16rem;margin:.3rem 0 .1rem}
  .comeback {background:linear-gradient(145deg,#121318 40%,color-mix(in srgb,var(--team) 24%,#121318))}
  @media(max-width:54rem){section {grid-template-columns:repeat(2,minmax(0,1fr))}button {padding:.65rem;font-size:.77rem;--art-width:45%}strong {font-size:1rem}}
</style>

<script lang="ts">
  import HeroIcon from './HeroIcon.svelte'
  import { fmt, when } from '../lib/format'
  import type { LanePairing } from '../lib/types'

  let { pairing }: { pairing: LanePairing } = $props()

  const leadLabel = (value: number | null) => {
    if (value === null) return '—'
    const rounded = Math.round(value)
    return `${rounded > 0 ? '+' : ''}${fmt(rounded)}`
  }
</script>

  <div class="details-grid">
    <section class="hero-combinations" aria-label="Hero combinations">
      <h3>Hero combinations</h3>
      {#each pairing.hero_combinations as combination (`${combination.heroes[0].id}-${combination.heroes[1].id}`)}
        <article class="combo">
          <div class="combo-heroes">
            <HeroIcon hero={combination.heroes[0]} size={26} />
            <span aria-hidden="true">+</span>
            <HeroIcon hero={combination.heroes[1]} size={26} />
          </div>
          <div class="combo-copy">
            <strong>{combination.heroes[0].name} + {combination.heroes[1].name}</strong>
            <span class="sub">{combination.matches} {combination.matches === 1 ? 'game' : 'games'} · {combination.wins}/{combination.result_matches} wins</span>
          </div>
          <div class="combo-lead" class:positive={combination.average_net_worth_lead !== null && combination.average_net_worth_lead > 0} class:negative={combination.average_net_worth_lead !== null && combination.average_net_worth_lead < 0}>
            <strong>{leadLabel(combination.average_net_worth_lead)}</strong>
            <small>{combination.lane_samples} lane samples</small>
          </div>
        </article>
      {:else}
        <p class="sub">No hero combinations available.</p>
      {/each}
    </section>

    <section class="game-history" aria-label="Recent games">
      <h3>Recent games</h3>
      {#each pairing.games as game (game.uuid)}
        <a class="game" href="/m/{game.uuid}">
          <span class="game-date">{when(game.start_time)}</span>
          <span class="game-match">#{game.match_id}<small class:up={game.match_result === 'win'} class:down={game.match_result === 'loss'}>{game.match_result ?? '—'}</small></span>
          <span class="game-heroes">
            {#each game.heroes as hero,i (i)}
              <span role="img" aria-label="{pairing.members[i]} · {hero.name}" title="{pairing.members[i]} · {hero.name}"><HeroIcon {hero} size={28}/></span>
            {/each}
          </span>
          <span class="game-lane" class:positive={game.lane_net_worth_lead !== null && game.lane_net_worth_lead > 0} class:negative={game.lane_net_worth_lead !== null && game.lane_net_worth_lead < 0}>{leadLabel(game.lane_net_worth_lead)}<small>lane lead</small></span>
          <span class="game-kda">{game.stats.kills ?? '—'}/{game.stats.deaths ?? '—'}/{game.stats.assists ?? '—'}<small>K/D/A</small></span>
        </a>
      {:else}
        <p class="sub">No match details available.</p>
      {/each}
      {#if pairing.games_truncated}<p class="history-note">Showing the latest {pairing.games.length} games; aggregate stats include the full history.</p>{/if}
    </section>
  </div>

<style>
  .details-grid {display:grid;grid-template-columns:minmax(0,.85fr) minmax(0,1.15fr);gap:1rem;padding-block:1rem;border-top:1px solid var(--line)}
  .details-grid section {max-height:24rem;overflow:auto;scrollbar-width:thin}
  .details-grid h3 { margin-bottom: 0.55rem; color: var(--muted); font-size: 0.68rem; font-weight: 700; letter-spacing: 0.06em; text-transform: uppercase; }
  .hero-combinations { display: grid; align-content: start; gap: 0.35rem; }
  .combo { display: grid; grid-template-columns: auto minmax(0, 1fr) auto; align-items: center; gap: 0.55rem; padding: 0.45rem; border: 1px solid var(--line); border-radius: 6px; background: var(--panel); }
  .combo-heroes { display: flex; align-items: center; gap: 0.25rem; color: var(--faint); }
  .combo-copy { display: grid; gap: 0.08rem; min-width: 0; }
  .combo-copy strong {color:var(--fg);font-size:.84rem;overflow-wrap:anywhere}
  .combo-copy .sub { font-size: .78rem; }
  .combo-lead { text-align: right; }
  .combo-lead strong { display: block; font-size: .9rem; }
  .combo-lead small { display: block; color: var(--muted); font-size:.76rem; }
  .game-history { display: grid; align-content: start; gap: 0.35rem; }
  .game { display:grid;grid-template-columns:1fr auto auto auto auto;align-items:center;gap:.75rem;padding:.6rem;border:1px solid var(--line);border-radius:6px;background:var(--panel) }
  .game:hover { border-color: var(--faint); background: var(--panel-2); }
  .game-date { color:var(--muted);font-size:.8rem }
  .game-match {font-size:.82rem}
  .game-heroes {display:flex;gap:.3rem}
  .game-lane,.game-kda {text-align:right;font-size:.85rem}
  .game small {display:block;font-size:.76rem}
  .positive { color: var(--good); }
  .negative { color: var(--bad); }
  .history-note { color: var(--muted); font-size: 0.65rem; }
  .sub { color: var(--muted); }
  @media(max-width:74rem) { .details-grid {grid-template-columns:minmax(0,1fr)} }
  @media (max-width: 38rem) {
    .game {grid-template-columns:minmax(0,1fr) auto auto;gap:.5rem}
    .game-heroes {grid-column:2/-1;grid-row:2}
    .game-match {grid-column:1;grid-row:2;overflow-wrap:anywhere}
    .combo {grid-template-columns:1fr auto}
    .combo-heroes {grid-column:1/-1}
    .game-lane { grid-column: 2; grid-row: 1; }
    .game-kda { grid-column: 3; grid-row: 1; }
  }
</style>

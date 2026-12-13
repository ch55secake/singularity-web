<script lang="ts">
  import { getGames, listMatches } from '../lib/api'
  import type { MatchSummary } from '../lib/types'
  import { ago, mmss } from '../lib/format'
  import HeroIcon from '../components/HeroIcon.svelte'
  import WinRing from '../components/WinRing.svelte'
  import Identity from '../components/Identity.svelte'
  import LoadingSkeleton from '../components/LoadingSkeleton.svelte'
  import StatePanel from '../components/StatePanel.svelte'
  import Icon from '../components/Icon.svelte'
  import {prefs,save,sections} from '../lib/preferences.svelte'
  function move(i:number,j:number){
    const order=[...prefs.order]
    order.splice(j,0,...order.splice(i,1))
    prefs.order=order
    save()
  }
  function personal(m:MatchSummary){
    const p=friends(m).find(p=>p.member?.name===prefs.player)
    return p ? p.team===m.winning_team?'Win':'Loss' : result(m)
  }

  const week = 604800
  const now = Math.floor(Date.now()/1000)
  const sunday = now - (now - 331200) % week // Sunday 20:00 UTC, same as Discord
  let previous = $state(false)
  const friends = (m: MatchSummary) => m.players.filter(p => p.member)
  function result(m: MatchSummary) {
    const teams = new Set(friends(m).map(p => p.team))
    return teams.size !== 1 ? 'Split' : teams.has(m.winning_team) ? 'Win' : 'Loss'
  }
  async function loadGroup() {
    const matches = (await listMatches()).filter(m => friends(m).length)
    const settled = matches.filter(m => result(m) !== 'Split')
    previous=!inWeek(settled,false).length && inWeek(settled,true).length>0
    return { matches, settled }
  }
  const load = loadGroup()
  function inWeek(games: MatchSummary[], past: boolean) {
    const start = sunday - (past ? week : 0)
    return games.filter(m => m.start_time + m.duration_s >= start && m.start_time + m.duration_s < start + week)
  }
  async function ranking(games: MatchSummary[]) {
    const ids = new Set(games.map(m => m.match_id))
    const names = new Set(games.flatMap(m => friends(m).map(p => p.member!.name)))
    const rows = await Promise.all([...names].map(async name => {
      const played = (await getGames(name)).filter(g => ids.has(g.id) && g.impact !== null)
      return { name, count: played.length, impact: played.reduce((sum, g) => sum + g.impact!, 0) }
    }))
    return rows.filter(r => r.count).sort((a,b) => b.impact - a.impact)
  }
</script>

<svelte:head><title>Overview · Singularity</title></svelte:head>
<div class="insights">
  <div class="heading">
  <header class="intro"><h1>Overview</h1></header>
  <details class="custom">
    <summary aria-label="Customise overview"><svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="M3 7h4m4 0h10M3 17h10m4 0h4"/><circle cx="9" cy="7" r="2.5"/><circle cx="15" cy="17" r="2.5"/></svg>Customise</summary>
    {#each prefs.order as title,i (title)}
      <div class="line">
        <label><input type="checkbox" checked={!prefs.hidden.includes(title)}
          onchange={e=>{prefs.hidden=e.currentTarget.checked?prefs.hidden.filter(s=>s!==title):[...prefs.hidden,title];save()}}/> {title}</label>
        <button aria-label="Move {title} up" disabled={!i} onclick={()=>move(i,i-1)}>↑</button>
        <button aria-label="Move {title} down" disabled={i===sections.length-1} onclick={()=>move(i,i+1)}>↓</button>
      </div>
    {/each}
    <button onclick={()=>{prefs.order=[...sections];prefs.hidden=[];save()}}>Reset layout</button>
  </details>
  </div>
  {#if prefs.pins.length}
    <nav class="pins" aria-label="Pinned players">
      {#each prefs.pins as name (name)}<a href="/p/{encodeURIComponent(name)}"><Identity {name}/></a>{/each}
    </nav>
  {/if}
  {#await load}
    <LoadingSkeleton variant="cards" label="Loading group results"/>
  {:then group}
    {@const games = inWeek(group.settled, previous)}
    {@const wins = games.filter(m => result(m) === 'Win').length}
    {@const recent = prefs.player?group.matches.filter(m=>friends(m).some(p=>p.member?.name===prefs.player)):group.matches}
    {@const latest = recent[0]}
    {@const minutes = Math.floor(games.reduce((total,m) => total+m.duration_s,0)/60)}
    {#if latest}
      {#snippet weekly()}
        <section class="panel summary">
          <div class="panel-head">
            <h2>Weekly record</h2>
            <select aria-label="Week" bind:value={previous}><option value={false}>This week</option><option value={true}>Last week</option></select>
          </div>
          <div class="week">
            {#if games.length}
              <WinRing rate={wins/games.length}/>
              <div class="record">
                <div><i class="up"></i>Wins <b>{wins}</b></div>
                <div><i class="down"></i>Losses <b>{games.length-wins}</b></div>
              </div>
            {:else}<p>No group results {previous?'last':'this'} week.</p>{/if}
          </div>
          <div class="time"><span>{games.length} games</span><span>{Math.floor(minutes/60)}h {minutes%60}m played</span></div>
          <details class="notes">
            <summary>Weekly scoring</summary>
            <p>Weeks reset Sunday at 20:00 UTC. Split teams don’t count. MVP goes to the highest total impact.</p>
          </details>
        </section>
      {/snippet}
      {#snippet last()}
        {@const star=friends(latest).find(p=>p.member?.name===prefs.player)??friends(latest)[0]}
        <article class="panel latest">
          {#if star.hero.card}<img class="art" src={star.hero.card} alt="" onerror={e=>e.currentTarget.setAttribute('hidden','')}/>{/if}
          <span class="label">{prefs.player?`${prefs.player} · `:''}Latest match · {ago(latest.start_time)}</span>
          <h2>{personal(latest)==='Win'?'Victory':personal(latest)==='Loss'?'Defeat':'Split'} <small>{latest.mode} · {mmss(latest.duration_s)}</small></h2>
          {#each friends(latest) as p (p.slot)}
            <div class="line"><HeroIcon hero={p.hero} team={p.team} size={30}/><strong>{p.member?.name}</strong><span>{p.kills} / {p.deaths} / {p.assists}</span></div>
          {/each}
          <a class="action" href="/m/{latest.uuid}" aria-label="Review match {latest.match_id}">Review match <Icon name="arrow-right"/></a>
        </article>
      {/snippet}
      {#snippet form()}
      {@const played=prefs.player?recent:group.settled}
      {@const run=played.findIndex(m=>personal(m)!==personal(played[0]))}
      {@const streak=run<0?played.length:run}
      {@const formGames=played.slice(0,15).reverse()}
      {@const victories=formGames.filter(m=>personal(m)==='Win').length}
      <section class="panel strip">
        <div class="panel-head">
          <h2>{prefs.player?`${prefs.player} · `:''}Recent form</h2>
          {#if streak>1}
            {@const winning = personal(played[0])==='Win'}
            <strong class:up={winning} class:down={!winning}>{streak} {winning?'wins':'losses'} in a row</strong>
          {:else if formGames.length}<small>{victories}W · {formGames.length-victories}L</small>{/if}
        </div>
        <div class="form" aria-label="Recent games, oldest to newest">
          {#each formGames as game (game.uuid)}
            {@const outcome=personal(game)}
            <a href="/m/{game.uuid}" class:up={outcome==='Win'} class:down={outcome==='Loss'} title="{outcome} · {game.match_id}" aria-label="{outcome} · {game.match_id}">{outcome[0]}</a>
          {:else}<p>No shared results yet.</p>{/each}
        </div>
      </section>
      {/snippet}
      {#snippet mvp()}
        <section class="panel ledger">
          <div class="panel-head">
            <h2>Weekly MVP</h2>
            {#if prefs.hidden.includes('Weekly record')}
              <select aria-label="Week" bind:value={previous}><option value={false}>This week</option><option value={true}>Last week</option></select>
            {:else}<small>{previous?'Last week':'This week'} · Impact</small>{/if}
          </div>
          {#await ranking(games)}
            <p>Adding up impact…</p>
          {:then leaders}
            {@const scale = Math.max(1,...leaders.map(row => Math.abs(row.impact)))}
            {#each leaders.slice(0, 5) as row, i (row.name)}
              <a class="line rank" href="/p/{encodeURIComponent(row.name)}">
                <strong class:leader={i === 0}>{i+1}</strong>
                <span><strong><Identity name={row.name}/></strong><small>{row.count} games</small></span>
                <span class="impact" aria-hidden="true"><i class:negative={row.impact<0} style:width={`${Math.abs(row.impact)/scale*50}%`}></i></span>
                <b class:up={row.impact>0} class:down={row.impact<0}>{row.impact > 0 ? '+' : ''}{row.impact.toFixed(1)}</b>
              </a>
            {:else}<p>No impact scores for this period.</p>{/each}
          {:catch}<p>Impact scores are unavailable right now.</p>{/await}
        </section>
      {/snippet}
      {#snippet history()}
        <section class="panel ledger">
          <div class="panel-head"><h2>{prefs.player?`${prefs.player} · `:''}Previous games</h2><a href="/matches">Full history →</a></div>
          {#each recent.slice(1,6) as game (game.uuid)}
            <a class="line past" href="/m/{game.uuid}">
              <strong class:up={personal(game)==='Win'} class:down={personal(game)==='Loss'}>{personal(game)}</strong>
              <span class="portraits">{#each friends(game) as p (p.slot)}<HeroIcon hero={p.hero} size={26}/>{/each}</span>
              <span class="squad">{friends(game).map(p=>p.member?.name).join(', ')}</span>
              <small>{ago(game.start_time)}</small><span>{mmss(game.duration_s)}</span><Icon name="chevron-right" size={15}/>
            </a>
          {/each}
        </section>
      {/snippet}
      {@const widgets=new Map([['Latest match',last],['Weekly record',weekly],['Recent form',form],['Previous games',history],['Weekly MVP',mvp]])}
      <div class="columns widgets">
        {#each prefs.order.filter(s=>!prefs.hidden.includes(s)) as title (title)}
          {@render widgets.get(title)?.()}
        {/each}
      </div>
    {:else}<StatePanel title="No group games yet" message="Tracked games will appear here once processed." />{/if}
  {:catch error}<StatePanel kind="error" title="Couldn’t load results" message={error.message} actionLabel="Retry" onaction={() => location.reload()}/>{/await}
</div>

<style>
  .pins {display:flex;gap:1rem;flex-wrap:wrap}
  .heading {display:flex;align-items:center;justify-content:space-between;gap:.5rem;flex-wrap:wrap}
  .custom {color:var(--muted);font-size:.85rem}
  .custom[open] {flex:1 0 100%}
  .custom summary {cursor:pointer;padding:.55rem 0;display:flex;align-items:center;gap:.5rem;color:var(--muted);width:fit-content}
  .custom summary:hover {color:var(--fg)}
  .custom summary::-webkit-details-marker {display:none}
  .custom label {flex:1}
  .custom button {min-width:2.6rem;min-height:2.6rem}
  .insights .widgets {grid-template-columns:minmax(0,1.48fr) minmax(21rem,1fr);gap:1.7rem 2rem}
  .widgets > .strip,.widgets > :only-child {grid-column:1/-1}
  .widgets > .panel {padding:clamp(1.1rem,2vw,1.8rem)}
  .widgets .ledger {background:none;border:0;padding:0}
  .ledger h2 {letter-spacing:-.035em;font-size:1.35rem}
  .ledger .line {padding:.82rem 0}
  .widgets .panel-head {align-items:center;margin-bottom:.85rem;gap:.6rem}
  .panel-head a {color:var(--member);font-size:.84rem}
  .record {flex:1;display:grid;gap:.6rem;font-size:.95rem;color:var(--muted)}
  .record div,.time {display:flex;align-items:center;gap:.55rem}
  .record i {width:.55rem;height:.55rem;background:currentColor;border-radius:50%}
  .record b {margin-left:auto;color:var(--fg);font-size:1.45rem}
  .time {justify-content:space-between;padding-top:1rem;border-top:1px solid var(--line);font-size:.88rem;color:var(--fg)}
  .week {display:flex;gap:clamp(1rem,2.2vw,2.5rem);align-items:center;flex:1;padding:0 0 1rem;--ring-size:clamp(6rem,9.5vw,9rem)}
  .summary {display:flex;flex-direction:column}
  .summary select {font-size:.82rem}
  .summary .notes {margin-top:.4rem}
  .past strong {width:3rem}
  .squad {overflow:hidden;text-overflow:ellipsis;white-space:nowrap;color:var(--muted);flex:1}
  .past small {white-space:nowrap}
  .past {container-type:inline-size}
  @container(max-width:28rem){.squad {display:none}}
  .past:hover,.rank:hover {background:#ffffff06}
  .rank small {display:block;margin-left:2.25rem}
  .rank b {width:3rem;text-align:right}
  .rank span:has(small) {min-width:24%}
  .impact {flex:1;height:.55rem;position:relative;border-radius:1rem;background:var(--panel-2)}
  .impact::before {content:"";position:absolute;left:50%;inset-block:-.3rem;border-left:1px solid var(--faint)}
  .impact i {position:absolute;left:50%;height:100%;background:var(--good);border-radius:1rem}
  .impact .negative {left:auto;right:50%;background:var(--bad)}
  .leader {color:var(--amber)}
  .widgets .strip {display:flex;gap:2rem;align-items:center;padding:1rem 0;border:solid var(--line);border-width:1px 0;border-radius:0;background:none}
  .strip .panel-head {display:grid;gap:.12rem;margin:0}
  .form {display:flex;gap:clamp(2px,.5vw,9px);flex:1}
  .form a {flex:1;display:grid;place-items:center;border-bottom:3px solid;padding:.45rem 0;font-size:clamp(.72rem,2vw,.95rem);font-weight:700}
  .form a:hover {transform:translateY(-3px)}
  .latest {display:flex;flex-direction:column;align-items:start;position:relative;overflow:hidden;isolation:isolate;background:#41413b}
  .art {position:absolute;right:-2%;top:0;width:59%;height:100%;object-fit:cover;object-position:50% 42%;filter:grayscale(1) sepia(.22) contrast(1.1);z-index:-2}
  .latest::before {content:'';position:absolute;inset:0;z-index:-1;background:linear-gradient(90deg,var(--panel) 26%,#191a19ee 43%,transparent 76%)}
  .latest .label {color:var(--muted);font-size:.73rem;letter-spacing:.11em}
  .latest h2 {display:flex;align-items:center;flex-wrap:wrap;font-size:clamp(2.4rem,4.1vw,4rem);line-height:1;letter-spacing:-.055em;font-weight:800;margin:.65rem 0 1rem;gap:1rem}
  .latest h2 small {font-size:.9rem;font-weight:500;color:var(--muted);letter-spacing:0}
  .latest .line {justify-content:start;border:0;gap:.6rem;padding:.22rem 0}
  .latest .line strong {min-width:5rem}
  .latest .line:last-of-type {margin-bottom:1.2rem}
  .latest .action {display:inline-flex;gap:1rem;align-items:center;margin-top:auto;padding:.7rem 1rem;background:var(--fg);color:var(--bg);font-weight:700;border-radius:.3rem;text-shadow:none}
  .latest .action:hover {color:var(--bg);background:white}
  .portraits {display:flex;flex-wrap:wrap;gap:.22rem}
  @media (max-width:67rem) {
    .insights .widgets {grid-template-columns:minmax(0,1fr)}
    .week {max-width:26rem;width:100%;align-self:center}
    .widgets .strip {display:block}
    .strip .panel-head {display:flex;margin-bottom:.7rem}
  }
  @media (max-width:30rem) {
    .latest h2 {display:grid;gap:.35rem}
    .latest::before {background:linear-gradient(90deg,var(--panel) 18%,#191a19ed 47%,transparent 94%)}
    .art {width:64%;right:-10%}
    .latest .line {font-size:.82rem}
    .latest .line strong {min-width:3.8rem}
    .widgets .past {gap:.4rem}
    .past small {font-size:.74rem}
    .latest {text-shadow:0 1px 4px #000}
    .rank {gap:.4rem}
    .week p {font-size:.8rem}
  }
</style>

<script lang="ts">
  import { listMatches } from '../lib/api'
  import { TEAMS, ago, mmss, ratio, when } from '../lib/format'
  import HeroIcon from '../components/HeroIcon.svelte'
  import Icon from '../components/Icon.svelte'
  import LoadingSkeleton from '../components/LoadingSkeleton.svelte'
  import StatePanel from '../components/StatePanel.svelte'
  import type { MatchSummary } from '../lib/types'

  const load = listMatches()
  const key = 'singularity.history'
  function preferences() {
    try { return new URLSearchParams(localStorage.getItem(key) ?? '') }
    catch { return new URLSearchParams() }
  }
  const saved = preferences()
  let selectedMembers = $state(saved.getAll('friend'))
  let selectedResult = $state(saved.get('result') ?? '')
  let selectedHero = $state(saved.get('hero') ?? '')
  let mode = $state(saved.get('mode') ?? '')
  let dateFrom = $state(saved.get('from') ?? '')
  let dateTo = $state(saved.get('to') ?? '')
  let matchId = $state<string>(history.state?.matchId ?? '')
  let page = $state<number>(history.state?.page ?? 1)
  let pageSize = $state(Number(saved.get('size')) || 10)
  let storageAvailable = $state(true)
  let advanced = $state(Boolean(saved.get('mode') || saved.get('from') || saved.get('to')))
  $effect(() => {
    const params = new URLSearchParams({result: selectedResult, hero: selectedHero, mode, from: dateFrom, to: dateTo, size: String(pageSize)})
    for (const name of selectedMembers) params.append('friend', name)
    try { localStorage.setItem(key, params.toString()) }
    catch { storageAvailable = false }
    history.replaceState({...history.state, page, matchId}, '')
  })

  const members = (m: MatchSummary) => m.players.filter((p) => p.member)
  const groupResult = (m: MatchSummary) => {
    const ours = members(m)
    if (ours.length === 0) return 'none'
    const wins = ours.filter((p) => p.team === m.winning_team).length
    return wins === ours.length ? 'win' : wins === 0 ? 'loss' : 'split'
  }
  const localDay = (unix: number) => {
    const date = new Date(unix * 1000)
    return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
  }
  const filteredMatches = (matches: MatchSummary[]) => matches.filter((m) => {
    const ours = members(m)
    const candidates = selectedMembers.length ? ours.filter(p => selectedMembers.includes(p.member!.name)) : m.players
    const playerMatch = candidates.some(p => !selectedHero || p.hero.name === selectedHero)
    const day = localDay(m.start_time)
    return playerMatch && String(m.match_id).includes(matchId.trim()) && (!mode || mode === m.mode) &&
      (!selectedResult || groupResult(m) === selectedResult) &&
      (!dateFrom || day >= dateFrom) &&
      (!dateTo || day <= dateTo)
  })
  const toggleMember = (name: string, checked: boolean) => {
    selectedMembers = checked ? [...selectedMembers, name] : selectedMembers.filter((item) => item !== name)
  }
  const clearFilters = () => {
    selectedMembers = []
    selectedResult = ''
    selectedHero = ''
    dateFrom = ''
    dateTo = ''
    mode = ''
    matchId = ''
    page = 1
  }
  function turn(next: number) {
    page = next
    document.querySelector('.toolbar')?.scrollIntoView({block: 'start'})
  }
</script>

<svelte:head><title>Matches · Singularity</title></svelte:head>

<div class="page">
  <header class="intro">
    <h1>Matches</h1>
    {#if !storageAvailable}<p>Filters apply to this visit.</p>{/if}
  </header>

  {#await load}
    <LoadingSkeleton variant="list" label="Loading matches" />
  {:then matches}
    {@const visibleMatches = filteredMatches(matches)}
    {@const pages = Math.max(1, Math.ceil(visibleMatches.length / pageSize))}
    {@const current = Math.min(page, pages)}
    {@const memberNames = [...new Set(matches.flatMap((m) => m.players.flatMap((p) => p.member ? [p.member.name] : [])))].sort()}
    {@const heroNames = [...new Set(matches.flatMap((m) => m.players.map((p) => p.hero.name)))].sort()}
    <section class="toolbar panel">
      <div class="filters" oninput={() => page = 1} onchange={() => page = 1}>
        <label class="filter-control">Match ID
          <input type="search" placeholder="Find a game" inputmode="numeric" bind:value={matchId} />
        </label>
        <fieldset class="member-filter">
          <legend>Friends</legend>
          <details>
              <summary>{selectedMembers.length === 1 ? selectedMembers[0] : selectedMembers.length ? `${selectedMembers.length} selected` : 'Any friend'}</summary>
            <div class="member-options">
              <span class="filter-hint">Matches with any selected friend</span>
              {#each memberNames as name (name)}
                <label><input type="checkbox" checked={selectedMembers.includes(name)} onchange={(event) => toggleMember(name, event.currentTarget.checked)} />{name}</label>
              {/each}
            </div>
          </details>
        </fieldset>
        <label class="filter-control">Group result
          <select bind:value={selectedResult}>
            <option value="">Any result</option>
            <option value="win">Group win</option>
            <option value="loss">Group loss</option>
            <option value="split">Split</option>
            <option value="none">No friends</option>
          </select>
        </label>
        <label class="filter-control">{selectedMembers.length ? 'Played by friend' : 'Hero in lobby'}
          <select bind:value={selectedHero}>
            <option value="">Any hero</option>
            {#each heroNames as hero (hero)}<option value={hero}>{hero}</option>{/each}
          </select>
        </label>
        <button class="clear" aria-expanded={advanced} onclick={()=>advanced=!advanced}>
          Dates & mode{#if dateFrom || dateTo || mode} · {[dateFrom,dateTo,mode].filter(Boolean).length}{/if}
        </button>
        {#if selectedMembers.length || selectedResult || selectedHero || dateFrom || dateTo || matchId || mode}
          <button class="clear" type="button" onclick={clearFilters}>Clear filters</button>
        {/if}
        <span class="sub count" aria-live="polite">{visibleMatches.length} of {matches.length} matches</span>
        {#if advanced}
          <div class="advanced">
            <label class="filter-control">Mode
              <select bind:value={mode}>
                <option value="">All modes</option>
                {#each [...new Set(matches.map(m => m.mode))] as value (value)}<option>{value}</option>{/each}
              </select>
            </label>
            <label class="filter-control">From<input type="date" bind:value={dateFrom} /></label>
            <label class="filter-control">To<input type="date" bind:value={dateTo} /></label>
          </div>
        {/if}
      </div>
    </section>

    {#if matches.length === 0}
      <StatePanel title="No matches yet" message="Matches appear a few minutes after someone finishes a game with the ingest app running." />
    {:else if visibleMatches.length === 0}
      <StatePanel title="No matching games" message="Try different friends, results, heroes, or dates." actionLabel="Clear filters" onaction={clearFilters} />
    {:else}
      {#snippet paging()}
        <nav class="paging" aria-label="Match pages">
          <select aria-label="Matches per page" bind:value={pageSize} onchange={() => page = 1}>
            {#each [10, 25, 50] as n (n)}<option value={n}>{n} per page</option>{/each}
          </select>
          <button disabled={current <= 1} onclick={() => turn(current - 1)}>Previous</button>
          <span aria-live="polite">{current} / {pages}</span>
          <button disabled={current >= pages} onclick={() => turn(current + 1)}>Next</button>
        </nav>
      {/snippet}
      {#if pages>1 || visibleMatches.length>10}{@render paging()}{/if}
      <ol class="list">
        {#each visibleMatches.slice((current - 1) * pageSize, current * pageSize) as m (m.uuid)}
          {@const ours = members(m)}
          {@const groupWins = ours.filter((p) => p.team === m.winning_team).length}
          {@const outcome = groupResult(m)}
          {@const groupKills = ours.reduce((total, p) => total + p.kills, 0)}
          {@const groupDeaths = ours.reduce((total, p) => total + p.deaths, 0)}
          {@const groupAssists = ours.reduce((total, p) => total + p.assists, 0)}
          <li class="panel" class:win={outcome==='win'} class:loss={outcome==='loss'} class:split={outcome==='split'}>
            <a class="row" href="/m/{m.uuid}">
              <div class="meta">
                <strong>{outcome==='none' ? 'No group' : outcome}</strong>
                <span>{mmss(m.duration_s)} · {m.mode}</span>
                <small title={when(m.start_time)}>{ago(m.start_time)}</small>
              </div>
              <div class="friends">
                {#each ours as p (p.slot)}
                  <span class="friend">
                    <HeroIcon hero={p.hero} team={p.team} size={34}/>
                    <span><b>{p.member?.name}</b><small>{p.kills} / {p.deaths} / {p.assists}</small></span>
                    {#if outcome==='split'}<b class:victory={p.team===m.winning_team}>{p.team===m.winning_team?'W':'L'}</b>{/if}
                  </span>
                {:else}<span>{TEAMS[m.winning_team].name} won</span>{/each}
              </div>
              <span class="score" aria-label="Team kills">
                {#each [0,1] as const as t (t)}
                  {@const kills = m.players.filter(p=>p.team===t).reduce((n,p)=>n+p.kills,0)}
                  <span class="team-{t}" title="{TEAMS[t].name} · {kills} kills">
                    {#if t===m.winning_team}<Icon name="check" size={16} label="{TEAMS[t].name} won"/>{/if}{kills}
                  </span>
                {/each}
              </span>
              <span class="open-match"><Icon name="chevron-right" size={18}/></span>
            </a>
            <details class="notes">
              <summary>Lineups · #{m.match_id}</summary>
              <div class="lineups">
              <div class="teams">
                {#each [0, 1] as const as t (t)}
                  <div class="team team-{t}" class:won={m.winning_team === t}>
                    <span class="tname">{TEAMS[t].short}<span class="team-score num">{m.players.filter((p) => p.team === t).reduce((sum, p) => sum + p.kills, 0)}</span>{#if m.winning_team === t}<span class="winner">WIN</span>{/if}</span>
                    <span class="heroes">
                      {#each m.players.filter((p) => p.team === t) as p (p.slot)}
                        <HeroIcon hero={p.hero} team={t} size={28} />
                      {/each}
                    </span>
                  </div>
                {/each}
              </div>
              <div class="ours">
                {#if ours.length}
                  <div class="group-recap">
                    <strong>{ours.length} {ours.length === 1 ? 'friend' : 'friends'}</strong>
                    <span class="sub">{groupWins}/{ours.length} on winning team</span>
                    <span class="recap-kda"><span class="label">Combined K/D/A</span><span class="num">{groupKills}/{groupDeaths}/{groupAssists}</span></span>
                  </div>
                {/if}
                {#each ours as p (p.slot)}
                  <span class="member" class:win={p.team === m.winning_team}>
                    <span class="member-result" aria-label={p.team === m.winning_team ? 'Win' : 'Loss'}>{p.team === m.winning_team ? 'W' : 'L'}</span>
                    <span class="member-identity">
                      <a href="/p/{encodeURIComponent(p.member!.name)}">{p.member?.name}</a>
                      <span class="sub">{p.hero.name}</span>
                    </span>
                    <span class="member-stats">
                      <span class="num">{p.kills}/{p.deaths}/{p.assists}</span>
                      <span class="sub num">KDR {ratio(p.kills, p.deaths)}</span>
                    </span>
                  </span>
                {:else}
                  <span class="sub">No group members in this match</span>
                {/each}
              </div>
              </div>
            </details>
          </li>
        {/each}
      </ol>
      {#if pages > 1}{@render paging()}{/if}
    {/if}
  {:catch err}
    <StatePanel kind="error" title="Couldn’t load matches" message={err.message} actionLabel="Try again" onaction={() => location.reload()} />
  {/await}
</div>

<style>
  .page { display: grid; grid-template-columns: minmax(0, 1fr); gap: 1rem; font-variant-numeric:tabular-nums }
  .intro { display: grid; gap: 0.35rem; }
  h1 { font-family: var(--display); font-weight: 800; font-size: clamp(2.2rem, 5vw, 3rem); line-height: 1; text-transform: uppercase; letter-spacing: 0.02em; }
  .intro p, .sub { color: var(--muted); }
  .toolbar { display: grid; gap: 0.9rem; scroll-margin-top: 5rem; }
  .paging { display:flex; align-items:center; gap:.7rem; flex-wrap:wrap; color:var(--muted); font-variant-numeric:tabular-nums }
  .paging select { margin-right:auto }
  .paging button, input[type=search] { background:var(--panel-2); color:var(--fg); border:1px solid var(--line); border-radius:7px; padding:.45rem .7rem; min-height:2.35rem }
  .paging button:enabled {cursor:pointer}
  .paging button:enabled:hover {border-color:var(--member)}
  .paging button:disabled {opacity:.45}
  input[type=search] { width:9rem }
  @media (max-width:40rem) {
    .filters > * {flex:1 1 42%; min-width:0}
    .filters select, .filters .filter-control input {min-width:0; width:100%}
    .member-filter .member-options {right:0; left:auto}
    .paging {gap:.4rem; font-size:.8rem}
    .paging button, .paging select {padding:.35rem}
    .team { flex-wrap:wrap; gap:.3rem }
  }
  .filters { display: flex; align-items: end; flex-wrap: wrap; gap: 0.65rem 0.9rem; }
  .advanced {display:flex;flex-wrap:wrap;gap:.7rem;flex-basis:100%;border-top:1px solid var(--line);padding-top:.8rem}
  .filters label, .member-filter { color: var(--muted); font-size: 0.82rem; font-weight: 600; }
  .member-filter { display: grid; gap: 0.25rem; margin: 0; padding: 0; border: 0; }
  .member-filter legend { padding: 0; }
  .member-filter details { position: relative; }
  .member-filter summary { min-height: 2.35rem; display: flex; align-items: center; justify-content: space-between; gap: 0.75rem; color: var(--fg); background: var(--panel-2); border: 1px solid var(--line); border-radius: 7px; padding: 0.45rem 0.65rem; cursor: pointer; list-style: none; transition: border-color var(--duration-fast) ease, background var(--duration-fast) ease; }
  .member-filter summary::-webkit-details-marker { display: none; }
  .member-filter summary::after { content: ''; width: 0.42rem; height: 0.42rem; border-right: 1.5px solid var(--muted); border-bottom: 1.5px solid var(--muted); transform: rotate(45deg) translateY(-2px); transition: transform var(--duration-fast) var(--ease-out); }
  .member-filter details[open] summary::after { transform: rotate(225deg) translate(-1px, -1px); }
  .member-filter summary:hover { border-color: var(--faint); background: color-mix(in srgb, var(--panel-2) 94%, white); }
  .member-options { position: absolute; z-index: 2; top: calc(100% + 0.25rem); left: 0; display: grid; gap: 0.35rem; min-width: 14rem; max-height: 16rem; overflow: auto; padding: 0.6rem; background: var(--panel-2); border: 1px solid var(--line); border-radius: var(--radius); box-shadow: 0 0.5rem 1.5rem #0008; }
  .member-options label { display: flex; align-items: center; gap: 0.5rem; padding: 0.35rem 0.4rem; border-radius: 5px; color: var(--fg); cursor: pointer; transition: background var(--duration-fast) ease; }
  .member-options label:hover { background: rgb(255 255 255 / 0.045); }
  .member-options input { accent-color: var(--member); }
  .filter-hint { padding: 0.1rem 0.4rem 0.3rem; color: var(--faint); font-size: 0.68rem; font-weight: 500; }
  .filter-control { display: grid; gap: 0.25rem; }
  select, input[type='date'] { min-height: 2.35rem; color: var(--fg); background: var(--panel-2); border: 1px solid var(--line); border-radius: 7px; padding: 0.4rem 0.65rem; transition: border-color var(--duration-fast) ease, box-shadow var(--duration-fast) ease; }
  select:hover, input[type='date']:hover { border-color: var(--faint); }
  select:focus, input[type='date']:focus { border-color: color-mix(in srgb, var(--sapphire) 70%, var(--line)); box-shadow: 0 0 0 3px color-mix(in srgb, var(--sapphire) 13%, transparent); }
  .clear { min-height: 2.35rem; align-self: end; padding: 0.4rem 0.7rem; border: 1px solid color-mix(in srgb, var(--member) 28%, var(--line)); border-radius: 7px; background: color-mix(in srgb, var(--member) 7%, transparent); color: var(--member); cursor: pointer; transition: border-color var(--duration-fast) ease, background var(--duration-fast) ease, transform var(--duration-fast) var(--ease-out); }
  .clear:hover { border-color: color-mix(in srgb, var(--member) 55%, var(--line)); background: color-mix(in srgb, var(--member) 12%, transparent); transform: translateY(-1px); }
  .clear:active { transform: none; }
  .count { min-height: 2.35rem; display: inline-flex; align-items: center; margin-left: auto; }
  .list {list-style:none;margin:0;padding:0;display:grid;grid-template-columns:minmax(0,1fr);background:var(--panel);border-radius:1rem;border:1px solid var(--line)}
  li.panel {--outcome:var(--muted);padding:.85rem 1rem .4rem;box-shadow:none;border:0;background:transparent;border-radius:0}
  li:first-child {border-radius:1rem 1rem 0 0}
  li:last-child {border-radius:0 0 1rem 1rem}
  li.panel + li.panel {border-top:1px solid var(--line)}
  .open-match {display:flex;color:var(--muted)}
  @media(min-width:70rem){
    li.panel {position:relative;padding:1.15rem 1.3rem}
    .row {margin-right:12rem;grid-template-columns:9rem minmax(0,1fr) auto}
    .open-match {display:none}
    .notes summary {position:absolute;right:1.3rem;top:1.25rem;font-size:.8rem}
    .score span {min-width:3rem;justify-content:end}
    .notes[open] {padding-top:1rem}
  }
  li.win {--outcome:var(--good)}
  li.loss {--outcome:var(--bad)}
  li.split {--outcome:var(--amber)}
  li:has(.row:hover) {background:var(--panel-2)}
  .row {display:grid;gap:.85rem;align-items:center;text-decoration:none}
  @media (max-width:69.99rem){.row {grid-template-columns:9rem minmax(0,1fr) auto auto}}
  .meta {display:grid;align-items:center;grid-template-columns:auto 1fr;gap:0 .65rem}
  .meta strong {font-size:1.15rem;text-transform:capitalize;color:var(--outcome)}
  .meta span {grid-column:1/-1;grid-row:2}
  .row small {display:block;color:var(--muted);font-size:.8rem}
  .friends,.friend,.score,.score span {display:flex;align-items:center;gap:.55rem}
  .friends {flex-wrap:wrap;gap:.6rem 1.5rem}
  .friend {overflow-wrap:anywhere}
  .friend > b {color:var(--bad)}
  .friend > .victory {color:var(--good)}
  .score {gap:1rem;font-size:1.2rem;font-weight:700}
  .score span {gap:.15rem;color:var(--team)}
  .lineups {display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:1.2rem;padding-block:.8rem;color:var(--fg)}
  .teams { display: grid; gap: 0.4rem; min-width: 0; }
  .team { display: flex; align-items: center; gap: 0.75rem; min-width: 0; }
  .tname { width: 9.5rem; flex: none; display: inline-flex; align-items: center; gap: 0.45rem; font-size: 0.82rem; font-weight: 600; color: var(--muted); }
  .team.won .tname { color: var(--team); }
  .team-score { margin-left: auto; font-size: 0.95rem; color: var(--fg); }
  .winner { border-radius: 3px; padding: 0.05rem 0.25rem; color: var(--team); background: color-mix(in srgb, var(--team) 12%, transparent); font-size: 0.57rem; letter-spacing: 0.06em; }
  .heroes { display: flex; gap: 4px; flex-wrap: wrap; }
  .ours { display: grid; gap: 0.35rem; font-size: 0.9rem; min-width: 0; }
  .group-recap { display: flex; align-items: baseline; flex-wrap: wrap; gap: 0.2rem 0.65rem; padding-bottom: 0.35rem; border-bottom: 1px solid var(--line); }
  .recap-kda { display: inline-flex; align-items: baseline; gap: 0.35rem; margin-left: auto; }
  .recap-kda .label { font-size: 0.65rem; }
  .member { display: grid; grid-template-columns: 1.25rem minmax(0, 1fr) auto; align-items: center; gap: 0.25rem 0.55rem; min-width: 0; }
  .member-result { display: inline-grid; place-items: center; width: 1.15rem; height: 1.15rem; border: 1px solid color-mix(in srgb, var(--bad) 45%, var(--line)); border-radius: 50%; color: var(--bad); font-family: var(--display); font-size: 0.68rem; font-weight: 800; line-height: 1; }
  .member.win .member-result { color: var(--good); border-color: color-mix(in srgb, var(--good) 45%, var(--line)); }
  .member-identity { display: flex; align-items: baseline; flex-wrap: wrap; gap: 0.1rem 0.5rem; min-width: 0; }
  .member a { color:var(--member);font-weight:600;text-decoration:none }
  .member-stats { display: inline-flex; align-items: center; gap: 0.65rem; white-space: nowrap; }
  @media (max-width: 35rem) {
    .member { grid-template-columns: 1.25rem minmax(0, 1fr); }
    .member-stats { grid-column: 2; }
  }
  @media (max-width: 66rem) {
    .lineups {grid-template-columns:minmax(0,1fr)}
  }
  @media (max-width: 48rem) {
    .row {grid-template-columns:1fr auto auto;gap:.55rem}
    .friends {grid-row:2;grid-column:1/-1;gap:.6rem 1rem}
    .score {gap:.55rem;font-size:1rem}
    .meta {gap:0 .45rem}
    .friend {gap:.4rem}
    .advanced label {min-width:0;flex:1 1 8rem}
    .team {flex-wrap:wrap}
  }
</style>

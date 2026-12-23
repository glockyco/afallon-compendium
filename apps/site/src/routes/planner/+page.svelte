<script lang="ts">
  import { onMount } from 'svelte';
  import { base } from '$app/paths';
  import { replaceState } from '$app/navigation';
  import PageShell from '$lib/PageShell.svelte';
  import SeoHead from '$lib/SeoHead.svelte';
  import { characters, initializeCharacters } from '$lib/planner/characters-store';
  import { activeCharacter, type MutationResult } from '$lib/planner/characters';
  import { decodeBuildLink, encodeBuildLink } from '$lib/planner/build-link';
  import { type PlannerBuild, type GearPlacement, type PartyRole } from '$lib/planner/build';
  import { talentPlan, fits, permitted, slotNames, equipment, partySummary, type Node } from '$lib/planner/model';
  import CharacterTransfer from '$lib/planner/ui/CharacterTransfer.svelte';
  import { progress } from '$lib/progress/session';
  import type { PageData } from './$types';
  export let data:PageData;
  let readerName='', race='', jobKey='', level=1, tab='Talents', treeIndex=0, query='', role='', filter='', partyQuery='';
  let preview:PlannerBuild|null=null, ready=false, busy=false, setup=false, message='', share='', copyName='';
  let slot:GearPlacement='main';
  $: active=activeCharacter($characters.collection);
  $: build=preview??active?.build;
  $: job=data.classes.find(c=>c.key===build?.class);
  $: raceName=data.races.find(c=>c.key===build?.race)?.name;
  $: available=data.classes.filter(c=>data.races.find(r=>r.key===race)?.offers.includes(c.key));
  $: if (available.length && !available.some(c=>c.key===jobKey)) jobKey=available[0]!.key;
  $: current=job?.trees[treeIndex]??job?.trees[0];
  $: points=build && job ? talentPlan(build,job):null;
  $: kit=build && job?equipment(build,data.gear,job):null;
  $: hunter=job?.slug==='hunter';
  $: candidates=data.members.filter(m=>(!role||m.role===role) && [m.name,m.job,m.tree].join(' ').toLowerCase().includes(partyQuery.trim().toLowerCase()) && !build?.party.members.some(p=>p.npc===m.key));
  $: choices=data.gear.filter(g=>fits(g,slot) && job && permitted(g,job) && (g.name+' '+g.kind+' '+g.stats.map(s=>s[0]).join(' ')).toLowerCase().includes(filter.trim().toLowerCase()));
  $: snapshot=$progress?.catalog===data.catalog ? $progress.snapshot : null;
  $: if (build) shareReset(build);
  function shareReset(_:PlannerBuild) { share=''; }
  onMount(()=>{
    let disposed=false;
    void (async()=>{
      await initializeCharacters();
      const link=await decodeBuildLink(new URL(location.href));
      if(disposed) return;
      if(link.status==='ok') preview=link.value;
      else if(link.status!=='none') message=link.message;
      race=data.races.find(r=>r.slug==='human')?.key??data.races[0]!.key;
      level=$characters.collection.draft?.level??1;
      setup=!preview && !activeCharacter(characters.snapshot().collection);
      const requested=data.classes.find(c=>c.slug===new URL(location.href).searchParams.get('class'));
      if (requested && !preview) {
        race=data.races.find(r=>r.offers.includes(requested.key))!.key;
        jobKey=requested.key;
        setup=true;
      }
      ready=true;
    })();
    return ()=>{disposed=true;};
  });
  async function run(op:()=>Promise<MutationResult>,success='') {
    if(busy)return false;
    busy=true;
    try {
      const result=await op();
      message=result.reason??(result.ok?success:'Change not saved.');
      return result.ok;
    } catch(e) {message=e instanceof Error?e.message:'Could not save this change.';return false;}
    finally {busy=false;}
  }
  function reset() {treeIndex=0;query='';filter='';partyQuery='';role='';copyName='';setup=false;}
  function closePreview() {preview=null;replaceState(base+'/planner/',{});reset();setup=!active;}
  async function create() {
    if(!available.some(c=>c.key===jobKey))return;
    if(await run(()=>characters.newCharacter(readerName.trim(),{catalog:data.catalog,class:jobKey,race,level,
      talents:{kind:'ordered',purchases:[]},points:[],heroic:[],gear:[],party:{role:jobKey==='classes:7'?'damage':null,members:[]}}))) {reset();readerName='';replaceState(base+'/planner/',{});}
  }
  async function edit(change:Partial<PlannerBuild>) {
    if(!build || busy)return;
    const updated={...build,...change};
    if(preview){preview=updated;message='Preview only. Save a copy to keep your changes.';return;}
    if(!active)return;
    const target={id:active.id,revision:active.revision,active:true,character:active};
    await run(()=>characters.replaceBuild(target,updated));
  }
  async function copyBuild() {
    if(!build)return;
    const result=await encodeBuildLink(build);
    if(result.status!=='ok'){message=result.message;return;}
    share=location.origin+base+result.value;
    try {await navigator.clipboard.writeText(share);message='Build link copied. Your character name is private.';}
    catch {message='Copy the link below.';}
  }
  function addRank(n:Node,delta:number) {
    if(!build||!points||!current)return;
    const rank=(points.ranks.get(n.anchor)??0)+delta;
    if(rank<n.initial||rank>n.costs.length||delta>0&&points.missing(n).length)return;
    const ref={tree:n.tree,node:n.index};
    const other=(p:typeof ref)=>p.node!==n.index||p.tree!==n.tree;
    if(current.heroic) void edit({heroic:[...build.heroic.filter(other),...(rank>n.initial?[{...ref,rank}]:[])]});
    else if(build.talents.kind==='ordered') {
      const purchases=[...build.talents.purchases];
      if(delta>0)purchases.push(ref);
      else purchases.splice(purchases.map(other).lastIndexOf(false),1);
      void edit({talents:{kind:'ordered',purchases}});
    }
  }
  function equip(item:string,placement:GearPlacement) {
    if(!build)return;
    const rest=build.gear.filter(g=>g.placement!==placement);
    void edit({gear:item?[...rest,{placement,item,heroic:false,corruption:0,gems:[],rolls:[],enchantment:null}]:rest});
  }
  function party(members:PlannerBuild['party']['members']) {
    if (build && members.length>build.party.members.length) partyQuery='';
    if(build && members.length<=4)void edit({party:{...build.party,members}});
  }
</script>

<SeoHead title="Character Planner | Afallon Compendium" description="Plan talents, choose equipment and assemble an Afallon party. Keep multiple characters locally or share a build link." />
<PageShell registry={data.registry} release={data.release} crumbs={[{label:'Compendium',href:base+'/'},{label:'Character Planner'}]}>
<article class="reader-tool c-sections">
  <header class="c-stack">
    <h1>Character Planner</h1>
    <p>Plan talents, equipment and a party together. Saved characters stay in this browser. Export a backup before clearing site data.</p>
    {#if !ready}<p>Opening your characters…</p>
    {:else if preview}
      <div class="row"><strong>Shared preview</strong><button on:click={closePreview}>Close preview</button></div>
    {:else}
      <div class="row">
        {#if $characters.collection.characters.length}
          <label>Active character<select value={active?.id} on:change={async e=>{const id=e.currentTarget.value;if(await run(()=>characters.switchActive(id)))reset();}}>
            {#each $characters.collection.characters as c}<option value={c.id}>{c.name}</option>{/each}
          </select></label>
          <button on:click={()=>setup=!setup}>{setup?'Cancel':'New character'}</button>
        {/if}
        <button on:click={()=>run(()=>characters.undo(),'Last change undone.')}>Undo</button>
      </div>
      {#if ['not-saved','conflict'].includes($characters.persistence.kind)}<p role="alert">{$characters.persistence.message}</p>{/if}
    {/if}
    <div role="status">{message}</div>
  </header>
  {#if ready && setup && !preview}
    <section class="c-stack">
      <h2>Start a character</h2>
      {#if snapshot?.verifiedFormat && snapshot.level && snapshot.level<=data.cap && data.races.some(r=>r.key==='races:'+snapshot?.race && r.offers.includes('classes:'+snapshot?.profession))}
        <button on:click={()=>{race='races:'+snapshot?.race;jobKey='classes:'+snapshot?.profession;level=snapshot?.level??1;}}>Use race, class and level from Character Progress</button>
      {/if}
      <form class="row" on:submit|preventDefault={create}>
        <label>Name<input required maxlength="40" bind:value={readerName} /></label>
        <label>Race<select bind:value={race}>{#each data.races as r}<option value={r.key}>{r.name}</option>{/each}</select></label>
        <label>Class<select bind:value={jobKey}>{#each available as c}<option value={c.key}>{c.name}</option>{/each}</select></label>
        <label>Level<input type="number" min="1" max={data.cap} required bind:value={level} /></label>
        <button class="primary" disabled={busy||!readerName.trim()}>Create character</button>
      </form>
    </section>
  {:else if ready && build}
    <section class="c-stack">
      <div class="row">
        <h2>{preview?'Preview':active?.name} · {raceName??'Unknown race'} {job?.name??'Unknown class'}</h2>
        <button on:click={copyBuild}>Share build</button>
      </div>
      {#if share}<input aria-label="Build link" readonly value={share} on:focus={e=>e.currentTarget.select()} />{/if}
      <form class="row" on:submit|preventDefault={async()=>{if(build && await run(()=>characters.newCharacter(copyName.trim(),build!),'Copy saved.')){if(preview)closePreview();reset();}}}>
        <label>Name for a copy<input bind:value={copyName} maxlength="40" required /></label><button disabled={!copyName.trim()}>Save a copy</button>
      </form>
      {#if build.catalog!==data.catalog || !job || !data.races.some(r=>r.key===build?.race && r.offers.includes(build.class)) || build.level>data.cap}
        <p role="alert">This character does not match the current game catalog. Its original choices are preserved for export.</p>
      {:else if points && kit && current}
        <div class="row">
          <label>Character level<select value={build.level} on:change={e=>edit({level:Number(e.currentTarget.value)})}>{#each Array(data.cap) as _,i}<option value={i+1}>{i+1}</option>{/each}</select></label>
          <a class="c-link" href={base+'/classes/'+job.slug+'/'}>View {job.name} abilities and starting gear</a>
        </div>
        <div class="tabs">{#each ['Talents','Equipment','Party'] as name}<button aria-pressed={tab===name} on:click={()=>tab=name}>{name}</button>{/each}</div>
        {#if tab==='Talents'}
          <h2>{points.spent} of {points.base} base points spent</h2>
          <p>{points.essence} Heroic Essence planned. Game modifiers can change your budget. Free starting ranks are included. Check the <a class="c-link" href={base+'/classes/'+job.slug+'/#'+current.nodes[0]?.anchor}>class guide</a> for effects.</p>
          {#each points.conflicts as issue}<p class="warning">{issue}</p>{/each}
          {#if build.talents.kind!=='ordered'}<p>Imported ranks have no purchase order. Ordinary talents are read-only.</p>{/if}
          <div class="row">
            <label>Talent tree<select bind:value={treeIndex} on:change={()=>query=''}>{#each job.trees as t,i}<option value={i}>{t.name}</option>{/each}</select></label>
            <label>Filter talents<input type="search" bind:value={query} /></label>
          </div>
          {#each current.nodes.filter(n=>n.name.toLowerCase().includes(query.trim().toLowerCase())) as n (n.anchor)}
            {@const rank=points.ranks.get(n.anchor)??0}
            {@const missing=points.missing(n)}
            <div class="line"><div><a class="c-link" href={base+'/classes/'+job.slug+'/#'+n.anchor}>{n.name}</a>
              <small>{rank} / {n.costs.length} {n.costs.length===1?'rank':'ranks'}{n.initial?' · First rank free':''}{rank<n.costs.length?' · Next rank costs '+n.costs[rank]+(current.heroic?' essence':n.costs[rank]===1?' point':' points'):''}</small>
              {#if missing.length}<small>Requires {missing.join(', ')}</small>{/if}</div>
              <div class="row ranks"><button aria-label={'Remove rank from '+n.name} disabled={busy||rank<=n.initial||(!current.heroic&&build.talents.kind!=='ordered')} on:click={()=>addRank(n,-1)}>−</button>
              <button aria-label={'Add rank to '+n.name} disabled={busy||rank>=n.costs.length||!!missing.length||(!current.heroic&&build.talents.kind!=='ordered')} on:click={()=>addRank(n,1)}>+</button></div>
            </div>
          {:else}<p>No matching talent in this tree.</p>{/each}
        {:else if tab==='Equipment'}
          <h2>Equipment</h2>
          <p>Weapons are filtered for your class. Check other restrictions on each item. Fixed totals exclude random rolls, set bonuses, gems, enchantments and upgrades.</p>
          {#each kit.conflicts as issue}<p class="warning">{issue}</p>{/each}
          <div class="slots">{#each kit.equipped as g}
            <button aria-pressed={slot===g.slot} on:click={()=>{slot=g.slot;filter='';}}>{slotNames[g.slot]}<small>{g.item?.name??(g.entry?'Unavailable':'Empty')}</small></button>
          {/each}</div>
          <details open><summary>Fixed stats across selected items</summary>
            <div class="row">{#each kit.totals as [stat,value]}<span>{stat} {Number(value.toFixed(2))}</span>{:else}<span>No fixed stats selected.</span>{/each}</div>
          </details>
          {#each kit.sets as set}
            <div class="c-stack"><h3>{set.name} · {set.count} {set.count===1?'piece':'pieces'}</h3>
            {#each set.tiers as tier}<p>{tier.at} pieces · {tier.bonus}{set.count>=tier.at?' · Threshold met':''}</p>{/each}</div>
          {/each}
          <h3>{slotNames[slot]}</h3>
          <div class="row"><label>Find an item or stat<input type="search" bind:value={filter} /></label>
            <button disabled={!build.gear.some(g=>g.placement===slot)} on:click={()=>equip('',slot)}>Clear slot</button>
          </div>
          {#each choices as item}
            <div class="line"><div><a class="c-link" href={base+'/items/'+item.slug+'/'}>{item.name}</a>
              <small>{[item.kind,item.power?'Power '+item.power:'',...item.requirements,...item.stats.map(([name,value,pct])=>name+' '+value+(pct?'%':'')),item.variable?'Random rolls':''].filter(Boolean).join(' · ')}</small></div>
              <button disabled={busy||build.gear.some(g=>g.placement===slot&&g.item===item.key)} on:click={()=>equip(item.key,slot)}>Equip</button>
            </div>
          {:else}<p>No matches in this slot.</p>{/each}
        {:else}
          <h2>Party · {build.party.members.length+1} / 5</h2>
          <p>The Dungeon Finder aims for one tank, one healer and three damage dealers. Companion roles and online status are unconfirmed. <a class="c-link" href={base+'/mechanics/adventurers/#dungeon-finder-parties'}>Check invitation rules</a></p>
          <label>Your role<select value={build.party.role??''} on:change={e=>build&&edit({party:{...build.party,role:(e.currentTarget.value||null) as PartyRole|null}})}>
            <option value="">Choose a role</option>{#if !hunter}<option value="tank">Tank</option><option value="healer">Healer</option>{/if}<option value="damage">Damage</option>
          </select></label>
          <p>{partySummary(build,data.members).join(' · ')||'All five roles covered.'}</p>
          {#each build.party.members as m}
            {@const person=data.members.find(v=>v.key===m.npc)}
            <div class="line"><div>{person?.name??'Unknown member'} · {person?.role??'Unknown role'}
            <label>Current level<select value={m.level??0} on:change={e=>{const value=Number(e.currentTarget.value);party(build!.party.members.map(v=>v.npc===m.npc?{...v,level:value||null}:v));}}><option value={0}>Unknown</option>{#each Array(data.cap) as _,i}<option value={i+1}>{i+1}</option>{/each}</select></label></div>
            <button on:click={()=>party(build!.party.members.filter(v=>v.npc!==m.npc))}>Remove</button></div>
          {/each}
          {#if build.party.members.length<4}
            <div class="row"><label>Find a member<input type="search" bind:value={partyQuery} /></label>
            <label>Role<select bind:value={role}><option value="">All roles</option>{#each ['Tank','Healer','Damage','Unknown'] as r}<option>{r}</option>{/each}</select></label></div>
            {#each candidates as person}
              <div class="line"><div><a class="c-link" href={base+'/npcs/'+person.slug+'/'}>{person.name}</a>
                <small>{[person.role,person.job,person.tree,person.start?'Starts at level '+person.start:'',person.delay?'Joins the world after '+person.delay+' hours':''].filter(Boolean).join(' · ')}</small></div>
                <button disabled={busy} on:click={()=>party([...build!.party.members,{npc:person.key,level:null,kind:person.companion?'companion':'adventurer'}])}>Add</button>
              </div>
            {:else}<p>No matching party members.</p>{/each}
          {/if}
        {/if}
      {/if}
    </section>
  {/if}
  {#if ready && !preview}<CharacterTransfer payload={data} onMessage={text=>message=text} />{/if}
</article>
</PageShell>
<style>
  .reader-tool { max-width: 60rem; margin-inline:auto; }
  .row,.tabs,.line { display:flex; flex-wrap:wrap; gap:var(--c-space-block); align-items:end; }
  .line { justify-content:space-between; align-items:center; border-top:1px solid var(--c-line); padding-top:var(--c-space-block); }
  .reader-tool .row button,.reader-tool .line button,.reader-tool .tabs button {width:auto; min-width:44px;}
  .reader-tool .tabs button {flex:1;}
  .ranks {flex-wrap:nowrap;gap:var(--c-space-caption);}
  .line>div:first-child { flex:1 1 11rem; overflow-wrap:anywhere; }
  label { display:grid; gap:var(--c-space-caption); max-width:100%; min-width:0; }
  input,select,button { background:var(--c-surface-1); color:var(--c-text); font:inherit; border:1px solid var(--c-line-strong); border-radius:4px; min-height:44px; padding:.45rem .7rem; max-width:100%; min-width:0; }
  button,summary {cursor:pointer;}
  button:hover:enabled { border-color:var(--c-accent); }
  button:disabled {opacity:.5;cursor:default;}
  .reader-tool .row button.primary,.reader-tool .tabs button[aria-pressed=true] { background:var(--c-accent); color:#181812; }
  .reader-tool .slots button[aria-pressed=true] {border-color:var(--c-accent);}
  .slots {display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,10rem),1fr));gap:var(--c-space-caption);}
  .slots button {width:100%;text-align:left;overflow-wrap:anywhere;}
  .slots [aria-pressed=true] {border-color:var(--c-accent);box-shadow:inset 0 0 0 1px var(--c-accent);}
  small {display:block;color:var(--c-text-soft);margin-top:var(--c-space-caption);}
  .warning {color:var(--c-accent);}
  :empty[role=status] {display:none;}
  summary {margin-bottom:var(--c-space-block);}
</style>

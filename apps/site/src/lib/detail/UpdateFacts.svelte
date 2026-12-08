<script lang="ts">
  import type { PublicKindEntry, UpdateFact, UpdateValue as Value } from '@afallon/contracts/public';
  import EntityLink from '../EntityLink.svelte';
  import { formatNumber } from '../format';
  import UpdateValue from './UpdateValue.svelte';
  import { needsExactNumber } from './update-format';

  export let facts: UpdateFact[];
  export let registry: PublicKindEntry[];

  const rankList = new Intl.ListFormat('en-US', { type: 'conjunction' });
</script>

{#snippet comparison(before: Value | null, after: Value | null, label: string, applicationDuration = false)}
  {#if before && after}
    {@const exact = needsExactNumber(before, after, applicationDuration)}
    <div class="comparison">
      <div><span class="side">Before</span><UpdateValue value={before} {registry} {label} {exact} {applicationDuration} /></div>
      <div><span class="side">After</span><UpdateValue value={after} {registry} {label} {exact} {applicationDuration} /></div>
    </div>
  {:else}
    <span class="side">{before ? 'Removed' : 'Added'}:</span>{' '}
    <UpdateValue value={after ?? before} {registry} {label} {applicationDuration} />
  {/if}
{/snippet}

<dl class="facts">
  {#each facts as fact (fact.id)}
    <div class="fact">
      <dt>
        {#if fact.scope?.members}
          {#each fact.scope.members as member, index}{#if index > 0},{' '}{/if}<EntityLink ref={member} {registry} tooltip={false} />{/each}:{' '}
        {/if}
        {#if fact.scope?.ranks}{fact.scope.ranks.length > 1 ? 'Ranks' : 'Rank'} {rankList.format(fact.scope.ranks.map((rank) => formatNumber(rank)))}:{' '}{/if}
        {fact.label}{#if fact.scope?.threshold !== undefined}{' '}({formatNumber(fact.scope.threshold)} pieces){/if}
      </dt>
      <dd>
        {#if fact.kind === 'scalar'}
          {@render comparison(fact.before, fact.after, fact.label)}
        {:else}
          <ul class="entries">
            {#each fact.entries as entry (entry.id)}
              <li>
                <span class="side">{entry.status === 'added' ? 'Added' : entry.status === 'removed' ? 'Removed' : 'Changed'}:</span>
                {#if entry.relatedChange}
                  <a class="c-link" href={`#change-${entry.relatedChange}`}>{entry.subject.key === null ? entry.subject.label : entry.subject.name}</a>
                {:else}
                  <EntityLink ref={entry.subject} {registry} tooltip={false} />
                {/if}
                {#if entry.attributes.length}
                  <ul class="attributes" class:paired={entry.status === 'changed'}>
                    {#each entry.attributes as attribute (attribute.field)}
                      {@const applicationDuration = fact.field === 'appliedEffects' && attribute.field === 'duration'}
                      {#if entry.status === 'changed'}
                        <li><span class="attribute">{attribute.label}</span>{@render comparison(attribute.before, attribute.after, attribute.label, applicationDuration)}</li>
                      {:else}
                        {@const value = entry.status === 'added' ? attribute.after : attribute.before}
                        <li>
                          {#if value?.kind !== 'effectTarget' && !(value?.kind === 'quantity' && value.unit === 'chancePerHit') && !applicationDuration}
                            <span class="attribute">{attribute.label}:</span>{' '}
                          {/if}<UpdateValue {value} {registry} label={attribute.label} {applicationDuration} />
                        </li>
                      {/if}
                    {/each}
                  </ul>
                {/if}
              </li>
            {/each}
          </ul>
        {/if}
      </dd>
    </div>
  {/each}
</dl>

<style>
  .facts { margin: .35rem 0 0; }
  .fact { min-width: 0; padding: .45rem .6rem; background: var(--c-surface-sunken); }
  .fact + .fact { margin-top: .25rem; }
  dt { color: var(--c-text-strong); font-weight: 600; }
  dd { margin: .15rem 0 0; color: var(--c-text-soft); }
  .comparison { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: .25rem .9rem; }
  .side, .attribute { color: var(--c-text-dim); font-size: var(--c-text-small); }
  .comparison .side { display: block; }
  .entries, .attributes { list-style: none; padding: 0; margin: 0; }
  .entries > li + li { margin-top: .4rem; }
  .attributes { display: flex; flex-wrap: wrap; gap: .1rem 1rem; margin-top: .1rem; }
  .paired { display: grid; gap: .35rem; }
  .paired .attribute { display: block; font-weight: 600; }
  @media (max-width: 38rem) { .comparison { grid-template-columns: minmax(0, 1fr); } }
</style>

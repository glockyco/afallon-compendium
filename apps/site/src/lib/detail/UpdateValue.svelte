<script lang="ts">
  import type { PublicKindEntry, UpdateValue } from '@afallon/contracts/public';
  import EntityLink from '../EntityLink.svelte';
  import Price from '../Price.svelte';
  import Requirements from '../Requirements.svelte';
  import { appliedEffectTarget } from './effect-outcome';
  import ScalingFormula from './sections/ScalingFormula.svelte';
  import { updateNumber } from './update-format';

  export let value: UpdateValue | null;
  export let registry: PublicKindEntry[];
  export let label: string;
  export let exact = false;
  export let applicationDuration = false;
</script>

{#if value === null}None
{:else if value.kind === 'text'}<span class="prose">{value.text}</span>
{:else if value.kind === 'category'}{value.label}
{:else if value.kind === 'boolean'}{value.value ? 'Yes' : 'No'}
{:else if value.kind === 'entity'}<EntityLink ref={value.ref} {registry} tooltip={false} />
{:else if value.kind === 'price'}
  <Price price={value.price} showName showIcon={false}>
    <svelte:fragment slot="currency" let:currency><EntityLink ref={currency} {registry} tooltip={false} /></svelte:fragment>
  </Price>
{:else if value.kind === 'requirements'}<Requirements requirements={value.groups} {registry} />
{:else if value.kind === 'scaling'}<ScalingFormula ranks={[{ label, scaling: value.formula }]} {registry} {label} {exact} />
{:else if value.kind === 'effectTarget'}{appliedEffectTarget(value.target)}
{:else}{updateNumber(value, exact, applicationDuration)}
{/if}

<style>
  .prose { white-space: pre-line; }
</style>

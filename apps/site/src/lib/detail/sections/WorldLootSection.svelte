<script lang="ts">
  import type { ItemWorldLoot, LevelChance, PlacedRule } from '@afallon/contracts/public';
  import MissingValue from '../../MissingValue.svelte';
  import { eventChanceText, KILL_CHANCE_HINT } from '../../format';
  import HowItWorks from '../HowItWorks.svelte';
  import { levelRangeText } from '../item-sources';
  import type { RelationColumn } from '../relation-table';
  import RelationTable from '../RelationTable.svelte';
  import Section from '../Section.svelte';

  // The item's chance per kill from World Loot, by the creature levels that can give it.
  export let loot: ItemWorldLoot;
  export let guide: PlacedRule | undefined = undefined;

  const columns: RelationColumn<LevelChance>[] = [
    { id: 'level', label: 'Creature Level', value: (row) => levelRangeText(row.minLevel, row.maxLevel), sort: (row) => row.minLevel },
    { id: 'rate', label: 'Chance per Kill', hint: KILL_CHANCE_HINT, numeric: true, value: (row) => row.chance ?? 'Unknown', sort: (row) => row.chance },
  ];
</script>

<Section id="world-loot" title="World Loot">
  <RelationTable {columns} rows={loot.levels} label="World Loot chance per kill by creature level" mobileAlignedNumbers>
    <svelte:fragment slot="cell" let:row let:column>
      {#if column === 'level'}{levelRangeText(row.minLevel, row.maxLevel)}
      {:else if row.chance === undefined}<MissingValue explanation={loot.oddsUnavailable ?? 'Chance unknown'} />
      {:else}{eventChanceText(row.chance, 'kill')}{/if}
    </svelte:fragment>
  </RelationTable>
  {#if guide}<HowItWorks guide={guide.guide} section={guide.section} label="How creature drops work" />{/if}
</Section>

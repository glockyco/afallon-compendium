<script>
  import SideCard from '../../src/lib/detail/SideCard.svelte';
  import ExperienceLayout from '../../src/lib/detail/ExperienceLayout.svelte';
  import LevelControl from '../../src/lib/detail/LevelControl.svelte';
  import GuideImage from '../../src/lib/detail/sections/GuideImage.svelte';
  import photo from '../../src/lib/detail/sections/field/furnace.webp';
</script>

<SideCard title="Experience per kill">
  <ExperienceLayout>
    <LevelControl id="character" label="Your level" readerId="character" min={1} max={60} fallback={1} compact slider={false} />
    <LevelControl id="creature" readerId="creature" label="Creature level" min={1} max={60} fallback={10} compact slider={false} />
  </ExperienceLayout>
</SideCard>
<GuideImage src={photo} title="Camp furnace" alt="The furnace near the wagon" width={1600} height={900} />

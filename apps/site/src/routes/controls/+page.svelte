<script lang="ts">
  import { base } from '$app/paths';
  import PageShell from '$lib/PageShell.svelte';
  import SeoHead from '$lib/SeoHead.svelte';
  import type { PageData } from './$types';
  export let data: PageData;
  const SECTIONS = [
    ['action-bar', 'Action Bar'], ['movement', 'Movement'], ['controller', 'Controller'], ['windows', 'Windows and Loot'],
    ['party', 'Party and Chat'], ['world-modifiers', 'World Modifiers'], ['saves', 'Saves'], ['stuck', 'Unstuck'],
  ] as const;
</script>

<SeoHead title="Controls and Settings | Afallon Compendium" description="Move skills on the action bar, strafe with A and D, play Afallon with a controller, change the world modifiers and find your save files." />
<PageShell registry={data.registry} release={data.release} crumbs={[{ label: 'Compendium', href: base + '/' }, { label: 'Controls and Settings' }]}>
  <article class="reader-tool c-sections">
    <header class="c-stack">
      <h1>Controls and Settings</h1>
      <p>Press Escape to open the menu with the settings.</p>
      <nav class="links" aria-label="Controls and Settings">
        {#each SECTIONS as [id, title]}<a class="c-link" href={'#' + id}>{title}</a>{/each}
      </nav>
    </header>
    <section class="c-stack" id="action-bar">
      <h2>Action Bar</h2>
      <p>The action bar is locked at first. To move <a class="c-link" href={base + '/abilities/'}>skills</a> or take them off, open Settings, then Controls, and turn off "Lock Action Bar". Now you can drag skills to another slot, or drag them away from the bar to remove them.</p>
      <p>To add a skill, press C, open Talents and drag the skill onto the bar. You can drop it on top of an old skill to replace that one.</p>
      <p>To get talent points back, <a class="c-link" href={base + '/mechanics/character-progression/#talent-points'}>right-click a talent</a>.</p>
    </section>
    <section class="c-stack" id="movement">
      <h2>Movement</h2>
      <p>Q and E make you strafe. A and D turn your character. To strafe with A and D too, open Settings, then Controls, and switch A and D from turning to strafing. You also strafe with A and D while you hold the right mouse button.</p>
      <p>These are the default keys:</p>
      <table>
        <thead><tr><th>Key</th><th>What It Does</th></tr></thead>
        <tbody>
          <tr><td>F</td><td>Talk, <a class="c-link" href={base + '/mechanics/crafting-and-gathering/#node-selection'}>gather</a> and use objects</td></tr>
          <tr><td>Q and E</td><td>Strafe</td></tr>
          <tr><td>Left Shift</td><td>Sprint</td></tr>
          <tr><td>Left Alt</td><td>Dodge roll</td></tr>
          <tr><td>Tab</td><td>Next target</td></tr>
          <tr><td>Z</td><td>Keep walking</td></tr>
          <tr><td>I</td><td>Bag</td></tr>
          <tr><td>M</td><td>Map</td></tr>
          <tr><td>G</td><td>Adventure Guide</td></tr>
          <tr><td>C</td><td>Character and <a class="c-link" href={base + '/classes/'}>talents</a></td></tr>
          <tr><td>L</td><td><a class="c-link" href={base + '/quests/'}>Quest</a> log</td></tr>
        </tbody>
      </table>
    </section>
    <section class="c-stack" id="controller">
      <h2>Controller</h2>
      <p>You can play with a controller since version 0.16.7. It is still a beta. The game switches to the controller bar when you touch the controller, and back when you use the keyboard or mouse. You can change this under Settings, then Controller.</p>
      <p>The game shows Xbox buttons only. It has no keyboard on the screen, so you need a real one to name your character and to write in chat.</p>
      <p>A connected controller can turn on the action camera, where the mouse moves the view and the left button attacks. It can also stop A and D from strafing. Unplug the controller if you don't want that.</p>
    </section>
    <section class="c-stack" id="windows">
      <h2>Windows and Loot</h2>
      <p>Press Escape and choose "Customize HUD" to move and resize the chat, the action bars and other parts of the screen. "Reset User Interface" in the settings puts everything back.</p>
      <p>With Auto Loot turned on, you pick up loot without clicking each item. Items that <a class="c-link" href={base + '/mechanics/loot/#need-and-greed'}>your party rolls for</a> still open the loot window.</p>
      <p>If <a class="c-link" href={base + '/mechanics/adventurers/'}>adventurers</a> open trade windows when you don't want them, you can block their trades in the settings.</p>
    </section>
    <section class="c-stack" id="party">
      <h2>Party and Chat</h2>
      <p>Type / in the chat to see all commands. These help with your party:</p>
      <table>
        <thead><tr><th>Command</th><th>What It Does</th></tr></thead>
        <tbody>
          <tr><td>/close</td><td>Your party stays right behind you.</td></tr>
          <tr><td>/free</td><td>Your party walks around and helps with your <a class="c-link" href={base + '/quests/'}>quests</a>. This is the default.</td></tr>
          <tr><td>/invite and a name</td><td><a class="c-link" href={base + '/mechanics/adventurers/#meeting-and-inviting'}>Invites an adventurer</a> to your party.</td></tr>
          <tr><td>/whisper and a name</td><td>Talks to one adventurer. You can ask about prices, gear, quests and where an item dropped.</td></tr>
        </tbody>
      </table>
      <p>In <a class="c-link" href={base + '/places/?placeType=dungeon'}>dungeons</a> and <a class="c-link" href={base + '/map/?categories=challengeStone'}>challenges</a> your party always follows closely. Read more about <a class="c-link" href={base + '/mechanics/adventurers/#reviving'}>reviving your party</a> and <a class="c-link" href={base + '/mechanics/loot/#need-and-greed'}>Need and Greed</a>.</p>
    </section>
    <section class="c-stack" id="world-modifiers">
      <h2>World Modifiers</h2>
      <p>World modifiers change how much <a class="c-link" href={base + '/mechanics/character-progression/#all-experience'}>experience</a> you get, how often <a class="c-link" href={base + '/mechanics/loot/#creature-drops'}>items drop</a> and how strong creatures are. You choose them when you create a character. Later you can change them on the Continue screen in the main menu.</p>
      <p>You can also lock them when you create a character. Then you can never change them for that character.</p>
    </section>
    <section class="c-stack" id="saves">
      <h2>Saves</h2>
      <p>Your characters are saved in this folder, where "Username" is your Windows name:</p>
      <p><code>C:\Users\Username\AppData\LocalLow\Stargazing interactive\Afallon</code></p>
      <p>The Backups folder next to your saves has older copies of your characters, including your 3 latest sessions. If a save is damaged, the game loads the newest good backup for you. Characters that you delete are moved to Backups too.</p>
      <p>To play on another PC, start the game through Steam on both. Steam Cloud brings your characters along. Your key bindings are saved with the character, so they come along too. Change all other settings again on the new PC.</p>
    </section>
    <section class="c-stack" id="stuck">
      <h2>Unstuck</h2>
      <p>Press Escape and choose "Unstuck". It takes you to the nearest graveyard. It doesn't work while you are dead.</p>
    </section>
  </article>
</PageShell>
<style>
  .links { display: flex; flex-wrap: wrap; align-items: center; gap: var(--c-space-caption) 1.2rem; }
  .links a { padding-block: .2rem; }
  section { border-top: 1px solid var(--c-line); padding-top: var(--c-space-section); }
  table { width: 100%; max-width: 44rem; border-collapse: collapse; }
  th, td { padding: .45rem 1rem .45rem 0; border-bottom: 1px solid var(--c-line-soft); text-align: left; vertical-align: top; }
  th { color: var(--c-text-dim); font-size: var(--c-text-small); }
  td:first-child { width: 12rem; color: var(--c-text-strong); }
  code { overflow-wrap: anywhere; }
  @media (max-width: 40rem) { td:first-child { width: 7rem; } }
</style>

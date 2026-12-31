---
name: hotrepl-runtime-inspection
description: Inspect or control Afallon through HotRepl in the CrossOver Steam bottle. Use when launching the instrumented game, running probes, extracting game data, visiting scenes, or shutting down the runtime.
---

# Afallon HotRepl runtime inspection

## Use the configured runtime

Read the selected configuration under ignored `local/` before launch. Use its `gamePath`, `hotreplUrl`, `character`, and scene restoration fields. Confirm that the installed build is the one in the ignored `artifacts/accepted-build.json`, or the build of the update in progress.

Do not assume a port. Afallon and another instrumented game can use different ports, and HotRepl's [connection rules](https://github.com/glockyco/HotRepl#choose-process-specific-settings) explain why a reachable port can belong to the wrong game.

Use repository-owned `scan` or `capture` for durable runtime work. Each operation verifies the local installation and the connected product before it claims ownership (`packages/runtime/src/runtime.ts`). A reachable port alone does not establish game identity.

## Launch windowless through CrossOver by default

Steam must be running and signed in inside the `Steam` bottle.

Start a supervised process named `afallon-game` with these fields:

- Application: `/Applications/CrossOver.app/Contents/SharedSupport/CrossOver/bin/wine`
- Working directory: the configured `gamePath`
- `CX_BOTTLE`: `Steam`
- `WINEPREFIX`: `/Users/glockyco/Library/Application Support/CrossOver/Bottles/Steam`
- `DOTNET_ROOT`: `C:\Program Files\dotnet`
- `WINEDLLOVERRIDES`: `version=n,b`

Use Unity batch mode with graphics enabled for routine inspections and captures. This keeps Afallon off the desktop while allowing the game to render. Use a visible launch only when the operator requests it or the task requires real window input or display behavior. For that fallback omit the batch, screen size and mute flags. Never use `-nographics` for screenshots.

Pass `cmd.exe` these arguments:

```text
/d
/c
set HOTREPL_PORT=<configured-port>&&Afallon.exe -batchmode -screen-width 1920 -screen-height 1080 -mute-audio
```

Set the port inside `cmd.exe`. An existing Wine server can prevent a new Unix environment value from reaching the Windows child process. Check TCP readiness on the configured port without taking the only WebSocket client.

The first launch after an update can regenerate IL2CPP interop assemblies and exit. Wait for that process to exit. Relaunch only after the old listener releases its port.

## Prepare the game state

Select the configured research character through the main menu. Confirm that its loaded scene is usable before extraction. Read the character and the restoration scene from the configuration; they change between configurations.

Do not use a character saved inside a challenge-stone instance for traversal. Such a save can remain behind the loading screen and prevent clean scene visits.

Author scan arrivals from transitions discovered in the accepted catalog with `tools/update/author-scan-arrivals.ts`. Each visit records its selected doorway ID. A scene with no discovered doorway uses its authored start. A later scene entry can reuse a stale saved position that lies outside the destination and cancels the entry, which is why visits use doorways (`packages/scan/src/probes/scene-visit/support.csx`).

Visit streamed sources before collecting a scene that requires them. A distant `ChunkHider` can make a loader inactive. The stream visit uses `HoldPosition` and disposes its hold on restoration (`packages/scan/src/probes/stream-visit/support.csx`). A loader that is present is not necessarily loaded or ready to render.

## Run one client at a time

HotRepl accepts one client, and a new one replaces it ([connection rules](https://github.com/glockyco/HotRepl#choose-process-specific-settings)). Do not start a second client while `scan`, `capture`, or an owned research probe uses the connection.

Repository runtime operations take an exclusive SQLite lock at `~/.cache/afallon-compendium/runtime-owner.sqlite`. The native owner also binds cleanup to connection loss. This coordination cannot stop an arbitrary raw HotRepl client from replacing the connection. Evidence: `packages/runtime/src/runtime.ts:31-109,150-159`.

Use repository commands for durable work:

```sh
bun run compendium scan --config local/<config>.json --plan local/<scan-plan>.json
bun run compendium capture --config local/<config>.json --plan local/<capture-plan>.json
```

Keep exploratory probes and outputs under ignored `local/` or `research/`. Use the owned `withRuntime` and `Runtime.evaluate` APIs for a research probe. Do not run a raw client while an owned operation is active. `tools/probes/native-methods.csx` and [Native analysis](../native-analysis/SKILL.md) show the address-discovery case.

Register frame cleanup before a temporary change in the current evaluation. Register runtime or deferred cleanup before resources or state survive an evaluation. Unregister only after explicit restoration. Deferred callbacks run in reverse registration order and remain pending until restoration settles. Evidence: `packages/runtime/src/runtime.ts:242-305`, `packages/runtime/src/probes/runtime-owner.csx`.

## Capture a guide screenshot offscreen

Verified on Afallon build 27015156 under CrossOver with Direct3D 11. Keep the same ownership and cleanup rules as for visible runs.

1. Check `UnityEngine.Application.isBatchMode`, `UnityEngine.SystemInfo.graphicsDeviceType`, the active scene and the configured character. Require a real graphics device. Read the actual screen dimensions for UI work. A 1920 × 1080 request produced 1800 × 1169 here.
2. For world shots, hold the target chunk and wait for its scenery and the subject's renderers. Loading the terrain alone can leave a workbench floating outside its building. Use the stream-visit procedures above. When distance culling hides an object, temporarily point the distance culling managers at a camera proxy and restore their original references before destroying it. Leave the character in place.
3. For a world view, copy the main camera settings to a temporary disabled camera, frame the subject and assign a render texture at the desired output size. For UI, open the real game panel and select the recipe without crafting. Save the root canvas render mode, world camera and plane distance. Temporarily use ScreenSpaceCamera with an orthographic camera targeting the UI texture. Force a canvas update and wait for the panel to finish opening. Verify the header, selected item and visible controls.
4. Render explicitly with `Camera.Render()`, set `RenderTexture.active`, read the desired pixel rectangle into a Texture2D with `ReadPixels`, and encode it with `ImageConversion.EncodeToPNG`. The normal `ScreenCapture.CaptureScreenshot` call failed on this build. Restore the active texture and all temporary camera, canvas, lighting, panel and streaming state through registered cleanup. Release and destroy the temporary textures and cameras.
5. Inspect the captures for missing scenery, clipping and unrelated UI. Confirm the original player position, a closed panel and a clean runtime receipt before using the images. Keep full-size originals outside the site and import optimized guide images from beside the Svelte component so Vite fingerprints them and deployment checks do not mistake asset directories for pages.

## Capture and cleanup receipts

Use a reviewed capture plan. Do not treat a PNG, a `MapZone` texture, or an inactive loader as proof of complete imagery. Wait for source readiness, stable frame evidence, visual restoration, and stream cleanup. The world-surface readiness limit is 900,000 ms in `tools/update/author-capture-plans.ts`. A timed-out load is a failure, not an empty tile.

Call `runtime.complete()` before publishing the result of an owned research operation. The operation confirms a `clean` native receipt with no errors or remaining callbacks. Failed or missing receipts do not permit reuse of the affected state. Do not clear an unknown failed-owner record to force a new claim. Evidence: `packages/runtime/src/runtime.ts:191-239` and `packages/runtime/src/probes/runtime-owner.csx`.

On cancellation or socket loss, wait for cleanup confirmation. The host deadline does not turn pending native work into clean restoration. Verify the receipt and process state before another visit. A slow scene restoration is not an empty scene.

## Shut down cleanly

Call `UnityEngine.Application.Quit()` through the owned HotRepl connection. A disconnect during this call can prevent the repository runtime from confirming cleanup.

Wait for the supervised game process to exit. Confirm that the configured port no longer listens before relaunch. If Steam launched a second Afallon process, identify its Windows process ID with `tasklist.exe`. Stop only that verified process with `taskkill.exe`. Do not use an unverified host PID.

A game exit leaves a `UnityCrashHandler64.exe` process behind, and a Steam exit can leave the bottle's wine services running for weeks. Before an update or a relaunch after errors, list the processes whose open files are under `Bottles/Steam` (`lsof -p <pid>`) and end the leftovers. A stale session can make a new Steam client hang without a log line.

The game can end without a clean receipt after a forced exit. Preserve the failed run evidence and inspect the configured output root's `.runtime/` receipts before another mutation (`packages/runtime/src/runtime.ts`).

## Known failure modes

- **Restoration fails to stream the destination.** The game logs `[AddressableLoader] Destination preload timed out` and returns to the main menu. A character saved inside a challenge-stone arena then cannot start scene visits. Create a new research character through the game's own menu, which starts in the Tutorial cave. Never edit a save file.
- **The owner is stuck in `cleanupFailed`.** A failed restoration leaves the runtime owner in `cleanupFailed`, and every later ownership claim fails until the game restarts (`packages/runtime/src/probes/runtime-owner.csx`). At the main menu no character is loaded, so a restart there cannot move a saved character.
- **A stream visit stops without an instance.** "A requested streamed asset stopped without producing an instance" has occurred when the loader was already active at the start of the visit. Its cause is not established. Retry from a fresh launch and keep the failed run.
- **Objects that destroy themselves.** A `CountdownDestroyer` removes its object a fixed time after the scene starts, and the game can destroy scene objects at run time, which shifts the sibling indexes of the rest. The collectors read world sources before the slow artwork collector for this reason. Keep that order when adding collectors. The world source collector leaves out interactions under a `CountdownDestroyer` and lists them as `temporaryInteraction` diagnostics, because otherwise two scans of one build can disagree about them.

## Isolate character-writing experiments

For experiments that need new saves, use a fresh disposable profile. Build 27015156 also launched without a Steam client in a standalone CrossOver win10_64 bottle. This was verified for the game’s own menu and local serialization. Keep the Steam procedure above for normal scans.

1. Create a fresh bottle at a unique absolute path below ignored research storage with cxbottle --create --template win10_64. Copy only the installed game directory and the Windows .NET runtime into the new drive. Do not copy users, a Steam library profile, login state or cloud saves. Use copy-on-write copies where supported.
2. Set CX_BOTTLE to the absolute new bottle, WINEPREFIX to the same path and DOTNET_ROOT to the copied Windows runtime. Use the same batch flags as above. In this environment the app-local Visual C++ runtime DLLs from the working installation and CrossOver’s per-launch --dll option for version, msvcp140, vcruntime140 and vcruntime140_1 were necessary. Use a separate configured loopback port and the copied game path. If an updated game requires login, stop the experiment without altering the normal bottle.
3. Before creating a character, confirm that the new LocalLow directory resolves inside the disposable bottle. Create a unique sentinel there. Check for it via Application.persistentDataPath in every evaluation. Verify the product, application data path, batch mode and initial empty character list. Reject existing character names and guard each subsequent write with the selected test character identity.
4. Use the game's own menu, handlers and save method. Take a baseline and a snapshot after each single event. Check a resave after returning to the menu. Store only field paths, controlled input identifiers and verified deltas in version control. Keep raw samples local. See the [save file checks](../../../apps/site/planning-evidence.md#save-file-checks).
5. Finish evidence operations with clean receipts before quitting. Verify game exit and listener closure independently. Remove disposable copies only after confirming the resolved paths and that the isolated instance has stopped.

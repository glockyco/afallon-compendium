    state["currentRow"] = currentRow;
    // Wide merged-world frames can intersect about 600 loaders. Unbounded requests can strand
    // loaders, while smaller batches cannot finish within the capture readiness budget. A loader
    // under a held chunk joins a batch once the chunk has activated it.
    const int maxConcurrentPreloads = 32;
    var pendingTimings = probeTiming == null ? null : new System.Collections.Generic.Dictionary<int,
        (Il2Cpp.AddressableLoader Target, System.Collections.Generic.Dictionary<string, object> Row, long RequestedTicks)>();
    var observedIds = probeTiming == null ? null : new System.Collections.Generic.List<int>();
    var completions = 0;
    var lastCompletionFrame = 0;
    long firstCompletionTicks = 0, lastCompletionTicks = 0, minLoadTicks = 0, maxLoadTicks = 0;
    string observerError = null;
    // Sample only outstanding requests. This sees a root on its first observable frame without
    // refilling the queue or retaining another inventory. No callback participates in restoration.
    void observeCompletions()
    {
        if (observerError != null || pendingTimings.Count == 0) return;
        try
        {
            foreach (var entry in pendingTimings)
            {
                var sample = entry.Value;
                if (!(bool)sample.Row["preloadRequested"] || sample.Target == null)
                {
                    observedIds.Add(entry.Key);
                    continue;
                }
                if (getAsset(sample.Target) == null) continue;
                observedIds.Add(entry.Key);
                var ticks = System.Diagnostics.Stopwatch.GetTimestamp();
                var elapsed = ticks - sample.RequestedTicks;
                if (completions++ == 0)
                {
                    firstCompletionTicks = ticks;
                    minLoadTicks = maxLoadTicks = elapsed;
                }
                else
                {
                    minLoadTicks = System.Math.Min(minLoadTicks, elapsed);
                    maxLoadTicks = System.Math.Max(maxLoadTicks, elapsed);
                }
                lastCompletionTicks = ticks;
                lastCompletionFrame = UnityEngine.Time.frameCount;
            }
            foreach (var id in observedIds) pendingTimings.Remove(id);
            observedIds.Clear();
        }
        catch (System.Exception error) { observerError = error.GetType().Name; }
    }

    var requestPreloadBatch = new System.Action<System.Action<string, object>, int>((timing, retries) =>
    {
        var batchStart = timing == null ? 0L : System.Diagnostics.Stopwatch.GetTimestamp();
        var inFlight = 0;
        foreach (var row in rows)
        {
            if (!(bool)row["preloadRequested"] || (bool)row["initiallyLoaded"]) continue;
            var target = row["loader"] as Il2Cpp.AddressableLoader;
            if (target != null && getAsset(target) == null && getLoading(target)) inFlight++;
        }
        var inFlightBefore = inFlight;
        long firstRequestTicks = 0, lastRequestTicks = 0;
        if (timing != null) observeCompletions();
        var refillTicks = timing == null ? 0L : System.Diagnostics.Stopwatch.GetTimestamp();
        foreach (var row in rows)
        {
            if (inFlight >= maxConcurrentPreloads) break;
            if ((string)row["skippedReason"] != null || (bool)row["gameOwned"] || (bool)row["initiallyLoaded"] || (bool)row["preloadRequested"]) continue;
            var target = row["loader"] as Il2Cpp.AddressableLoader;
            if (target == null || target.gameObject == null)
                throw new System.InvalidOperationException("A stream visit loader disappeared before preload.");
            // A loader under a hidden chunk, or one that the game deactivated after the visit asked for it, waits
            // until its held chunk is shown again.
            if (!target.gameObject.activeInHierarchy) continue;
            // The shown chunk put the loader within the player's load distance, and the game started it. A
            // scene visit waits for such a load. An explicit visit must own its loads.
            if (getAsset(target) != null || getLoading(target) || getHandle(target))
            {
                if (!sceneMode) throw new System.InvalidOperationException("A loader under a held chunk started its automatic load, so the visit does not own it.");
                row["gameOwned"] = true;
                continue;
            }
            if (timing != null)
            {
                lastRequestTicks = System.Diagnostics.Stopwatch.GetTimestamp();
                if (firstRequestTicks == 0) firstRequestTicks = lastRequestTicks;
                if (observerError == null)
                    pendingTimings[(int)row["loaderInstanceId"]] = (target, row, lastRequestTicks);
            }
            requestLoad(row, holdSecondsFloat);
            inFlight++;
        }
        if (timing != null)
        {
            timing("capture.stream.batch.native", new {
                availableSlots = System.Math.Max(0, maxConcurrentPreloads - inFlightBefore),
                requests = inFlight - inFlightBefore, retries, refillTicks,
                elapsedTicks = System.Diagnostics.Stopwatch.GetTimestamp() - batchStart,
                firstRequestTicks, lastRequestTicks, completions,
                firstCompletionTicks = completions == 0 ? 0L : firstCompletionTicks,
                lastCompletionTicks = completions == 0 ? 0L : lastCompletionTicks,
                lastCompletionFrame = completions == 0 ? 0 : lastCompletionFrame,
                minLoadTicks = completions == 0 ? 0L : minLoadTicks,
                maxLoadTicks = completions == 0 ? 0L : maxLoadTicks,
                pending = pendingTimings.Count, observerError
            });
            completions = 0;
            observeCompletions();
        }
    });
    state["requestPreloadBatch"] = requestPreloadBatch;
    var cleanupWritten = false;
    var writeCleanupReceipt = new System.Action(() =>
    {
        if (cleanupWritten) return;
        var cleanupRows = new System.Collections.Generic.List<object>();
        var remainingOwnedRoots = 0;
        foreach (var row in rows)
        {
            cleanupRows.Add(currentRow(row));
            if ((row["ownedRoot"] as UnityEngine.GameObject) != null) remainingOwnedRoots++;
        }
        if (remainingOwnedRoots != 0) throw new System.InvalidOperationException("Stream cleanup still has owned roots.");
        var receipt = new { schemaVersion = "compendium.stream-cleanup.v1", key = key, ownerToken = ownerToken, sceneHandle = requestedSceneHandle, frame = UnityEngine.Time.frameCount, rows = cleanupRows.ToArray(), remainingOwnedRoots = remainingOwnedRoots, errors = new string[0] };
        var temporaryPath = cleanupPath + ".tmp." + System.Guid.NewGuid().ToString("N");
        try
        {
            var bytes = System.Text.Encoding.UTF8.GetBytes(Newtonsoft.Json.JsonConvert.SerializeObject(receipt));
            using (var output = new System.IO.FileStream(temporaryPath, System.IO.FileMode.CreateNew, System.IO.FileAccess.Write, System.IO.FileShare.None))
            {
                output.Write(bytes, 0, bytes.Length);
                output.Flush(true);
            }
            if (System.IO.File.Exists(cleanupPath)) throw new System.IO.IOException("The stream cleanup receipt already exists.");
            System.IO.File.Move(temporaryPath, cleanupPath);
            cleanupWritten = true;
        }
        catch (System.Exception)
        {
            try { if (System.IO.File.Exists(temporaryPath)) System.IO.File.Delete(temporaryPath); } catch (System.Exception) { }
            throw;
        }
    });

    var removeState = new System.Action(() =>
    {
        var currentState = System.AppDomain.CurrentDomain.GetData(key);
        if (object.ReferenceEquals(currentState, state))
            System.AppDomain.CurrentDomain.SetData(key, null);
        var currentActiveKey = System.AppDomain.CurrentDomain.GetData(activeStateDataKey) as string;
        if (currentActiveKey == key)
            System.AppDomain.CurrentDomain.SetData(activeStateDataKey, null);
    });
    state["removeState"] = removeState;

    var restoreStep = new System.Func<System.Action<string, object>, bool>(timing =>
    {
        var phase = state["phase"] as string;
        if (phase == "restored")
        {
            if ((streamOwner["state"] as string) == "cleaning") removeState();
            return true;
        }
        state["phase"] = "restoring";
        var requestFrame = (int)state["restoreRequestedFrame"];
        var firstRestore = requestFrame < 0;
        var allRestored = true;
        var restoringStarted = timing == null ? 0L : System.Diagnostics.Stopwatch.GetTimestamp();
        var holdsReset = 0;
        var releases = 0;
        var chunkHoldsReleased = 0;
        foreach (var row in rows)
        {
            if (!(bool)row["holdChanged"]) continue;
            var target = row["loader"] as Il2Cpp.AddressableLoader;
            var targetAlive = target != null && target.gameObject != null;
            var initiallyLoaded = (bool)row["initiallyLoaded"];
            if (!targetAlive)
                throw new System.InvalidOperationException("The owned loader was destroyed before its load and release state could be confirmed.");

            setHold(target, (float)row["originalHoldUntil"]);
            if (timing != null) holdsReset++;
            var currentRoot = getAsset(target);
            if (!initiallyLoaded && (bool)row["preloadRequested"])
            {
                if (currentRoot != null) row["ownedRoot"] = currentRoot;
                if (!(bool)row["releaseRequested"])
                {
                    releaseMethod.Invoke(target, null);
                    if (timing != null) releases++;
                    row["releaseRequested"] = true;
                }
                if (currentRoot != null || getLoading(target) || getHandle(target))
                    allRestored = false;
                var ownedAfterRelease = row["ownedRoot"] as UnityEngine.GameObject;
                if (ownedAfterRelease != null)
                    allRestored = false;
            }
            // Restoration undoes the visit's footprint: the holds it set and the loads it requested.
            // A loader that was loaded before the visit was never loaded or released by it, so its
            // root is the game's and is not checked here.
            if (getHold(target) != (float)row["originalHoldUntil"])
                allRestored = false;
        }
        // A chunk hold ends after the visit's own loads are released, so the hidden chunk does not
        // deactivate a loader that the visit still owns. ChunkHider then hides the chunk on its own
        // check, and restoration waits until each such loader is inactive again.
        if (allRestored)
        {
            foreach (var row in rows)
            {
                var chunkHold = row["chunkHold"] as Il2CppSystem.IDisposable;
                if (chunkHold == null) continue;
                chunkHold.Dispose();
                if (timing != null) chunkHoldsReleased++;
                row["chunkHold"] = null;
            }
            foreach (var row in rows)
            {
                var target = row["loader"] as Il2Cpp.AddressableLoader;
                if ((bool)row["chunkHidden"] && target != null && target.gameObject != null && target.gameObject.activeInHierarchy)
                    allRestored = false;
            }
        }

        timing?.Invoke("capture.stream.release.native", new {
            holdsReset, releases, chunkHoldsReleased, allRestored,
            elapsedTicks = System.Diagnostics.Stopwatch.GetTimestamp() - restoringStarted
        });
        if (firstRestore)
        {
            state["restoreRequestedFrame"] = UnityEngine.Time.frameCount;
            return false;
        }
        if (UnityEngine.Time.frameCount <= (int)state["restoreRequestedFrame"])
            return false;
        if (!allRestored) return false;
        writeCleanupReceipt();
        state["phase"] = "restored";
        var ownerStateName = streamOwner["state"] as string;
        if (ownerStateName == "cleaning")
            removeState();
        return true;
    });
    state["restorationDelegate"] = restoreStep;

    var unregisterCleanup = registerRuntimeCleanupWait(() => restoreStep(null));
    state["unregisterCleanup"] = unregisterCleanup;
    System.AppDomain.CurrentDomain.SetData(key, state);
    System.AppDomain.CurrentDomain.SetData(activeStateDataKey, key);
    if (probeTiming != null)
    {
        try
        {
            var monitor = System.Linq.Enumerable.TakeWhile(System.Linq.Enumerable.Repeat<object>(null, int.MaxValue), _ =>
            {
                var phase = (string)state["phase"];
                if ((phase != "loading" && phase != "ready") || (string)streamOwner["state"] != "active") return false;
                observeCompletions();
                return observerError == null;
            }).GetEnumerator();
            MelonLoader.MelonCoroutines.Start(monitor);
        }
        catch (System.Exception error) { observerError = error.GetType().Name; }
    }

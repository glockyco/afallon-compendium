
if (action == "start")
{
    var cleanupPathToken = args["cleanupPath"];
    if (cleanupPathToken == null || cleanupPathToken.Type != Newtonsoft.Json.Linq.JTokenType.String || string.IsNullOrEmpty((string)cleanupPathToken))
        throw new System.ArgumentException("cleanupPath must be a non-empty path.");
    var cleanupPath = System.IO.Path.GetFullPath((string)cleanupPathToken);
    var cleanupDirectory = System.IO.Path.GetDirectoryName(cleanupPath);
    if (string.IsNullOrEmpty(cleanupDirectory)) throw new System.ArgumentException("cleanupPath must have a directory.");
    if (System.IO.File.Exists(cleanupPath)) throw new System.IO.IOException("The stream cleanup receipt already exists.");
    System.IO.Directory.CreateDirectory(cleanupDirectory);

    var holdSecondsToken = args["holdSeconds"];
    if (holdSecondsToken == null || (holdSecondsToken.Type != Newtonsoft.Json.Linq.JTokenType.Integer && holdSecondsToken.Type != Newtonsoft.Json.Linq.JTokenType.Float))
        throw new System.ArgumentException("holdSeconds must be a number.");
    var holdSeconds = holdSecondsToken.ToObject<double>();
    // A hold covers the longest capture readiness (900 s) and scan target (900 s), plus 5 s.
    if (double.IsNaN(holdSeconds) || double.IsInfinity(holdSeconds) || holdSeconds < 1.0 || holdSeconds > 905.0)
        throw new System.ArgumentException("holdSeconds must be between 1 and 905 seconds.");
    var holdSecondsFloat = (float)holdSeconds;

    // A visit selects either explicit loaders or, with sceneLoaders, every loader of the active scene.
    var sceneLoadersToken = args["sceneLoaders"];
    var sceneMode = sceneLoadersToken != null && sceneLoadersToken.Type == Newtonsoft.Json.Linq.JTokenType.Boolean && (bool)sceneLoadersToken;
    var idsToken = args["loaderInstanceIds"] as Newtonsoft.Json.Linq.JArray;
    if (sceneMode == (idsToken != null))
        throw new System.ArgumentException("Pass either loaderInstanceIds or sceneLoaders.");
    var requestedLoaderIds = new System.Collections.Generic.List<int>();
    var requestedLoaderIdSet = new System.Collections.Generic.HashSet<int>();
    if (idsToken != null)
    {
        if (idsToken.Count < 1 || idsToken.Count > 2048)
            throw new System.ArgumentException("loaderInstanceIds must contain 1 to 2048 unique integers.");
        foreach (var idToken in idsToken)
        {
            if (idToken == null || idToken.Type != Newtonsoft.Json.Linq.JTokenType.Integer)
                throw new System.ArgumentException("loaderInstanceIds must contain only integers.");
            var idLong = idToken.ToObject<long>();
            if (idLong < int.MinValue || idLong > int.MaxValue)
                throw new System.ArgumentException("loaderInstanceIds must contain Int32 values.");
            var loaderId = (int)idLong;
            if (!requestedLoaderIdSet.Add(loaderId))
                throw new System.ArgumentException("loaderInstanceIds must be unique.");
            requestedLoaderIds.Add(loaderId);
        }
    }

    var priorActiveKeyValue = System.AppDomain.CurrentDomain.GetData(activeStateDataKey);
    if (priorActiveKeyValue != null)
    {
        var priorActiveKey = priorActiveKeyValue as string;
        if (priorActiveKey == null)
            throw new System.InvalidOperationException("The active stream visit state has an unexpected type.");
        var priorActiveState = System.AppDomain.CurrentDomain.GetData(priorActiveKey) as System.Collections.Generic.Dictionary<string, object>;
        if (priorActiveState == null)
            throw new System.InvalidOperationException("The active stream visit state is missing.");
        var priorOwnerToken = priorActiveState["ownerToken"] as string;
        if (priorOwnerToken != ownerToken)
            throw new System.InvalidOperationException("Another runtime owner already controls a stream visit.");
        throw new System.InvalidOperationException("This runtime owner already controls a stream visit.");
    }

    if ((int)scene.handle != requestedSceneHandle || !scene.isLoaded)
        throw new System.InvalidOperationException("sceneHandle must identify the loaded active scene.");
    requireCharacter();
    if (essentials == null || !essentials.SceneInitialized || loadingScreen == null || loadingScreen.isSceneLoading || Il2CppBLINK.RPGBuilder.Managers.LoadingScreenManager.HasSceneReadyHolds || nativeScene == null)
        throw new System.InvalidOperationException("The active scene must be initialized and ready before streaming.");
    if (playerEntity == null || playerEntity.transform == null)
        throw new System.InvalidOperationException("GameState.playerEntity.transform is required for stream traversal.");

    var allLoaders = UnityEngine.Object.FindObjectsOfType<Il2Cpp.AddressableLoader>(true);
    var loadersById = new System.Collections.Generic.Dictionary<int, Il2Cpp.AddressableLoader>();
    foreach (var candidate in allLoaders)
    {
        if (candidate == null) continue;
        var candidateId = candidate.GetInstanceID();
        if (loadersById.ContainsKey(candidateId)) throw new System.InvalidOperationException("The native loader query returned a duplicate instance ID.");
        loadersById.Add(candidateId, candidate);
    }
    if (sceneMode)
    {
        foreach (var pair in loadersById)
        {
            var candidate = pair.Value;
            if (candidate.gameObject == null || candidate.gameObject.scene.handle != scene.handle) continue;
            if (candidate.addressableAsset == null || string.IsNullOrEmpty(candidate.addressableAsset.AssetGUID))
                throw new System.InvalidOperationException("An AddressableLoader of the active scene has no asset GUID, so the scene cannot load all of its streamed sources.");
            requestedLoaderIds.Add(pair.Key);
        }
        requestedLoaderIds.Sort();
        if (requestedLoaderIds.Count > 2048) throw new System.InvalidOperationException("The active scene has more than 2048 streamed loaders.");
    }
    var rows = new System.Collections.Generic.List<System.Collections.Generic.Dictionary<string, object>>();
    foreach (var requestedLoaderId in requestedLoaderIds)
    {
        Il2Cpp.AddressableLoader target;
        if (!loadersById.TryGetValue(requestedLoaderId, out target))
            throw new System.InvalidOperationException("A requested AddressableLoader was not found in the current loaded objects.");
        if (target.gameObject == null || target.gameObject.scene.handle != scene.handle)
            throw new System.InvalidOperationException("A requested AddressableLoader belongs to a foreign scene.");
        if (target.addressableAsset == null || string.IsNullOrEmpty(target.addressableAsset.AssetGUID))
            throw new System.InvalidOperationException("A requested AddressableLoader has no valid addressable asset GUID.");
        // In scene mode a loader that the game is loading near the player stays the game's: the
        // visit waits for it and never holds or releases it.
        var gameOwned = false;
        if (getLoading(target))
        {
            if (!sceneMode) throw new System.InvalidOperationException("A requested AddressableLoader is already loading.");
            gameOwned = true;
        }
        if (target.transform == null)
            throw new System.InvalidOperationException("A requested AddressableLoader has no transform.");

        var initialRoot = getAsset(target);
        var initialHandle = getHandle(target);
        if (!gameOwned && (initialRoot != null) != initialHandle)
            throw new System.InvalidOperationException("A requested AddressableLoader has inconsistent root and instance-handle state.");
        if (initialRoot == null && target.gameObject.activeInHierarchy && target.enabled &&
            (bool)playerWithinMethod.Invoke(target, new object[] { System.Math.Max(0f, target.loadDistance) }))
        {
            if (!sceneMode) throw new System.InvalidOperationException("A requested near-player loader has not settled its automatic load. Wait for native streaming before starting the visit.");
            gameOwned = true;
        }
        var row = new System.Collections.Generic.Dictionary<string, object>();
        row["gameOwned"] = gameOwned;
        row["loader"] = target;
        row["loaderInstanceId"] = requestedLoaderId;
        row["assetGuid"] = target.addressableAsset.AssetGUID;
        row["initiallyLoaded"] = initialRoot != null;
        row["initialRoot"] = initialRoot;
        row["originalHoldUntil"] = getHold(target);
        var chunkHidden = !target.gameObject.activeInHierarchy && chunkHiddenAround(target.transform.position);
        row["chunkHidden"] = chunkHidden;
        row["chunkHold"] = null;
        row["skippedReason"] = !target.gameObject.activeInHierarchy && !chunkHidden ? "inactive" : (!target.enabled ? "disabled" : null);
        row["releaseRequested"] = false;
        row["ownedRoot"] = null;
        row["preloadRequested"] = false;
        row["requestCount"] = 0;
        row["holdChanged"] = false;
        rows.Add(row);
    }

    var key = "afallon-compendium.stream-visit." + System.Guid.NewGuid().ToString("N");
    var state = new System.Collections.Generic.Dictionary<string, object>();
    state["key"] = key;
    state["ownerToken"] = ownerToken;
    state["sceneHandle"] = requestedSceneHandle;
    state["scenePath"] = scene.path;
    state["nativeSceneId"] = nativeScene.ID;
    state["researchCharacter"] = requestedResearchCharacter;
    state["rows"] = rows;
    state["phase"] = "loading";
    state["readyObservedFrame"] = -1;
    state["restoreRequestedFrame"] = -1;

    System.InvalidOperationException loaderDisappeared(System.Collections.Generic.Dictionary<string, object> row)
    {
        row.TryGetValue("lastObservation", out var lastObservation);
        row.TryGetValue("lastObservedFrame", out var lastObservedFrame);
        var activeScene = UnityEngine.SceneManagement.SceneManager.GetActiveScene();
        var snapshot = new
        {
            key, phase = state["phase"], frame = UnityEngine.Time.frameCount,
            expectedScene = state["scenePath"], expectedSceneHandle = requestedSceneHandle,
            activeScene = activeScene.path, activeSceneHandle = (int)activeScene.handle,
            restoreRequestedFrame = state["restoreRequestedFrame"], lastObservedFrame, lastObservation,
            preloadRequested = row["preloadRequested"], releaseRequested = row["releaseRequested"]
        };
        return new System.InvalidOperationException($"Stream loader {row["assetGuid"]} (instance {row["loaderInstanceId"]}) disappeared. Last restore snapshot: " +
            Newtonsoft.Json.JsonConvert.SerializeObject(snapshot));
    }

    var currentRow = new System.Func<System.Collections.Generic.Dictionary<string, object>, object>(row =>
    {
        var target = row["loader"] as Il2Cpp.AddressableLoader;
        if (target == null || target.gameObject == null || target.transform == null)
            throw loaderDisappeared(row);
        var currentPlayer = Il2Cpp.GameState.playerEntity;
        if (currentPlayer == null || currentPlayer.transform == null)
            throw new System.InvalidOperationException("The stream visit player disappeared.");
        if (target.addressableAsset == null || target.addressableAsset.AssetGUID != (string)row["assetGuid"])
            throw new System.InvalidOperationException("A stream visit loader changed its source asset.");
        var currentRoot = getAsset(target);
        var currentLoading = getLoading(target);
        var currentHandle = getHandle(target);
        var currentPosition = target.transform.position;
        var currentLoadDistance = target.loadDistance;
        var currentPlayerDistance = UnityEngine.Vector3.Distance(currentPlayer.transform.position, currentPosition);
        var currentActive = target.gameObject.activeInHierarchy;
        var currentEnabled = target.enabled;

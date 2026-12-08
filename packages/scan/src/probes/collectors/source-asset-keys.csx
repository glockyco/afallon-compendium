// Unity instance IDs only compare references within this observation. Only authored source keys leave the probe.
System.Collections.Generic.Dictionary<int, string> IndexSourceKeys<T>(Il2CppSystem.Collections.Generic.Dictionary<string, T> table) where T : UnityEngine.Object
{
    var keys = new System.Collections.Generic.Dictionary<int, string>();
    if (table != null) foreach (var pair in table)
    {
        if (pair.Value == null) continue;
        var instance = pair.Value.GetInstanceID();
        keys[instance] = keys.ContainsKey(instance) || string.IsNullOrWhiteSpace(pair.Key) ? null : pair.Key;
    }
    return keys;
}
string GetSourceKey(UnityEngine.Object asset, System.Collections.Generic.Dictionary<int, string> keys)
{
    return asset != null && keys.TryGetValue(asset.GetInstanceID(), out var key) ? key : null;
}
string KeyFieldPath(string table, string key)
{
    return "GameDatabase." + table + "[" + Newtonsoft.Json.JsonConvert.ToString(key) + "]";
}

// There is no weapon type dictionary in GameDatabase. Use the serialized entryFileName only when it names one loaded asset.
System.Collections.Generic.Dictionary<int, string> IndexWeaponTypeFiles()
{
    var byInstance = new System.Collections.Generic.Dictionary<int, string>();
    var byFile = new System.Collections.Generic.Dictionary<string, int>(System.StringComparer.Ordinal);
    foreach (var asset in UnityEngine.Resources.FindObjectsOfTypeAll<Il2Cpp.RPGBWeaponType>())
    {
        if (asset == null || string.IsNullOrWhiteSpace(asset.entryFileName)) continue;
        var id = asset.GetInstanceID();
        if (byFile.TryGetValue(asset.entryFileName, out var previous) && previous != id)
        {
            byInstance[previous] = null;
            byInstance[id] = null;
        }
        else
        {
            byFile[asset.entryFileName] = id;
            byInstance[id] = asset.entryFileName;
        }
    }
    return byInstance;
}
object GearAssetReference(Il2Cpp.RPGBuilderDatabaseEntry asset, System.Collections.Generic.Dictionary<int, string> keys, string source, string sourceName = null)
{
    if (asset == null) return new { available = false, sourceName = sourceName, sourceAsset = (object)null };
    var key = GetSourceKey(asset, keys);
    return new
    {
        available = true, nativeId = asset.ID, name = asset.entryDisplayName ?? asset.entryName, sourceName = sourceName,
        sourceAsset = key == null ? null : (object)new { source = source, key = key }
    };
}

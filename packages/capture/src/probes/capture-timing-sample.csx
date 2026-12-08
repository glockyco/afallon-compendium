var scene = Il2Cpp.GameState.CurrentGameScene;
return new
{
    frame = UnityEngine.Time.frameCount,
    ticks = System.Diagnostics.Stopwatch.GetTimestamp(),
    ticksPerSecond = System.Diagnostics.Stopwatch.Frequency,
    sceneNativeId = scene == null ? (int?)null : (int)scene.ID,
    sceneHandle = (int)UnityEngine.SceneManagement.SceneManager.GetActiveScene().handle,
    sessionAgeSeconds = UnityEngine.Time.realtimeSinceStartup,
    qualityLevel = UnityEngine.QualitySettings.GetQualityLevel(),
    vSyncCount = UnityEngine.QualitySettings.vSyncCount,
    targetFrameRate = UnityEngine.Application.targetFrameRate,
    width = UnityEngine.Screen.width,
    height = UnityEngine.Screen.height,
    graphicsDevice = UnityEngine.SystemInfo.graphicsDeviceName,
};

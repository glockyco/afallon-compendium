export type Doorway = { transition_id: string; scene: number; x: number; y: number; z: number };

// An all-zero transition operand does not establish a doorway. Use the scene's authored
// start when the catalog has no cross-scene transition with a usable destination.
export const doorwaysSql = `
  SELECT transition_id, json_extract(payload_json, '$.destinationSceneNativeId') AS scene,
    json_extract(payload_json, '$.destinationPosition.x') AS x, json_extract(payload_json, '$.destinationPosition.y') AS y,
    json_extract(payload_json, '$.destinationPosition.z') AS z
  FROM transitions
  WHERE lower(json_extract(payload_json, '$.payload.destination.type.name')) = 'gamescene'
    AND source_scene_native_id IS NOT scene
    AND x IS NOT NULL AND y IS NOT NULL AND z IS NOT NULL AND (x != 0 OR y != 0 OR z != 0)`;

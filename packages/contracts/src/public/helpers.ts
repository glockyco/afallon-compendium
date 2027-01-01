// The helpers that pages use in the browser. No module here may import a schema at runtime: the schemas and their
// library are far larger than most pages. A page imports its types from the full entry point, because types add no code.
export { MECHANICS_TOPIC_DEFINITIONS, MECHANICS_TOPIC_DETAILS, type MechanicsTopic } from "../catalog/mechanics-topics";
export * from "./labels";
export * from "./marker-categories";
export * from "./phrase";
export * from "./place-coverage";
export * from "./references";
export * from "./spawner-weights";
export * from "./static-data";

/** The scene of the overworld, which the game itself calls Afallon. Its number can change with a build. */
export const OVERWORLD_SCENE = 47;
export const OVERWORLD_KEY = `scenes:${OVERWORLD_SCENE}`;

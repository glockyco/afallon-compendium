import { expect, test } from "bun:test";
import { Assert } from "typebox/value";
import {
  CompendiumConfigInputSchema,
} from "./lifecycle";

test("configuration contract rejects unknown fields", () => {
  expect(() => Assert(CompendiumConfigInputSchema, {
    gamePath: "game",
    outputRoot: "output",
    runtimeOutputRoot: "Z:/output",
    hotreplUrl: "ws://127.0.0.1:8000",
    character: "Tester",
    finalSceneNativeId: 1,
    finalScenePath: "Scene",
    unsupported: true,
  })).toThrow();
});

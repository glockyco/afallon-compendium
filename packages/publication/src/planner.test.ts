import { expect, test } from "bun:test";
import type { CatalogEndpoint, CatalogProgression } from "@afallon/contracts/catalog";
import { projectPlanner, type PlannerConditionRow } from "./planner";

const rules: CatalogProgression["mechanicsRules"] = Object.entries({
  "talent-node-purchase-conditions": {},
  "talent-next-rank-cost": {},
  "talent-default-first-rank": { startingRank: 1 },
  "talent-base-level-grant": { startingPoints: 1, perLevel: 3, maximumPoints: 180 },
}).map(([ruleId, operands], ordinal) => ({
  ruleId, operands: operands as Record<string, number>, ordinal, topic: "character-progression", section: "talent-points",
  status: "verified", phrase: ruleId, links: [], sources: [], placements: [],
}));

function fixture() {
  const endpoint = (entityKey: string) => ({ entityKey, label: entityKey });
  const progression: CatalogProgression = { facts: [
    { entityKey: "races:0", name: "Race", kind: "races", details: { offeredClasses: [endpoint("classes:0")] } },
    { entityKey: "talentTrees:0", name: "Tree", kind: "talentTrees", details: { tiers: 2, slotsPerTier: 3, treePoint: endpoint("treePoints:0") } },
    { entityKey: "bonuses:0", name: "Bonus", kind: "bonuses", details: { learnedByDefault: true, ranks: [1, 25, 0, 215].map((unlockCost, rank) => ({ rank, unlockCost, isEmpty: true, emptyTooltip: `Rank ${rank + 1}`, conditionId: "use", statEffects: [], petStatEffects: [] })) } },
    { entityKey: "treePoints:0", name: "Talent Points", kind: "treePoints", details: { startAmount: 1, maxPoints: 180, gainRules: [{ trigger: { value: 0, name: "characterLevelUp" }, amount: 3, class: null, skill: null, item: null, itemCount: 0, npc: null, weaponTemplateId: null }] } },
    { entityKey: "treePoints:2", name: "Heroic Essence", kind: "treePoints", details: { startAmount: 0, maxPoints: 0, gainRules: [] } },
  ], links: [{ owner: "classes:0", linkKind: "talentTree", linkIndex: 0, target: endpoint("talentTrees:0") },
    { owner: "classes:2", linkKind: "talentTree", linkIndex: 0, target: endpoint("talentTrees:2") }],
  talentNodes: [{ tree: "talentTrees:0", nodeIndex: 4, nodeType: "bonus", target: endpoint("bonuses:0"), tier: 2, row: 3, conditionId: "purchase" }],
  spellbookNodes: [], learners: [], unlocks: [], appliers: [], offeredClasses: [], mechanicsRules: structuredClone(rules) };
  const conditions: PlannerConditionRow[] = [
    { id: "purchase", semantics: "requirements-template", sourceFieldPath: "node.template", payload: { groups: [{ checkCount: true, requiredCount: 2, requirements: [{ requirementType: "Bonus", conditionRule: "Optional", bonusID: 0, amount1: 3, boolBalue1: true, value: { value: 2, name: "EqualOrAbove" }, futureOperand: 17 }] }] } },
    { id: "use", semantics: "inline-requirements", sourceFieldPath: "rank.requirements", payload: { groups: [{ checkCount: false, requiredCount: 0, requirements: [{ requirementType: "Effect", effectID: 1 }] }] } },
  ];
  const input = { facts: { progression, abilities: [] }, artByEntity: new Map(), resolve: (endpoint: CatalogEndpoint) => endpoint.entityKey?.startsWith("classes:") ? { key: endpoint.entityKey, kind: "classes" as const, name: "Offered Class", slug: "offered-class" } : { key: null, label: endpoint.label ?? endpoint.entityKey ?? "" } };
  const identity = { buildId: "25653798", catalogId: "a".repeat(64) };
  return { input, identity, conditions, project: () => projectPlanner(identity, input, conditions, new Map()) };
}

test("publishes every authored cost, limit, default and raw optional threshold separately from rank use", () => {
  const value = fixture().project(), node = value.trees[0]!.nodes[0]!;
  expect(value.classes.map((row) => row.key)).toEqual(["classes:0"]);
  expect(value.trees.map((row) => row.key)).toEqual(["talentTrees:0"]);
  expect(node.index).toBe(4);
  expect(node.ranks.map((rank) => [rank.rank, rank.authoredCost])).toEqual([[1, 1], [2, 25], [3, 0], [4, 215]]);
  expect(node.defaultRank).toBe(1);
  expect(node.rankLimit).toBe(4);
  expect(node.purchaseCondition.groups?.[0]?.requiredCount).toBe(2);
  expect(node.purchaseCondition.groups?.[0]?.requirements[0]?.futureOperand).toBe(17);
  expect(node.ranks[1]?.useEffectCondition.groups?.[0]?.requirements[0]?.requirementType).toBe("Effect");
  expect(value.pointTypes[0]?.baseLevelGrant).toEqual({ start: 1, perLevel: 3, positiveCap: 180, rule: "talent-base-level-grant" });
  expect(value.pointTypes[1]?.authoredMaxPoints).toBe(0);
  expect(value.pointTypes[1]?.baseLevelGrant).toBeNull();
  expect(value.classes[0]?.ref).toEqual({ key: "classes:0", kind: "classes", name: "Offered Class", slug: "offered-class" });
  expect(value.races[0]?.offeredClasses[0]?.ref).toEqual(value.classes[0]?.ref);
  expect(node.target.ref).toBeUndefined();
});

test("preserves missing ranks, conditions, thresholds, point keys and unsupported predicates as named gaps", () => {
  const data = fixture();
  data.input.facts.progression.facts = data.input.facts.progression.facts.filter((fact) => fact.kind !== "talentTrees" && fact.kind !== "bonuses");
  data.conditions[0]!.payload = { groups: [{ checkCount: true, requirements: [{ requirementType: "Future", conditionRule: "Optional" }] }] };
  const value = data.project(), node = value.trees[0]!.nodes[0]!;
  expect(value.classes[0]?.levels).toBeNull();
  expect(value.classes[0]?.gaps).toContain("level-bounds-missing");
  expect(value.trees[0]?.pointType).toBeNull();
  expect(value.trees[0]?.gaps).toContain("point-type-unresolved");
  expect(node.rankLimit).toBeNull();
  expect(node.defaultRank).toBeNull();
  expect(node.gaps).toContain("node-ranks-missing");
  expect(node.purchaseCondition.gaps).toContain("optional-threshold-missing");
  expect(node.purchaseCondition.gaps).toContain("purchase-predicate-not-verified");
  data.conditions.splice(0);
  expect(data.project().trees[0]?.nodes[0]?.purchaseCondition.gaps).toEqual(["condition-record-missing"]);
});

test("keeps partially recorded ranks without guessing their default or cost", () => {
  const data = fixture();
  const bonus = data.input.facts.progression.facts.find((fact) => fact.kind === "bonuses")!;
  if (bonus.kind !== "bonuses") throw new Error("Missing bonus fixture");
  Reflect.deleteProperty(bonus.details, "learnedByDefault");
  Reflect.deleteProperty(bonus.details.ranks[1]!, "unlockCost");
  const node = data.project().trees[0]!.nodes[0]!;
  expect(node.defaultRank).toBeNull();
  expect(node.rankLimit).toBe(4);
  expect(node.ranks[1]?.authoredCost).toBeNull();
  expect(node.ranks[2]?.authoredCost).toBe(0);
  expect(node.gaps).toContain("default-knowledge-missing");
  expect(node.gaps).toContain("rank-cost-missing");
});

test("publishes registered talent rules for 27015156 without verifying a full balance", () => {
  const data = fixture();
  data.identity.buildId = "27015156";
  data.identity.catalogId = "3cb7d335ffd5d9c5b685353b33d86ddda333552acb5b6e041b31a1a20d3b11d7";
  const value = data.project();
  const talentPoints = value.pointTypes.find((point) => point.key === "treePoints:0")!;
  expect(value.verifiedTalentRules).toEqual(["talent-node-purchase-conditions", "talent-next-rank-cost", "talent-default-first-rank"]);
  expect(talentPoints).toMatchObject({
    startAmount: 1,
    authoredMaxPoints: 180,
    rawGainRules: [{ trigger: { value: 0, name: "characterLevelUp" }, amount: 3 }],
    baseLevelGrant: { start: 1, perLevel: 3, positiveCap: 180, rule: "talent-base-level-grant" },
    gaps: ["full-earned-total-not-verified"],
  });
  expect(value.pointTypes.find(point => point.key === "treePoints:2")?.baseLevelGrant).toBeNull();
  const registered = data.input.facts.progression.mechanicsRules;
  registered.find(rule => rule.ruleId === "talent-next-rank-cost")!.status = "unknown";
  registered.find(rule => rule.ruleId === "talent-base-level-grant")!.operands.perLevel = 4;
  const partial = data.project();
  expect(partial.verifiedTalentRules).toEqual(["talent-node-purchase-conditions", "talent-default-first-rank"]);
  expect(partial.pointTypes.find(point => point.key === "treePoints:0")?.baseLevelGrant).toBeNull();
});

test("keeps Resurrect's zero-cost rank and CombatState use condition separate from defaults and purchase gates", () => {
  const data = fixture();
  const target = { entityKey: "abilities:279", label: "Resurrect" };
  data.input.facts.progression.facts.push({
    entityKey: target.entityKey, name: target.label, kind: "abilities",
    details: {
      abilityType: { value: 0, name: "Normal" }, learnedByDefault: false, requiresRangedWeapon: false,
      ranks: [{
        rank: 0, unlockCost: 0, activationType: { value: 1, name: "Casted" }, castTime: 5,
        channelTime: 0, cooldown: 0, usesGlobalCooldown: false, minRange: 0, maxRange: 15,
        targetType: { value: 9, name: "TARGET_INSTANT" }, areaRadius: 0, coneDegree: 0, coneRange: 0,
        projectileCount: 1, maxUnitsHit: 1, conditionId: "resurrect-use", effectsApplied: [], casterEffectsApplied: [],
      }],
    },
  });
  data.input.facts.progression.talentNodes.push({
    tree: "talentTrees:0", nodeIndex: 1, nodeType: "ability", target, tier: 1, row: 1, conditionId: null,
  });
  data.conditions.push({
    id: "resurrect-use", semantics: "inline-requirements", sourceFieldPath: "rank.requirements",
    payload: { groups: [{ checkCount: false, requiredCount: 0, requirements: [{ requirementType: "CombatState", conditionRule: "Mandatory" }] }] },
  });

  const resurrect = data.project().trees[0]!.nodes[0]!;
  expect(resurrect).toMatchObject({
    index: 1,
    target: { key: target.entityKey },
    defaultRank: 0,
    rankLimit: 1,
    purchaseCondition: { id: null, groups: null, gaps: ["condition-not-recorded"] },
    ranks: [{
      rank: 1,
      authoredCost: 0,
      useEffectCondition: { groups: [{ requirements: [{ requirementType: "CombatState", conditionRule: "Mandatory" }] }] },
    }],
  });
});

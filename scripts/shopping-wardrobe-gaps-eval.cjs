#!/usr/bin/env node

require('./lib/offline-shopping-boundary.cjs');

const assert = require("assert");
const fs = require("fs");
const Module = require("module");
const path = require("path");
const ts = require("typescript");

global.__DEV__ = false;

require.extensions[".ts"] = function loadTs(module, filename) {
  const source = fs.readFileSync(filename, "utf8");
  const output = ts.transpileModule(source, {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2020,
      esModuleInterop: true,
    },
    fileName: filename,
  }).outputText;
  module._compile(output, filename);
};

const originalResolveFilename = Module._resolveFilename;
Module._resolveFilename = function resolveEvalAliases(request, parent, isMain, options) {
  if (request.startsWith("@/")) {
    return originalResolveFilename.call(
      this,
      path.join(__dirname, "..", request.slice(2)),
      parent,
      isMain,
      options
    );
  }
  return originalResolveFilename.call(this, request, parent, isMain, options);
};

const {
  detectShoppingWardrobeGaps,
  shoppingGapFromInsight,
} = require(path.join(__dirname, "../src/lib/shoppingWardrobeGaps.ts"));
const { analyzeWardrobe } = require(path.join(__dirname, '../shared/wardrobeAnalysis.ts'));

function item(overrides) {
  return {
    id: overrides.id,
    brand: "Test",
    category: "top",
    primaryColor: "white",
    style: "everyday",
    status: "AVAILABLE",
    wearCountSinceWash: 0,
    createdAt: 1,
    ...overrides,
  };
}

function hasGap(gaps, predicate) {
  return gaps.find(predicate);
}

{
  const gaps = detectShoppingWardrobeGaps({
    profilePreferences: {
      styleAesthetics: ["smart casual"],
      occasionPriority: ["workwear"],
      favoriteColors: ["navy"],
      avoidedColors: [],
    },
    wardrobeItems: [
      item({ id: "top-1", category: "top", style: "smart casual", primaryColor: "white" }),
      item({ id: "top-2", category: "top", style: "minimal", primaryColor: "black" }),
      item({ id: "top-3", category: "top", style: "tailored", primaryColor: "blue" }),
      item({ id: "top-4", category: "top", style: "everyday", primaryColor: "cream" }),
      item({ id: "bottom-1", category: "bottom", style: "tailored", primaryColor: "navy" }),
      item({ id: "shoe-1", category: "shoes", style: "clean sneaker", primaryColor: "white" }),
    ],
  });
  // Phase 5 replaced universal minimums with evidence-backed gaps. A complete
  // base plus generic workwear preference does not prove a need to buy a coat.
  assert(!gaps.some(gap => gap.category === 'outerwear'), 'Do not infer cold weather or mandatory layers');
  const missingBottom = detectShoppingWardrobeGaps({ wardrobeItems: [
    item({ id: 'top', name: 'Plain tee', category: 'top', primaryColor: 'black' }),
    item({ id: 'shoes', name: 'Minimal sneakers', category: 'footwear', primaryColor: 'black' }),
  ] });
  assert.strictEqual(missingBottom.length, 1);
  assert.strictEqual(missingBottom[0].category, 'bottoms');
  assert.strictEqual(missingBottom[0].type, 'functional');
  assert.deepStrictEqual(missingBottom[0].evidenceItemIds.sort(), ['shoes', 'top']);
}

{
  const gaps = detectShoppingWardrobeGaps({
    profilePreferences: {
      occasionPriority: ["formal"],
      styleAesthetics: ["polished"],
      favoriteColors: ["black"],
      avoidedColors: [],
    },
    wardrobeItems: [
      item({ id: "shoe-1", category: "shoes", name: "Running shoes", subCategory: "running shoes", primaryColor: "white" }),
      item({ id: "shoe-2", category: "shoes", name: "Gym shoes", subCategory: "gym shoes", primaryColor: "blue" }),
      item({ id: "top-1", category: "top", style: "tailored shirt", primaryColor: "white" }),
      item({ id: "bottom-1", category: "bottom", style: "tailored trouser", primaryColor: "black" }),
    ],
  });
  const smartFootwearGap = hasGap(
    gaps,
    (gap) =>
      gap.category === "footwear" &&
      gap.type === "useful" &&
      gap.explanation.includes("formal") && gap.evidenceItemIds.length === 2
  );
  assert(smartFootwearGap, "Expected smart footwear gap");
}

{
  const gaps = detectShoppingWardrobeGaps({
    wardrobeItems: [
      item({ id: "summer-1", category: "top", style: "linen summer shirt", seasonTags: ["summer"] }),
      item({ id: "summer-2", category: "bottom", style: "lightweight shorts", seasonTags: ["summer"] }),
      item({ id: "summer-3", category: "shoes", style: "casual sandal", seasonTags: ["summer"] }),
    ],
  });
  assert(!gaps.some(gap => gap.category === 'outerwear'), 'Summer tags alone cannot establish current climate');
  const cold = analyzeWardrobe({ items: [
    item({ id: 'top', name: 'Plain tee', category: 'top', primaryColor: 'black' }),
    item({ id: 'bottom', name: 'Trousers', category: 'bottom', primaryColor: 'black' }),
    item({ id: 'shoes', name: 'Sneakers', category: 'footwear', primaryColor: 'black' }),
  ], context: { temperatureC: 2 } });
  const protection = cold.gaps.find(gap => gap.categories.includes('seasonal_protection'));
  assert(protection, 'Explicit cold weather must identify missing protection');
  const mapped = shoppingGapFromInsight(protection);
  assert.strictEqual(mapped.category, 'outerwear');
  assert.strictEqual(mapped.type, 'functional');
  assert.strictEqual(mapped.priorityScore, 75);
  assert.strictEqual(mapped.evidenceKey, protection.evidenceKey);
}

{
  const gaps = detectShoppingWardrobeGaps({
    wardrobeItems: [
      item({ id: "top-1", category: "top", style: "minimal", primaryColor: "white" }),
      item({ id: "top-2", category: "top", style: "smart casual", primaryColor: "blue" }),
      item({ id: "bottom-1", category: "bottom", style: "denim", primaryColor: "blue" }),
      item({ id: "bottom-2", category: "bottom", style: "tailored", primaryColor: "black" }),
      item({ id: "shoe-1", category: "shoes", style: "casual sneaker", primaryColor: "white" }),
      item({ id: "shoe-2", category: "shoes", style: "smart loafer", primaryColor: "black" }),
      item({ id: "outer-1", category: "outerwear", style: "layering jacket", primaryColor: "navy" }),
      item({ id: "accessory-1", category: "accessory", style: "leather belt", primaryColor: "brown" }),
    ],
  });
  assert(
    !gaps.some((gap) => gap.priorityScore >= 70),
    "Balanced closet should not produce noisy high-priority gaps"
  );
}

{
  const gaps = detectShoppingWardrobeGaps({
    profilePreferences: {
      favoriteColors: ["red", "navy"],
      avoidedColors: ["red"],
    },
    wardrobeItems: [
      item({ id: "top-1", category: "top", primaryColor: "white" }),
      item({ id: "top-2", category: "top", primaryColor: "black" }),
      item({ id: "top-3", category: "top", primaryColor: "blue" }),
      item({ id: "top-4", category: "top", primaryColor: "cream" }),
    ],
  });
  assert(
    gaps.every((gap) => !(gap.suggestedColours ?? []).includes("red")),
    "Avoided colours should never be suggested"
  );
}

{
  const gaps = detectShoppingWardrobeGaps({
    wardrobeItems: [
      item({ id: "dup-1", category: "top", primaryColor: "black", style: "minimal tee" }),
      item({ id: "dup-2", category: "top", primaryColor: "black", style: "minimal tee" }),
      item({ id: "dup-3", category: "top", primaryColor: "black", style: "minimal tee" }),
      item({ id: "dup-4", category: "top", primaryColor: "black", style: "minimal tee" }),
      item({ id: "bottom-1", category: "bottom", primaryColor: "blue", style: "denim" }),
    ],
  });
  assert(!gaps.some(gap => gap.type === 'duplicate_heavy_area'), 'Repeated basics are not a purchase gap');
  const footwear = hasGap(gaps, gap => gap.category === 'footwear' && gap.type === 'functional');
  assert(footwear, 'Missing footwear for a known clothing base is actionable evidence');
  assert(footwear.evidenceItemIds.includes('bottom-1'));
}

console.log("shopping wardrobe gaps eval passed");

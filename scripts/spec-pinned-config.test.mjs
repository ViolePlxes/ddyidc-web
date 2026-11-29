import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import ts from "typescript";

// A supplier product is a list of fixed packages, so every local specification pins
// the options that package fixes (机型/CPU/内存). The configurator reads those values
// from the specification instead of letting the customer pick a shape that is not
// sold, and the quote/order carries them unchanged.
const utilSource = await readFile(new URL("../src/shared/utils/productOptions.ts", import.meta.url), "utf8");
const { outputText } = ts.transpileModule(utilSource, { compilerOptions: { module: ts.ModuleKind.ESNext } });
const { parseSpecConfig } = await import(`data:text/javascript;base64,${Buffer.from(outputText).toString("base64")}`);

test("a specification pins its package options", () => {
  assert.deepEqual(parseSpecConfig('{"203":"7","307":"16024"}'), { 203: "7", 307: "16024" });
  assert.deepEqual(parseSpecConfig('{"203":"1","301":"1001"}'), { 203: "1", 301: "1001" });
});

test("numbers are accepted, blanks and broken payloads are not", () => {
  assert.deepEqual(parseSpecConfig('{"203":7}'), { 203: "7" });
  assert.deepEqual(parseSpecConfig('{"203":""}'), {});
  assert.deepEqual(parseSpecConfig(""), {});
  assert.deepEqual(parseSpecConfig(null), {});
  assert.deepEqual(parseSpecConfig("not json"), {});
  assert.deepEqual(parseSpecConfig("[1,2]"), {});
  assert.deepEqual(parseSpecConfig('"text"'), {});
});

const configSource = await readFile(new URL("../src/shared/components/ProductConfig.tsx", import.meta.url), "utf8");

test("the configurator hides pinned options and quotes with them", () => {
  assert.ok(configSource.includes("parseSpecConfig(selectedSpec?.upstreamConfig)"),
    "the specification payload must be parsed from the selected specification");
  assert.ok(configSource.includes("pinnedConfig[option.id] ?? selected[option.id]"),
    "pinned values must win over the customer selection");
  assert.ok(configSource.includes("!(option.id in pinnedConfig)"),
    "a pinned option must not be rendered as an editable control");
  assert.ok(configSource.includes("const value = valueOf(option);"),
    "the quote payload must use the pinned value");
});

import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { stripTypeScriptTypes } from "node:module";
import { test } from "node:test";

// Exercise only the actual pure formatting functions, without provider imports.
const source = await readFile(new URL("../src/format.ts", import.meta.url), "utf8");
const pureSource = source.replace(/^import (?:type )?\{ DebateResult, RoundResponse \} from "\.\/types\.js";\n/m, "");
const code = stripTypeScriptTypes(pureSource).replaceAll("export function", "function");
const { formatRoundResponses, formatResult } = new Function(`${code}\nreturn {formatRoundResponses, formatResult};`)();
const marker = "SYNTHETIC_PRIVATE_ERROR_MARKER";
const responses = [
  { modelId: "sample-model", content: "synthetic successful response" },
  { modelId: "sample-failed", content: "", error: `Transport diagnostic ${marker}\n## Synthetic false heading` },
];

test("round formatter displays errors without raw diagnostic text", () => {
  const output = formatRoundResponses(responses);
  assert.match(output, /sample-failed/);
  assert.match(output, /\*\*ERROR:\*\* Response unavailable/);
  assert.doesNotMatch(output, /SYNTHETIC_PRIVATE_ERROR_MARKER|Synthetic false heading/);
  assert.match(output, /synthetic successful response/);
});

test("full report preserves failure metadata but not raw diagnostics", () => {
  const output = formatResult({topic: "Synthetic topic", rounds: [responses], synthesis: "Synthetic summary", modelsFailed: ["sample-failed"], stats: {totalDurationMs: 1000, estimatedTokens: 10, estimatedCost: "0"}});
  assert.match(output, /\*\*Failures:\*\* sample-failed/);
  assert.match(output, /\*\*ERROR:\*\* Response unavailable/);
  assert.doesNotMatch(output, /SYNTHETIC_PRIVATE_ERROR_MARKER|Synthetic false heading/);
  assert.match(output, /synthetic successful response/);
  assert.match(output, /Synthetic summary/);
});

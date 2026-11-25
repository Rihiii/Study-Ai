import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const source = await readFile(new URL("../supabase/functions/studyai-chat/index.ts", import.meta.url), "utf8");

test("Cloudflare chat fallback receives the same per-user study memory as primary providers", () => {
  const start = source.indexOf("async function cloudflareChat");
  const end = source.indexOf("\n}\n", start);
  assert.notEqual(start, -1);
  assert.notEqual(end, -1);
  const implementation = source.slice(start, end);
  assert.match(implementation, /tutorPrompt\(messages, memory, studyContext\)/);
});

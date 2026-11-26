import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import {
  summarizeImprovementSignals,
  buildImprovementPrompt,
  normalizeImprovementDrafts
} from "../src/lib/improvementEngine.js";

const observations = [
  { signal_type: "empty_answer", priority: "high", status: "detected", title: "空回答", summary: "応答が空", created_at: "2026-11-25T10:00:00Z" },
  { signal_type: "empty_answer", priority: "medium", status: "reviewed", title: "空回答", summary: "本文なし", created_at: "2026-11-25T11:00:00Z" },
  { signal_type: "unknown_request_fallback", priority: "low", status: "resolved", title: "解決済み", summary: "除外される" },
  { signal_type: "unexpected_signal", priority: "high", status: "detected", title: "未知", summary: "除外される" }
];

test("improvement evidence is grouped without sending raw conversations", () => {
  const groups = summarizeImprovementSignals(observations);
  assert.equal(groups.length, 1);
  assert.equal(groups[0].count, 2);
  const prompt = buildImprovementPrompt(observations);
  assert.match(prompt, /JSON配列/);
  assert.doesNotMatch(prompt, /除外される/);
});

test("proposal output is allowlisted, bounded, and remains a draft", () => {
  const response = JSON.stringify([{
    signalType: "empty_answer",
    title: "空回答の再発を減らす",
    summary: "回答本文が空のケースを調査する。",
    priority: "high",
    confidence: "medium",
    riskLevel: "high",
    riskReason: "チャット応答の安定性に影響する。",
    implementationPlan: ["応答検証を確認する。"],
    testPlan: ["空応答をエラーとして扱う。"]
  }, {
    signalType: "unknown_signal",
    title: "不正な提案",
    summary: "許可されない種類",
    implementationPlan: ["x"],
    testPlan: ["y"]
  }]);
  const drafts = normalizeImprovementDrafts(response, observations);
  assert.equal(drafts.length, 1);
  assert.equal(drafts[0].status, "draft");
  assert.deepEqual(drafts[0].targetFiles, ["src/lib/aiRepository.js", "supabase/functions/studyai-chat/index.ts"]);
  assert.match(drafts[0].codeGenerationPrompt, /人間の承認なしにGitHubへ書き込まない/);
});

test("invalid AI output produces no proposals", () => {
  assert.deepEqual(normalizeImprovementDrafts("not json", observations), []);
});

test("proposal persistence is host-gated and only creates review drafts", async () => {
  const edge = await readFile(new URL("../supabase/functions/studyai-host-dashboard/index.ts", import.meta.url), "utf8");
  const app = await readFile(new URL("../src/App.jsx", import.meta.url), "utf8");
  assert.match(edge, /if \(!isHost\) return json/);
  assert.match(edge, /save_improvement_proposals/);
  assert.match(edge, /admin\.from\("ai_improvement_proposals"\)[\s\S]*?\.insert\(rows\)/);
  assert.match(edge, /status: "draft"/);
  assert.doesNotMatch(edge, /git\.push|createCommit|applySourceCode/);
  assert.match(app, /コードは変更されていません/);
});

test("chat failures create privacy-limited improvement signals with throttling", async () => {
  const usage = await readFile(new URL("../supabase/functions/_shared/usageLogger.ts", import.meta.url), "utf8");
  const chat = await readFile(new URL("../supabase/functions/studyai-chat/index.ts", import.meta.url), "utf8");
  assert.match(usage, /recordImprovementObservation/);
  assert.match(usage, /15 \* 60_000/);
  assert.match(chat, /recordFallbackIfNeeded\(userId, result\.answer\)/);
  assert.match(chat, /signalType: "empty_answer"/);
  assert.doesNotMatch(chat, /metrics:\s*\{[^}]*userMessage/);
});

test("proposal review is host-only, validates state, and never applies source code", async () => {
  const edge = await readFile(new URL("../supabase/functions/studyai-host-dashboard/index.ts", import.meta.url), "utf8");
  const app = await readFile(new URL("../src/App.jsx", import.meta.url), "utf8");
  const repository = await readFile(new URL("../src/lib/hostRepository.js", import.meta.url), "utf8");
  assert.match(edge, /if \(!isHost\) return json/);
  assert.match(edge, /update_improvement_proposal_status/);
  assert.match(edge, /!\["draft", "approved", "rejected"\]\.includes\(status\)/);
  assert.match(edge, /\.update\(\{ status, updated_at: new Date\(\)\.toISOString\(\) \}\)/);
  assert.match(edge, /\.eq\("id", proposalId\)/);
  assert.match(app, /reviewImprovementProposal\(row\.id, "approved"\)/);
  assert.match(app, /reviewImprovementProposal\(row\.id, "rejected"\)/);
  assert.match(app, /reviewImprovementProposal\(row\.id, "draft"\)/);
  assert.match(repository, /updateImprovementProposalStatus/);
  assert.doesNotMatch(edge, /git\.push|createCommit|applySourceCode/);
});

test("V3 improvement workflow migration creates protected tables and valid review states", async () => {
  const migration = await readFile(new URL("../supabase/migrations/202611260001_create_ai_improvement_workflow.sql", import.meta.url), "utf8");
  assert.match(migration, /create table if not exists public\.ai_improvement_observations/);
  assert.match(migration, /create table if not exists public\.ai_improvement_proposals/);
  assert.match(migration, /enable row level security/);
  assert.match(migration, /status in \('draft', 'approved', 'rejected', 'applied'\)/);
  assert.match(migration, /revoke all on public\.ai_improvement_proposals from anon/);
});


test("improvement observations can be reviewed by hosts with an auditable status", async () => {
  const edge = await readFile(new URL("../supabase/functions/studyai-host-dashboard/index.ts", import.meta.url), "utf8");
  const app = await readFile(new URL("../src/App.jsx", import.meta.url), "utf8");
  const repository = await readFile(new URL("../src/lib/hostRepository.js", import.meta.url), "utf8");
  const migration = await readFile(new URL("../supabase/migrations/202611260001_create_ai_improvement_workflow.sql", import.meta.url), "utf8");
  assert.match(edge, /update_improvement_observation_status/);
  assert.match(edge, /!\["detected", "reviewed", "resolved", "ignored"\]\.includes\(status\)/);
  assert.match(edge, /reviewed_at: status === "detected" \? null/);
  assert.match(edge, /reviewed_by: status === "detected" \? null : user\.id/);
  assert.match(edge, /admin\.from\("ai_improvement_observations"\)[\s\S]*?\.update\(/);
  assert.match(app, /reviewImprovementObservation\(row\.id, "reviewed"\)/);
  assert.match(app, /reviewImprovementObservation\(row\.id, "resolved"\)/);
  assert.match(app, /reviewImprovementObservation\(row\.id, "ignored"\)/);
  assert.match(repository, /updateImprovementObservationStatus/);
  assert.match(migration, /reviewed_at timestamptz/);
  assert.match(migration, /reviewed_by uuid references auth\.users/);
  assert.doesNotMatch(edge, /git\.push|createCommit|applySourceCode/);
});

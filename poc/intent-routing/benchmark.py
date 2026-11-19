#!/usr/bin/env python3
"""Offline-only intent routing benchmark. Does not import or modify production runtime."""
from __future__ import annotations

import json
import statistics
import subprocess
import sys
import time
import threading

import psutil
from pathlib import Path

from sentence_transformers import SentenceTransformer, util

ROOT = Path(__file__).resolve().parents[2]
POC = Path(__file__).resolve().parent
DATASET = POC / "dataset.jsonl"
MODEL_NAME = "sentence-transformers/paraphrase-multilingual-MiniLM-L12-v2"

PROTOTYPES = {
    "question": [
        "練習問題やクイズを作成して出題する依頼",
        "指定した教科や単元から問題を生成してほしい",
    ],
    "greeting": [
        "こんにちは、おはよう、こんばんはなどの挨拶",
        "会話の最初にする挨拶や呼びかけ",
    ],
    "explain": [
        "学習内容や用語、仕組みについて説明や解説を求める質問",
        "教科の内容が分からないので意味や理由を知りたい",
    ],
    "study_advice": [
        "勉強方法や暗記方法、学習計画について助言を求める",
        "効率よく勉強する方法を相談する",
    ],
    "weakness": [
        "自分の苦手分野や弱点を調べて分析してほしい",
        "間違えやすい単元や復習すべき分野を知りたい",
    ],
    "analysis": [
        "学習履歴や成績、教科別正答率を分析してほしい",
        "自分の勉強状況や学習データを確認したい",
    ],
    "general": [
        "特定の学習機能ではない一般的な雑談や会話",
        "相手への短い呼びかけや相談の前置き",
    ],
}

def accuracy(rows, key):
    return sum(row[key] == row["label"] for row in rows) / max(1, len(rows))

def main():
    rows = [json.loads(line) for line in DATASET.read_text(encoding="utf-8").splitlines() if line.strip()]
    baseline_raw = subprocess.check_output(
        ["node", str(POC / "baseline.mjs")], cwd=ROOT, text=True
    )
    baseline = json.loads(baseline_raw)
    baseline_by_id = {row["id"]: row for row in baseline}

    process = psutil.Process()
    baseline_rss_mb = process.memory_info().rss / (1024 * 1024)
    peak_rss = [process.memory_info().rss]
    sampling = [True]
    def sample_memory():
        while sampling[0]:
            try:
                peak_rss[0] = max(peak_rss[0], process.memory_info().rss)
            except psutil.Error:
                pass
            time.sleep(0.02)
    sampler = threading.Thread(target=sample_memory, daemon=True)
    cpu_before = process.cpu_times()
    sampler.start()

    print(f"Loading local model: {MODEL_NAME}", flush=True)
    load_start = time.perf_counter()
    model = SentenceTransformer(MODEL_NAME, device="cpu")
    model_load_ms = (time.perf_counter() - load_start) * 1000

    labels = list(PROTOTYPES)
    prototype_texts = [text for label in labels for text in PROTOTYPES[label]]
    prototype_embeddings = model.encode(
        prototype_texts, convert_to_tensor=True, normalize_embeddings=True
    )
    grouped = {}
    cursor = 0
    for label in labels:
        count = len(PROTOTYPES[label])
        grouped[label] = prototype_embeddings[cursor:cursor + count].mean(dim=0)
        cursor += count
    grouped_matrix = model.encode(
        [f"{label}" for label in labels], convert_to_tensor=True,
        normalize_embeddings=True
    )  # retained only as a diagnostic; actual prototypes are used below

    embedding_rows = []
    for row in rows:
        start = time.perf_counter()
        query_embedding = model.encode(
            row["text"], convert_to_tensor=True, normalize_embeddings=True
        )
        scores = {
            label: float(util.cos_sim(query_embedding, vector).item())
            for label, vector in grouped.items()
        }
        prediction = max(scores, key=scores.get)
        latency_ms = (time.perf_counter() - start) * 1000
        embedding_rows.append({**row, "prediction": prediction, "latencyMs": latency_ms, "scores": scores})

    baseline_rows = [{**row, "prediction": baseline_by_id[row["id"]]["prediction"],
                      "latencyMs": baseline_by_id[row["id"]]["latencyMs"]} for row in rows]

    def summary(name, data):
        latencies = [item["latencyMs"] for item in data]
        return {
            "method": name,
            "accuracyPercent": round(accuracy(data, "prediction") * 100, 2),
            "averageInferenceMs": round(statistics.mean(latencies), 3),
            "medianInferenceMs": round(statistics.median(latencies), 3),
            "maxInferenceMs": round(max(latencies), 3),
            "correct": sum(item["prediction"] == item["label"] for item in data),
            "total": len(data),
        }

    report = {
        "model": MODEL_NAME,
        "device": "cpu",
        "modelLoadMs": round(model_load_ms, 2),
        "baseline": summary("existing_analyzeIntent_rules", baseline_rows),
        "embedding": summary("multilingual_minilm_prototype_similarity", embedding_rows),
        "acceptance": {
            "accuracyGainAtLeast5PercentagePoints": (
                accuracy(embedding_rows, "prediction") - accuracy(baseline_rows, "prediction")
            ) >= 0.05,
            "embeddingAverageAtMost200ms": statistics.mean(
                item["latencyMs"] for item in embedding_rows
            ) <= 200,
            "embeddingAverageAtMost2xBaseline": statistics.mean(
                item["latencyMs"] for item in embedding_rows
            ) <= max(0.001, statistics.mean(item["latencyMs"] for item in baseline_rows)) * 2,
            "productionIntegrated": False,
        },
        "results": [
            {
                "id": row["id"], "text": row["text"], "label": row["label"],
                "baselinePrediction": baseline_by_id[row["id"]]["prediction"],
                "embeddingPrediction": next(item["prediction"] for item in embedding_rows if item["id"] == row["id"]),
            } for row in rows
        ],
        "note": "Small manually labelled pilot dataset; results are exploratory and not a production adoption decision.",
    }
    sampling[0] = False
    sampler.join(timeout=1)
    cpu_after = process.cpu_times()
    report["resourceUsage"] = {
        "baselineRssMB": round(baseline_rss_mb, 2),
        "peakRssMB": round(peak_rss[0] / (1024 * 1024), 2),
        "cpuTimeSeconds": round(
            (cpu_after.user + cpu_after.system) - (cpu_before.user + cpu_before.system), 3
        ),
        "measurementNote": "Peak RSS sampled every 20ms for this process; includes model loading and inference.",
    }
    output = POC / "latest-report.json"
    output.write_text(json.dumps(report, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(json.dumps(report, ensure_ascii=False, indent=2))
    print(f"\nSaved: {output}")

if __name__ == "__main__":
    main()

# StudyAI intent-routing embedding PoC

## Isolation guarantee
- This directory is an offline experiment only.
- No production source file is changed.
- No API key, Gemini endpoint, Supabase client, or network service is called by the benchmark.
- The only production module imported is the existing pure `analyzeIntent()` function for baseline measurement.
- The embedding model is downloaded once by Sentence Transformers when first run, then inference is local CPU-only.

## What is being compared
1. Baseline: the exact current `analyzeIntent()` rule-based intent classifier in `src/ai/aiEngine.js`.
2. Candidate: multilingual MiniLM sentence embeddings compared against fixed Japanese intent descriptions by cosine similarity.

Important: the inspected current intent classifier is keyword/rule based, not TF-IDF. Do not label its measurements as TF-IDF. If a separate TF-IDF router is found later, add it as a third baseline.

## Dataset
`dataset.jsonl` is a small manually labelled pilot set based partly on non-sensitive examples from the user's own unknown-phrase fallback reports and partly on controlled paraphrases. Labels are expected route intents. Expand and review labels before drawing conclusions.

## Run (Python 3.10+ and Node.js)
```bash
cd poc/intent-routing
python -m venv .venv
# macOS/Linux:
source .venv/bin/activate
# Windows PowerShell:
# .venv\Scripts\Activate.ps1
pip install -r requirements.txt
python benchmark.py
```

First run downloads `sentence-transformers/paraphrase-multilingual-MiniLM-L12-v2`. This is a one-time model download; subsequent inference is local. For a fully air-gapped run, pre-cache the model first and use the local cache.

## Metrics and decision rules
- Accuracy: exact match against manually reviewed intent labels.
- Inference latency: per-query model encoding/classification; model download and model-load time are reported separately.
- The candidate must improve accuracy by at least 5 percentage points, average latency must be no more than both 2x baseline and 200ms.
- CPU/RAM peak measurement is not yet included in this first script; capture it in a follow-up run on the actual target device before any adoption decision.
- This pilot dataset is small and not statistically sufficient for production adoption.

No production integration, dependency change, deployment, or automatic model activation is performed.

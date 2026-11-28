# Benchmark v1 results: Farhang vs three LLMs (2026-11-28)

**Benchmark:** `benchmark/v1`, frozen with owner approval: 72 human-written Urdish / English
banking messages from 7 writers never used for training or tuning (all 15 intents, 10 CRITICAL).
Labels: integrator + blind second annotator (Cohen's kappa 0.934) + owner native-speaker review.
Scored by `benchmark/referee.py`; full tables in `scores.md` / `scores.json`.

**Systems:** Farhang (CPU, TF-IDF + concept rules, alpha 0.8, tau 0.60 tuned on the human dev split
only) and three LLMs via OpenRouter, zero-shot with the same masked input and one fixed prompt
(ADR-0014): DeepSeek v4.1 Flash, Qwen 3.8 27B, Gemma 4 31B. Providers were not pinned (the runner's
pin option is not in OpenRouter's format); the serving provider of every request is recorded in
`results/metrics/llm-*.jsonl`. Total LLM spend: USD 0.051.

## Each system alone

| System | Intent accuracy [95% CI] | CRITICAL recall | LLM calls / 1k | Cost / 1k msgs (USD) | p50 latency |
|---|---|---|---|---|---|
| **Farhang** | 0.847 [0.764, 0.931] | **1.00 (10/10)** | **139** | **0** | **2.7 ms** |
| DeepSeek v4.1 Flash | 0.944 [0.889, 0.986] | 0.90 (9/10) | 1,000 | 0.117 | 1,576 ms |
| Gemma 4 31B | **0.986** [0.958, 1.000] | 0.90 (9/10) | 1,000 | 0.240 | 2,174 ms |
| Qwen 3.8 27B | 0.931 [0.861, 0.986] | 0.90 (9/10) | 1,000 | 0.355 | 1,669 ms |

Paired exact McNemar (Farhang vs LLM): DeepSeek p = 0.039, Gemma p = 0.006, Qwen p = 0.070. **The
LLMs are more accurate than Farhang alone**; the difference is significant for DeepSeek and Gemma.

## Farhang as the front layer (the intended deployment, H1)

Farhang answers what it is confident about (HANDLE 51), escalates CRITICAL to humans (11) and sends
the rest to the LLM (10 of 72 = 14%). Accuracy of that cascade:

| Cascade | Intent accuracy | LLM calls | CRITICAL recall |
|---|---|---|---|
| Farhang -> DeepSeek | 0.931 | 14% | 1.00 |
| Farhang -> Gemma | 0.931 | 14% | 1.00 |
| Farhang -> Qwen | 0.917 | 14% | 1.00 |

Reading: with the front layer, about **86% of messages never reach an LLM**, accuracy is within
1-6 points of LLM-only, and every fraud / unauthorised message is escalated. Each LLM alone missed
one CRITICAL message (ur-000040, a recurring deduction the customer says they never signed up for).
That item's gold label (unauthorized_transaction) came from adjudication under the guidelines'
"customer denies authorising -> unauthorized" rule; all three LLMs read it as a charges dispute, so
this single difference depends on that labelling rule.

## Limitations

72 items from 7 writers is small: confidence intervals are wide and per-intent results rest on 3-7
items. Messages were written to scenario prompts, not taken from real traffic, so shares and costs
describe this collection, not production. Costs use OpenRouter list prices at run time and exclude
Farhang's hosting. Farhang's tau and the human weight were tuned on 42 dev messages.

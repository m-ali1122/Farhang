"""Score Farhang as the front layer for each LLM (UC-12, H1) and write a figure for the console.

Cascade rule: items Farhang routes to the LLM take that LLM's intent; every other item keeps
Farhang's intent (HANDLE answers it, HUMAN escalates it). CRITICAL recall and LLM calls come
from Farhang's own urgency and routes, because the LLM only sees routed items.
Item-level bootstrap (2,000 resamples, seed 13) gives the 95% intervals.

  python benchmark/cascade.py --benchmark benchmark/v1 --results results
"""
from __future__ import annotations

import argparse
import json
import random
import sys
from pathlib import Path


_NAMES = {"deepseek/deepseek-v4.1-flash": "DeepSeek v4.1 Flash", "google/gemma-4-31b-it": "Gemma 4 31B",
          "qwen/qwen3.8-27b": "Qwen 3.8 27B"}


def _jsonl(path: Path) -> dict[str, dict]:
    rows = [json.loads(x) for x in path.read_text(encoding="utf-8").splitlines() if x.strip()]
    return {r["item_id"]: r for r in rows}


def _ci(flags: list[int], rng: random.Random, n_boot: int = 2000) -> dict[str, float]:
    n = len(flags)
    means = sorted(sum(flags[rng.randrange(n)] for _ in range(n)) / n for _ in range(n_boot))
    return {"value": round(sum(flags) / n, 4), "ci_low": round(means[int(0.025 * n_boot)], 4),
            "ci_high": round(means[int(0.975 * n_boot) - 1], 4)}


def cascade(bench: Path, results: Path) -> dict:
    gold = {g["item_id"]: g for g in json.loads((bench / "gold.json").read_text(encoding="utf-8"))}
    scores = json.loads((results / "v1" / "scores.json").read_text(encoding="utf-8"))
    far = _jsonl(results / "predictions" / "farhang.jsonl")
    ids = sorted(gold)
    routed = [i for i in ids if far[i]["route"] == "LLM"]
    critical = [i for i in ids if gold[i]["urgency"] == "CRITICAL"]
    out = {"benchmark": scores["benchmark"], "n_items": len(ids), "rule": __doc__.split("\n\n")[1].replace("\n", " "),
           "front_layer": {"llm_share": round(len(routed) / len(ids), 4),
                           "critical_recall": sum(far[i]["urgency"] == "CRITICAL" for i in critical) / len(critical),
                           "critical_items": len(critical)},
           "systems": []}
    for name, sysd in scores["systems"].items():
        m = sysd["metrics"]
        out["systems"].append({"id": name, "kind": "farhang" if name == "farhang" else "llm",
                               "label": "Farhang" if name == "farhang" else _NAMES.get(name.split("-", 1)[1], name),
                               "intent_accuracy": m["intent"]["accuracy"],
                               "critical_recall": m["urgency"]["critical_recall"],
                               "llm_calls_per_1000": m["efficiency"]["llm_calls_per_1000"]["value"],
                               "cost_per_1000_usd": m["efficiency"]["cost_per_1000"]["value"],
                               "p50_latency_ms": m["efficiency"]["p50_latency_ms"]["value"]})
        if name == "farhang":
            continue
        llm = _jsonl(results / "predictions" / f"{name.replace('/', '-')}.jsonl")
        flags = [int((llm[i]["intent"] if far[i]["route"] == "LLM" else far[i]["intent"]) == gold[i]["intent"]) for i in ids]
        out["systems"].append({"id": f"cascade:{name}", "kind": "cascade", "label": f"Farhang → {_NAMES.get(name.split('-', 1)[1], name)}",
                               "intent_accuracy": _ci(flags, random.Random(13)),
                               "critical_recall": out["front_layer"]["critical_recall"],
                               "llm_calls_per_1000": round(1000 * len(routed) / len(ids), 1)})
    return out


def main(argv: list[str]) -> int:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--benchmark", type=Path, default=Path("benchmark/v1"))
    ap.add_argument("--results", type=Path, default=Path("results"))
    a = ap.parse_args(argv)
    fig = cascade(a.benchmark, a.results)
    out = a.results / "v1" / "figures" / "cascade.json"
    out.parent.mkdir(parents=True, exist_ok=True)
    out.write_text(json.dumps(fig, indent=1, ensure_ascii=False) + "\n", encoding="utf-8")
    for s in fig["systems"]:
        acc = s["intent_accuracy"]
        sys.stdout.write(f"{s['label']:<32} acc={acc['value']:.4f} [{acc['ci_low']:.3f},{acc['ci_high']:.3f}] "
                         f"crit={s['critical_recall'] if not isinstance(s['critical_recall'], dict) else s['critical_recall']['value']} "
                         f"llm/1k={s['llm_calls_per_1000']}\n")
    return 0


if __name__ == "__main__":
    raise SystemExit(main(sys.argv[1:]))

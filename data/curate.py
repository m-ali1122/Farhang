"""Apply the human label review to cleaned form messages (WP-D2).

Reads `data/human/<lang>/messages_raw.jsonl` (from data/clean.py) and `curation.tsv` (reviewed
drop/relabel decisions with reasons), flags messages that near-copy the scenario prompt shown in the
form (`data/forms/form_prompts_<lang>.txt`; difflib ratio >= 0.8 after normalising case, spaces and
punctuation), and writes `data/human/<lang>/messages.jsonl`, the input of data/splits.py.
Notes record provenance: `intent_from_scenario`, `relabelled: <reason>`, and `prompt_copy`.
Standard library only. Deterministic.

  python data/curate.py --lang ur
"""
from __future__ import annotations

import argparse
import difflib
import json
import re
import sys
from collections import Counter
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
_URGENCY = {"fraud_report": "CRITICAL", "unauthorized_transaction": "CRITICAL", "transfer_failed": "HIGH",
            "card_block": "HIGH", "refund_request": "HIGH", "account_blocked": "HIGH"}


def _norm(text: str) -> str:
    return " ".join(re.sub(r"[^a-z0-9 ]+", " ", text.lower()).split())


def curate(lang: str, root: Path = ROOT, threshold: float = 0.8) -> dict:
    base = root / "data" / "human" / lang
    raw = [json.loads(line) for line in (base / "messages_raw.jsonl").read_text(encoding="utf-8").splitlines() if line.strip()]
    decisions: dict[str, tuple[str, str, str]] = {}
    for line in (base / "curation.tsv").read_text(encoding="utf-8").splitlines():
        if not line.strip() or line.startswith("#") or line.startswith("msg_id"):
            continue
        cols = (line.split("\t") + ["", "", ""])[:4]
        decisions[cols[0]] = (cols[1], cols[2], cols[3])
    prompts = [ln for ln in (root / "data" / "forms" / f"form_prompts_{lang}.txt").read_text(encoding="utf-8").splitlines()
               if ln.strip() and not ln.startswith("#")]
    scenario_of = {}  # the scenario prompt each raw label came from
    intents_in_order = ["balance_inquiry", "transfer_failed", "card_block", "card_activation_pin", "refund_request",
                        "fraud_report", "unauthorized_transaction", "account_blocked", "login_otp_issue",
                        "bill_payment_issue", "charges_dispute", "statement_request", "complaint_status",
                        "talk_to_human", "out_of_scope"]
    for i, intent in enumerate(intents_in_order):
        scenario_of[intent] = prompts[i]
    out, stats = [], Counter()
    for rec in raw:
        action, new_intent, reason = decisions.get(rec["msg_id"], ("keep", "", ""))
        if action == "drop":
            stats["dropped"] += 1
            continue
        prompt = scenario_of[rec["intent"]]
        rec = dict(rec)
        notes = ["intent_from_scenario"]
        if action == "relabel":
            rec["intent"] = new_intent
            rec["urgency"] = _URGENCY.get(new_intent, "NORMAL")
            notes = [f"relabelled: {reason}"]
            stats["relabelled"] += 1
        if difflib.SequenceMatcher(None, _norm(rec["text"]), _norm(prompt)).ratio() >= threshold:
            notes.append("prompt_copy")
            stats["prompt_copy"] += 1
        rec["notes"] = "; ".join(notes)
        out.append(rec)
    with (base / "messages.jsonl").open("w", encoding="utf-8", newline="\n") as fh:
        for rec in out:
            fh.write(json.dumps(rec, ensure_ascii=False) + "\n")
    stats["kept"] = len(out)
    stats["writers"] = len({r["writer_id"] for r in out})
    return {**dict(stats), "per_intent": dict(sorted(Counter(r["intent"] for r in out).items()))}


def main(argv: list[str]) -> int:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--lang", default="ur")
    a = ap.parse_args(argv)
    sys.stdout.write(json.dumps(curate(a.lang)) + "\n")
    return 0


if __name__ == "__main__":
    raise SystemExit(main(sys.argv[1:]))

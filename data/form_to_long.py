"""Convert the team's Google Form export (one column per scenario) to the long CSV template.

The form has no writer code, so each response row (one respondent) gets a stable random
4-character code derived from a salted hash of its timestamp; the salt is NOT committed, so
codes cannot be traced back to a submission time. Columns 2..16 are scenarios 1..15 in the order
of `data/forms/writer_brief_ur.md` (the same order as `_INTENTS` in `data/clean.py`).

  python data/form_to_long.py --in <form export.csv> --out <long.csv> --salt <secret> [--lang ur]
Then: python data/clean.py --in <long.csv> --lang ur --out data/human/ur/messages_raw.jsonl
"""
from __future__ import annotations

import argparse
import csv
import hashlib
import sys
from pathlib import Path

_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"


def _code(timestamp: str, salt: str, used: set[str]) -> str:
    n = 0
    while True:
        h = int(hashlib.sha256(f"{salt}|{timestamp}|{n}".encode()).hexdigest(), 16)
        code = "".join(_ALPHABET[(h >> (5 * i)) % len(_ALPHABET)] for i in range(4))
        if code not in used:
            used.add(code)
            return code
        n += 1


def convert(src: Path, out: Path, salt: str, lang: str) -> dict[str, int]:
    rows = list(csv.reader(src.open(encoding="utf-8-sig", newline="")))
    header, body = rows[0], rows[1:]
    if len(header) != 16:
        raise SystemExit(f"expected Timestamp + 15 scenario columns, got {len(header)} columns")
    used: set[str] = set()
    n = 0
    with out.open("w", encoding="utf-8", newline="") as fh:
        w = csv.writer(fh)
        w.writerow(["writer_id", "scenario_no", "text", "region", "lang", "timestamp"])
        for row in body:
            code = _code(row[0], salt, used)
            for col in range(1, 16):
                text = row[col].strip() if col < len(row) else ""
                if text:
                    w.writerow([code, col, text, "", lang, ""])
                    n += 1
    return {"respondents": len(body), "messages": n}


def main(argv: list[str]) -> int:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--in", dest="src", type=Path, required=True)
    ap.add_argument("--out", type=Path, required=True)
    ap.add_argument("--salt", required=True)
    ap.add_argument("--lang", default="ur")
    a = ap.parse_args(argv)
    sys.stdout.write(f"{convert(a.src, a.out, a.salt, a.lang)}\n")
    return 0


if __name__ == "__main__":
    raise SystemExit(main(sys.argv[1:]))

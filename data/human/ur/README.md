# Human Urdish messages (team Google Form, 2026-11-28)

**What:** customer-support messages written by people, in their own Roman Urdu / English style, for
15 banking scenarios (prompts: `data/forms/form_prompts_ur.txt`). This is the only human-written
Urdish data in the project and the source of the frozen benchmark.

**How it was collected:** the team shared a Google Form on 2026-11-28; 25 people answered, one
free-text message per scenario. Writers were asked not to use real personal data. No names or
contact details were collected; each response row gets a random 4-character writer code
(`data/form_to_long.py`, salted hash of the submission time; the salt is not committed).

**Pipeline (reproducible):**
1. `data/form_to_long.py`: form export -> long CSV (writer code, scenario number, text).
2. `data/clean.py`: whitespace, exact de-duplication (16 removed), real-looking PII replaced by
   the canary values (1 replacement) -> `messages_raw.jsonl` (348 messages, 25 writers).
3. Label review -> `curation.tsv`: every drop or relabel with its reason (57 dropped: survey-style
   answers from 4 respondents who misread the form, copied prompt text, unlabelable fragments;
   6 relabelled to the intent the message actually expresses). Applied by `data/curate.py` ->
   `messages.jsonl` (291 messages, 24 writers). `prompt_copy` marks messages that near-copy the
   scenario prompt (difflib ratio >= 0.8; 57 messages).
4. `data/splits.py --lang ur --fractions 0.50 0.15 0.35` -> `data/splits/ur/` (writer-disjoint):
   train 149 messages / 11 writers, dev 42 / 5, test 72 / 7. Prompt copies are removed from test
   (27), never moved to another split. Manifest with writers, counts and digests in
   `data/splits/ur/manifest.json`.

**Labels:** intent = the scenario the message was written for, unless relabelled in
`curation.tsv`; urgency = the intent default (fraud and unauthorised transactions CRITICAL). The
review was done by the integrator against `data/guidelines.md`; a second annotator has not yet
checked them (no agreement figure). Token-level language labels were not collected.

**Limitations:** small (7 test writers, 3-4 messages per intent in test, so confidence intervals
are wide); written to scenario prompts, so it estimates performance on this collection protocol,
not real traffic; about 55% of messages are mostly English; a few messages contain a first name
of a contact (no surnames, numbers or addresses).

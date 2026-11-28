# External benchmarks (public, human-made datasets)

These complement the frozen in-domain benchmark (`benchmark/v1`, human-written Urdish banking
messages). They test whether Farhang generalises beyond its own data. The raw datasets are **not
committed**; the scripts in `benchmark/external/` rebuild every number from the public sources.
Licences: `data/LICENSES.md`. All numbers below were produced on 2026-11-28.

## 1. Spelling normalisation on real Roman Urdu (Dakshina v1.0, Google Research, CC BY-SA 4.0)

Native speakers romanized Urdu Wikipedia sentences. Aligning native-script and romanized words gives,
for each Urdu word, the spellings people actually used. Pairs: *same* = two romanizations of one Urdu
word; *different* = romanizations of two different words that share a phonetic key (hard negatives).

| Protocol | Pack lexicon | Recall | Precision | Unknown surfaces |
|---|---|---|---|---|
| Sentence split (corpus adaptation: learn groups from half the sentences, test on the other half) | before | 0.0524 | 0.8462 | 0.8931 |
| | after adding the fit half's groups | **0.5711** | **0.9587** | **0.4796** |
| Word split (unseen words: no test word in any fit sentence) | before | 0.0379 | 0.7826 | 0.9126 |
| | after adding the word-split fit half | 0.0533 | 0.8000 | 0.8710 |

Reading: Farhang adapts strongly when given text from a new domain (recall x11 at 0.96 precision),
but it does **not** yet infer equivalence for words absent from its lexicon. Normalisation is
lexicon-driven by design (ADR-0003); this is a stated limitation. The committed pack contains the
sentence-split fit half only (`dakshina_by_sentence.json` is the post-adaptation result).

## 2. English banking intent (Banking77, PolyAI, CC BY 4.0; human-written queries)

20 of the 77 labels map one-to-one to Farhang intents (`benchmark/external/banking77.py`); 800 test
queries. Balance, statements, human hand-off and fraud *calls* have no Banking77 counterpart.

| Run | Accuracy | HANDLE precision | HANDLE coverage | Unauthorised-transaction escalation recall |
|---|---|---|---|---|
| Zero-shot (no Banking77 data) | 0.6175 | 0.8251 | 0.5575 | 0.5083 |
| Trained with the mapped Banking77 **train** split (test split never seen) | **0.955** | **0.9739** | 0.8137 | **0.925** |

## 3. Downstream: abusive-language detection (RUHSOLD, MIT; tweets, 3 annotators)

Same TF-IDF + logistic-regression classifier on raw vs Farhang-normalised text; train -> labelled
validation split (the published test split has no labels). Macro-F1 with bootstrap 95% CI.

| Features | Raw | Normalised |
|---|---|---|
| word 1-2 grams | 0.8425 [0.816, 0.867] | 0.8443 [0.817, 0.869] |
| char 2-5 grams | 0.8700 [0.846, 0.892] | 0.8752 [0.851, 0.898], vocabulary 51,122 -> 42,977 |

Reading: no significant change. Farhang's preprocessing does not hurt an unrelated task and shrinks
the character feature space by 16%, but a classifier with 7k labelled tweets already learns the
spelling variation it needs.

## 4. Classifier comparison (same data; Banking77 test and held-out Urdish gen_6)

| Model | Banking77 acc | Urdish gen_6 acc | p50 latency |
|---|---|---|---|
| TF-IDF char n-grams + concepts (default) | 0.950 | 0.861 | ~2.5 ms |
| Frozen multilingual MiniLM embeddings | 0.949 | 0.813 | ~26 ms |
| Hybrid (TF-IDF + MiniLM) | 0.965 (McNemar p=0.0005 vs TF-IDF) | 0.857 (p=1.0) | ~28 ms |
| TF-IDF + curated concept phrases + most-specific-signature scoring (adopted) | 0.955 | 0.890 (10 fixed, 4 broken; p=0.18) | ~3 ms |

The hybrid is available as `--model hybrid` but is not the default: its gain is English-only and it needs PyTorch in the container.

## 5. Word-level LID on COMI-LINGUA (Hindi-English, CC BY-SA 4.0; expert-annotated)

The Latin-script test split: 750 sentences, 15,207 scored tokens (`data/lid/splits/test.csv`; Hindi
labels mapped to UR). This is Hindi-English, not Roman Urdu (DESIGN §8.2). Reference point: the
public RU-EN-LID pipeline (XLM-R base) reports 0.9617 accuracy / 0.9352 macro-F1 on the same split.

| Model | Accuracy | Macro-F1 | OTH F1 | CPU ms / sentence |
|---|---|---|---|---|
| CRF, previous features | 0.9454 | 0.9109 | 0.842 | 1.15 |
| **CRF + word bigrams + OTH-form flags (default)** | **0.9488** | **0.9169** | 0.854 | 1.29 |
| Multilingual MiniLM encoder (`lid.model: encoder`) | 0.9596 | 0.9338 | 0.876 | 34 |
| CRF + encoder probability ensemble | 0.9601 | 0.9329 | 0.874 | 35 |

Protocol: every variant was chosen on the COMI validation split only; the test split was scored for
the kept models. New CRF vs previous on test: macro-F1 +0.006 [+0.003, +0.010] (sentence bootstrap),
152 tokens fixed / 101 broken, McNemar p = 0.0016. The intent results on `benchmark/v1` are unchanged
(0 of 72 items change intent or route). Rejected after validation (no gain or a loss): explicit
affixes, lexicon-combination flags, ±3 window, context-language vote, Banking77 English words as a
lexicon, oversampling OTH/EN sentences, a wider c1/c2/iteration grid (flat: 0.926-0.928). The
ensemble gained on validation (+0.005) but not on test, so it is not adopted. About 28% of the
remaining validation errors are tokens whose gold label disagrees with that word's majority label
in training (e.g. names tagged UR in some sentences and OTH in others), which bounds feature work.
Details: `results/lid_comi_ablation.json`.

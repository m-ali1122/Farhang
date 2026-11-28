# Farhang — 2-minute video script (v2, 2026-11-28)

**Length:** about 1:55. **Narration:** about 285 words at a calm pace (~150 words per minute).
**Voice:** the narration column is the only text to record. Read it as one take or one take per
scene. Leave about half a second of silence between scenes. Any warm, clear voice works; Urdu
words are written the way they should be said.

**For the voice recorder:** record in a quiet room, phone held about 20 cm from the mouth, and
send a WAV or M4A file named `farhang_vo_<scene>.m4a` (or one file for the whole script).

**Screen:** Chrome full screen (F11) at 1280×720 on the demo laptop, console at the deployed link.
All demo messages below are team-written with a fake CNIC; none come from the benchmark. Each one
was checked against the API on 2026-11-28 (result in brackets).

---

### Scene 1 — The problem (0:00–0:20)
**Screen:** Landing page hero, slow scroll.

> In Pakistan, customers write to their banks the way they talk: Roman Urdu and English in the
> same sentence, spelled ten different ways. *"Paisay kat gaye, mila nahi."* Companies push every
> one of these messages to a large AI model. That is slow, it costs money on every message, it
> sends customers' ID numbers to a third party, and urgent fraud cases get buried in the queue.

### Scene 2 — What Farhang is (0:20–0:35)
**Screen:** Landing page section that shows the pipeline; then click into the console.

> Farhang is one API call that sits in front of your AI. It reads the message first, on an
> ordinary CPU, in a few milliseconds. It answers what it is sure about, sends fraud straight to
> a human, and passes only the hard messages to your model.

### Scene 3 — Live demo: an everyday message (0:35–0:58)
**Screen:** Console → Live. Type: `assalam o alaikum mere acc se 5k kat gaye easypaisa pe bheje the mila nhi, cnic 12345-6789012-3` → Run. Pause on: masked text, word-by-word language tags, normalised spellings, intent and route.
*(Checked: CNIC masked; intent transfer_failed; HIGH; route HANDLE.)*

> Here is a real-style message. First, Farhang hides the CNIC before anything else sees it. It
> tags every word as Urdu or English, fixes the spellings, and finds the meaning: a transfer that
> failed. It is confident, so it handles it, and no AI model is ever called. And every step is
> visible, so a bank can see exactly why.

### Scene 4 — Live demo: fraud, and a hard one (0:58–1:15)
**Screen:** Type: `kisi ne bank wala bn ke call ki aur OTP maanga, maine de diya, ab account se 20k nikal gaye` → Run; point at CRITICAL and HUMAN_PRIORITY. Then type: `bhai kal se app slow chal rahi hai aur kabhi kabhi khulti hi nahi, kya masla hai` → Run; point at route LLM.
*(Checked: fraud_report, CRITICAL, HUMAN_PRIORITY; then out_of_scope, route LLM.)*

> Now a fraud report: someone posed as the bank and took the OTP. Farhang marks it critical and
> sends it straight to a person. And when a message is outside what it knows, it says so and
> passes it on to your AI, already cleaned and masked.

### Scene 5 — The knowledge graph (1:15–1:30)
**Screen:** Console → Graph. The 3D graph rotates; drag to orbit, then search `pese` and let the camera fly to it.

> Underneath is a knowledge graph: thousands of spellings, linked to the words they mean, the
> concepts behind them and the customer's intent. When a reviewer corrects one spelling, the
> whole system learns it.

### Scene 6 — The numbers (1:30–1:48)
**Screen:** Console → Benchmark. Hold on the three headline numbers, then the accuracy chart.

> We tested it on seventy-two messages written by people we never trained on. With Farhang in
> front, eighty-six percent of messages never reach an AI model. All ten fraud messages went to
> a human, where every AI model on its own missed one. And accuracy stays at ninety-three
> percent, close to the AI models alone.

### Scene 7 — Close (1:48–1:55)
**Screen:** Packs tab (Urdu–English and Hindi–English packs), then the landing page logo.

> Languages are plug-in packs: Urdu today, Hindi–English already running. Farhang: every
> customer's words, understood.

---

## Claims check (every spoken number → source)

| Spoken claim | Source | Value |
|---|---|---|
| 72 messages, writers never trained on | `results/v1/scores.json` → `benchmark`; `results/v1/README.md` | 72 items, 7 writers |
| 86% never reach an AI model | `results/v1/figures/cascade.json` → `front_layer.llm_share` | 0.1389 → 86% |
| All ten fraud messages went to a human | `cascade.json` → `front_layer.critical_recall`, `critical_items` | 1.0, 10 |
| Every AI model alone missed one | `scores.json` → `systems.llm-*.metrics.urgency.critical_recall` | 0.9 each |
| Accuracy 93% with Farhang in front | `cascade.json` → `systems[cascade:…deepseek / gemma].intent_accuracy` | 0.9306 |
| "Close to the AI models alone" | `scores.json` → LLM intent accuracy | 0.931 to 0.986 |
| "A few milliseconds" | `scores.json` → `systems.farhang.metrics.efficiency.p50_latency_ms` | 2.68 ms |

Not claimed on purpose: that Farhang alone beats the AI models on accuracy (it does not: 0.847 vs
0.931 to 0.986). Hindi–English is called "Hindi–English", never Urdu (DESIGN §8.2).

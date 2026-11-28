// Display formatting for the console. Pure functions, no DOM, no linguistics:
// they only filter, count and phrase fields the API returned.
import replay from "../../data/replay.json";

export const PACK_NAMES = {
  "ur-roman-en": "Roman Urdu + English",
  "hi-roman-en": "Hindi-English",
  "pa-roman-en": "Roman Punjabi + English",
};

export function packName(id) {
  const bare = String(id || "").split("@")[0];
  return PACK_NAMES[bare] || bare;
}

export function words(id) {
  return String(id ?? "").replaceAll("_", " ");
}

export function lower(id) {
  return words(id).toLowerCase();
}

export const LID_NAMES = { UR: "Urdu", EN: "English", OTH: "Other" };

export function lidName(lid, pack) {
  if (lid === "UR" && String(pack || "").startsWith("hi-")) {
    return "Hindi";
  }
  return LID_NAMES[lid] || lid;
}

export const METHOD_NAMES = {
  lookup: "known spelling",
  slang: "slang",
  lower: "lower-cased",
  passthrough: "kept as written",
  unknown_variant: "not in the graph yet",
  phonetic: "sounds alike",
  fuzzy: "close spelling",
};

export function methodName(m) {
  return METHOD_NAMES[m] || words(m);
}

// Five ink patterns for the timing bar, cycled. Never hues.
export const PATTERNS = ["p-ink", "p-hatch", "p-ink2", "p-dots", "p-line"];

export const TIMING_KEYS = [
  ["ingest", "Ingest"],
  ["privacy", "Privacy"],
  ["tokenize", "Tokenise"],
  ["lid", "Language ID"],
  ["normalise", "Normalise"],
  ["entities", "Entities"],
  ["concepts", "Concepts"],
  ["intent", "Intent"],
  ["route", "Route"],
];

export const ROUTES = [
  { id: "HANDLE", name: "Handle", desc: "A template answers. No model call." },
  { id: "LLM", name: "LLM", desc: "A compact, masked payload goes to your model." },
  { id: "HUMAN_PRIORITY", name: "A person", desc: "Straight to a human agent, first in line." },
];

export const VERDICTS = {
  HANDLE: { title: "No LLM call", line: "Farhang answers from a template. Your model is never called." },
  LLM: { title: "LLM gets this", line: "Only this compact payload reaches your model. Private values stay masked." },
  HUMAN_PRIORITY: { title: "A person, first", line: "This goes straight to a person. Your model is not called." },
};

// Urgency reason codes in words.
export function reasonText(code) {
  const c = String(code);
  if (c === "intent_default") {
    return "The usual level for this intent.";
  }
  if (c.startsWith("pair:")) {
    const parts = c.slice(5).split("+").map(lower);
    return `Seen together: ${parts.join(" + ")}.`;
  }
  if (c.startsWith("concept:")) {
    return `Signal seen: ${lower(c.slice(8))}.`;
  }
  return words(c) + ".";
}

export function ms(value) {
  const v = Number(value);
  if (v >= 10) {
    return v.toFixed(1);
  }
  if (v >= 0.1) {
    return v.toFixed(2);
  }
  return v.toFixed(3);
}

export function pct0(value) {
  return Math.round(Number(value) * 100) + "%";
}

export function conf(value) {
  return Number(value).toFixed(2);
}

export function entityValue(e) {
  if (e.type === "amount" && typeof e.value === "number") {
    return `${e.currency || ""} ${e.value.toLocaleString("en-US")}`.trim();
  }
  if (e.value !== undefined && e.value !== null && typeof e.value !== "object") {
    return String(e.value);
  }
  if (e.id) {
    const v = String(e.id).split(":").pop();
    return v.charAt(0).toUpperCase() + v.slice(1);
  }
  return e.surface;
}

// Splits text into plain runs and placeholder runs (<CNIC_1>).
export function placeholderRuns(text) {
  const out = [];
  const re = /<[A-Z]+_\d+>/g;
  let cursor = 0;
  let m;
  while ((m = re.exec(text))) {
    if (m.index > cursor) {
      out.push({ text: text.slice(cursor, m.index) });
    }
    out.push({ mask: m[0] });
    cursor = m.index + m[0].length;
  }
  if (cursor < text.length) {
    out.push({ text: text.slice(cursor) });
  }
  return out;
}

// A sample as it may be shown before masking: every digit inside a span the
// API masked becomes a bullet, so the raw value never reaches the screen.
export function sampleDisplay(sample) {
  const res = replay.responses[sample.id];
  if (!res) {
    return sample.text;
  }
  const chars = [...sample.text];
  for (const m of res.masked_spans) {
    for (let i = m.span[0]; i < m.span[1] && i < chars.length; i++) {
      if (/\d/.test(chars[i])) {
        chars[i] = "•";
      }
    }
  }
  return chars.join("");
}

export function recordedDay(iso) {
  return new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "UTC" });
}

export function recordedLong(iso) {
  return new Date(iso).toLocaleString("en-GB", {
    day: "numeric",
    month: "long",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "UTC",
  });
}

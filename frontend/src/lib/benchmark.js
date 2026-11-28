// Pure display model for the Benchmark tab. Filters and formats API fields only.

const WRITERS = 7;

function num(value) {
  if (value === null || value === undefined) {
    return null;
  }
  const n = Number(value);
  return Number.isFinite(n) ? n : null;
}

function accuracyOf(raw) {
  if (raw === null || raw === undefined) {
    return null;
  }
  if (typeof raw === "number") {
    return { value: num(raw), ciLow: null, ciHigh: null };
  }
  return { value: num(raw.value), ciLow: num(raw.ci_low), ciHigh: num(raw.ci_high) };
}

function criticalOf(raw) {
  if (raw === null || raw === undefined) {
    return null;
  }
  return typeof raw === "number" ? num(raw) : num(raw.value);
}

function fromCascadeSystem(s) {
  return {
    id: s.id,
    kind: s.kind,
    label: s.label,
    accuracy: accuracyOf(s.intent_accuracy),
    criticalRecall: criticalOf(s.critical_recall),
    llmCallsPer1000: num(s.llm_calls_per_1000),
    cost: num(s.cost_per_1000_usd),
    p50: num(s.p50_latency_ms),
  };
}

function modelName(id) {
  const tail = String(id).split("/").pop() || String(id);
  return tail
    .replace(/^llm-/, "")
    .replace(/-/g, " ")
    .replace(/\b\w/g, (c) => c.toUpperCase());
}

function fromScoresSystem(id, s) {
  const m = (s && s.metrics) || {};
  const eff = m.efficiency || {};
  const kind = String(id).startsWith("llm-") ? "llm" : "farhang";
  return {
    id,
    kind,
    label: kind === "farhang" ? "Farhang" : modelName(id),
    accuracy: accuracyOf(m.intent && m.intent.accuracy),
    criticalRecall: criticalOf(m.urgency && m.urgency.critical_recall),
    llmCallsPer1000: num(eff.llm_calls_per_1000 && eff.llm_calls_per_1000.value),
    cost: num(eff.cost_per_1000 && eff.cost_per_1000.value),
    p50: num(eff.p50_latency_ms && eff.p50_latency_ms.value),
  };
}

export function benchmarkModel(body) {
  if (!body || typeof body !== "object") {
    return null;
  }
  const cascade = body.figures && body.figures.cascade;
  const confidence = num(body.bootstrap && body.bootstrap.confidence) ?? 0.95;
  const benchmark = body.benchmark || {};

  if (cascade && Array.isArray(cascade.systems) && cascade.systems.length) {
    const systems = cascade.systems.map(fromCascadeSystem);
    const front = cascade.front_layer || {};
    return {
      systems,
      front: {
        llmShare: num(front.llm_share),
        criticalRecall: num(front.critical_recall),
        criticalItems: num(front.critical_items),
      },
      nItems: num(cascade.n_items) ?? num(benchmark.n_items),
      itemsSha: (cascade.benchmark && cascade.benchmark.items_sha256) || benchmark.items_sha256 || "",
      version: (cascade.benchmark && cascade.benchmark.version) || benchmark.version || "",
      confidence,
    };
  }

  if (body.systems && typeof body.systems === "object") {
    const systems = Object.entries(body.systems).map(([id, s]) => fromScoresSystem(id, s));
    const farhang = systems.find((s) => s.kind === "farhang");
    return {
      systems,
      front: {
        llmShare: farhang && farhang.llmCallsPer1000 !== null ? farhang.llmCallsPer1000 / 1000 : null,
        criticalRecall: farhang ? farhang.criticalRecall : null,
        criticalItems: null,
      },
      nItems: num(benchmark.n_items),
      itemsSha: benchmark.items_sha256 || "",
      version: benchmark.version || "",
      confidence,
    };
  }

  return null;
}

const KIND_ORDER = { farhang: 0, cascade: 1, llm: 2 };

export function orderedSystems(systems) {
  return [...systems].sort((a, b) => (KIND_ORDER[a.kind] ?? 9) - (KIND_ORDER[b.kind] ?? 9));
}

export function shortLabel(system) {
  if (system.kind === "farhang") {
    return "Farhang";
  }
  if (system.kind === "cascade") {
    const tail = String(system.label).split("→").pop().trim();
    return "Farhang → " + tail.split(" ").slice(0, 1).join(" ");
  }
  return String(system.label).split(" ")[0];
}

export function headlines(model) {
  const { front, systems } = model;
  const share = front.llmShare;
  const neverPct = share === null ? null : Math.round((1 - share) * 100);
  const escalatedPct = share === null ? null : Math.round(share * 1000) / 10;

  const criticalItems = front.criticalItems;
  const llmRecalls = systems.filter((s) => s.kind === "llm").map((s) => s.criticalRecall).filter((v) => v !== null);
  const llmCritical = llmRecalls.length ? Math.max(...llmRecalls) : null;
  const allLlmEqual = llmRecalls.length > 1 && llmRecalls.every((v) => v === llmRecalls[0]);

  const cascadeAccs = systems.filter((s) => s.kind === "cascade").map((s) => s.accuracy && s.accuracy.value).filter((v) => v !== null);
  const llmAccs = systems.filter((s) => s.kind === "llm").map((s) => s.accuracy && s.accuracy.value).filter((v) => v !== null);
  const farhang = systems.find((s) => s.kind === "farhang");
  const frontAcc = cascadeAccs.length ? Math.max(...cascadeAccs) : farhang && farhang.accuracy ? farhang.accuracy.value : null;
  const bestLlmAcc = llmAccs.length ? Math.max(...llmAccs) : null;

  const tile2Value = criticalItems && front.criticalRecall !== null ? `${Math.round(front.criticalRecall * criticalItems)}/${criticalItems}` : front.criticalRecall !== null ? `${Math.round(front.criticalRecall * 100)}%` : "n/a";
  let tile2Source = "critical recall from the front layer";
  if (llmCritical !== null) {
    const compared = criticalItems ? `${Math.round(llmCritical * criticalItems)}/${criticalItems}` : `${Math.round(llmCritical * 100)}%`;
    tile2Source = allLlmEqual ? `vs ${compared} for each LLM alone` : `vs ${compared} for the best LLM alone`;
  }

  return [
    {
      icon: "down",
      value: neverPct === null ? "n/a" : `${neverPct}%`,
      caption: "of messages never reach an LLM",
      source: escalatedPct === null ? "" : `${escalatedPct}% routed to a model`,
    },
    {
      icon: "up",
      value: tile2Value,
      caption: "fraud & unauthorised messages escalated to a human",
      source: tile2Source,
    },
    {
      icon: "near",
      value: frontAcc === null ? "n/a" : frontAcc.toFixed(2),
      caption: "intent accuracy with Farhang in front",
      source: bestLlmAcc === null ? "measured on the frozen set" : `vs ${bestLlmAcc.toFixed(2)} for the best LLM alone`,
    },
  ];
}

export function footnote(model) {
  const parts = [];
  if (model.nItems) {
    parts.push(`${model.nItems} human-written Urdish messages from ${WRITERS} writers never used for training`);
  }
  if (model.version) {
    const sha = model.itemsSha ? ` (items sha256 ${String(model.itemsSha).slice(0, 8)})` : "";
    parts.push(`frozen benchmark ${model.version}${sha}`);
  }
  if (model.confidence) {
    parts.push(`${Math.round(model.confidence * 100)}% bootstrap CIs`);
  }
  return parts.join(" · ");
}

// src/core/util.ts
var esc = (v) => String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
var num = (v) => {
  const s = (v ?? "").replace(/,/g, "").trim();
  if (!s) return null;
  const n = Number(s);
  return Number.isFinite(n) ? n : null;
};
var fmt = (n, d = 1) => n.toLocaleString("ko-KR", { maximumFractionDigits: d });
var today = () => {
  const d = /* @__PURE__ */ new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};
var uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
var when = (iso) => {
  const d = new Date(iso);
  return isNaN(+d) ? "" : d.toLocaleString("ko-KR", { dateStyle: "medium", timeStyle: "short" });
};
var daysBetween = (a, b) => Math.round((Date.parse(b) - Date.parse(a)) / 864e5);

// src/core/standards.ts
var STANDARD = {
  id: "\uAE30\uD6C4\uC5D0\uB108\uC9C0\uD658\uACBD\uBD80\uACE0\uC2DC \uC81C2025-15\uD638",
  leakMaxMa: 1,
  // 별지 2호 비고: 저항성 누설전류 1 mA 이하
  unbalanceMaxPct: 30,
  // 별지 8호: 전류불평형 30 % 이하
  powerFactorMinPct: 90,
  // 별지 8호: 역률 90 % 이상
  thermalNormalMaxC: 5,
  // 별지 7호 3상 비교법: 5 ℃ 이하 정상
  thermalBadMinC: 10
  // 별지 7호: 10 ℃는 요주의와 이상에 모두 걸려 안전한 쪽인 이상으로 본다
};
var thermalLevel = (gap2) => gap2 <= STANDARD.thermalNormalMaxC ? "\uC815\uC0C1" : gap2 < STANDARD.thermalBadMinC ? "\uC694\uC8FC\uC758" : "\uC774\uC0C1";
var LOW = [[50, 1, 20, 0.7, 1], [100, 1, 20, 0.8, 1.3], [200, 1, 20, 0.9, 1.5], [300, 1, 20, 1, 1.7], [400, 2, 10, 1.5, 2.6], [Infinity, 2, 10, 1.8, 3]];
var HIGH = [
  [100, 1, 20, 1, 1.7],
  [200, 1, 20, 1.2, 2],
  [300, 1, 20, 1.3, 2.2],
  [400, 2, 10, 2, 3.4],
  [500, 2, 10, 2.4, 4],
  [600, 3, 7, 3, 5],
  [700, 3, 7, 4, 6],
  [800, 4, 5, 5, 7.5],
  [900, 4, 5, 6, 7.5],
  [1e3, 4, 5, 7.5, 7.5],
  [1250, 4, 5, 10, 10],
  [1500, 4, 5, 12, 12],
  [2e3, 5, 4, 15, 15],
  [2500, 6, 3, 20, null],
  [3500, 6, 3, 25, null],
  [Infinity, 6, 3, 30, null]
];
var LIMIT = { \uB300\uD589\uC0AC\uC5C5\uC790: 1e3, \uAC1C\uC778\uB300\uD589\uC790: 500 };
var AGENTS = Object.keys(LIMIT);
var agentOf = (c) => c.agent === "\uAC1C\uC778\uB300\uD589\uC790" ? "\uAC1C\uC778\uB300\uD589\uC790" : "\uB300\uD589\uC0AC\uC5C5\uC790";
function visitRule(c) {
  if (c.mode !== "\uB300\uD589") return null;
  const kw = num(c.kw), v = num(c.volt);
  if (kw === null || v === null || kw <= 0 || v <= 0) return null;
  const r = (v > 1e3 ? HIGH : LOW).find((x) => kw <= x[0]);
  return { times: r[1], gap: r[2], weight: r[agentOf(c) === "\uAC1C\uC778\uB300\uD589\uC790" ? 4 : 3] };
}
function contractOf(c) {
  const n = num(c.times);
  return n !== null && Number.isInteger(n) && n >= 1 && n <= 31 ? n : null;
}
function visitPlan(c) {
  const law = visitRule(c), contract = contractOf(c), kw = num(c.kw), times = Math.max(law?.times ?? 0, contract ?? 0) || null, cap = LIMIT[agentOf(c)];
  const gap2 = law && times ? times === law.times ? law.gap : HIGH.find((r) => r[1] >= times)?.[2] ?? 1 : null;
  return { times, gap: gap2, law: law?.times ?? null, contract, weight: law?.weight ?? null, over: c.mode === "\uB300\uD589" && kw !== null && kw >= cap ? cap : null };
}
function unbalance(i) {
  if (i.some((x) => x === null)) return null;
  const a = i, avg = a.reduce((s, x) => s + x, 0) / a.length;
  return avg > 0 ? (Math.max(...a) - Math.min(...a)) / avg * 100 : null;
}

// src/modules/monthly/meters.ts
var P = (no, name2) => ({ no, name: `\uC720\uD6A8 ${name2}`.trim(), unit: "kWh" });
var Q = (no, name2) => ({ no, name: `\uBB34\uD6A8 ${name2}`.trim(), unit: "kVarh" });
var METER_TYPES = [
  {
    id: "3\uC885",
    use: "\uC0B0\uC5C5\uC6A9, \uC77C\uBC18\uC6A9, \uAD50\uC721\uC6A9, \uC784\uC2DC(\uC744)",
    about: "\uD558\uB8E8\uB97C \uC911\uAC04\uBD80\uD558, \uCD5C\uB300\uBD80\uD558, \uACBD\uBD80\uD558 \uC138 \uC2DC\uAC04\uB300\uB85C \uB098\uB220 \uC7BD\uB2C8\uB2E4.",
    readings: [P("4", "\uC911\uAC04\uBD80\uD558"), P("5", "\uCD5C\uB300\uBD80\uD558"), P("6", "\uACBD\uBD80\uD558"), Q("7", "\uC911\uAC04\uBD80\uD558"), Q("8", "\uCD5C\uB300\uBD80\uD558")],
    // 한전 표에는 19·20·21번이 있지만 현장 계량기에는 없다(2026-12-30 현장 담당자 확인).
    peaks: [],
    oldPeaks: [{ no: "19", name: "\uCD5C\uB300\uC804\uB825 \uC911\uAC04\uBD80\uD558" }, { no: "20", name: "\uCD5C\uB300\uC804\uB825 \uCD5C\uB300\uBD80\uD558" }],
    pf: { p: ["4", "5"], q: ["7", "8"] },
    hint: "\uCD5C\uB300\uC804\uB825\uACFC \uC5ED\uB960\uC740 \uACC4\uB7C9\uAE30 \uBC88\uD638 \uC5C6\uC774 \uB530\uB85C \uC801\uC2B5\uB2C8\uB2E4. \uACBD\uBD80\uD558 \uBB34\uD6A8\uC804\uB825\uB7C9\uC774 \uC5C6\uC5B4 \uC2EC\uC57C \uC5ED\uB960\uC740 \uACC4\uC0B0\uD558\uC9C0 \uC54A\uC2B5\uB2C8\uB2E4."
  },
  {
    id: "1\uC885",
    use: "\uC8FC\uD0DD\uC6A9, \uAC00\uB85C\uB4F1, \uC2EC\uC57C(\uAC11)",
    about: "\uC2DC\uAC04\uB300\uB97C \uB098\uB204\uC9C0 \uC54A\uACE0 \uC720\uD6A8\uC640 \uBB34\uD6A8\uB97C \uD558\uB098\uC529 \uC7BD\uB2C8\uB2E4.",
    readings: [P("4", ""), Q("5", "")],
    peaks: [{ no: "11", name: "\uB2F9\uC6D4 \uCD5C\uB300\uC804\uB825" }],
    pf: { p: ["4"], q: ["5"] },
    hint: "\uB2F9\uC6D4 \uD3C9\uADE0\uC5ED\uB960\uC740 13\uBC88\uC785\uB2C8\uB2E4."
  },
  {
    id: "2\uC885 \uB18D\uC0AC\uC6A9",
    use: "\uB18D\uC0AC\uC6A9",
    about: "\uC8FC\uAC04\xB7\uC800\uB141\uACFC \uC2EC\uC57C, \uB450 \uC2DC\uAC04\uB300\uB85C \uB098\uB220 \uC7BD\uB2C8\uB2E4.",
    readings: [P("4", "\uC8FC\uAC04\xB7\uC800\uB141"), P("5", "\uC2EC\uC57C"), Q("6", "\uC8FC\uAC04\xB7\uC800\uB141")],
    peaks: [{ no: "17", name: "\uCD5C\uB300\uC804\uB825 \uC8FC\uAC04\xB7\uC800\uB141" }, { no: "18", name: "\uCD5C\uB300\uC804\uB825 \uC2EC\uC57C" }],
    pf: { p: ["4"], q: ["6"] },
    hint: "\uB2F9\uC6D4 \uD3C9\uADE0\uC5ED\uB960\uC740 20\uBC88\uC785\uB2C8\uB2E4."
  },
  {
    id: "2\uC885 \uC2EC\uC57C(\uC744)",
    use: "\uC2EC\uC57C(\uC744)",
    about: "\uCD5C\uB300\uBD80\uD558\uC640 \uACBD\uBD80\uD558, \uB450 \uC2DC\uAC04\uB300\uB85C \uB098\uB220 \uC7BD\uB2C8\uB2E4. \uB2F9\uC6D4 \uCD5C\uB300\uC804\uB825 \uBC88\uD638\uAC00 \uC5C6\uC2B5\uB2C8\uB2E4.",
    readings: [P("4", "\uCD5C\uB300\uBD80\uD558"), P("5", "\uACBD\uBD80\uD558"), Q("6", "\uCD5C\uB300\uBD80\uD558")],
    peaks: [{ no: "10", name: "\uC804\uC6D4 \uCD5C\uB300\uC804\uB825" }],
    pf: { p: ["4"], q: ["6"] },
    hint: "\uB2F9\uC6D4 \uD3C9\uADE0\uC5ED\uB960\uC740 12\uBC88\uC785\uB2C8\uB2E4. \uB2F9\uC6D4 \uCD5C\uB300\uC804\uB825 \uBC88\uD638\uAC00 \uC5C6\uC5B4 \uC804\uC6D4 \uAC12(10\uBC88)\uC744 \uC801\uC2B5\uB2C8\uB2E4."
  }
];
var meterOf = (rec) => METER_TYPES.find((m) => m.id === rec.customer.meter);
var peaksOf = (rec, m) => m.oldPeaks?.some((p) => rec.data[`meter.${p.no}`]) ? m.oldPeaks : m.peaks;
var tidy = (n) => Math.round(n * 1e6) / 1e6;
function peakReading(rec) {
  const m = meterOf(rec), old = num(rec.data["peak"]);
  if (!m) return old;
  const raw = peaksOf(rec, m).map((p) => (rec.data[`meter.${p.no}`] ?? "").trim());
  if (raw.every((x) => !x)) return old;
  const v = raw.filter((x) => x !== "/").map(num);
  return !v.length || v.some((x) => x === null) ? null : Math.max(...v);
}
function advance(rec, no) {
  const now = num(rec.data[`meter.${no}`]), was = num(rec.data[`base.${no}`]);
  return now === null || was === null ? null : tidy(now - was);
}
function used(rec, no) {
  const d = advance(rec, no), k = num(rec.customer.mult);
  return d === null || d < 0 || k === null ? null : tidy(d * k);
}
function averagePf(rec) {
  const m = meterOf(rec);
  if (!m) return null;
  const sum = (nos) => {
    const v = nos.map((n) => advance(rec, n));
    return v.some((x) => x === null || x < 0) ? null : v.reduce((a, b) => a + b, 0);
  };
  const p = sum(m.pf.p), q = sum(m.pf.q);
  return p === null || q === null || p <= 0 ? null : p / Math.hypot(p, q) * 100;
}

// src/modules/monthly/schema.ts
var g = (key2, title, items) => ({
  key: key2,
  title,
  items: items.map((x, i) => typeof x === "string" ? { key: `${key2}.${x}`, label: x } : { key: `${key2}.${x[0]}`, label: x[0], ...x[1] })
});
var GROUPS = [
  g("lv", "\uC800\uC555\uC124\uBE44", ["\uC778\uC785\uAD6C \uBC30\uC120", "\uBD84\xB7\uBC30\uC804\uBC18", "ACB, MCCB", ["\uB204\uC804\uCC28\uB2E8\uAE30", { added: true }], ["\uAC1C\uD3D0\uAE30", { added: true }], "\uBD80\uD558\uC124\uBE44\uBC30\uC120", "\uC804\uB3D9\uAE30", "\uCF58\uB374\uC11C", "\uC870\uBA85\uC7A5\uCE58", "\uAD6C\uB0B4 \uC804\uC120\uB85C", "\uC804\uC5F4\uC7A5\uCE58", "\uC804\uAE30\uC6A9\uC811\uAE30", "\uBD80\uD558\uC124\uBE44", "\uC811\uC9C0\uC124\uBE44", "\uAE30\uD0C0\uC124\uBE44"]),
  g("hv", "\uD2B9\uACE0(\uACE0\uC555) \uC218\uBC30\uC804\uC124\uBE44", ["\uAC00\uACF5\uC804\uC120\uB85C", "\uC9C0\uC911\uC804\uC120\uB85C", "\uC218\uBC30\uC804\uAC1C\uD3D0\uAE30", "\uC778\uC785\uBAA8\uC120", "\uD53C\uB8B0\uAE30", "\uBCC0\uC131\uAE30", "\uC804\uB825\uD4E8\uC988", "\uBCC0\uC555\uAE30", "\uC218\uBC30\uC804\uBC18", "\uACC4\uC804\uAE30\uB958", ["\uCC28\uB2E8\uAE30\uB958", { added: true }], "\uC804\uB825\uC6A9\uCF58\uB374\uC11C", ["\uBCF4\uD638\uC124\uBE44", { added: true }], ["\uBD80\uD558\uC124\uBE44", { added: true }], "\uC811\uC9C0\uC124\uBE44", "\uAE30\uD0C0\uC124\uBE44"]),
  g("gen", "\uBC1C\uC804\uC124\uBE44", [["\uCC28\uB2E8\uC7A5\uCE58", { added: true }], ["\uCD95\uC804\uC9C0\uC804\uC555", { unit: "VDC" }], "\uC5F0\uB8CC\uC0C1\uD0DC", "\uB0C9\uAC01\uC218\uC0C1\uD0DC", "\uC724\uD65C\uC720\uC0C1\uD0DC", "\uC811\uC9C0\uC0C1\uD0DC", "\uAE30\uD0C0"]),
  g("pv", "\uD0DC\uC591\uAD11 \uBC1C\uC804\uC124\uBE44", ["\uD0DC\uC591\uAD11\uBAA8\uB4C8\uC0C1\uD0DC", "\uC778\uC785\uBD80 \uBC30\uC120", "\uC81C\uC5B4\uBC18 \uC0C1\uD0DC", "\uACC4\uB7C9\uAE30 \uC0C1\uD0DC", ["\uBC1C\uC804\uC804\uC555", { unit: "V" }], ["\uC8FC\uD30C\uC218", { unit: "Hz" }]])
];
var COUNTS = [["add", "\uC99D"], ["del", "\uAC10"], ["bad", "\uBD80\uC801\uD569 \uC218\uB7C9"], ["qty", "\uC218\uB7C9"]];
var PF = [["pf.day", "\uC8FC\uAC04"], ["pf.night", "\uC2EC\uC57C"]];
var METERS = ["4", "5", "6", "7", "8"];
var PHASE_NAME = { R: "L1", S: "L2", T: "L3", N: "N", RS: "L1-L2", ST: "L2-L3", TR: "L3-L1", RN: "L1-N" };
var phase = (p) => PHASE_NAME[p] ?? p;
var PHASE_I = ["R", "S", "T", "N"];
var PHASE_V = ["RS", "ST", "TR", "RN"];
var EDU = [
  "\uC218\xB7\uBCC0\uC804\uC2E4 \uB4F1 \uC704\uD5D8\uD55C \uC7A5\uC18C\uB294 \uC704\uD5D8\uD45C\uC9C0\uD310\uC744 \uC124\uCE58\uD558\uACE0 \uC0C1\uC2DC \uC7A0\uAE08\uC7A5\uCE58\uB85C \uAD00\uACC4\uC790 \uC678 \uCD9C\uC785\uC744 \uD1B5\uC81C\uD574\uC57C \uD569\uB2C8\uB2E4.",
  "\uD2B9\uACE0\uC555 \uC124\uBE44 \uADFC\uCC98\uC5D0\uC11C\uB294 \uC5B4\uB5A0\uD55C \uC791\uC5C5\uB3C4 \uAE08\uD569\uB2C8\uB2E4.",
  "\uCCA0\uC81C \uBD84\uC804\uD568\uACFC \uC804\uAE30\uAE30\uAE30, \uBAA8\uD130 \uC678\uD568\uC740 \uC811\uC9C0\uACF5\uC0AC\uB97C \uD558\uACE0 \uC811\uC9C0\uC120\uC758 \uB2E8\uC120 \uC5EC\uBD80\uB97C \uD655\uC778\uD574\uC57C \uD569\uB2C8\uB2E4.",
  "\uBC30\uC120\uC6A9 \uCC28\uB2E8\uAE30 \uB610\uB294 ELB\uB294 \uBC18\uB4DC\uC2DC \uC815\uACA9\uC6A9\uB7C9\uC744 \uC0AC\uC6A9\uD574\uC57C \uD569\uB2C8\uB2E4.",
  "\uC2B5\uAE30\uAC00 \uB9CE\uC740 \uC7A5\uC18C\uB098 \uC816\uC740 \uC190\uBC1C\uB85C \uC804\uAE30\uC124\uBE44 \uC870\uC791\uC744 \uC808\uB300\uB85C \uAE08\uD574\uC57C \uD569\uB2C8\uB2E4.",
  "\uC7A5\uC2DC\uAC04 \uC804\uAE30\uB97C \uC0AC\uC6A9\uD558\uC9C0 \uC54A\uC744 \uB54C\uB294 \uD574\uB2F9 \uC120\uB85C\uC758 \uC8FC\uCC28\uB2E8\uAE30\uB97C \uAC1C\uBC29(OFF)\uD569\uB2C8\uB2E4.",
  "\uCC28\uB2E8\uAE30\uB294 \uAC1C\uBC29 \uC2DC \uBD80\uD558\uCE21\uBD80\uD130, \uD22C\uC785 \uC2DC \uC804\uC6D0\uCE21\uBD80\uD130 \uC870\uC791\uD574\uC57C \uD569\uB2C8\uB2E4.",
  "\uD53C\uBCF5\uC774 \uBC97\uACA8\uC9C4 \uC804\uC120\uC774\uB098 \uBD88\uB7C9 \uC804\uAE30\uC6A9\uD488\uC740 \uC0AC\uC6A9\uC744 \uAE08\uD574\uC57C \uD569\uB2C8\uB2E4.",
  "\uC810\uAC80\uACB0\uACFC \uC9C0\uC801\uC0AC\uD56D\uC740 \uC548\uC804\uD55C \uC804\uAE30\uC0AC\uC6A9\uC744 \uC704\uD574 \uC801\uAE30\uC5D0 \uAC1C\uBCF4\uC218\uD558\uC2DC\uAE30 \uBC14\uB78D\uB2C8\uB2E4.",
  "\uB204\uC804\uCC28\uB2E8\uAE30\uB294 \uC6D4 1\uD68C \uC774\uC0C1 \uB3D9\uC791\uC2DC\uD5D8\uC744 \uD558\uC2DC\uAE30 \uBC14\uB78D\uB2C8\uB2E4.",
  "\uC804\uAE30\uC124\uBE44 \uACE0\uC7A5 \uC2DC \uD574\uB2F9 \uC804 \uAC1C\uD3D0\uAE30\uB97C \uAC1C\uBC29\uD558\uACE0 \uB2F9\uC0AC\uB85C \uC5F0\uB77D\uD558\uC5EC \uC870\uCE58\uB97C \uBC1B\uC73C\uC2DC\uAE30 \uBC14\uB78D\uB2C8\uB2E4."
];
var ITEMS = GROUPS.flatMap((x) => x.items);
var oneLeak = (rec, b) => !!rec.data[`b${b}.leak`] && !PHASE_I.some((p) => rec.data[`b${b}.leak.${p}`]);
function labelOf(key2, rec) {
  const names = { inspector: "\uC810\uAC80\uC790", kind: "\uC810\uAC80\uC885\uBCC4", visit: "\uC810\uAC80\uD69F\uC218", "visit.need": "\uC6D4 \uD544\uC694\uD69F\uC218", pf: "\uC5ED\uB960", "pf.day": "\uC5ED\uB960 \uC8FC\uAC04", "pf.night": "\uC5ED\uB960 \uC2EC\uC57C", peak: "\uCD5C\uB300\uC804\uB825 \uC9C0\uCE68", maxkw: "\uB2F9\uC6D4\uCD5C\uB300\uC804\uB825", opinion: "\uC810\uAC80\uACB0\uACFC", "sign.witness": "\uC810\uAC80\uC785\uD68C\uC790 \uC11C\uBA85", "sign.manager": "\uC548\uC804\uAD00\uB9AC\uC790 \uC11C\uBA85", witness: "\uC810\uAC80\uC785\uD68C\uC790", date: "\uC810\uAC80\uC77C" };
  if (names[key2]) return names[key2];
  const it = ITEMS.find((i) => i.key === key2);
  const group = GROUPS.find((x) => key2.startsWith(x.key + "."));
  if (it) return `${group.title} ${it.label}`;
  for (const [p, t] of [["note.", "\uBD80\uC801\uD569 \uB0B4\uC6A9"], ["fix.", "\uC870\uCE58 \uC644\uB8CC"], ["fixnote.", "\uC870\uCE58 \uB0B4\uC6A9"], ["fixdate.", "\uC870\uCE58 \uC644\uB8CC\uC77C"], ...COUNTS.map(([k, t2]) => [k + ".", t2])])
    if (key2.startsWith(p)) return `${labelOf(key2.slice(p.length), rec)} ${t}`;
  if (key2 === "base.date") return "\uC9C0\uB09C \uC9C0\uCE68 \uB0A0\uC9DC";
  const m = /^(meter|base)\.(\d+)$/.exec(key2);
  if (m) {
    const t = meterOf(rec), n = t && [...t.readings, ...peaksOf(rec, t)].find((x) => x.no === m[2]);
    return `\uACC4\uB7C9\uAE30 ${m[2]}\uBC88${n ? ` ${n.name}` : ""}${m[1] === "base" ? " \uC9C0\uB09C \uC9C0\uCE68" : ""}`;
  }
  const b = /^b(\d+)\.(i|v)\.(\w+)$/.exec(key2);
  if (b) return `${rec.customer.banks[+b[1]]?.name ?? "\uBC45\uD06C"} ${b[2] === "i" ? "\uC804\uB958" : "\uC804\uC555"} ${phase(b[3])}`;
  const l = /^b(\d+)\.leak(?:\.(\w+))?$/.exec(key2);
  if (l) return `${rec.customer.banks[+l[1]]?.name ?? "\uBC45\uD06C"} \uB204\uC124\uC804\uB958${l[2] ? ` ${phase(l[2])}` : ""}`;
  return key2;
}

// src/modules/monthly/rules.ts
var calcKw = (rec) => {
  const p = peakReading(rec), m = num(rec.customer.mult);
  return p === null || m === null ? null : p * m;
};
var peakKw = (rec) => num(rec.data["maxkw"]) ?? calcKw(rec);
var bankUnbalance = (rec, b) => unbalance(["R", "S", "T"].map((p) => num(rec.data[`b${b}.i.${p}`])));
function calc({ rec }) {
  const out = {};
  const kw = calcKw(rec), p = peakReading(rec), t = meterOf(rec);
  if (t) {
    const sum = (unit) => {
      const v = t.readings.filter((r) => r.unit === unit).map((r) => used(rec, r.no));
      return v.some((x) => x === null) ? "-" : fmt(v.reduce((a, b) => a + b, 0));
    };
    const pf = averagePf(rec), has2 = t.readings.some((r) => advance(rec, r.no) !== null);
    out["usage"] = !has2 ? "\uC0AC\uC6A9\uB7C9: \uC9C0\uB09C \uC9C0\uCE68\uACFC \uC774\uBC88 \uC9C0\uCE68\uC774 \uC788\uC73C\uBA74 \uACC4\uC0B0\uD569\uB2C8\uB2E4" : num(rec.customer.mult) === null ? "\uC0AC\uC6A9\uB7C9: \uC218\uC6A9\uAC00\uC5D0 \uBC30\uC728\uC744 \uB4F1\uB85D\uD558\uBA74 \uACC4\uC0B0\uD569\uB2C8\uB2E4" : `${rec.data["base.date"] ? `${rec.data["base.date"]} \uC774\uD6C4 ` : ""}\uC0AC\uC6A9\uB7C9: \uC720\uD6A8 ${sum("kWh")} kWh, \uBB34\uD6A8 ${sum("kVarh")} kVarh`;
    out["pfavg"] = pf === null ? "" : `\uC9C0\uB09C \uC9C0\uCE68 \uC774\uD6C4 \uD3C9\uADE0\uC5ED\uB960 ${fmt(pf)} %`;
    out["fill.pf.day"] = pf === null ? "" : String(Math.round(pf * 10) / 10);
  }
  out["peak"] = kw !== null ? `\uCD5C\uB300\uC804\uB825 ${fmt(p, 4)} \xD7 ${rec.customer.mult} = ${fmt(kw)} kW` : p !== null ? "\uC218\uC6A9\uAC00\uC5D0 \uBC30\uC728\uC744 \uB4F1\uB85D\uD558\uBA74 kW\uB85C \uACC4\uC0B0\uD569\uB2C8\uB2E4" : t && peaksOf(rec, t).length ? `\uCD5C\uB300\uC804\uB825: ${peaksOf(rec, t).map((x) => `${x.no}\uBC88`).join("\uACFC ")} \uC9C0\uCE68\uC744 \uB123\uC73C\uBA74 ${peaksOf(rec, t).length > 1 ? "\uD070 \uAC12\uC73C\uB85C " : ""}\uACC4\uC0B0\uD569\uB2C8\uB2E4` : "\uC9C0\uCE68 \xD7 \uBC30\uC728\uB85C \uACC4\uC0B0\uD569\uB2C8\uB2E4";
  rec.customer.banks.forEach((_, b) => {
    const u = bankUnbalance(rec, b);
    out[`unb${b}`] = u === null ? "\uC804\uB958 \uBD88\uD3C9\uD615\uB960: L1, L2, L3\uB97C \uB123\uC73C\uBA74 \uACC4\uC0B0" : `\uC804\uB958 \uBD88\uD3C9\uD615\uB960 ${fmt(u)} % (\uAE30\uC900 ${STANDARD.unbalanceMaxPct} % \uC774\uD558)`;
  });
  for (const i of ITEMS) out[`cnt.${i.key}`] = countText(rec, i.key);
  return out;
}
var countText = (rec, key2) => {
  const v = (k) => (rec.data[`${k}.${key2}`] ?? "").trim();
  return [v("qty") && `\uC218\uB7C9 ${v("qty")}`, v("add") && `\uC99D ${v("add")}`, v("del") && `\uAC10 ${v("del")}`].filter(Boolean).join(" \xB7 ") || "\uC218\uB7C9\xB7\uC99D\uAC10";
};
var count = (v) => {
  const n = num(v);
  return n !== null && Number.isInteger(n) && n >= 0 ? n : null;
};
function defects(rec) {
  return ITEMS.filter((i) => rec.data[i.key] === "\xD7").map((i) => ({
    key: i.key,
    label: labelOf(i.key, rec),
    note: rec.data[`note.${i.key}`] ?? "",
    fixed: rec.data[`fix.${i.key}`] === "1",
    fixNote: rec.data[`fixnote.${i.key}`] ?? "",
    fixDate: rec.data[`fixdate.${i.key}`] ?? ""
  }));
}
function missing({ rec }) {
  const need = ["inspector"];
  for (const g2 of GROUPS) for (const i of g2.items) need.push(i.key);
  for (const i of defects(rec)) {
    if (!i.note) need.push(`note.${i.key}`);
    if (i.fixed && !i.fixDate) need.push(`fixdate.${i.key}`);
  }
  if (!rec.data["pf"]) need.push("pf.day");
  const t = meterOf(rec);
  if (t) {
    const ps = peaksOf(rec, t);
    need.push(...t.readings.map((x) => `meter.${x.no}`), ...rec.data["maxkw"] ? [] : rec.data["peak"] || !ps.length ? ["peak"] : ps.map((x) => `meter.${x.no}`));
  } else need.push(...rec.data["maxkw"] ? [] : ["peak"], ...METERS.map((m) => `meter.${m}`));
  rec.customer.banks.forEach((_, b) => need.push(...PHASE_I.slice(0, 3).map((p) => `b${b}.i.${p}`), ...PHASE_V.slice(0, 3).map((p) => `b${b}.v.${p}`), ...oneLeak(rec, b) ? [] : PHASE_I.slice(0, 3).map((p) => `b${b}.leak.${p}`)));
  need.push("sign.witness", "sign.manager");
  return need.filter((k) => !(rec.data[k] ?? "").trim()).map((key2) => ({ key: key2, label: labelOf(key2, rec) }));
}
var NUMERIC = (k) => k !== "base.date" && /^(pf|peak|maxkw|meter\.|base\.|b\d+\.)/.test(k) || ITEMS.some((i) => i.key === k && i.unit);
function check(ctx) {
  const { rec, prev, siblings } = ctx, out = [], d = rec.data;
  for (const k of Object.keys(d)) if (NUMERIC(k) && d[k].trim() && d[k] !== "/" && num(d[k]) === null)
    out.push({ level: "bad", key: k, text: `${labelOf(k, rec)}: \uC22B\uC790\uAC00 \uC544\uB2D9\uB2C8\uB2E4. \uD310\uC815\uD558\uC9C0 \uC54A\uACE0 \uB2E4\uC2DC \uCE21\uC815\uC774 \uD544\uC694\uD569\uB2C8\uB2E4.` });
  for (const x of defects(rec)) if (!x.fixed) out.push({ level: "bad", key: x.key, text: `${x.label}: \uBD80\uC801\uD569${x.note ? ` (${x.note})` : ""}` });
  for (const x of defects(rec)) if (x.fixed && x.fixDate && x.fixDate < rec.date) out.push({ level: "warn", key: `fixdate.${x.key}`, text: `${x.label}: \uC870\uCE58 \uC644\uB8CC\uC77C\uC774 \uC810\uAC80\uC77C\uBCF4\uB2E4 \uBE60\uB985\uB2C8\uB2E4.` });
  for (const i of ITEMS) {
    const at = (k) => d[`${k}.${i.key}`], name2 = labelOf(i.key, rec), isBad = d[i.key] === "\xD7";
    for (const [k, t2] of COUNTS) if ((k !== "bad" || isBad) && (at(k) ?? "").trim() && count(at(k)) === null) out.push({ level: "bad", key: `${k}.${i.key}`, text: `${name2}: ${t2}\uC740(\uB294) 0 \uC774\uC0C1\uC758 \uC815\uC218\uB85C \uC801\uC2B5\uB2C8\uB2E4.` });
    const qty = count(at("qty")), bad = isBad ? count(at("bad")) : null, before = prev && count(prev.data[`qty.${i.key}`]);
    if (bad === 0) out.push({ level: "warn", key: `bad.${i.key}`, text: `${name2}: \uBD80\uC801\uD569\uC778\uB370 \uBD80\uC801\uD569 \uC218\uB7C9\uC774 0\uC785\uB2C8\uB2E4.` });
    if (qty !== null && bad !== null && bad > qty) out.push({ level: "warn", key: `bad.${i.key}`, text: `${name2}: \uBD80\uC801\uD569 \uC218\uB7C9 ${bad}\uAC1C\uAC00 \uC804\uCCB4 \uC218\uB7C9 ${qty}\uAC1C\uBCF4\uB2E4 \uB9CE\uC2B5\uB2C8\uB2E4.` });
    if (qty !== null && before !== null) {
      const want = before + (count(at("add")) ?? 0) - (count(at("del")) ?? 0);
      if (want !== qty) out.push({ level: "warn", key: `qty.${i.key}`, text: `${name2}: \uC9C0\uB09C \uC218\uB7C9 ${before}\uAC1C\uC5D0 \uC99D\uAC10\uC744 \uB354\uD558\uBA74 ${want}\uAC1C\uC778\uB370 ${qty}\uAC1C\uB85C \uC801\uD600 \uC788\uC2B5\uB2C8\uB2E4.` });
    }
  }
  for (const k of ["pf", "pf.day", "pf.night"]) {
    const pf = num(d[k]), name2 = labelOf(k, rec);
    if (pf !== null && (pf < 0 || pf > 100)) out.push({ level: "bad", key: k, text: `${name2}: 0~100 % \uC0AC\uC774\uC5EC\uC57C \uD569\uB2C8\uB2E4.` });
    else if (pf !== null && pf < STANDARD.powerFactorMinPct) out.push({ level: "warn", key: k, text: `${name2} ${fmt(pf)} %: \uCC38\uACE0 \uAE30\uC900 ${STANDARD.powerFactorMinPct} % \uBBF8\uB9CC` });
  }
  const t = meterOf(rec), first = t && peaksOf(rec, t)[0], peakKey = first && !d["peak"] ? `meter.${first.no}` : "peak";
  if (!t) out.push({ level: "info", text: "\uC218\uC6A9\uAC00\uC5D0 \uACC4\uB7C9\uAE30 \uC885\uB958\uB97C \uB4F1\uB85D\uD558\uBA74 \uBC88\uD638 \uC774\uB984, \uC0AC\uC6A9\uB7C9, \uD3C9\uADE0\uC5ED\uB960\uC774 \uB098\uC635\uB2C8\uB2E4." });
  else for (const r of t.readings) if ((advance(rec, r.no) ?? 0) < 0) out.push({ level: "warn", key: `meter.${r.no}`, text: `${labelOf(`meter.${r.no}`, rec)}: \uC9C0\uB09C \uC9C0\uCE68 ${d[`base.${r.no}`]}\uBCF4\uB2E4 \uC791\uC2B5\uB2C8\uB2E4. \uC798\uBABB \uC77D\uC5C8\uB294\uC9C0, \uACC4\uB7C9\uAE30\uB97C \uBC14\uAFE8\uB294\uC9C0 \uD655\uC778\uD558\uC138\uC694.` });
  const kw = peakKw(rec), cap = num(rec.customer.kw), made = calcKw(rec);
  if (kw !== null && made !== null && Math.abs(kw - made) > Math.max(1, made * 0.01)) out.push({ level: "warn", key: "maxkw", text: `\uB2F9\uC6D4\uCD5C\uB300\uC804\uB825 ${fmt(kw)} kW\uAC00 \uC9C0\uCE68 \xD7 \uBC30\uC728(${fmt(made)} kW)\uACFC \uB2E4\uB985\uB2C8\uB2E4.` });
  if (kw !== null && cap !== null && cap > 0 && kw > cap) out.push({ level: "warn", key: peakKey, text: `\uCD5C\uB300\uC804\uB825 ${fmt(kw)} kW\uAC00 \uC218\uC804\uC6A9\uB7C9 ${fmt(cap)} kW\uBCF4\uB2E4 \uD07D\uB2C8\uB2E4.` });
  rec.customer.banks.forEach((bank, b) => {
    const u = bankUnbalance(rec, b);
    if (u !== null && u > STANDARD.unbalanceMaxPct) out.push({ level: "warn", key: `b${b}.i.R`, text: `${bank.name}: \uC804\uB958 \uBD88\uD3C9\uD615\uB960 ${fmt(u)} %, \uCC38\uACE0 \uAE30\uC900 ${STANDARD.unbalanceMaxPct} % \uCD08\uACFC` });
    for (const k of [`b${b}.leak`, ...PHASE_I.map((p) => `b${b}.leak.${p}`)]) {
      const leak = num(d[k]);
      if (leak !== null && leak > STANDARD.leakMaxMa) out.push({ level: "warn", key: k, text: `${labelOf(k, rec)} ${fmt(leak, 2)} mA. \uC800\uD56D\uC131 \uB204\uC124\uC804\uB958 \uAE30\uC900\uC740 ${STANDARD.leakMaxMa} mA \uC774\uD558\uC774\uB2C8 \uCE21\uC815 \uBC29\uC2DD\uC744 \uD655\uC778\uD558\uC138\uC694.` });
    }
  });
  const pk = prev && peakKw(prev);
  if (kw !== null && pk && Math.abs(kw - pk) / pk > 0.3) out.push({ level: "info", key: peakKey, text: `\uCD5C\uB300\uC804\uB825\uC774 \uC9C0\uB09C \uC810\uAC80(${fmt(pk)} kW)\uBCF4\uB2E4 ${kw > pk ? "30 % \uB118\uAC8C \uB298\uC5C8\uC2B5\uB2C8\uB2E4" : "30 % \uB118\uAC8C \uC904\uC5C8\uC2B5\uB2C8\uB2E4"}.` });
  const rule = visitPlan(rec.customer), need = num(d["visit.need"]) ?? rule.times;
  if (rule.law && need !== null && need < rule.law) out.push({ level: "warn", key: "visit.need", text: `\uC6D4 \uD544\uC694\uD69F\uC218 ${need}\uD68C\uAC00 \uBC95\uC815 \uCD5C\uC18C ${rule.law}\uD68C\uBCF4\uB2E4 \uC801\uC2B5\uB2C8\uB2E4.` });
  if (rule.gap !== null) {
    const same = siblings.filter((s) => s.date.slice(0, 7) === rec.date.slice(0, 7)).length + 1;
    out.push({ level: "info", text: `\uC774\uB2EC ${same}\uBC88\uC9F8 \uAE30\uB85D\uC785\uB2C8\uB2E4. \uC6D4 ${need}\uD68C\uAC00 \uD544\uC694\uD558\uACE0${rule.contract && rule.contract > rule.law ? ` (\uACC4\uC57D ${rule.contract}\uD68C, \uBC95\uC815 ${rule.law}\uD68C \uC774\uC0C1)` : " (\uBC95\uC815 \uCD5C\uC18C)"} \uAC04\uACA9\uC740 ${rule.gap}\uC77C \uC774\uC0C1\uC785\uB2C8\uB2E4.` });
    if (prev) {
      const gap2 = daysBetween(prev.date, rec.date);
      if (gap2 >= 0 && gap2 < rule.gap) out.push({ level: "warn", key: "date", text: `\uC9C0\uB09C \uC810\uAC80 \uD6C4 ${gap2}\uC77C\uC785\uB2C8\uB2E4. \uAE30\uC900 \uAC04\uACA9\uC740 ${rule.gap}\uC77C \uC774\uC0C1\uC785\uB2C8\uB2E4.` });
    }
  }
  return out;
}

// src/modules/forms.ts
var FORMS = {
  monthly: { ver: "2.0", date: "2026-12-30" },
  thermal: { ver: "2.0", date: "2026-12-30" },
  quality: { ver: "2.0", date: "2026-12-30" }
};

// src/core/ui.ts
var last = (prev, k) => prev?.data[k] ? `<small class="prev">\uC9C0\uB09C ${esc(prev.data[k])}</small>` : "";
var field = (c, k, label, unit = "", mode = "decimal") => `<label class="fld"><span>${esc(label)}</span><i><input id="f-${esc(k)}" data-k="${esc(k)}" inputmode="${mode}" autocomplete="off" value="${esc(c.rec.data[k])}">${unit ? `<b>${esc(unit)}</b>` : ""}</i>${last(c.prev, k)}</label>`;
var signs = (list) => `<div class="signs">${list.map(([k, t]) => `<div id="f-sign.${k}"><div class="sh"><b>${t}</b><button type="button" class="line" data-clear="sign.${k}">\uC9C0\uC6B0\uAE30</button></div><canvas data-sign="sign.${k}" width="600" height="220" aria-label="${t} \uC11C\uBA85\uB780"></canvas></div>`).join("")}</div>`;

// src/modules/monthly/view.ts
var counts = (c, it) => `<details class="cnt"><summary data-calc="cnt.${esc(it.key)}"></summary><div class="grid three">${[["qty", "\uC218\uB7C9"], ["add", "\uC99D"], ["del", "\uAC10"]].map(([k, t]) => field(c, `${k}.${it.key}`, t)).join("")}</div></details>`;
function item(c, it) {
  const v = c.rec.data[it.key] ?? "", k = esc(it.key);
  if (it.unit) return `<div class="item num"><span>${esc(it.label)}</span>${field(c, it.key, "", it.unit)}<button type="button" class="na" data-na="${k}">\uD574\uB2F9\uC5C6\uC74C</button>${counts(c, it)}</div>`;
  const b = (s, t) => `<button type="button" data-pick="${k}" data-v="${s}" aria-pressed="${v === s}" aria-label="${esc(it.label)} ${t}">${s}</button>`;
  return `<div class="item" id="f-${k}"><span>${esc(it.label)}${it.added ? "<em>\uACE0\uC2DC \uCD94\uAC00</em>" : ""}</span><div class="pick">${b("\u25CB", "\uC801\uD569")}${b("\xD7", "\uBD80\uC801\uD569")}${b("/", "\uD574\uB2F9\uC5C6\uC74C")}</div>${counts(c, it)}
  <div class="defect" ${v === "\xD7" ? "" : "hidden"}><label>\uBD80\uC801\uD569 \uB0B4\uC6A9<input id="f-note.${k}" data-k="note.${k}" value="${esc(c.rec.data["note." + it.key])}" placeholder="\uBB34\uC5C7\uC774 \uBB38\uC81C\uC778\uC9C0"></label>${field(c, `bad.${it.key}`, "\uBD80\uC801\uD569 \uC218\uB7C9")}
  <label class="chk"><input type="checkbox" id="f-fix.${k}" data-k="fix.${k}" ${c.rec.data["fix." + it.key] === "1" ? "checked" : ""}> \uC870\uCE58 \uC644\uB8CC</label>
  <label>\uC870\uCE58 \uB0B4\uC6A9<input id="f-fixnote.${k}" data-k="fixnote.${k}" value="${esc(c.rec.data["fixnote." + it.key])}" placeholder="\uC218\uB9AC\xB7\uC7AC\uCE21\uC815 \uACB0\uACFC"></label>
  <label>\uC870\uCE58 \uC644\uB8CC\uC77C<input type="date" id="f-fixdate.${k}" data-k="fixdate.${k}" value="${esc(c.rec.data["fixdate." + it.key])}"></label></div></div>`;
}
function meterSection(c) {
  const d = c.rec.data, t = meterOf(c.rec), peaks = t ? peaksOf(c.rec, t) : [], pf = `${field(c, "pf", "\uC5ED\uB960", "%")}${PF.map(([k, n]) => field(c, k, `\uC5ED\uB960 ${n}`, "%")).join("")}`;
  if (!t) return `<section><h2>\uACC4\uB7C9\uAE30\uC640 \uCD5C\uB300\uC804\uB825</h2><div class="grid">${METERS.map((m) => field(c, `meter.${m}`, `${m}\uBC88 \uC9C0\uCE68`)).join("")}${pf}${field(c, "peak", "\uCD5C\uB300\uC804\uB825 \uC9C0\uCE68")}${field(c, "maxkw", "\uB2F9\uC6D4\uCD5C\uB300\uC804\uB825", "kW")}</div><p class="calc" data-calc="peak"></p></section>`;
  return `<section><h2>\uACC4\uB7C9\uAE30 <small>${esc(t.id)}</small></h2><h3>\uC804\uB825\uB7C9 \uC9C0\uCE68</h3><div class="grid">${t.readings.map((r) => field(c, `meter.${r.no}`, `${r.no}\uBC88 ${r.name}`, r.unit)).join("")}</div>
  <p class="calc" data-calc="usage"></p><details class="base"><summary>\uC9C0\uB09C \uC9C0\uCE68 \uBCF4\uAE30\xB7\uACE0\uCE58\uAE30</summary><div class="grid"><label class="fld"><span>\uB0A0\uC9DC</span><i><input id="f-base.date" type="date" data-k="base.date" value="${esc(d["base.date"])}"></i></label>${t.readings.map((r) => field(c, `base.${r.no}`, `${r.no}\uBC88 \uC9C0\uB09C \uC9C0\uCE68`, r.unit)).join("")}</div></details>
  <h3>\uCD5C\uB300\uC804\uB825</h3><div class="grid">${peaks.map((p) => field(c, `meter.${p.no}`, `${p.no}\uBC88 ${p.name}`)).join("")}${!peaks.length || d["peak"] ? field(c, "peak", "\uCD5C\uB300\uC804\uB825 \uC9C0\uCE68 (\uB530\uB85C \uAE30\uB85D)") : ""}${field(c, "maxkw", "\uB2F9\uC6D4\uCD5C\uB300\uC804\uB825", "kW")}</div><p class="calc" data-calc="peak"></p>
  <h3>\uC5ED\uB960</h3><div class="grid">${pf}</div><p class="hint">${esc(t.hint)}</p><p class="calc" data-calc="pfavg"></p><button type="button" class="line" data-fill="pf.day" data-show="fill.pf.day" hidden>\uC5ED\uB960 \uC8FC\uAC04\uC5D0 \uB123\uAE30</button></section>`;
}
function view(c) {
  const { rec } = c, d = rec.data;
  return `<section><h2>\uC810\uAC80 \uC815\uBCF4</h2><div class="grid">
    <label class="fld"><span>\uC810\uAC80\uC77C</span><i><input id="f-date" type="date" data-date value="${esc(rec.date)}"></i></label>
    <label class="fld"><span>\uC810\uAC80\uC790</span><i><input id="f-inspector" data-k="inspector" value="${esc(d["inspector"])}"></i></label>
    <label class="fld"><span>\uC810\uAC80\uC885\uBCC4</span><i><select id="f-kind" data-k="kind">${["\uC6D4\uCC28", "\uBD84\uAE30", "\uBC18\uAE30", "\uC5F0\uCC28", "\uC218\uC2DC"].map((x) => `<option ${d["kind"] === x ? "selected" : ""}>${x}</option>`).join("")}</select></i></label>
    ${field(c, "visit", "\uC774\uB2EC \uC810\uAC80\uD69F\uC218", "\uD68C")}${field(c, "visit.need", "\uC6D4 \uD544\uC694\uD69F\uC218", "\uD68C")}</div></section>
  ${GROUPS.map((g2) => `<section><div class="sh"><h2>${esc(g2.title)}</h2><button type="button" class="line" data-groupna="${g2.key}">\uBE48\uCE78 \uBAA8\uB450 \uD574\uB2F9\uC5C6\uC74C</button></div>${g2.items.map((i) => item(c, i)).join("")}</section>`).join("")}
  ${meterSection(c)}
  ${rec.customer.banks.map((b, n) => `<section><h2>${esc(b.name)} <small>${esc(b.kva)} kVA</small></h2><h3>\uBD80\uD558\uC804\uB958 (A)</h3><div class="grid four">${PHASE_I.map((p) => field(c, `b${n}.i.${p}`, phase(p))).join("")}</div><h3>\uBD80\uD558\uC804\uC555 (V)</h3><div class="grid four">${PHASE_V.map((p) => field(c, `b${n}.v.${p}`, phase(p))).join("")}</div><h3>\uB204\uC124\uC804\uB958 (mA)</h3>${oneLeak(rec, n) ? `<div class="grid">${field(c, `b${n}.leak`, "\uC0C1\uBCC4\uB85C \uB098\uB204\uAE30 \uC804 \uAE30\uB85D", "mA")}</div>` : ""}<div class="grid four">${PHASE_I.map((p) => field(c, `b${n}.leak.${p}`, phase(p))).join("")}</div><p class="calc" data-calc="unb${n}"></p></section>`).join("")}
  <section><h2>\uC810\uAC80\uACB0\uACFC</h2><textarea id="f-opinion" data-k="opinion" rows="4" placeholder="\uC9C0\uC801\uC0AC\uD56D\uACFC \uC548\uB0B4\uD560 \uB0B4\uC6A9">${esc(d["opinion"])}</textarea></section>
  <section><h2>\uD655\uC778 \uC11C\uBA85</h2><p class="hint">\uBCF8\uC778\uC774 \uC9C1\uC811 \uC11C\uBA85\uD569\uB2C8\uB2E4.</p>${signs([["witness", "\uC810\uAC80\uC785\uD68C\uC790"], ["manager", "\uC548\uC804\uAD00\uB9AC\uC790 (\uC810\uAC80\uB2F4\uB2F9\uC790)"]])}</section>`;
}

// src/core/sheet.ts
var PEN = "#1b3f9c";
var L = 40;
var R = 787;
var W = R - L;
var ems = (s) => [...s].reduce((n, ch) => n + (ch > "\u1100" ? 1 : 0.58), 0);
var wrap = (s, n) => s.split("\n").flatMap((para) => {
  const r = [];
  let l = "";
  for (const ch of para) {
    if (ems(l + ch) > n) {
      r.push(l);
      l = "";
    }
    l += ch;
  }
  return [...r, l];
});
var IMAGE = /^data:image\/(png|jpeg);base64,[A-Za-z0-9+/=]+$/;
function sheet() {
  const o = [];
  const box = (x, y, w, h) => o.push(`<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="none" stroke="#222" stroke-width="1"/>`);
  const text = (s, x, y, size = 12, a = "middle", fill = "#111", w = 400) => {
    if (s) o.push(`<text x="${x}" y="${y}" font-size="${size}" text-anchor="${a}" fill="${fill}" font-weight="${w}">${esc(s)}</text>`);
  };
  const fit = (s, w, size) => Math.min(size, Math.max(5, w / Math.max(ems(s), 1)));
  const pen = (s, x, y, w, size = 14, color = PEN) => {
    const v = s ?? "";
    text(v, x, y, fit(v, w, size), "middle", color, 600);
  };
  const cell2 = (s, x, y, w, h, size = 12) => {
    const z = fit(s, w - 6, size);
    box(x, y, w, h);
    text(s, x + w / 2, y + h / 2 + z * 0.36, z);
  };
  const val = (s, x, y, w, h, size = 13, color = PEN) => {
    box(x, y, w, h);
    pen(s, x + w / 2, y + h / 2 + 4.5, w - 6, size, color);
  };
  const image = (s, x, y, w, h) => {
    if (!s || !IMAGE.test(s)) return false;
    o.push(`<image href="${s}" x="${x}" y="${y}" width="${w}" height="${h}"/>`);
    return true;
  };
  const finish = (rec, title, form) => {
    const was = rec.formVer && rec.formVer !== form.ver ? `, \uC791\uC131 \uB2F9\uC2DC ${rec.formVer}` : "", foot = `${rec.rev ? `\uAC1C\uC815 ${rec.rev}` : "\uC791\uC131 \uC911"} \xB7 \uC591\uC2DD ${form.ver} (${form.date}${was}) \xB7 \uAE30\uC900: ${rec.standard}`;
    text(foot, L, 1116, fit(foot, W, 10.5), "start");
    if (rec.status === "draft") o.push('<text x="413" y="600" font-size="90" text-anchor="middle" fill="#c22" fill-opacity=".13" font-weight="700" transform="rotate(-30 413 600)">\uC791\uC131 \uC911</text>');
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 827 1169" width="827" height="1169" font-family="'IBM Plex Sans KR','Apple SD Gothic Neo','Noto Sans KR','Malgun Gothic',sans-serif" role="img" aria-label="${esc(rec.customer.name)} ${title}"><rect width="827" height="1169" fill="#fff"/>${o.join("")}</svg>`;
  };
  return { box, text, pen, cell: cell2, val, image, finish };
}

// src/config.ts
var COMPANY = { name: "(\uC8FC)\uC2E0\uC6B0\uC774\uC5D0\uC2A4\uC528", tel: "031-374-9192" };
var DRIVE_CLIENT_ID = "283590800151-8kiirnpvuieob0l04rltn55eeg4k6itq.apps.googleusercontent.com";

// src/modules/monthly/paper.ts
var PAPER_BANKS = 3;
function paper({ rec }) {
  const { box, text, pen, cell: cell2, val, image, finish } = sheet(), d = rec.data, c = rec.customer;
  const volt = (s) => {
    const n = num(s);
    return n === null ? "" : `${fmt(n)} V`;
  };
  const kwOf = (s) => s ? `${s} kW` : "-";
  const [yy, mm, dd] = rec.date.split("-");
  box(L, 40, 290, 62);
  text(`( ${+mm} )\uC6D4 \uC804\uAE30\uC124\uBE44 \uC810\uAC80\uAE30\uB85D\uD45C`, L + 145, 68, 20, "middle", "#111", 700);
  text(`${yy}\uB144 ${+mm}\uC6D4 ${+dd}\uC77C`, L + 85, 92, 14, "middle", PEN, 600);
  text("\u5B89 \u5168 \u7B2C \u4E00", L + 215, 92, 14);
  box(330, 40, 32, 62);
  text("\uACB0", 346, 66);
  text("\uC7AC", 346, 86);
  ["\uC791\uC131", "\uAC80\uD1A0", "\uC2B9\uC778"].forEach((t, i) => {
    cell2(t, 362 + i * 98, 40, 98, 20);
    box(362 + i * 98, 60, 98, 42);
  });
  cell2("\uC810\uAC80\uC885\uBCC4 \xB7 \uD69F\uC218", 656, 40, 131, 20);
  if (!d["visit.need"]) val(`${d["kind"] ?? ""} \xB7 \uC774\uB2EC ${d["visit"] || "-"}\uD68C\uCC28`, 656, 60, 131, 42);
  else {
    box(656, 60, 131, 42);
    text(d["kind"] ?? "", 721, 77, 13, "middle", PEN, 600);
    text(`\uC774\uB2EC ${d["visit"] || "-"}\uD68C\uCC28 / \uC6D4 ${d["visit.need"]}\uD68C`, 721, 95, 12.5, "middle", PEN, 600);
  }
  cell2("\uC218\uC6A9\uAC00\uBC88\uD638", L, 102, 70, 27);
  val(c.no, 110, 102, 90, 27);
  cell2("\uC0C1\uD638", 200, 102, 46, 27);
  val(c.name, 246, 102, 194, 27, 15);
  cell2("\uC804\uC555", 440, 102, 70, 27);
  val(volt(c.volt), 510, 102, 80, 27);
  cell2("\uC124\uBE44\uC6A9\uB7C9", 590, 102, 50, 49, 11);
  val(`\uC218\uC804 ${kwOf(c.kw)} / \uBC1C\uC804 ${kwOf(c.genKw)}`, 640, 102, 147, 27);
  box(L, 129, 400, 22);
  text("\uC801\uD569 : \u25CB    \uBD80\uC801\uD569 : \xD7    \uD574\uB2F9\uC5C6\uC74C : /", L + 10, 144, 12, "start");
  cell2("\uBC1C\uC804\uC804\uC555", 440, 129, 70, 22);
  val(volt(c.genVolt), 510, 129, 80, 22);
  val(`\uD0DC\uC591\uAD11 ${kwOf(c.solarKw)}`, 640, 129, 147, 22);
  const NUMS = [["\uC99D", "add", 22], ["\uAC10", "del", 22], ["\uBD80\uC801\uD569", "bad", 36], ["\uC218\uB7C9", "qty", 36]];
  const col = (g2, x, y, lw, rows) => {
    const [a, b] = g2.title.split(" ");
    if (b && ems(g2.title) > 8) {
      box(x, y, lw, 24);
      text(a, x + lw / 2, y + 10, 10, "middle", "#111", 700);
      text(b, x + lw / 2, y + 21, 10, "middle", "#111", 700);
    } else cell2(g2.title, x, y, lw, 24);
    cell2("\uD310\uC815", x + lw, y, 32, 24, 11);
    let hx = x + lw + 32;
    for (const [t, , w] of NUMS) {
      cell2(t, hx, y, w, 24, 11);
      hx += w;
    }
    for (let i = 0; i < rows; i++) {
      const it = g2.items[i], ry = y + 24 + i * 21;
      let cx = x + lw + 32;
      cell2(it ? it.label + (it.unit ? `(${it.unit})` : "") : "", x, ry, lw, 21, 11.5);
      val(it && d[it.key], x + lw, ry, 32, 21);
      for (const [, k, w] of NUMS) {
        val(it && (k !== "bad" || d[it.key] === "\xD7") ? d[`${k}.${it.key}`] : "", cx, ry, w, 21, 12);
        cx += w;
      }
    }
  };
  col(GROUPS[0], L, 151, 99, 16);
  col(GROUPS[1], 287, 151, 95, 16);
  col(GROUPS[2], L, 511, 99, 7);
  col(GROUPS[3], 287, 511, 95, 7);
  cell2("\uC804\uAE30\uC548\uC804\uAD50\uC721 \uBC0F \uC219\uC9C0\uC0AC\uD56D", 530, 151, 257, 24, 13);
  box(530, 175, 257, 507);
  let ey = 194;
  EDU.forEach((e, i) => {
    wrap(e, 19.5).forEach((l, j) => {
      if (!j) text(`${i + 1}.`, 553, ey, 11.5, "end");
      text(l, 557, ey, 11.5, "start");
      ey += 15.5;
    });
    ey += 5;
  });
  const kw = peakKw(rec), meter = meterOf(rec), reading = peakReading(rec);
  cell2("\uC5ED\uB960", L, 682, 90, 21);
  const pct = (k) => `${d[k] || "-"}${d[k] === "/" ? "" : " %"}`;
  val(pct("pf"), 130, 682, 70, 21);
  PF.forEach(([k, t], i) => val(`${t} ${pct(k)}`, 200 + i * 80, 682, 80, 21, 12));
  cell2("\uB2F9\uC6D4\uCD5C\uB300\uC804\uB825", L, 703, 90, 21);
  val(`\uC9C0\uCE68 ${meter ? reading === null ? "-" : fmt(reading, 4) : d["peak"] || "-"} \xD7 \uBC30\uC728 ${c.mult || "-"}`, 220, 703, 140, 21, 12);
  val(kw !== null ? `${fmt(kw)} kW` : "kW", 130, 703, 90, 21);
  box(L, 724, 32, 147);
  ["\uACC4", "\uB7C9", "\uAE30"].forEach((t, i) => text(t, 56, 782 + i * 18));
  if (meter) {
    const rows = [
      ...meter.readings.map((r) => {
        const u = used(rec, r.no);
        return { ...r, right: u === null ? r.unit : `\uC0AC\uC6A9 ${fmt(u)} ${r.unit}` };
      }),
      ...peaksOf(rec, meter).map((p) => {
        const v = num(d[`meter.${p.no}`]), k = num(c.mult);
        return { ...p, right: v !== null && k !== null ? `${fmt(v * k)} kW` : "kW" };
      })
    ], h = 147 / rows.length;
    rows.forEach((r, i) => {
      const y = 724 + i * h;
      cell2(r.no, 72, y, 24, h, 11);
      cell2(r.name, 96, y, 92, h, 11);
      val(d[`meter.${r.no}`], 188, y, 76, h);
      val(r.right, 264, y, 96, h, 11);
    });
  } else METERS.forEach((m, i) => {
    cell2(m, 72, 724 + i * 29.4, 58, 29.4);
    val(d[`meter.${m}`], 130, 724 + i * 29.4, 230, 29.4, 14);
  });
  for (let n = 0; n < PAPER_BANKS; n++) {
    const b = c.banks[n], y = 682 + n * 63;
    box(360, y, 54, 63);
    pen(b?.name, 387, y + (b?.kva ? 28 : 35), 48, 12);
    pen(b?.kva ? `${b.kva} kVA` : "", 387, y + 46, 48, 11);
    [["\uBD80\uD558\uC804\uB958(A)", "i", PHASE_I], ["\uBD80\uD558\uC804\uC555(V)", "v", PHASE_V]].forEach(([t, k, ph], r) => {
      cell2(t, 414, y + r * 21, 57, 21, 11);
      ph.forEach((p, i) => {
        cell2(phase(p), 471 + i * 79, y + r * 21, 34, 21, k === "v" ? 10 : 11);
        val(b ? d[`b${n}.${k}.${p}`] : "", 505 + i * 79, y + r * 21, 45, 21);
      });
    });
    cell2("\uB204\uC124\uC804\uB958(mA)", 414, y + 42, 57, 21, 11);
    if (oneLeak(rec, n)) val(b ? d[`b${n}.leak`] : "", 471, y + 42, 316, 21);
    else PHASE_I.forEach((p, i) => {
      cell2(phase(p), 471 + i * 79, y + 42, 34, 21, 11);
      val(b ? d[`b${n}.leak.${p}`] : "", 505 + i * 79, y + 42, 45, 21);
    });
  }
  box(L, 871, W, 159);
  text("\uC810\uAC80\uACB0\uACFC", L + 10, 889, 13, "start", "#111", 700);
  text("* \uC804\uAE30\uC548\uC804\uAD50\uC721 \uBC0F \uC219\uC9C0\uC0AC\uD56D\uB780\uC744 \uCC38\uC870\uD558\uC5EC \uC804\uAE30\uC548\uC804\uC0AC\uACE0 \uC608\uBC29\uC5D0 \uB9CC\uC804\uC744 \uAE30\uD574 \uC8FC\uC2DC\uAE30 \uBC14\uB78D\uB2C8\uB2E4.", L + 72, 889, 11.5, "start");
  const bad = defects(rec), lines2 = [];
  if (bad.length) {
    text("\uBD80\uC801\uD569 \uB0B4\uC6A9", L + 14, 907, 11.5, "start", "#111", 700);
    text("\uC870\uCE58 \uB0B4\uC6A9 \xB7 \uC644\uB8CC\uC77C", 444, 907, 11.5, "start", "#111", 700);
  }
  for (const x of bad) {
    const n = d[`bad.${x.key}`], l = wrap(`\xD7 ${x.label}${n ? ` ${n}\uAC1C` : ""}: ${x.note || "\uB0B4\uC6A9 \uC5C6\uC74C"}`, 31), r = wrap(x.fixed ? `${x.fixNote || "\uC870\uCE58 \uC644\uB8CC"}${x.fixDate ? ` (${x.fixDate} \uC644\uB8CC)` : ""}` : `\uBBF8\uC870\uCE58${x.fixNote ? `: ${x.fixNote}` : ""}`, 26);
    for (let i = 0; i < Math.max(l.length, r.length); i++) lines2.push([l[i] ?? "", r[i] ?? ""]);
  }
  if (c.banks.length > PAPER_BANKS) lines2.push([`\u203B \uBC45\uD06C ${c.banks.length}\uAC1C \uC911 ${PAPER_BANKS}\uAC1C\uB9CC \uD45C\uC2DC\uD588\uC2B5\uB2C8\uB2E4. \uB098\uBA38\uC9C0\uB294 \uC804\uC0B0 \uAE30\uB85D\uC5D0 \uC788\uC2B5\uB2C8\uB2E4.`, ""]);
  if (d["opinion"]) for (const l of wrap(d["opinion"], 58)) lines2.push([l, ""]);
  const top = bad.length ? 923 : 908, max = bad.length ? 6 : 7;
  const shown = lines2.length > max ? [...lines2.slice(0, max - 1), ["\u2026 \uC774\uD558 \uB0B4\uC6A9\uC740 \uC804\uC0B0 \uAE30\uB85D\uC5D0 \uC788\uC2B5\uB2C8\uB2E4.", ""]] : lines2;
  shown.forEach(([l, r], i) => {
    text(l, L + 14, top + i * 15.5, 12, "start", PEN, 600);
    text(r, 444, top + i * 15.5, 12, "start", PEN, 600);
  });
  text("\u203B \uC804\uAE30\uC124\uBE44\uC758 \uAC1C\xB7\uBCF4\uC218 \uC791\uC5C5\uC740 \uBC18\uB4DC\uC2DC \uC815\uC804\uC0C1\uD0DC\uC5D0\uC11C \uC2DC\uD589\uD558\uC2DC\uAE30 \uBC14\uB78D\uB2C8\uB2E4.", L + 10, 1022, 12, "start", "#111", 700);
  box(L, 1030, 370, 70);
  text(`\uC804\uAE30\uC124\uBE44 \uBB38\uC758\uB294  ${COMPANY.name}`, 225, 1059, 15, "middle", "#111", 700);
  text(`TEL ${COMPANY.tel}`, 225, 1082, 13);
  cell2("\uD655\uC778", 410, 1030, 46, 70);
  [["\uC810\uAC80\uC785\uD68C\uC790", "witness", ""], ["\uC548\uC804\uAD00\uB9AC\uC790 (\uC810\uAC80\uB2F4\uB2F9\uC790)", "manager", d["inspector"]]].forEach(([t, k, name2], i) => {
    const y = 1030 + i * 35, s = d[`sign.${k}`];
    cell2(t, 456, y, 134, 35);
    box(590, y, 197, 35);
    pen(name2, 628, y + 22, 66, 13);
    image(s, 666, y + 1, 90, 33);
    text("(\uC778)", 770, y + 22);
  });
  return finish(rec, "\uC6D4\uAC04 \uC810\uAC80\uAE30\uB85D\uD45C", FORMS.monthly);
}

// src/modules/monthly/index.ts
var monthly = {
  id: "monthly",
  title: "\uC6D4\uAC04 \uC810\uAC80",
  period: "\uC6D4\uCC28",
  form: "\uBCC4\uC9C0 1\uD638",
  version: FORMS.monthly,
  /** 지난 기록에서는 '해당없음'과 설비 수량만 가져온다. 적합 판정과 측정값은 매번 새로 넣는다. */
  init(c, prev) {
    const d = { kind: "\uC6D4\uCC28", visit: "", "visit.need": String(visitPlan(c).times ?? "") };
    if (prev) for (const i of ITEMS) {
      if (prev.data[i.key] === "/") d[i.key] = "/";
      const q = prev.data[`qty.${i.key}`];
      if (q) d[`qty.${i.key}`] = q;
    }
    if (prev) for (const n of new Set(METER_TYPES.flatMap((m) => m.readings.map((r) => r.no)))) {
      const v = prev.data[`meter.${n}`];
      if (v) {
        d[`base.${n}`] = v;
        d["base.date"] = prev.date;
      }
    }
    return d;
  },
  view,
  calc,
  check,
  missing,
  defects,
  label: labelOf,
  paper
};

// src/modules/thermal/schema.ts
var ROWS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];
var TARGETS = [1, 2];
var targetOf = (n) => n <= 5 ? 1 : 2;
var RESULTS = ["\uC801\uD569", "\uC694\uC8FC\uC758", "\uC774\uC0C1"];
var SHEET = [["sp1", "Sp1", "\u2103"], ["sp2", "Sp2", "\u2103"], ["sp3", "Sp3", "\u2103"], ["sp4", "Sp4", "\u2103"], ["pemis", "\uBC29\uC0AC\uC728", ""], ["refl", "\uBC18\uC0AC \uC628\uB3C4", "\u2103"], ["shot", "\uCD2C\uC601\uC77C\uC2DC", ""], ["model", "\uCE74\uBA54\uB77C \uAE30\uC885", ""], ["serial", "\uCE74\uBA54\uB77C \uBC88\uD638", ""], ["pres", "\uACB0\uACFC", ""]];
var PARTS = ["ASS", "PF", "LA", "MOF", "COS", "\uBCC0\uC555\uAE30", "\uBC30\uC804\uBC18(380V)"];
var POINTS = [["p1", "Point 1 (L1)"], ["p2", "Point 2 (L2)"], ["p3", "Point 3 (L3)"]];
var PAIRS = [1, 2];
var SHOTS = [["real", "\uC2E4\uD654\uC0C1"], ["ir", "\uC5F4\uD654\uC0C1"]];
var KINDS = ["\uBD84\uAE30", "\uBC18\uAE30", "\uC5F0\uCC28"];
var partOf = (rec, n) => (rec.data[`r${n}.name`] ?? "").trim() || `${n}\uBC88\uC9F8 \uC904`;
var NAMES = { inspector: "\uCE21\uC815\uC790", kind: "\uC810\uAC80\uC885\uBCC4", date: "\uCE21\uC815\uC77C", volt: "\uC0AC\uC6A9\uC804\uC555", div: "\uAD6C\uBD84", device: "\uCE21\uC815\uC7A5\uBE44", amp: "\uBD80\uD558\uC804\uB958", air: "\uC678\uAE30\uC628\uB3C4", emis: "\uBC29\uC0AC\uC728", opinion: "\uC885\uD569\uC758\uACAC", same: "\uC11C\uBA85 \uC0DD\uB7B5", "sign.measurer": "\uCE21\uC815\uC790 \uC11C\uBA85" };
function labelOf2(key2, rec) {
  if (NAMES[key2]) return NAMES[key2];
  const g2 = /^target\.(\d)$/.exec(key2);
  if (g2) return `\uCE21\uC815\uB300\uC0C1 ${g2[1]}`;
  const s = /^(\w+)\.(\d)$/.exec(key2), f = s && SHEET.find((x) => x[0] === s[1]);
  if (s && f) return `\uC0AC\uC9C4 ${s[2]} ${f[1]}`;
  const r = /^r(\d+)\.(\w+)$/.exec(key2);
  if (r && (r[2] === "range" || r[2] === "res")) return `${partOf(rec, +r[1])} ${r[2] === "range" ? "\uC628\uB3C4 \uBC94\uC704" : "\uC9C1\uC811 \uC801\uC740 \uD310\uC815"}`;
  if (r) return r[2] === "name" ? `${r[1]}\uBC88\uC9F8 \uC904 \uCE21\uC815\uBD80\uC704` : `${partOf(rec, +r[1])} ${POINTS.find((p2) => p2[0] === r[2])?.[1] ?? "\uCE21\uC815 \uC548 \uD568"}`;
  const a = /^(note|fix|fixnote|fixdate)\.r(\d+)$/.exec(key2);
  if (a) return `${partOf(rec, +a[2])} ${{ note: "\uC774\uC0C1 \uB0B4\uC6A9", fix: "\uC870\uCE58 \uC644\uB8CC", fixnote: "\uC870\uCE58 \uB0B4\uC6A9", fixdate: "\uC870\uCE58 \uC644\uB8CC\uC77C" }[a[1]]}`;
  const p = /^photo\.(\d)\.(real|ir)$/.exec(key2);
  if (p) return `\uC0AC\uC9C4 ${p[1]} ${SHOTS.find((s2) => s2[0] === p[2])[1]}`;
  const q = /^(pname|pno)\.(\d)$/.exec(key2);
  if (q) return `\uC0AC\uC9C4 ${q[2]} ${q[1] === "pname" ? "\uCE21\uC815\uBD80\uC704" : "\uC0AC\uC9C4\uBC88\uD638"}`;
  return key2;
}

// src/modules/thermal/rules.ts
var has = (rec, k) => !!(rec.data[k] ?? "").trim();
var temps = (rec, n) => POINTS.map(([p]) => num(rec.data[`r${n}.${p}`]));
var active = (rec, n) => rec.data[`r${n}.skip`] !== "1" && (["name", "range", "res"].some((k) => has(rec, `r${n}.${k}`)) || POINTS.some(([p]) => has(rec, `r${n}.${p}`)));
function gap(rec, n) {
  if (!active(rec, n)) return null;
  const t = temps(rec, n);
  if (t.some((x) => x === null)) return null;
  return Math.round((Math.max(...t) - Math.min(...t)) * 1e3) / 1e3;
}
var RECORDED = { \uC801\uD569: "\uC815\uC0C1", \uC815\uC0C1: "\uC815\uC0C1", \uC694\uC8FC\uC758: "\uC694\uC8FC\uC758", \uC774\uC0C1: "\uC774\uC0C1" };
var levelOf = (rec, n) => {
  if (!active(rec, n)) return null;
  const g2 = gap(rec, n);
  return g2 === null ? RECORDED[rec.data[`r${n}.res`]] ?? null : thermalLevel(g2);
};
var gapText = (rec, n) => {
  const g2 = gap(rec, n);
  return g2 === null ? "\uC9C1\uC811 \uC801\uC740 \uD310\uC815" : `\uC628\uB3C4\uCC28 ${fmt(g2, 2)} \u2103`;
};
function summary(rec) {
  const rows = ROWS.filter((n) => active(rec, n)), at = (l) => rows.filter((n) => levelOf(rec, n) === l);
  const names = (r) => r.length ? `(${r.map((n) => `${partOf(rec, n)}${gap(rec, n) === null ? "" : ` ${fmt(gap(rec, n), 2)} \u2103`}`).join(", ")})` : "";
  const none = rows.filter((n) => levelOf(rec, n) === null).length;
  if (none === rows.length) return "\uC138 \uC9C0\uC810 \uC628\uB3C4\uB97C \uB123\uC73C\uBA74 \uD310\uC815\uD569\uB2C8\uB2E4";
  return `\uC815\uC0C1 ${at("\uC815\uC0C1").length}\uACF3, \uC694\uC8FC\uC758 ${at("\uC694\uC8FC\uC758").length}\uACF3${names(at("\uC694\uC8FC\uC758"))}, \uC774\uC0C1 ${at("\uC774\uC0C1").length}\uACF3${names(at("\uC774\uC0C1"))}${none ? `, \uD310\uC815\uD558\uC9C0 \uBABB\uD568 ${none}\uACF3` : ""}`;
}
function calc2({ rec }) {
  const out = { sum: summary(rec) };
  for (const n of ROWS) {
    const g2 = gap(rec, n);
    out[`gap${n}`] = rec.data[`r${n}.skip`] === "1" ? "\uCE21\uC815\uD558\uC9C0 \uC54A\uC74C" : g2 === null ? levelOf(rec, n) ? `\uC9C1\uC811 \uC801\uC740 \uD310\uC815: ${rec.data[`r${n}.res`]} (\uC138 \uC9C0\uC810 \uC628\uB3C4 \uC5C6\uC74C)` : "\uC628\uB3C4\uCC28: \uC138 \uC9C0\uC810\uC744 \uB123\uC73C\uBA74 \uD310\uC815" : `\uC628\uB3C4\uCC28 ${fmt(g2, 2)} \u2103 \xB7 ${thermalLevel(g2)}`;
    out[`bad${n}`] = levelOf(rec, n) === "\uC774\uC0C1" ? "1" : "";
    out[`use${n}`] = rec.data[`r${n}.skip`] === "1" ? "" : "1";
  }
  return out;
}
var defects2 = (rec) => ROWS.filter((n) => levelOf(rec, n) === "\uC774\uC0C1").map((n) => ({
  key: `r${n}`,
  label: `\uC5F4\uD654\uC0C1 ${partOf(rec, n)} ${gapText(rec, n)}`,
  note: rec.data[`note.r${n}`] ?? "",
  fixed: rec.data[`fix.r${n}`] === "1",
  fixNote: rec.data[`fixnote.r${n}`] ?? "",
  fixDate: rec.data[`fixdate.r${n}`] ?? ""
}));
function missing2({ rec }) {
  const need = ["inspector", "volt", "amp", "air", "emis"], rows = ROWS.filter((n) => active(rec, n));
  if (!rows.length) need.push("r1.p1");
  for (const n of rows) need.push(`r${n}.name`, ...POINTS.map(([p]) => `r${n}.${p}`));
  for (const x of defects2(rec)) {
    need.push(`note.${x.key}`);
    if (x.fixed) need.push(`fixdate.${x.key}`);
  }
  for (const p of PAIRS) {
    const keys = [`photo.${p}.real`, `photo.${p}.ir`, `pname.${p}`];
    if (p === 1 || keys.some((k) => has(rec, k))) need.push(...keys);
  }
  if (rec.data["same"] !== "1") need.push("sign.measurer");
  return need.filter((k) => !has(rec, k)).map((key2) => ({ key: key2, label: labelOf2(key2, rec) }));
}
function check2({ rec }) {
  const out = [], d = rec.data;
  for (const k of ["volt", "amp", "air", "emis"]) if (has(rec, k) && num(d[k]) === null) out.push({ level: "bad", key: k, text: `${labelOf2(k, rec)}: \uC22B\uC790\uAC00 \uC544\uB2D9\uB2C8\uB2E4.` });
  const e = num(d["emis"]);
  if (e !== null && (e <= 0 || e > 1)) out.push({ level: "bad", key: "emis", text: "\uBC29\uC0AC\uC728\uC740 0\uBCF4\uB2E4 \uD06C\uACE0 1 \uC774\uD558\uC5EC\uC57C \uD569\uB2C8\uB2E4." });
  for (const p of PAIRS) for (const [k, , u] of SHEET) if (u && has(rec, `${k}.${p}`) && num(d[`${k}.${p}`]) === null) out.push({ level: "bad", key: `${k}.${p}`, text: `${labelOf2(`${k}.${p}`, rec)}: \uC22B\uC790\uAC00 \uC544\uB2D9\uB2C8\uB2E4.` });
  for (const n of ROWS.filter((x) => active(rec, x))) {
    const l = levelOf(rec, n), name2 = partOf(rec, n), old = RECORDED[d[`r${n}.res`]];
    if (gap(rec, n) !== null && old && old !== l) out.push({ level: "warn", key: `r${n}.res`, text: `${name2}: \uC9C1\uC811 \uC801\uC740 \uD310\uC815(${d[`r${n}.res`]})\uACFC \uC138 \uC9C0\uC810 \uD310\uC815(${l})\uC774 \uB2E4\uB985\uB2C8\uB2E4. \uC138 \uC9C0\uC810 \uD310\uC815\uC744 \uC501\uB2C8\uB2E4.` });
    for (const [p] of POINTS) if (has(rec, `r${n}.${p}`) && num(d[`r${n}.${p}`]) === null) out.push({ level: "bad", key: `r${n}.${p}`, text: `${labelOf2(`r${n}.${p}`, rec)}: \uC22B\uC790 \uD558\uB098\uB9CC \uC801\uC2B5\uB2C8\uB2E4. "19.6~24.7" \uAC19\uC740 \uBC94\uC704\uB85C\uB294 \uD310\uC815\uD558\uC9C0 \uC54A\uC2B5\uB2C8\uB2E4.` });
    if (l === "\uC694\uC8FC\uC758") out.push({ level: "warn", key: `r${n}.p1`, text: `${name2}: ${gapText(rec, n)}, \uC694\uC8FC\uC758 (${STANDARD.thermalNormalMaxC} \u2103 \uCD08\uACFC ${STANDARD.thermalBadMinC} \u2103 \uBBF8\uB9CC)` });
    if (l === "\uC774\uC0C1" && d[`fix.r${n}`] !== "1") out.push({ level: "bad", key: `r${n}.p1`, text: `${name2}: ${gapText(rec, n)}, \uC774\uC0C1 (${STANDARD.thermalBadMinC} \u2103 \uC774\uC0C1)` });
    const f = d[`fixdate.r${n}`];
    if (l === "\uC774\uC0C1" && f && f < rec.date) out.push({ level: "warn", key: `fixdate.r${n}`, text: `${name2}: \uC870\uCE58 \uC644\uB8CC\uC77C\uC774 \uCE21\uC815\uC77C\uBCF4\uB2E4 \uBE60\uB985\uB2C8\uB2E4.` });
  }
  return out;
}

// src/modules/thermal/view.ts
function row(c, n) {
  const d = c.rec.data, v = (k) => esc(d[`${k}.r${n}`]);
  return `<div class="part"><div class="partname">${field(c, `r${n}.name`, "\uCE21\uC815\uBD80\uC704", "", "text")}<label class="chk"><input type="checkbox" id="f-r${n}.skip" data-k="r${n}.skip" ${d[`r${n}.skip`] === "1" ? "checked" : ""}> \uCE21\uC815 \uC548 \uD568</label></div>
  <div data-show="use${n}"><div class="grid three">${POINTS.map(([p, t]) => field(c, `r${n}.${p}`, t, "\u2103", "text")).join("")}</div><div class="grid">${field(c, `r${n}.range`, "\uC628\uB3C4 \uBC94\uC704 (\uCD5C\uC800~\uCD5C\uACE0)", "\u2103", "text")}<label class="fld"><span>\uC9C1\uC811 \uC801\uC740 \uD310\uC815</span><i><select id="f-r${n}.res" data-k="r${n}.res"><option value="">\uC138 \uC9C0\uC810\uC73C\uB85C \uD310\uC815</option>${RESULTS.map((x) => `<option ${d[`r${n}.res`] === x ? "selected" : ""}>${x}</option>`).join("")}</select></i></label></div></div><p class="calc" data-calc="gap${n}"></p>
  <div class="defect" data-show="bad${n}" hidden><label>\uC774\uC0C1 \uB0B4\uC6A9<input id="f-note.r${n}" data-k="note.r${n}" value="${v("note")}" placeholder="\uC5B4\uB290 \uC0C1\uC774 \uB728\uAC70\uC6B4\uC9C0, \uC758\uC2EC\uB418\uB294 \uC6D0\uC778"></label>
  <label class="chk"><input type="checkbox" id="f-fix.r${n}" data-k="fix.r${n}" ${d[`fix.r${n}`] === "1" ? "checked" : ""}> \uC870\uCE58 \uC644\uB8CC</label>
  <label>\uC870\uCE58 \uB0B4\uC6A9<input id="f-fixnote.r${n}" data-k="fixnote.r${n}" value="${v("fixnote")}" placeholder="\uC218\uB9AC\xB7\uC7AC\uCE21\uC815 \uACB0\uACFC"></label>
  <label>\uC870\uCE58 \uC644\uB8CC\uC77C<input type="date" id="f-fixdate.r${n}" data-k="fixdate.r${n}" value="${v("fixdate")}"></label></div></div>`;
}
var shot = (c, key2, t) => {
  const id = c.rec.data[key2];
  return `<div class="shot" id="f-${key2}"><div class="sh"><b>${t}</b><button type="button" class="line" data-nophoto="${key2}" ${id ? "" : "hidden"}>\uBE7C\uAE30</button></div><img alt="${t} \uC0AC\uC9C4" data-img="${key2}" hidden><input type="file" accept="image/*" data-photo="${key2}" aria-label="${t} \uC0AC\uC9C4 \uACE0\uB974\uAE30"></div>`;
};
function view2(c) {
  const { rec } = c, d = rec.data;
  return `<section><h2>\uCE21\uC815 \uC815\uBCF4</h2><div class="grid">
    <label class="fld"><span>\uCE21\uC815\uC77C</span><i><input id="f-date" type="date" data-date value="${esc(rec.date)}"></i></label>
    ${field(c, "inspector", "\uCE21\uC815\uC790", "", "text")}
    <label class="fld"><span>\uC810\uAC80\uC885\uBCC4</span><i><select id="f-kind" data-k="kind">${KINDS.map((x) => `<option ${d["kind"] === x ? "selected" : ""}>${x}</option>`).join("")}</select></i></label>
    ${field(c, "div", "\uAD6C\uBD84", "", "text")}${field(c, "device", "\uCE21\uC815\uC7A5\uBE44", "", "text")}${field(c, "volt", "\uC0AC\uC6A9\uC804\uC555", "V")}</div>
    <h3>\uCE21\uC815\uC870\uAC74</h3><div class="grid">${field(c, "amp", "\uBD80\uD558\uC804\uB958", "A")}${field(c, "air", "\uC678\uAE30\uC628\uB3C4", "\u2103", "text")}${field(c, "emis", "\uBC29\uC0AC\uC728")}</div></section>
  <section><h2>\uBD80\uC704\uBCC4 \uC628\uB3C4</h2><p class="hint">\uAC19\uC740 \uBD80\uC704\uC758 L1, L2, L3 \uC138 \uC9C0\uC810\uC744 \uAC19\uC740 \uC870\uAC74\uC5D0\uC11C \uC7BD\uB2C8\uB2E4. \uC628\uB3C4\uCC28 5 \u2103 \uC774\uD558\uB294 \uC815\uC0C1, 10 \u2103 \uC774\uC0C1\uC740 \uC774\uC0C1\uC785\uB2C8\uB2E4.</p>${ROWS.map((n) => `${n === 1 || n === 6 ? `<h3>\uCE21\uC815\uB300\uC0C1 ${targetOf(n)}</h3>${field(c, `target.${targetOf(n)}`, "\uCE21\uC815\uB300\uC0C1", "", "text")}` : ""}${row(c, n)}`).join("")}<p class="calc" data-calc="sum"></p></section>
  ${PAIRS.map((p) => `<section><h2>\uC0AC\uC9C4 ${p}${p > 1 ? " <small>\uD544\uC694\uD560 \uB54C</small>" : ""}</h2><div class="signs">${SHOTS.map(([k, t]) => shot(c, `photo.${p}.${k}`, t)).join("")}</div><div class="grid">${field(c, `pname.${p}`, "\uCE21\uC815\uBD80\uC704", "", "text")}${field(c, `pno.${p}`, "\uC0AC\uC9C4\uBC88\uD638", "", "text")}</div><details class="base"><summary>\uC0AC\uC9C4 \uC7A5\uC5D0 \uC801\uD78C \uAC12 (Sp1~Sp4, \uBC18\uC0AC \uC628\uB3C4 \uB4F1)</summary><div class="grid">${SHEET.map(([k, t, u]) => field(c, `${k}.${p}`, t, u, "text")).join("")}</div></details></section>`).join("")}
  <section><h2>\uC885\uD569\uC758\uACAC</h2><textarea id="f-opinion" data-k="opinion" rows="4" placeholder="\uD310\uC815\uACB0\uACFC\uB294 \uC790\uB3D9\uC73C\uB85C \uC801\uD799\uB2C8\uB2E4. \uB367\uBD99\uC77C \uB0B4\uC6A9\uB9CC \uC801\uC73C\uC138\uC694.">${esc(d["opinion"])}</textarea></section>
  <section><h2>\uCE21\uC815\uC790 \uC11C\uBA85</h2><label class="chk"><input type="checkbox" id="f-same" data-k="same" ${d["same"] === "1" ? "checked" : ""}> \uC804\uAE30\uC548\uC804\uAD00\uB9AC\uC790\uC640 \uCE21\uC815\uC790\uAC00 \uAC19\uC544 \uC11C\uBA85\uC744 \uC0DD\uB7B5\uD569\uB2C8\uB2E4 (\uACE0\uC2DC \uC81C6\uC870)</label>${signs([["measurer", "\uCE21\uC815\uC790"]])}</section>`;
}

// src/modules/thermal/paper.ts
var COLOR = { \uC815\uC0C1: PEN, \uC694\uC8FC\uC758: "#8a4b00", \uC774\uC0C1: "#b3261e" };
function paper2({ rec, photo }) {
  const { box, text, pen, cell: cell2, val, image, finish } = sheet(), d = rec.data, c = rec.customer, [yy, mm, dd] = rec.date.split("-");
  const unit = (k, u) => {
    const n = num(d[k]);
    return n === null ? "-" : `${fmt(n, 2)}${u}`;
  };
  text(`* \uC801\uC678\uC120 \uC5F4\uD654\uC0C1\uBD84\uD3EC \uCE21\uC815\uAE30\uB85D\uD45C(${d["kind"] || "\uBD84\uAE30"})`, L, 62, 20, "start", "#111", 700);
  text("\uCE21\uC815\uC77C\uC790 :", L, 92, 13, "start");
  text(`${yy}\uB144 ${+mm}\uC6D4 ${+dd}\uC77C`, L + 66, 92, 13, "start", PEN, 600);
  text("\uCE21\uC815\uC790 :", 530, 92, 13, "start");
  pen(d["inspector"], 620, 92, 72, 13);
  if (d["same"] !== "1") image(d["sign.measurer"], 660, 66, 86, 32);
  text(d["same"] === "1" ? "(\uC11C\uBA85 \uC0DD\uB7B5, \uC81C6\uC870)" : "(\uC11C\uBA85)", 787, 92, d["same"] === "1" ? 11 : 13, "end");
  cell2("\uC0C1\uD638", L, 102, 70, 28);
  val(c.name, 110, 102, 200, 28, 14);
  cell2("\uAD6C\uBD84", 310, 102, 60, 28);
  val(d["div"], 370, 102, 140, 28);
  cell2("\uCE21\uC815\uC7A5\uBE44", 510, 102, 80, 28);
  val(d["device"], 590, 102, 197, 28);
  cell2("\uC0AC\uC6A9\uC804\uC555", L, 130, 70, 28);
  val(unit("volt", " V"), 110, 130, 200, 28);
  cell2("\uCE21\uC815\uC870\uAC74", 310, 130, 60, 28);
  val(`\uBD80\uD558\uC804\uB958 ${unit("amp", " A")}  /  \uC678\uAE30\uC628\uB3C4 ${unit("air", " \u2103")}  /  \uBC29\uC0AC\uC728 ${unit("emis", "")}`, 370, 130, 417, 28);
  text("1. \uCE21\uC815\uB300\uC0C1 \uBC0F \uBD80\uC704\uBCC4 \uCE21\uC815\uC628\uB3C4", L, 180, 13, "start", "#111", 700);
  const X = [100, 240, 330, 410, 490, 570, 650], WD = [140, 90, 80, 80, 80, 80, 137], H2 = 20.8;
  cell2("\uCE21\uC815\uB300\uC0C1", L, 188, 60, 26);
  TARGETS.forEach((t, i) => {
    const y = 214 + i * 5 * H2, l = wrap(d[`target.${t}`] ?? "", 5).slice(0, 7);
    box(L, y, 60, 5 * H2);
    l.forEach((s, j) => text(s.trim(), L + 30, y + 2.5 * H2 + 4 + (j - (l.length - 1) / 2) * 13, 11, "middle", PEN, 600));
  });
  ["\uCE21\uC815\uBD80\uC704", "\uC628\uB3C4(\u2103)", ...POINTS.map((p) => p[1]), "\uC628\uB3C4\uCC28", "\uD310\uC815"].forEach((t, i) => cell2(t, X[i], 188, WD[i], 26));
  ROWS.forEach((n, i) => {
    const y = 214 + i * H2, on = active(rec, n), skip = d[`r${n}.skip`] === "1" && !!d[`r${n}.name`], g2 = gap(rec, n), l = levelOf(rec, n);
    val(d[`r${n}.name`], X[0], y, WD[0], H2);
    val(skip ? "/" : d[`r${n}.range`], X[1], y, WD[1], H2);
    POINTS.forEach(([p], j) => {
      const v = d[`r${n}.${p}`];
      val(skip ? "/" : on && v ? num(v) === null ? v : `${v} \u2103` : "", X[j + 2], y, WD[j + 2], H2);
    });
    val(skip ? "/" : g2 === null ? "" : `${fmt(g2, 2)} \u2103`, X[5], y, WD[5], H2);
    val(skip ? "\uCE21\uC815 \uC548 \uD568" : l ? g2 === null ? d[`r${n}.res`] : l : on ? "\uD310\uC815 \uBABB \uD568" : "", X[6], y, WD[6], H2, 13, l ? COLOR[l] : PEN);
  });
  text("\u203B \uC628\uB3C4\uCC28\uB294 \uCD5C\uACE0\uCE58\uC640 \uCD5C\uC800\uCE58\uC758 \uCC28\uC774\uC784.", L, 438, 11.5, "start");
  text("2. \uCE21\uC815\uBD80\uC704\uC758 Thermographic", L, 462, 13, "start", "#111", 700);
  SHOTS.forEach(([k, t], r) => {
    const y = 470 + r * 167;
    cell2(t, L, y, 61, 167);
    PAIRS.forEach((p, i) => {
      const x = 101 + i * 343, id = d[`photo.${p}.${k}`];
      box(x, y, 343, 167);
      if (id && !image(photo?.(id), x + 3, y + 3, 337, 161)) text(photo?.(id) === void 0 ? "\uC0AC\uC9C4\uC744 \uBD88\uB7EC\uC624\uB294 \uC911" : "\uC0AC\uC9C4\uC744 \uCC3E\uC9C0 \uBABB\uD588\uC2B5\uB2C8\uB2E4", x + 171, y + 88);
    });
  });
  cell2("\uCE21\uC815\uBD80\uC704", L, 804, 61, 20);
  cell2("\uCE21\uC815\uAC12", L, 824, 61, 20);
  cell2("\uCD2C\uC601\xB7\uACB0\uACFC", L, 844, 61, 20);
  const shown = (p, ks) => ks.filter(([k]) => d[`${k}.${p}`]).map(([k, t, u]) => `${t} ${d[`${k}.${p}`]}${u}`).join("  ");
  PAIRS.forEach((p, i) => {
    val(shown(p, SHEET.slice(0, 6)), 101 + i * 343, 824, 343, 20, 12);
    val(shown(p, SHEET.slice(6)), 101 + i * 343, 844, 343, 20, 12);
  });
  PAIRS.forEach((p, i) => val(d[`pname.${p}`] || d[`pno.${p}`] ? `\uBD80\uC704 : ${d[`pname.${p}`] || "-"}    \uC0AC\uC9C4\uBC88\uD638 : ${d[`pno.${p}`] || "-"}` : "", 101 + i * 343, 804, 343, 20));
  text("3. \uC885\uD569\uC758\uACAC", L, 888, 13, "start", "#111", 700);
  box(L, 896, W, 118);
  text("\u203B \uD310\uC815\uBC29\uBC95 : 3\uC0C1 \uBE44\uAD50\uBC95", L + 8, 914, 12, "start");
  const lines2 = [`\u203B \uD310\uC815\uACB0\uACFC : ${summary(rec)}`, ...defects2(rec).map((x) => `\xD7 ${x.label}: ${x.note || "\uB0B4\uC6A9 \uC5C6\uC74C"} \u2192 ${x.fixed ? `${x.fixNote || "\uC870\uCE58 \uC644\uB8CC"}${x.fixDate ? ` (${x.fixDate} \uC644\uB8CC)` : ""}` : "\uBBF8\uC870\uCE58"}`), d["opinion"] ?? ""].filter(Boolean).flatMap((s) => wrap(s, 59));
  (lines2.length > 6 ? [...lines2.slice(0, 5), "\u2026 \uC774\uD558 \uB0B4\uC6A9\uC740 \uC804\uC0B0 \uAE30\uB85D\uC5D0 \uC788\uC2B5\uB2C8\uB2E4."] : lines2).forEach((l, i) => text(l, L + 8, 930 + i * 15.5, 12, "start", PEN, 600));
  text("4. \uD310\uC815\uAE30\uC900", L, 1034, 13, "start", "#111", 700);
  cell2("3\uC0C1 \uBE44\uAD50\uBC95", L, 1041, 126, 22);
  box(166, 1041, 621, 22);
  text("5 \u2103 \uC774\uD558 : \uC815\uC0C1  /  5 \u2103 \uCD08\uACFC ~ 10 \u2103 \uBBF8\uB9CC : \uC694\uC8FC\uC758  /  10 \u2103 \uC774\uC0C1 : \uC774\uC0C1", 174, 1056, 12, "start");
  box(L, 1063, 126, 36);
  text("\uC628\uB3C4\uD328\uD134\uBC95", 103, 1078);
  text("(\uCC38\uACE0)", 103, 1092, 11);
  box(166, 1063, 621, 36);
  text("\uC804\uB825\uD4E8\uC988 \uC811\uC18D\uBD80 : 75 \u2103 \uC774\uC0C1 / \uBCC0\uC555\uAE30 \uCCA0\uC2EC : 120 \u2103, \uC5D0\uD3ED\uC2DC : 80 \u2103 \uC774\uC0C1 - \uC774\uC0C1", 174, 1078, 11.5, "start");
  text("MCCB \uB2E8\uC790 : 60 \u2103 \uC774\uC0C1 / \uCF00\uC774\uBE14(IV) : 60 \u2103, \uCF00\uC774\uBE14(HIV) : 75 \u2103, \uCF00\uC774\uBE14(CV) : 90 \u2103 \uC774\uC0C1 - \uC774\uC0C1", 174, 1093, 11.5, "start");
  return finish(rec, "\uC5F4\uD654\uC0C1 \uCE21\uC815\uAE30\uB85D\uD45C", FORMS.thermal);
}

// src/modules/thermal/index.ts
var thermal = {
  id: "thermal",
  title: "\uC5F4\uD654\uC0C1",
  period: "\uBD84\uAE30",
  form: "\uBCC4\uC9C0 7\uD638",
  version: FORMS.thermal,
  /** 지난 기록에서는 부위 목록과 장비만 가져온다. 온도와 사진은 매번 새로 넣는다. */
  init(c, prev) {
    const d = { kind: "\uBD84\uAE30", volt: c.volt, device: "\uC801\uC678\uC120\uC5F4\uD654\uC0C1\uCE74\uBA54\uB77C", "target.1": "\uC218\uC804, \uBC30\uC804\uC124\uBE44", "target.2": "\uC218\uC804, \uBC30\uC804\uC124\uBE44" };
    PARTS.forEach((p, i) => {
      d[`r${i + 1}.name`] = p;
    });
    if (prev) for (const k of ["target.1", "target.2"]) d[k] = prev.data[k] ?? d[k];
    if (prev) for (const k of ["div", "device", "volt", "emis", ...ROWS.flatMap((n) => [`r${n}.name`, `r${n}.skip`])]) d[k] = prev.data[k] ?? "";
    return d;
  },
  view: view2,
  calc: calc2,
  check: check2,
  missing: missing2,
  defects: defects2,
  label: labelOf2,
  paper: paper2
};

// src/modules/quality/schema.ts
var ROWS2 = [1, 2, 3, 4];
var P3 = [1, 2, 3];
var V_NAMES = ["L1-L2", "L2-L3", "L3-L1"];
var I_NAMES = ["L1", "L2", "L3"];
var RESULTS2 = ["\uC801\uD569", "\uC694\uC8FC\uC758"];
var IEEE = [
  ["< 20", 4, 2, 1.5, 0.6, 0.3, 5],
  ["20 - 50", 7, 3.5, 2.5, 1, 0.5, 8],
  ["50 - 100", 10, 4.5, 4, 1.5, 0.7, 12],
  ["100 - 1000", 12, 5.5, 5, 2, 1, 15],
  ["> 1000", 15, 7, 6, 2.5, 1.4, 20]
];
var nameOf = (rec, n) => (rec.data[`q${n}.name`] ?? "").trim() || `${n}\uBC88\uC9F8 \uC904`;
var NAMES2 = { inspector: "\uCE21\uC815\uC790", kind: "\uC810\uAC80\uC885\uBCC4", date: "\uCE21\uC815\uC77C", opinion: "\uC885\uD569\uC758\uACAC", same: "\uC11C\uBA85 \uC0DD\uB7B5", "sign.measurer": "\uCE21\uC815\uC790 \uC11C\uBA85", "re.date": "\uC7AC\uCE21\uC815 \uC608\uC815\uC77C", "re.result": "\uC7AC\uCE21\uC815 \uACB0\uACFC" };
var CELLS = { name: "\uBA85\uCE6D", kva: "\uC124\uBE44\uC6A9\uB7C9", kw: "\uCD5C\uB300\uC804\uB825", pf: "\uC5ED\uB960", unb: "\uAE30\uAE30\uAC00 \uB0B8 \uBD88\uD3C9\uD615\uB960", res: "\uB2F9\uC2DC \uACB0\uACFC", itdd: "\uACE0\uC870\uD30C ITDD", isc: "Isc/IL \uAD6C\uAC04" };
function labelOf3(key2, rec) {
  if (NAMES2[key2]) return NAMES2[key2];
  const m = /^q(\d)\.(\w+?)(\d?)$/.exec(key2);
  if (!m) return key2;
  const at = m[2] === "name" ? `${m[1]}\uBC88\uC9F8 \uC904` : nameOf(rec, +m[1]), i = +m[3] - 1;
  if (CELLS[m[2]]) return `${at} ${CELLS[m[2]]}`;
  const t = { v: "\uC804\uC555", i: "\uC804\uB958", vt: "\uC804\uC555 \uACE0\uC870\uD30C", it: "\uC804\uB958 \uACE0\uC870\uD30C" }[m[2]];
  return t && i >= 0 ? `${at} ${t} ${(m[2].startsWith("v") ? V_NAMES : I_NAMES)[i]}` : key2;
}

// src/modules/quality/rules.ts
var get = (rec, n, k) => rec.data[`q${n}.${k}`];
var filled = (rec, key2) => !!(rec.data[key2] ?? "").trim();
var MEASURED = ["kw", "pf", "unb", "res", "itdd", ...P3.flatMap((i) => [`v${i}`, `i${i}`, `vt${i}`, `it${i}`])];
var active2 = (rec, n) => MEASURED.some((k) => filled(rec, `q${n}.${k}`));
function unb(rec, n) {
  const i = P3.map((p) => num(get(rec, n, `i${p}`))), c = i.some((x) => x !== null && x < 0) ? null : unbalance(i);
  return c ?? num(get(rec, n, "unb"));
}
function judge(rec, n) {
  const u = unb(rec, n), pf = num(get(rec, n, "pf")), kw = num(get(rec, n, "kw")), kva = num(get(rec, n, "kva")), okPf = pf !== null && pf >= 0 && pf <= 100;
  const lv = (v) => v === null ? "\uC7AC\uCE21\uC815" : v ? "\uC801\uD569" : "\uC694\uC8FC\uC758";
  return [
    { key: `q${n}.i1`, label: "\uC804\uB958 \uBD88\uD3C9\uD615\uB960", text: u === null ? "\uCE21\uC815\uAC12 \uC5C6\uC74C" : `${fmt(u, 2)} %`, level: lv(u === null ? null : u <= STANDARD.unbalanceMaxPct) },
    { key: `q${n}.pf`, label: "\uC5ED\uB960", text: okPf ? `${fmt(pf, 2)} %` : "\uCE21\uC815\uAC12 \uC5C6\uC74C", level: lv(okPf ? pf >= STANDARD.powerFactorMinPct : null) },
    { key: kw === null ? `q${n}.kw` : `q${n}.kva`, label: "\uCD5C\uB300\uC804\uB825", text: kw === null ? "\uCE21\uC815\uAC12 \uC5C6\uC74C" : `${fmt(kw, 2)} kW${kva === null || kva <= 0 ? " (\uC124\uBE44\uC6A9\uB7C9 \uC5C6\uC74C)" : ` / \uC124\uBE44 ${fmt(kva)} kVA`}`, level: lv(kw === null || kva === null || kva <= 0 ? null : kw <= kva), ...kw !== null && (kva === null || kva <= 0) ? { why: "\uC124\uBE44\uC6A9\uB7C9\uC744 \uB123\uC73C\uBA74 \uD310\uC815\uD569\uB2C8\uB2E4" } : {} }
  ];
}
function resultOf(rec, n) {
  if (!active2(rec, n)) return null;
  const l = judge(rec, n).map((x) => x.level);
  return l.includes("\uC694\uC8FC\uC758") ? "\uC694\uC8FC\uC758" : l.includes("\uC7AC\uCE21\uC815") ? "\uC7AC\uCE21\uC815" : "\uC801\uD569";
}
function harmonic(rec, n) {
  if (!filled(rec, `q${n}.itdd`)) return "";
  const v = num(get(rec, n, "itdd")), row4 = IEEE.find((r) => r[0] === get(rec, n, "isc"));
  return `\uACE0\uC870\uD30C ITDD ${v === null ? "\uCE21\uC815\uAC12 \uC5C6\uC74C" : `${fmt(v, 2)} %`}${row4 ? `, \uAE30\uC900 ${fmt(row4[6])} %${v === null ? "" : v <= row4[6] ? " \uC774\uD558" : " \uCD08\uACFC"}` : ""} (IEEE 519)`;
}
var lineOf = (rec, n) => judge(rec, n).map((x) => `${x.label} ${x.text} ${x.why ?? x.level}`).join(" \xB7 ");
function calc3({ rec }) {
  const out = {};
  for (const n of ROWS2) out[`sum${n}`] = active2(rec, n) ? `${resultOf(rec, n)}: ${lineOf(rec, n)}${harmonic(rec, n) ? ` / \uCC38\uACE0 ${harmonic(rec, n)}` : ""}` : "";
  return out;
}
function missing3({ rec }) {
  const rows = ROWS2.filter((n) => active2(rec, n)), need = ["inspector"];
  for (const n of rows.length ? rows : [1]) need.push(...["name", "kva", "kw", "pf", ...P3.map((i) => `v${i}`), ...num(get(rec, n, "unb")) === null ? P3.map((i) => `i${i}`) : []].map((k) => `q${n}.${k}`));
  if (rows.some((n) => judge(rec, n).some((x) => x.level === "\uC7AC\uCE21\uC815" && !x.why)) && !filled(rec, "re.result")) need.push("re.date");
  if (rec.data["same"] !== "1") need.push("sign.measurer");
  return need.filter((k) => !filled(rec, k)).map((key2) => ({ key: key2, label: labelOf3(key2, rec) }));
}
function check3({ rec }) {
  const out = [], d = rec.data;
  for (const n of ROWS2.filter((x) => active2(rec, x))) {
    const name2 = nameOf(rec, n), pf = num(get(rec, n, "pf")), own = num(get(rec, n, "unb")), made = unbalance(P3.map((p) => num(get(rec, n, `i${p}`)))), kw = num(get(rec, n, "kw"));
    for (const k of ["kva", "kw", "pf", "unb", "itdd", ...P3.flatMap((i) => [`v${i}`, `i${i}`, `vt${i}`, `it${i}`])]) {
      const key2 = `q${n}.${k}`, v = num(d[key2]);
      if (filled(rec, key2) && (v === null || v < 0)) out.push({ level: "warn", key: key2, text: `${labelOf3(key2, rec)} "${d[key2]}": \uC4F8 \uC218 \uC788\uB294 \uC22B\uC790\uAC00 \uC544\uB2C8\uC5B4\uC11C \uD310\uC815\uD558\uC9C0 \uC54A\uC2B5\uB2C8\uB2E4.` });
    }
    if (pf !== null && pf > 0 && pf <= 1) out.push({ level: "bad", key: `q${n}.pf`, text: `${name2} \uC5ED\uB960 ${d[`q${n}.pf`]}: \uD37C\uC13C\uD2B8\uB85C \uC801\uC2B5\uB2C8\uB2E4. 0.95\uB77C\uBA74 95\uC785\uB2C8\uB2E4.` });
    if (pf !== null && pf > 100) out.push({ level: "bad", key: `q${n}.pf`, text: `${name2} \uC5ED\uB960\uC740 0~100 % \uC0AC\uC774\uC5EC\uC57C \uD569\uB2C8\uB2E4.` });
    if (own !== null && made !== null && Math.abs(own - made) > 0.1) out.push({ level: "warn", key: `q${n}.unb`, text: `${name2}: \uAE30\uAE30\uAC00 \uB0B8 \uBD88\uD3C9\uD615\uB960 ${fmt(own, 2)} %\uAC00 \uC804\uB958\uB85C \uACC4\uC0B0\uD55C ${fmt(made, 2)} %\uC640 \uB2E4\uB985\uB2C8\uB2E4. \uACC4\uC0B0\uD55C \uAC12\uC744 \uC501\uB2C8\uB2E4.` });
    for (const x of judge(rec, n)) {
      if (x.level === "\uC694\uC8FC\uC758") out.push({ level: "warn", key: x.key, text: `${name2} ${x.label} ${x.text}: \uC694\uC8FC\uC758` });
      if (x.level === "\uC7AC\uCE21\uC815") out.push({ level: "warn", key: x.key, text: `${name2} ${x.label}: ${x.why ?? "\uCE21\uC815\uAC12\uC774 \uC5C6\uC5B4 \uC7AC\uCE21\uC815\uC774 \uD544\uC694\uD569\uB2C8\uB2E4."}` });
    }
    const old = get(rec, n, "res"), now = resultOf(rec, n);
    if (old && old !== now) out.push({ level: "info", key: `q${n}.res`, text: `${name2}: \uB2F9\uC2DC \uACB0\uACFC\uB294 ${old}, \uACE0\uC2DC \uAE30\uC900\uC73C\uB85C \uB2E4\uC2DC \uBCF4\uBA74 ${now}\uC785\uB2C8\uB2E4.` });
    if (kw === 0) out.push({ level: "info", key: `q${n}.kw`, text: `${name2}: \uCD5C\uB300\uC804\uB825\uC774 0 kW\uC785\uB2C8\uB2E4. \uBD80\uD558\uAC00 \uC788\uC744 \uB54C \uC7C0\uB294\uC9C0 \uD655\uC778\uD558\uC138\uC694.` });
  }
  if (d["re.date"] && d["re.date"] < rec.date) out.push({ level: "warn", key: "re.date", text: "\uC7AC\uCE21\uC815 \uC608\uC815\uC77C\uC774 \uCE21\uC815\uC77C\uBCF4\uB2E4 \uBE60\uB985\uB2C8\uB2E4." });
  if (rec.customer.banks.length > ROWS2.length) out.push({ level: "info", text: `\uBC45\uD06C ${rec.customer.banks.length}\uAC1C \uC911 ${ROWS2.length}\uAC1C\uB9CC \uD55C \uC7A5\uC5D0 \uC801\uC744 \uC218 \uC788\uC2B5\uB2C8\uB2E4. \uB098\uBA38\uC9C0\uB294 \uB530\uB85C \uAE30\uB85D\uD558\uC138\uC694.` });
  return out;
}

// src/modules/quality/view.ts
var pick = (c, key2, label, none, list) => `<label class="fld"><span>${label}</span><i><select id="f-${key2}" data-k="${key2}"><option value="">${none}</option>${list.map((x) => `<option value="${esc(x)}" ${c.rec.data[key2] === x ? "selected" : ""}>${esc(x)}</option>`).join("")}</select></i></label>`;
function row2(c, n) {
  const f = (k, t, u = "", mode = "text") => field(c, `q${n}.${k}`, t, u, mode), open = n === 1 || active2(c.rec, n) || !!c.rec.data[`q${n}.name`];
  return `<section><details class="qrow" ${open ? "open" : ""}><summary><h2>\uCE21\uC815 ${n}${n > 1 ? " <small>\uBC45\uD06C\uAC00 \uB354 \uC788\uC744 \uB54C</small>" : ""}</h2></summary>
  <div class="grid">${f("name", "\uBA85\uCE6D")}${f("kva", "\uC6A9\uB7C9", "kVA", "decimal")}${f("kw", "\uCD5C\uB300\uC804\uB825", "kW")}${f("pf", "\uC5ED\uB960", "%")}</div>
  <h3>\uC804\uC555 (V)</h3><div class="grid three">${P3.map((i) => f(`v${i}`, V_NAMES[i - 1])).join("")}</div>
  <h3>\uC804\uB958 (A)</h3><div class="grid three">${P3.map((i) => f(`i${i}`, I_NAMES[i - 1])).join("")}</div>
  <details class="base"><summary>\uACE0\uC870\uD30C\uC640 \uAE30\uAE30\uAC00 \uB0B8 \uAC12 (\uD544\uC694\uD560 \uB54C)</summary><h3>\uC804\uC555 THD (%)</h3><div class="grid three">${P3.map((i) => f(`vt${i}`, V_NAMES[i - 1])).join("")}</div><h3>\uC804\uB958 THD (%)</h3><div class="grid three">${P3.map((i) => f(`it${i}`, I_NAMES[i - 1])).join("")}</div>
  <div class="grid">${f("itdd", "\uACE0\uC870\uD30C ITDD", "%")}${pick(c, `q${n}.isc`, "Isc/IL \uAD6C\uAC04 (IEEE 519)", "\uBAA8\uB984", IEEE.map((r) => r[0]))}${f("unb", "\uAE30\uAE30\uAC00 \uB0B8 \uBD88\uD3C9\uD615\uB960", "%")}${pick(c, `q${n}.res`, "\uC885\uC774\uC5D0 \uC801\uD78C \uB2F9\uC2DC \uACB0\uACFC", "\uC5C6\uC74C", RESULTS2)}</div></details>
  <p class="calc" data-calc="sum${n}"></p></details></section>`;
}
function view3(c) {
  const { rec } = c, d = rec.data;
  return `<section><h2>\uCE21\uC815 \uC815\uBCF4</h2><div class="grid"><label class="fld"><span>\uCE21\uC815\uC77C</span><i><input id="f-date" type="date" data-date value="${esc(rec.date)}"></i></label>${field(c, "inspector", "\uCE21\uC815\uC790", "", "text")}</div>
  <p class="hint">\uAE30\uAE30 \uD654\uBA74\uC5D0 NaN\uC774\uB098 "---"\uAC00 \uB098\uC624\uBA74 \uADF8\uB300\uB85C \uC801\uC73C\uC138\uC694. \uB098\uC05C \uAC12\uC73C\uB85C \uBCF4\uC9C0 \uC54A\uACE0 \uC7AC\uCE21\uC815\uC73C\uB85C \uB0A8\uAE41\uB2C8\uB2E4.</p></section>
  ${ROWS2.map((n) => row2(c, n)).join("")}
  <section><h2>\uC7AC\uCE21\uC815</h2><div class="grid"><label class="fld"><span>\uC7AC\uCE21\uC815 \uC608\uC815\uC77C</span><i><input id="f-re.date" type="date" data-k="re.date" value="${esc(d["re.date"])}"></i></label>${field(c, "re.result", "\uC7AC\uCE21\uC815 \uACB0\uACFC", "", "text")}</div></section>
  <section><h2>\uC885\uD569\uC758\uACAC</h2><textarea id="f-opinion" data-k="opinion" rows="4" placeholder="\uD310\uC815\uC740 \uC790\uB3D9\uC73C\uB85C \uC801\uD799\uB2C8\uB2E4. \uB367\uBD99\uC77C \uB0B4\uC6A9\uB9CC \uC801\uC73C\uC138\uC694.">${esc(d["opinion"])}</textarea></section>
  <section><h2>\uCE21\uC815\uC790 \uC11C\uBA85</h2><label class="chk"><input type="checkbox" id="f-same" data-k="same" ${d["same"] === "1" ? "checked" : ""}> \uC804\uAE30\uC548\uC804\uAD00\uB9AC\uC790\uC640 \uCE21\uC815\uC790\uAC00 \uAC19\uC544 \uC11C\uBA85\uC744 \uC0DD\uB7B5\uD569\uB2C8\uB2E4 (\uACE0\uC2DC \uC81C6\uC870)</label>${signs([["measurer", "\uCE21\uC815\uC790"]])}</section>`;
}

// src/modules/quality/paper.ts
var COLOR2 = { \uC801\uD569: PEN, \uC694\uC8FC\uC758: "#b3261e", \uC7AC\uCE21\uC815: "#8a4b00" };
function paper3({ rec }) {
  const { box, text, pen, cell: cell2, val, image, finish } = sheet(), d = rec.data, [yy, mm, dd] = rec.date.split("-");
  text("\uC804\uC6D0 \uD488\uC9C8 \uCE21\uC815 \uAE30\uB85D\uD45C", 413, 62, 22, "middle", "#111", 700);
  text("\uC0C1\uD638 :", L, 92, 13, "start");
  text(rec.customer.name, L + 42, 92, 13, "start", PEN, 600);
  text("\uCE21\uC815\uC790 :", 400, 92, 13, "start");
  pen(d["inspector"], 490, 92, 72, 13);
  if (d["same"] !== "1") image(d["sign.measurer"], 530, 66, 86, 32);
  text(d["same"] === "1" ? "(\uC11C\uBA85 \uC0DD\uB7B5, \uC81C6\uC870)" : "(\uC11C\uBA85)", 620, 92, d["same"] === "1" ? 10 : 13, "middle");
  text(`${yy}\uB144 ${+mm}\uC6D4 ${+dd}\uC77C`, 787, 92, 13, "end", PEN, 600);
  const WD = [120, 70, 60, 85, 75, 85, 75, 75, 102], X = WD.map((_, i) => L + WD.slice(0, i).reduce((s, x) => s + x, 0)), T = 102, H2 = 24;
  const two = (i, a, b, y, h2) => {
    box(X[i], y, WD[i], h2);
    text(a, X[i] + WD[i] / 2, y + h2 / 2 - 3);
    text(b, X[i] + WD[i] / 2, y + h2 / 2 + 13);
  };
  two(0, "\uBA85\uCE6D \uBC0F \uC6A9\uB7C9", "(kVA)", T, 60);
  two(1, "\uCD5C\uB300\uC804\uB825", "(kW)", T, 60);
  two(2, "\uC5ED\uB960", "(%)", T, 60);
  cell2("\uC804\uC555", X[3], T, 160, 24);
  cell2("\uC804\uB958", X[5], T, 235, 24);
  cell2("\uACB0\uACFC", X[8], T, WD[8], 60);
  cell2("\uC804\uC555 (V)", X[3], T + 24, WD[3], 36);
  two(4, "THD (%)", "\uD544\uC694\uC2DC", T + 24, 36);
  cell2("\uC804\uB958 (A)", X[5], T + 24, WD[5], 36);
  two(6, "\uBD88\uD3C9\uD615\uB960", "(%)", T + 24, 36);
  two(7, "THD (%)", "\uD544\uC694\uC2DC", T + 24, 36);
  const show2 = (v) => {
    const n = num(v);
    return n === null ? v ?? "" : v.trim();
  };
  ROWS2.forEach((n, r) => {
    const y = T + 60 + r * 3 * H2, h2 = 3 * H2, on = active2(rec, n), res = resultOf(rec, n), u = on ? unb(rec, n) : null, q = (k) => show2(d[`q${n}.${k}`]);
    box(X[0], y, WD[0], h2);
    const nm = wrap(d[`q${n}.name`] ?? "", 8.5).slice(0, 3), all = [...nm, q("kva")].filter(Boolean);
    all.forEach((s, i) => text(s, X[0] + 60, y + h2 / 2 + 4.5 + (i - (all.length - 1) / 2) * 16, 13, "middle", PEN, 600));
    val(q("kw"), X[1], y, WD[1], h2);
    val(q("pf"), X[2], y, WD[2], h2);
    val(u === null ? q("unb") : fmt(u, 2), X[6], y, WD[6], h2);
    P3.forEach((p, i) => {
      val(q(`v${p}`), X[3], y + i * H2, WD[3], H2);
      val(q(`vt${p}`), X[4], y + i * H2, WD[4], H2);
      val(q(`i${p}`), X[5], y + i * H2, WD[5], H2);
      val(q(`it${p}`), X[7], y + i * H2, WD[7], H2);
    });
    box(X[8], y, WD[8], h2);
    if (res) {
      const old = d[`q${n}.res`];
      text(res, X[8] + 51, y + h2 / 2 + (old ? -2 : 5), 15, "middle", COLOR2[res], 700);
      if (old) text(`(\uB2F9\uC2DC ${old})`, X[8] + 51, y + h2 / 2 + 16, 11, "middle", PEN);
    }
  });
  text("\uC885\uD569 \uC758\uACAC", L, 472, 13, "start", "#111", 700);
  box(L, 480, W, 172);
  const rows = ROWS2.filter((n) => active2(rec, n)), lines2 = [...rows.map((n) => `${nameOf(rec, n)}: ${lineOf(rec, n)}`), ...rows.filter((n) => harmonic(rec, n)).map((n) => `[\uCC38\uACE0] ${nameOf(rec, n)} ${harmonic(rec, n)}. \uACE0\uC2DC \uD310\uC815\uC5D0\uB294 \uD3EC\uD568\uD558\uC9C0 \uC54A\uC74C`), ...d["re.date"] || d["re.result"] ? [`\uC7AC\uCE21\uC815 \uC608\uC815\uC77C : ${d["re.date"] || "-"}    \uC7AC\uCE21\uC815 \uACB0\uACFC : ${d["re.result"] || "-"}`] : [], d["opinion"] ?? ""].filter(Boolean).flatMap((s) => wrap(s, 59));
  (lines2.length > 10 ? [...lines2.slice(0, 9), "\u2026 \uC774\uD558 \uB0B4\uC6A9\uC740 \uC804\uC0B0 \uAE30\uB85D\uC5D0 \uC788\uC2B5\uB2C8\uB2E4."] : lines2).forEach((l, i) => text(l, L + 8, 499 + i * 16, 12, "start", PEN, 600));
  text("\uD310\uC815 \uAE30\uC900", L, 674, 13, "start", "#111", 700);
  const Y = 682, h = 20;
  cell2("\uAD6C\uBD84", L, Y, 316, 22);
  cell2("\uAE30\uC900", 356, Y, 275, 22);
  cell2("\uD310\uC815", 631, Y, 156, 22);
  cell2("\uC804\uC6D0\uD488\uC9C8 \uBD84\uC11D", L, Y + 22, 156, h * 7);
  [["\uBD88\uD3C9\uD615\uB960 (%)", "30 % \uC774\uD558", "30 % \uCD08\uACFC"], ["\uC5ED\uB960 (%)", "90 % \uC774\uC0C1", "90 % \uBBF8\uB9CC"], ["\uC804\uB825", "\uC804\uB825\uC740 \uC124\uBE44\uC6A9\uB7C9\uAE30\uC900 \uC774\uD558", "\uC804\uB825\uC740 \uC124\uBE44\uC6A9\uB7C9\uAE30\uC900 \uCD08\uACFC"]].forEach(([t, ok, no], i) => {
    const y = Y + 22 + i * 2 * h;
    cell2(t, 196, y, 160, h * 2);
    cell2(ok, 356, y, 275, h);
    cell2("\uC801\uD569", 631, y, 156, h);
    cell2(no, 356, y + h, 275, h);
    cell2("\uC694\uC8FC\uC758", 631, y + h, 156, h);
  });
  {
    const y = Y + 22 + 6 * h;
    cell2("\uACF5\uD1B5", 196, y, 160, h);
    cell2("\uBE48\uCE78, NaN \uB4F1 \uC22B\uC790\uAC00 \uC544\uB2CC \uAC12", 356, y, 275, h);
    cell2("\uD310\uC815\uD558\uC9C0 \uC54A\uC74C (\uC7AC\uCE21\uC815)", 631, y, 156, h);
  }
  text("\uC804\uB958 \uBD88\uD3C9\uD615\uB960(%) = (\uCD5C\uB300 \uC804\uB958 \u2212 \uCD5C\uC18C \uC804\uB958) \xF7 3\uC0C1 \uD3C9\uADE0 \uC804\uB958 \xD7 100", L, 864, 12, "start");
  text("[\uCC38\uACE0] IEEE 519 \uACE0\uC870\uD30C \uAE30\uC900, \uC218\uC804\uC804\uC555 69 kV \uC774\uD558 (\uACE0\uC2DC \uD310\uC815\uC5D0\uB294 \uD3EC\uD568\uD558\uC9C0 \uC54A\uC74C)", L, 892, 12, "start", "#111", 700);
  const cols = ["Isc/IL", "11\uCC28 \uBBF8\uB9CC", "11 ~ 17\uCC28", "17 ~ 23\uCC28", "23 ~ 35\uCC28", "35\uCC28 \uC774\uC0C1", "ITDD (%)"], cw = W / 7;
  cols.forEach((t, i) => cell2(t, L + i * cw, 900, cw, 22));
  IEEE.forEach((r, j) => {
    const on = rows.some((n) => d[`q${n}.isc`] === r[0]);
    r.forEach((v, i) => {
      box(L + i * cw, 922 + j * h, cw, h);
      text(typeof v === "string" ? v : v.toFixed(1), L + (i + 0.5) * cw, 922 + j * h + 14.5, 12, "middle", on ? PEN : "#111", on ? 700 : 400);
    });
  });
  text("[\uBE44\uACE0] \uC804\uC555\xB7\uC804\uB958\uC5D0 \uD568\uC720\uB41C \uACE0\uC870\uD30C(THD)\uB294 \uD544\uC694\uD560 \uB54C \uCE21\uC815\uD558\uB294 \uCC38\uACE0\uAC12\uC785\uB2C8\uB2E4.", L, 1040, 12, "start");
  return finish(rec, "\uC804\uC6D0\uD488\uC9C8 \uCE21\uC815\uAE30\uB85D\uD45C", FORMS.quality);
}

// src/modules/quality/index.ts
var quality = {
  id: "quality",
  title: "\uC804\uC6D0\uD488\uC9C8",
  period: "\uC5F0\uCC28",
  form: "\uBCC4\uC9C0 8\uD638",
  version: FORMS.quality,
  /** 뱅크 이름과 용량만 미리 넣는다. 측정값은 매번 새로 넣는다. */
  init(c, prev) {
    const d = { kind: "\uC5F0\uCC28" };
    for (const n of ROWS2) {
      const b = c.banks[n - 1];
      for (const [k, v] of [["name", b?.name], ["kva", b?.kva], ["isc", ""]]) d[`q${n}.${k}`] = prev?.data[`q${n}.${k}`] || v || "";
    }
    return d;
  },
  // 요주의는 참고 기준에 못 미친 것이라 부적합이 아니라 자동 확인과 종합의견에서 알린다(고시 제5조).
  view: view3,
  calc: calc3,
  check: check3,
  missing: missing3,
  defects: () => [],
  label: labelOf3,
  paper: paper3
};

// src/modules/index.ts
var modules = [monthly, thermal, quality];
var planned = [
  { title: "\uC808\uC5F0\uC800\uD56D\xB7\uB204\uC124\uC804\uB958", period: "\uC5F0\uCC28", form: "\uBCC4\uC9C0 2\xB73\uD638" },
  { title: "\uC811\uC9C0\uC800\uD56D", period: "\uC800\uC555 \uBC18\uAE30, \uACE0\uC555 \uC5F0\uCC28", form: "\uBCC4\uC9C0 2\xB73\uD638" },
  { title: "\uC548\uC804\uAD00\uB9AC(\uAD50\uC721\xB7\uAD50\uC815)", period: "\uC5F0\uAC04 \uACC4\uD68D", form: "\uC81C9\uC870\xB7\uC81C14\uC870" },
  { title: "\uBD84\uAE30\uBCF4\uACE0", period: "\uBD84\uAE30", form: "\uB0B4\uBD80 \uBCF4\uACE0\uC11C" },
  { title: "\uC5F0\uAC04\uBCF4\uACE0", period: "\uC5F0\uCC28", form: "\uB0B4\uBD80 \uBCF4\uACE0\uC11C" }
];
var moduleOf = (id) => modules.find((m) => m.id === id) ?? monthly;

// src/modules/plant.ts
var PLAN = [
  ["line", "\uC778\uC785 \uC120\uB85C", false, ["hv.\uAC00\uACF5\uC804\uC120\uB85C", "hv.\uC9C0\uC911\uC804\uC120\uB85C", "hv.\uC778\uC785\uBAA8\uC120", "lv.\uC778\uC785\uAD6C \uBC30\uC120"], /인입|모선|케이블/],
  ["sw", "\uAC1C\uD3D0\uAE30\xB7\uCC28\uB2E8\uAE30", false, ["hv.\uC218\uBC30\uC804\uAC1C\uD3D0\uAE30", "hv.\uCC28\uB2E8\uAE30\uB958"], /ASS|LBS|VCB|개폐기|\bDS\b/],
  ["la", "\uD53C\uB8B0\uAE30", false, ["hv.\uD53C\uB8B0\uAE30"], /\bLA\b|피뢰/],
  ["mof", "\uACC4\uB7C9\xB7\uBCC0\uC131\uAE30", false, ["hv.\uBCC0\uC131\uAE30"], /MOF|변성기|계량|\b[PC]T\b/],
  ["pf", "\uC804\uB825\uD4E8\uC988", false, ["hv.\uC804\uB825\uD4E8\uC988"], /\bPF\b|\bCOS\b|퓨즈/],
  ["tr", "\uBCC0\uC555\uAE30", false, ["hv.\uBCC0\uC555\uAE30"], /변압기|\bTR\b/],
  ["lv", "\uBC30\uC804\uBC18", false, ["hv.\uC218\uBC30\uC804\uBC18", "hv.\uACC4\uC804\uAE30\uB958", "hv.\uBCF4\uD638\uC124\uBE44", "lv.\uBD84\xB7\uBC30\uC804\uBC18", "lv.ACB, MCCB", "lv.\uB204\uC804\uCC28\uB2E8\uAE30", "lv.\uAC1C\uD3D0\uAE30"], /배전반|분전반|ACB|MCCB|ELB/],
  ["load", "\uBD80\uD558 \uC124\uBE44", true, ["hv.\uC804\uB825\uC6A9\uCF58\uB374\uC11C", "hv.\uBD80\uD558\uC124\uBE44", "hv.\uAE30\uD0C0\uC124\uBE44", ...["\uBD80\uD558\uC124\uBE44\uBC30\uC120", "\uC804\uB3D9\uAE30", "\uCF58\uB374\uC11C", "\uC870\uBA85\uC7A5\uCE58", "\uAD6C\uB0B4 \uC804\uC120\uB85C", "\uC804\uC5F4\uC7A5\uCE58", "\uC804\uAE30\uC6A9\uC811\uAE30", "\uBD80\uD558\uC124\uBE44", "\uAE30\uD0C0\uC124\uBE44"].map((x) => "lv." + x)], /전동기|콘덴서|부하|모터/],
  ["gnd", "\uC811\uC9C0", true, ["hv.\uC811\uC9C0\uC124\uBE44", "lv.\uC811\uC9C0\uC124\uBE44"], /접지/],
  ["gen", "\uBC1C\uC804\uC124\uBE44", true, ITEMS.filter((i) => i.key.startsWith("gen.")).map((i) => i.key), /발전기|비상발전|\bATS\b/],
  ["pv", "\uD0DC\uC591\uAD11", true, ITEMS.filter((i) => i.key.startsWith("pv.")).map((i) => i.key), /태양광|인버터/]
];
var COVERED = PLAN.flatMap((p) => p[3]);
var RANK = ["bad", "warn", "none", "ok", "unused"];
var cell = (lines2) => ({ state: RANK.find((s) => lines2.some((l) => l.state === s)) ?? "unused", lines: [...lines2].sort((a, b) => RANK.indexOf(a.state) - RANK.indexOf(b.state)) });
function itemLine(rec, key2) {
  const d = rec.data, v = (d[key2] ?? "").trim(), i = ITEMS.find((x) => x.key === key2), both = COVERED.some((k) => k !== key2 && k.split(".")[1] === i.label), name2 = both ? `${key2.startsWith("hv.") ? "\uACE0\uC555" : "\uC800\uC555"} ${i.label}` : i.label;
  if (v === "/") return { state: "unused", name: name2, text: "\uD574\uB2F9 \uC5C6\uC74C" };
  if (v === "\xD7") {
    const note2 = (d[`note.${key2}`] ?? "").trim();
    return d[`fix.${key2}`] === "1" ? { state: "ok", name: name2, text: `\uC870\uCE58 \uC644\uB8CC${d[`fixdate.${key2}`] ? ` (${d[`fixdate.${key2}`]})` : ""}${note2 ? `: ${note2}` : ""}` } : { state: "bad", name: name2, text: `\uBD80\uC801\uD569, \uBBF8\uC870\uCE58${note2 ? `: ${note2}` : ""}` };
  }
  if (v === "\u25CB") return { state: "ok", name: name2, text: "\uC801\uD569" };
  if (i.unit && num(v) !== null) return { state: "ok", name: name2, text: `${v} ${i.unit}` };
  return { state: "none", name: name2, text: v ? `"${v}": \uB2E4\uC2DC \uCE21\uC815 \uD544\uC694` : "\uC810\uAC80\uD558\uC9C0 \uC54A\uC74C" };
}
var spot = (key2) => /^pf/.test(key2) ? "lv" : /\.leak/.test(key2) ? "gnd" : /^b\d+\./.test(key2) ? "tr" : /^(peak|maxkw|meter\.)/.test(key2) ? "mof" : "";
var heatSpot = (name2) => PLAN.find((p) => p[4].test(name2.toUpperCase()))?.[0] ?? "";
function plantOf(all, c) {
  const mine2 = all.filter((r) => r.customerId === c.id && r.status === "done").sort((a, b) => b.date.localeCompare(a.date) || b.updatedAt.localeCompare(a.updatedAt)), last2 = (m) => mine2.find((r) => r.module === m) ?? null;
  const M = last2("monthly"), H2 = last2("thermal"), Q2 = last2("quality"), more = {}, heat = {}, extra = [];
  if (M) {
    const older = mine2.filter((r) => r.module === "monthly" && r.id !== M.id && r.date <= M.date);
    for (const f of check({ rec: M, prev: older[0] ?? null, siblings: older })) {
      const at = f.key && f.level !== "info" ? spot(f.key) : "";
      if (at) (more[at] ??= []).push({ state: "warn", name: "\uCE21\uC815\uAC12", text: f.text });
    }
  }
  if (H2) for (const n of ROWS.filter((x) => active(H2, x))) {
    const l = levelOf(H2, n), g2 = gap(H2, n), fixed = H2.data[`fix.r${n}`] === "1", note2 = (H2.data[`note.r${n}`] ?? "").trim(), t = g2 === null ? "\uC9C1\uC811 \uC801\uC740 \uD310\uC815" : `\uC628\uB3C4\uCC28 ${fmt(g2, 2)} \u2103`;
    const line = l === null ? { state: "none", name: partOf(H2, n), text: "\uD310\uC815\uD560 \uC628\uB3C4\uAC00 \uC5C6\uC74C" } : l === "\uC774\uC0C1" && fixed ? { state: "ok", name: partOf(H2, n), text: `\uC870\uCE58 \uC644\uB8CC (\uB2F9\uC2DC ${t}, \uC774\uC0C1)` } : { state: l === "\uC774\uC0C1" ? "bad" : l === "\uC694\uC8FC\uC758" ? "warn" : "ok", name: partOf(H2, n), text: `${t}, ${l}${l === "\uC774\uC0C1" && note2 ? `: ${note2}` : ""}` };
    const at = heatSpot(line.name);
    if (at) (heat[at] ??= []).push(line);
    else extra.push(line);
  }
  const power = Q2 ? ROWS2.filter((n) => resultOf(Q2, n)).flatMap((n) => judge(Q2, n).map((x) => ({ state: x.level === "\uC801\uD569" ? "ok" : x.level === "\uC694\uC8FC\uC758" ? "warn" : "none", name: `${nameOf(Q2, n)} ${x.label}`, text: `${x.text}, ${x.why ?? x.level}` }))) : [];
  const low = num(c.volt) !== null && num(c.volt) <= 1e3;
  const nodes = PLAN.filter(([id, , , keys]) => {
    if (heat[id] || more[id] || id === "lv") return true;
    const used2 = M && keys.some((k) => (M.data[k] ?? "").trim() && M.data[k] !== "/"), none = M && keys.every((k) => M.data[k] === "/");
    if (id === "gen") return !!used2 || !none && (num(c.genKw) ?? 0) > 0;
    if (id === "pv") return !!used2 || !none && (num(c.solarKw) ?? 0) > 0;
    return !!used2 || !none && !(low && keys.every((k) => k.startsWith("hv.")));
  }).map(([id, name2, branch, keys]) => ({ id, name: name2, branch, cells: {
    state: cell([...more[id] ?? [], ...M ? keys.filter((k) => !(low && k.startsWith("hv.") && !(M.data[k] ?? "").trim())).map((k) => itemLine(M, k)) : [{ state: "none", name: "\uC6D4\uAC04 \uC810\uAC80", text: "\uD655\uC815\uD55C \uAE30\uB85D\uC774 \uC5C6\uC74C" }]]),
    heat: cell(heat[id] ?? []),
    power: cell(id === "lv" ? power : [])
  } }));
  return { nodes, recs: { state: M, heat: H2, power: Q2 }, extra };
}
var SHOW = { bad: ["\uBD80\uC801\uD569", "\u2715"], warn: ["\uC8FC\uC758", "\u25B2"], none: ["\uBBF8\uC810\uAC80", "\u25CB"], ok: ["\uC815\uC0C1", "\u25CF"], unused: ["\uD574\uB2F9 \uC5C6\uC74C", "\u2013"] };
var LAYERS = [["state", "\uC810\uAC80 \uC0C1\uD0DC", "\uC6D4\uAC04 \uC810\uAC80"], ["heat", "\uC5F4\uD654\uC0C1", "\uC5F4\uD654\uC0C1"], ["power", "\uC804\uC6D0\uD488\uC9C8", "\uC804\uC6D0\uD488\uC9C8"]];
var mark = (s, l) => `<em class="st ${s}"><i aria-hidden="true">${SHOW[s][1]}</i> ${s === "unused" && l !== "state" ? "\uCE21\uC815 \uC548 \uD568" : SHOW[s][0]}</em>`;
var lineHtml = (l) => `<li><span>${esc(l.name)}</span><b class="st ${l.state}"><i aria-hidden="true">${SHOW[l.state][1]}</i> ${esc(l.text)}</b></li>`;
function plantView(list, c, all, pick2, now) {
  const head = (t) => `<header class="hero small"><h1>\uC124\uBE44</h1><p>${t}</p></header>`;
  if (!c) return `${head("\uC218\uC6A9\uAC00\uB97C \uB4F1\uB85D\uD558\uBA74 \uC124\uBE44 \uC0C1\uD0DC\uB97C \uBCFC \uC218 \uC788\uC2B5\uB2C8\uB2E4.")}<section><a class="btn" href="#customers">\uC218\uC6A9\uAC00 \uB4F1\uB85D</a></section>`;
  const p = plantOf(all, c), rec = p.recs[pick2.layer], label = LAYERS.find((l) => l[0] === pick2.layer)[2], count2 = (s) => p.nodes.filter((n) => n.cells[pick2.layer].state === s).length;
  const ago = rec ? daysBetween(rec.date, now) : 0, todo = LAYERS.flatMap(([l, , t]) => p.nodes.flatMap((n) => n.cells[l].lines.filter((x) => x.state === "bad" || x.state === "warn").map((x) => ({ x, n, l, t })))).sort((a, b) => RANK.indexOf(a.x.state) - RANK.indexOf(b.x.state));
  return `${head(rec ? `${label} ${esc(rec.date)} \uAE30\uC900${ago > 0 ? ` (${ago}\uC77C \uC804)` : ""}` : `\uD655\uC815\uD55C ${label} \uAE30\uB85D\uC774 \uC544\uC9C1 \uC5C6\uC2B5\uB2C8\uB2E4`)}
  <section class="cr-top"><label class="fld"><span>\uC218\uC6A9\uAC00</span><i><select id="plantpick">${list.map((x) => `<option value="${esc(x.id)}" ${x.id === c.id ? "selected" : ""}>${esc(x.name)}</option>`).join("")}</select></i></label>
  <div class="seg" role="group" aria-label="\uBCFC \uB0B4\uC6A9">${LAYERS.map(([l, t]) => `<button type="button" data-layer="${l}" aria-pressed="${l === pick2.layer}">${t}</button>`).join("")}</div>
  <div class="gauge">${["bad", "warn", "ok", "none"].map((s) => `<div><small>${SHOW[s][0]}</small><b class="st ${s}">${count2(s)}</b></div>`).join("")}</div></section>
  <div class="cr"><section class="flow" aria-label="\uC124\uBE44 \uACC4\uD1B5">${p.nodes.map((n) => {
    const k = n.cells[pick2.layer], on = pick2.open === n.id;
    return `<div class="nd ${n.branch ? "br" : ""} ${k.state}"><button type="button" data-node="${n.id}" aria-expanded="${on}"><b>${n.name}</b>${mark(k.state, pick2.layer)}</button>${on ? `<div class="ndx">${k.lines.length ? `<ul>${k.lines.map(lineHtml).join("")}</ul>` : `<p>${rec ? `${label}\uC5D0\uC11C \uC7AC\uC9C0 \uC54A\uC740 \uC124\uBE44\uC785\uB2C8\uB2E4.` : `\uD655\uC815\uD55C ${label} \uAE30\uB85D\uC774 \uC5C6\uC2B5\uB2C8\uB2E4.`}</p>`}${rec && k.lines.length ? `<a href="#form-${esc(rec.id)}">\uC810\uAC80\uD45C \uBCF4\uAE30</a>` : ""}</div>` : ""}</div>`;
  }).join("")}
  ${pick2.layer === "heat" && p.extra.length ? `<h3>\uADF8 \uBC16\uC758 \uCE21\uC815 \uBD80\uC704</h3><ul class="xt">${p.extra.map(lineHtml).join("")}</ul>` : ""}</section>
  <section class="todo"><h2>\uD655\uC778\uD560 \uAC83 <small>${todo.length}\uAC74</small></h2>${todo.map(({ x, n, l, t }) => `<button type="button" class="tk ${x.state}" data-node="${n.id}" data-layer="${l}"><b>${n.name}</b><small>${t} \xB7 ${esc(x.name === "\uCE21\uC815\uAC12" ? x.text : `${x.name}: ${x.text}`)}</small></button>`).join("") || `<p>${LAYERS.some(([l]) => p.recs[l]) ? "\uB9C8\uC9C0\uB9C9 \uC810\uAC80\uC5D0\uC11C \uBD80\uC801\uD569\uC774\uB098 \uC8FC\uC758\uAC00 \uC5C6\uC2B5\uB2C8\uB2E4." : "\uD655\uC815\uD55C \uC810\uAC80 \uAE30\uB85D\uC774 \uC5C6\uC2B5\uB2C8\uB2E4."}</p>`}
  <p class="hint">\uD655\uC815\uD55C \uB9C8\uC9C0\uB9C9 \uC810\uAC80 \uAE30\uB85D\uC744 \uBCF4\uC5EC \uC90D\uB2C8\uB2E4. \uC2E4\uC2DC\uAC04\uC73C\uB85C \uC7AC\uB294 \uAC12\uC774 \uC544\uB2D9\uB2C8\uB2E4.</p></section></div>`;
}

// src/modules/monthly/trend.ts
var tidy2 = (n) => Math.round(n * 1e6) / 1e6;
var monthNo = (ym) => +ym.slice(0, 4) * 12 + +ym.slice(5, 7);
function trendOf(recs, c) {
  const meter = METER_TYPES.find((m) => m.id === c.meter) ?? null, nos = meter ? meter.readings.map((r) => r.no) : ["4", "5", "6", "7", "8"], mult = num(c.mult);
  const groups = /* @__PURE__ */ new Map();
  for (const r of recs.filter((x) => x.module === "monthly" && x.status === "done" && /^\d{4}-\d\d/.test(x.date)).sort((a, b) => a.date.localeCompare(b.date))) {
    const k = r.date.slice(0, 7);
    groups.set(k, [...groups.get(k) ?? [], r]);
  }
  const months = [];
  let before = null;
  for (const [ym, list] of groups) {
    const last2 = [...list].reverse().find((r) => nos.some((n) => num(r.data[`meter.${n}`]) !== null)), end = last2 ?? list[list.length - 1];
    const read = Object.fromEntries(nos.map((n) => [n, last2 ? num(last2.data[`meter.${n}`]) : null]));
    const kws = list.map((r) => peakKw({ ...r, customer: { ...r.customer, meter: c.meter ?? "", mult: r.customer.mult || c.mult } })).filter((x) => x !== null);
    const diff2 = Object.fromEntries(nos.map((n) => {
      const a = before?.read[n], b = read[n];
      return [n, a === null || a === void 0 || b === null || b === void 0 ? null : tidy2(b - a)];
    }));
    const back = Object.values(diff2).some((x) => x !== null && x < 0);
    const sum = (ns) => {
      const v = ns.map((n) => diff2[n] ?? null);
      return back || v.some((x) => x === null) ? null : v.reduce((a, b) => a + b, 0);
    };
    const p = meter ? sum(meter.pf.p) : null, q = meter ? sum(meter.pf.q) : null, wrote = num(end.data["pf"]) ?? num(end.data["pf.day"]);
    const m = {
      ym,
      date: end.date,
      read,
      back,
      span: before && last2 ? monthNo(ym) - monthNo(before.ym) : 0,
      kw: kws.length ? Math.max(...kws) : null,
      use: Object.fromEntries(nos.map((n) => {
        const x = diff2[n] ?? null;
        return [n, !meter || back || x === null || mult === null ? null : tidy2(x * mult)];
      })),
      pf: p !== null && q !== null && p > 0 ? p / Math.hypot(p, q) * 100 : wrote
    };
    months.push(m);
    if (last2) before = m;
  }
  return { meter, nos, mult, months };
}
var SIM = "sim";
function simulate(end) {
  const customer = { id: SIM, name: "\uC2DC\uBBAC\uB808\uC774\uC158", no: "", volt: "22,900", kw: "560", genKw: "", solarKw: "", mult: "480", meter: "3\uC885", mode: "\uB300\uD589", banks: [], memo: "", updatedAt: "" };
  let s = 20261230;
  const rnd = () => (s = s * 48271 % 2147483647) / 2147483647, wave = (n) => 1 + (rnd() - 0.5) * n;
  const SEASON = [1.18, 1.1, 0.96, 0.86, 0.84, 0.98, 1.2, 1.26, 1.02, 0.87, 0.93, 1.12];
  const read = { 4: 918.4, 5: 702.15, 6: 951.7, 7: 204.6, 8: 188.25 }, recs = [];
  for (let i = 0; i <= 12; i++) {
    const at = monthNo(end) - 13 + i, y = Math.floor(at / 12), m = at % 12, ym = `${y}-${String(m + 1).padStart(2, "0")}`, k = SEASON[m];
    if (i) {
      const kwh = 38e3 * k * wave(0.06), p4 = kwh * 0.44 * wave(0.04), p5 = kwh * 0.29 * wave(0.04), tan = 0.24 + 0.1 * rnd();
      for (const [n, v] of [["4", p4], ["5", p5], ["6", kwh * 0.27], ["7", p4 * tan], ["8", p5 * tan]]) read[n] = read[n] + v / 480;
    }
    recs.push({
      id: `${SIM}-${ym}`,
      module: "monthly",
      customerId: SIM,
      customer,
      date: `${ym}-23`,
      status: "done",
      rev: 1,
      standard: "",
      origin: "\uC2DC\uBBAC\uB808\uC774\uC158",
      updatedAt: "",
      data: { ...Object.fromEntries(Object.entries(read).map(([n, v]) => [`meter.${n}`, v.toFixed(2)])), peak: (0.235 * k * wave(0.08)).toFixed(3) }
    });
  }
  return { customer, recs };
}

// src/modules/monthly/dash.ts
var W2 = 360;
var H = 200;
var X0 = 44;
var X1 = 350;
var Y0 = 12;
var Y1 = 172;
var name = (ym) => `${+ym.slice(5)}\uC6D4`;
var axis = (n) => Math.abs(n) >= 1e4 ? `${fmt(n / 1e4)}\uB9CC` : fmt(n, 2);
function ticks(lo, hi) {
  if (hi <= lo) {
    hi += Math.max(1, Math.abs(hi) * 0.1);
    lo -= lo > 0 ? Math.max(1, lo * 0.1) : 0;
  }
  const raw = (hi - lo) / 4, e = 10 ** Math.floor(Math.log10(raw)), step = [1, 2, 2.5, 5, 10].map((x) => x * e).find((x) => x >= raw - 1e-9), out = [];
  for (let v = Math.floor(lo / step + 1e-9) * step; ; v += step) {
    out.push(Math.round(v * 1e6) / 1e6);
    if (v >= hi - step * 1e-6) return out;
  }
}
function chart(id, title, unit, ms, lines2, kind, o = {}) {
  const all = ms.flatMap((m) => kind === "bar" ? [lines2.reduce((a, l) => a + (l.at(m) ?? 0), 0)] : lines2.map((l) => l.at(m)).filter((x2) => x2 !== null));
  const head = `<h3>${esc(title)} <small>${esc(unit)}</small></h3>`;
  if (!ms.some((m) => lines2.some((l) => l.at(m) !== null))) return `<figure class="viz">${head}<p class="hint">\uADF8\uB9B4 \uAC12\uC774 \uC544\uC9C1 \uC5C6\uC2B5\uB2C8\uB2E4.</p></figure>`;
  if (o.ref) all.push(o.ref[0]);
  const t = ticks(o.zero ? 0 : Math.min(...all), Math.max(...all)), lo = t[0], hi = t[t.length - 1], band = (X1 - X0) / ms.length;
  const x = (i) => X0 + band * (i + 0.5), y = (v) => Y1 - (v - lo) / (hi - lo) * (Y1 - Y0), f = (n) => n.toFixed(1), s = [];
  for (const v of t) s.push(`<line class="grid" x1="${X0}" x2="${X1}" y1="${f(y(v))}" y2="${f(y(v))}"/><text x="${X0 - 6}" y="${f(y(v) + 4)}" text-anchor="end">${axis(v)}</text>`);
  const every = ms.length > 7 ? 2 : 1;
  ms.forEach((m, i) => {
    if ((ms.length - 1 - i) % every === 0) s.push(`<text x="${f(x(i))}" y="${Y1 + 18}" text-anchor="middle">${name(m.ym)}</text>`);
  });
  if (kind === "bar") ms.forEach((m, i) => {
    const w = Math.min(24, band * 0.66), v = lines2.map((l) => l.at(m) ?? 0), top = v.reduce((a, b, j) => b > 0 ? j : a, -1);
    let base = 0;
    v.forEach((n, j) => {
      if (n <= 0) return;
      const a = y(base), b = y(base + n) + (j === top ? 0 : 2), l = x(i) - w / 2, r = j === top ? Math.min(4, a - b, w / 2) : 0;
      base += n;
      if (a - b > 0.2) s.push(`<path class="s${lines2[j].color}" d="M${f(l)} ${f(a)}V${f(b + r)}Q${f(l)} ${f(b)} ${f(l + r)} ${f(b)}H${f(l + w - r)}Q${f(l + w)} ${f(b)} ${f(l + w)} ${f(b + r)}V${f(a)}Z"/>`);
    });
  });
  if (o.ref) s.push(`<line class="ref" x1="${X0}" x2="${X1}" y1="${f(y(o.ref[0]))}" y2="${f(y(o.ref[0]))}"/><text x="${X1}" y="${f(y(o.ref[0]) + (o.ref[0] > (lo + hi) / 2 ? 14 : -6))}" text-anchor="end">${esc(o.ref[1])}</text>`);
  if (kind === "line") for (const l of lines2) {
    let d = "", pen = false, end = null;
    ms.forEach((m, i) => {
      const v = l.at(m);
      if (v === null) {
        pen = false;
        return;
      }
      d += `${pen ? "L" : "M"}${f(x(i))} ${f(y(v))}`;
      pen = true;
      end = [x(i), y(v)];
    });
    s.push(`<path class="l${l.color}" d="${d}"/>`);
    if (end) s.push(`<circle class="s${l.color} dot" cx="${f(end[0])}" cy="${f(end[1])}" r="4.5"/>`);
  }
  s.push(`<line class="hair" y1="${Y0}" y2="${Y1}" visibility="hidden"/>`);
  ms.forEach((m, i) => {
    const v = lines2.map((l) => l.at(m)), say2 = [...lines2.map((l, j) => `${l.name ? l.name + " " : ""}${v[j] === null ? "-" : fmt(v[j], o.digits ?? 0)}`), ...kind === "bar" && lines2.length > 1 && v.every((n) => n !== null) ? [`\uD569\uACC4 ${fmt(v.reduce((a, b) => a + b, 0), 0)}`] : []].join(" \xB7 ");
    s.push(`<rect class="hit" tabindex="0" role="img" data-tip="${esc(`${m.ym.replace("-", "\uB144 ")}\uC6D4: ${say2} ${unit}`)}" data-x="${f(x(i))}" aria-label="${esc(`${m.ym}: ${say2} ${unit}`)}" x="${f(X0 + band * i)}" y="0" width="${f(band)}" height="${H}"/>`);
  });
  const legend = lines2.length > 1 ? `<div class="legend">${lines2.map((l) => `<span><i class="k${l.color}"></i>${esc(l.name)}</span>`).join("")}</div>` : "";
  return `<figure class="viz" id="${id}">${head}${legend}<svg viewBox="0 0 ${W2} ${H}">${s.join("")}</svg><p class="tip" aria-live="polite">\uB2EC\uC744 \uB204\uB974\uBA74 \uAC12\uC774 \uB098\uC635\uB2C8\uB2E4.</p></figure>`;
}
function dashboard(list, picked, c, recs) {
  const sim = picked === SIM;
  const head = `<header class="hero small"><h1>\uACC4\uB7C9\uAE30</h1><p>\uB204\uC801 \uC9C0\uCE68\uACFC \uC6D4\uBCC4 \uC0AC\uC6A9\uB7C9, \uCD5C\uB300\uC804\uB825, \uC5ED\uB960</p></header><section><label class="fld"><span>\uC218\uC6A9\uAC00</span><i><select id="dashpick">${list.map((x) => `<option value="${esc(x.id)}" ${x.id === picked ? "selected" : ""}>${esc(x.name)}</option>`).join("")}<option value="${SIM}" ${sim ? "selected" : ""}>\uC2DC\uBBAC\uB808\uC774\uC158 (1\uB144 \uCE58 \uC784\uC758 \uAC12)</option></select></i></label>${sim ? '<p class="simnote"><b>\uC2DC\uBBAC\uB808\uC774\uC158</b> \uC784\uC758\uB85C \uB9CC\uB4E0 \uAC12\uC785\uB2C8\uB2E4. \uC800\uC7A5\uD558\uC9C0 \uC54A\uC73C\uBA70 \uC2E4\uC81C \uC810\uAC80 \uAE30\uB85D\uACFC \uC11E\uC774\uC9C0 \uC54A\uC2B5\uB2C8\uB2E4.</p>' : ""}</section>`;
  if (!c) return head;
  const t = trendOf(recs, c), ms = t.months.slice(-13), last2 = ms[ms.length - 1];
  if (!last2) return `${head}<section><p class="hint">\uD655\uC815\uD55C \uC6D4\uAC04 \uC810\uAC80\uC774 \uC5C6\uC2B5\uB2C8\uB2E4. \uD655\uC815\uD558\uBA74 \uC5EC\uAE30\uC5D0 \uC313\uC785\uB2C8\uB2E4. \uD654\uBA74\uC744 \uBBF8\uB9AC \uBCF4\uB824\uBA74 \uC704\uC5D0\uC11C \uC2DC\uBBAC\uB808\uC774\uC158\uC744 \uACE0\uB974\uC138\uC694.</p></section>`;
  const reading = (n) => t.meter?.readings.find((r) => r.no === n), color = (n) => t.nos.indexOf(n) + 1, label = (n) => reading(n) ? `${n}\uBC88 ${reading(n).name}` : `${n}\uBC88`;
  const P2 = t.nos.filter((n) => reading(n)?.unit === "kWh"), Q2 = t.nos.filter((n) => reading(n)?.unit === "kVarh");
  const cum = (ns) => ns.map((n) => ({ name: label(n), color: color(n), at: (m) => m.read[n] ?? null }));
  const use = (ns) => ns.map((n) => ({ name: label(n), color: color(n), at: (m) => m.span === 1 ? m.use[n] ?? null : null }));
  const total = (m, ns) => {
    const v = ns.map((n) => m.use[n] ?? null);
    return !v.length || v.some((x) => x === null) ? null : v.reduce((a, b) => a + b, 0);
  };
  const used2 = ms.filter((m) => total(m, P2) !== null), top = ms.filter((m) => m.kw !== null).sort((a, b) => b.kw - a.kw)[0], pf = [...ms].reverse().find((m) => m.pf !== null), cap = num(c.kw);
  const tile = (k, v, s) => `<div><small>${esc(k)}</small><b>${esc(v)}</b><small>${esc(s)}</small></div>`;
  const notes = [
    !t.meter && "\uACC4\uB7C9\uAE30 \uC885\uB958\uB97C \uB4F1\uB85D\uD558\uC9C0 \uC54A\uC544 \uB204\uC801 \uC9C0\uCE68\uB9CC \uBCF4\uC5EC \uC90D\uB2C8\uB2E4. \uC218\uC6A9\uAC00 \uD654\uBA74\uC5D0\uC11C \uC885\uB958\uB97C \uACE0\uB974\uBA74 \uC0AC\uC6A9\uB7C9\uACFC \uC5ED\uB960\uC774 \uB098\uC635\uB2C8\uB2E4.",
    t.meter && t.mult === null && "\uBC30\uC728\uC744 \uB4F1\uB85D\uD558\uC9C0 \uC54A\uC544 \uC0AC\uC6A9\uB7C9\uC744 \uACC4\uC0B0\uD558\uC9C0 \uBABB\uD569\uB2C8\uB2E4.",
    ms.some((m) => m.back) && `\uC9C0\uCE68\uC774 \uC904\uC5B4\uB4E0 \uB2EC(${ms.filter((m) => m.back).map((m) => m.ym).join(", ")})\uC740 \uC0AC\uC6A9\uB7C9\uC744 \uACC4\uC0B0\uD558\uC9C0 \uC54A\uC558\uC2B5\uB2C8\uB2E4. \uC798\uBABB \uC77D\uC5C8\uB294\uC9C0, \uACC4\uB7C9\uAE30\uB97C \uBC14\uAFE8\uB294\uC9C0 \uD655\uC778\uD558\uC138\uC694.`,
    ms.some((m) => m.span > 1) && "\uC810\uAC80\uC774 \uBE60\uC9C4 \uB2EC\uC774 \uC788\uC5B4, \uC5EC\uB7EC \uB2EC \uCE58 \uC0AC\uC6A9\uB7C9\uC740 \uADF8\uB9BC\uC5D0 \uB123\uC9C0 \uC54A\uACE0 \uD45C\uC5D0\uB9CC \uC801\uC5C8\uC2B5\uB2C8\uB2E4."
  ].filter(Boolean);
  const cell2 = (v, d = 0) => `<td>${v === null || v === void 0 ? "-" : fmt(v, d)}</td>`;
  return `${head}<section><div class="tiles">${tile("\uC720\uD6A8 \uC0AC\uC6A9\uB7C9", used2.length ? `${fmt(used2.reduce((a, m) => a + total(m, P2), 0), 0)} kWh` : "-", used2.length ? `${used2[0].ym} ~ ${used2[used2.length - 1].ym}` : "\uC9C0\uB09C \uC9C0\uCE68\uC774 \uC788\uC5B4\uC57C \uACC4\uC0B0")}${tile("\uAC00\uC7A5 \uB192\uC740 \uCD5C\uB300\uC804\uB825", top ? `${fmt(top.kw)} kW` : "-", top ? `${top.ym}${cap ? ` \xB7 \uC218\uC804\uC6A9\uB7C9\uC758 ${fmt(top.kw / cap * 100, 0)} %` : ""}` : "\uAC12 \uC5C6\uC74C")}${tile("\uCD5C\uADFC \uC5ED\uB960", pf ? `${fmt(pf.pf)} %` : "-", pf ? pf.ym : "\uAC12 \uC5C6\uC74C")}${tile("\uB9C8\uC9C0\uB9C9 \uC810\uAC80", last2.date, `\uBC30\uC728 ${c.mult || "\uBBF8\uB4F1\uB85D"} \xB7 ${c.meter || "\uC885\uB958 \uBBF8\uB4F1\uB85D"}`)}</div>${notes.map((n) => `<p class="find warn">${esc(n)}</p>`).join("")}</section>
  <section class="vizzes">${t.meter ? chart("v-p", "\uB204\uC801 \uC720\uD6A8\uC804\uB825\uB7C9", "\uC9C0\uCE68", ms, cum(P2), "line", { digits: 2 }) + chart("v-q", "\uB204\uC801 \uBB34\uD6A8\uC804\uB825\uB7C9", "\uC9C0\uCE68", ms, cum(Q2), "line", { digits: 2 }) + chart("v-u", "\uC6D4\uBCC4 \uC720\uD6A8 \uC0AC\uC6A9\uB7C9", "kWh", ms, use(P2), "bar", { zero: true }) : chart("v-p", "\uB204\uC801 \uC9C0\uCE68", "\uC9C0\uCE68", ms, cum(t.nos), "line", { digits: 2 })}
  ${chart("v-k", "\uC6D4\uBCC4 \uCD5C\uB300\uC804\uB825", "kW", ms, [{ name: "", color: 6, at: (m) => m.kw }], "bar", { zero: true, digits: 1 })}${chart("v-f", "\uC6D4 \uD3C9\uADE0\uC5ED\uB960", "%", ms, [{ name: "", color: 6, at: (m) => m.pf }], "line", { digits: 1, ref: [STANDARD.powerFactorMinPct, `\uAE30\uC900 ${STANDARD.powerFactorMinPct} %`] })}</section>
  <section><h2>\uD45C\uB85C \uBCF4\uAE30</h2><div class="scroll"><table><thead><tr><th>\uB2EC</th>${t.nos.map((n) => `<th>${esc(label(n))}<br>\uB204\uC801</th>`).join("")}<th>\uC720\uD6A8 \uC0AC\uC6A9\uB7C9<br>kWh</th><th>\uBB34\uD6A8 \uC0AC\uC6A9\uB7C9<br>kVarh</th><th>\uCD5C\uB300\uC804\uB825<br>kW</th><th>\uC5ED\uB960<br>%</th></tr></thead><tbody>${[...ms].reverse().map((m) => `<tr><th>${m.ym}${m.span > 1 ? `<br><small>${m.span}\uAC1C\uC6D4 \uCE58</small>` : ""}</th>${t.nos.map((n) => cell2(m.read[n], 2)).join("")}${cell2(total(m, P2))}${cell2(total(m, Q2))}${cell2(m.kw, 1)}${cell2(m.pf, 1)}</tr>`).join("")}</tbody></table></div></section>`;
}

// src/modules/specs.ts
var HISTORY = (no) => [["2.0", "2026-12-30", `\uCD5C\uCD08 \uC591\uC2DD\uC758 \uCE78\uC744 \uBAA8\uB450 \uB450\uACE0, \uACE0\uC2DC \uBCC4\uC9C0 ${no}\uD638\uC5D0 \uC788\uB358 \uCE78\uC744 \uB354\uD568`], ["1.0", "\uC571 \uC774\uC804", "\uCD5C\uCD08 \uC885\uC774 \uC591\uC2DD"]];
var J = (no, part) => `\uACE0\uC2DC \uBCC4\uC9C0 ${no}\uD638 ${part}`;
var SPECS = {
  monthly: {
    added: [
      ["\uC810\uAC80\uC885\uBCC4\uACFC \uC810\uAC80\uD69F\uC218", "\uC5B4\uB5A4 \uC810\uAC80\uC778\uC9C0, \uC774\uB2EC \uBA87 \uBC88\uC9F8 \uBC29\uBB38\uC778\uC9C0 \uB0A8\uAE41\uB2C8\uB2E4.", J("1", "\uAE30\uBCF8\uC0AC\uD56D, \uC81C4\uC870")],
      ["\uBC1C\uC804\uC804\uC555", "\uBC1C\uC804 \uC6A9\uB7C9\uACFC \uD568\uAED8 \uC801\uC2B5\uB2C8\uB2E4.", J("1", "\uAE30\uBCF8\uC0AC\uD56D")],
      ["\uC124\uBE44\uBCC4 \uC99D, \uAC10, \uBD80\uC801\uD569 \uC218\uB7C9, \uC218\uB7C9", "\uC124\uBE44\uAC00 \uBA87 \uAC1C\uC774\uACE0 \uBA87 \uAC1C\uAC00 \uBD80\uC801\uD569\uC778\uC9C0 \uB0A8\uAE41\uB2C8\uB2E4.", J("1", "\uC810\uAC80\uB0B4\uC5ED")],
      ["\uC800\uC555\uC124\uBE44: \uB204\uC804\uCC28\uB2E8\uAE30", "\uAC10\uC804\uC744 \uB9C9\uB294 \uC7A5\uCE58\uC778\uB370 \uD310\uC815\uD560 \uCE78\uC774 \uC5C6\uC5C8\uC2B5\uB2C8\uB2E4.", J("1", "\uC800\uC555\uC124\uBE44")],
      ["\uC800\uC555\uC124\uBE44: \uAC1C\uD3D0\uAE30", "\uBCC4\uC9C0\uC5D0 \uC788\uB294 \uD56D\uBAA9\uC785\uB2C8\uB2E4.", J("1", "\uC800\uC555\uC124\uBE44")],
      ["\uD2B9\uACE0(\uACE0\uC555): \uCC28\uB2E8\uAE30\uB958", "\uD2B9\uACE0\uC555 \uCC28\uB2E8\uAE30(VCB \uB4F1)\uB97C \uD310\uC815\uD560 \uCE78\uC774 \uC5C6\uC5C8\uC2B5\uB2C8\uB2E4.", J("1", "\uD2B9\uACE0(\uACE0\uC555)\uC124\uBE44")],
      ["\uD2B9\uACE0(\uACE0\uC555): \uBCF4\uD638\uC124\uBE44", "\uBCC4\uC9C0\uC5D0 \uC788\uB294 \uD56D\uBAA9\uC785\uB2C8\uB2E4.", J("1", "\uD2B9\uACE0(\uACE0\uC555)\uC124\uBE44")],
      ["\uD2B9\uACE0(\uACE0\uC555): \uBD80\uD558\uC124\uBE44", "\uC800\uC555 \uCABD\uC5D0\uB9CC \uC788\uC5C8\uC2B5\uB2C8\uB2E4.", J("1", "\uD2B9\uACE0(\uACE0\uC555)\uC124\uBE44")],
      ["\uBC1C\uC804\uC124\uBE44: \uCC28\uB2E8\uC7A5\uCE58", "\uBCC4\uC9C0\uC5D0 \uC788\uB294 \uD56D\uBAA9\uC785\uB2C8\uB2E4.", J("1", "\uBC1C\uC804\uC124\uBE44")],
      ["\uC5ED\uB960 \uC8FC\uAC04, \uC2EC\uC57C", "\uCD5C\uCD08\uC758 \uC5ED\uB960 \uD55C \uCE78\uC740 \uADF8\uB300\uB85C \uB450\uACE0 \uB450 \uCE78\uC744 \uB354\uD588\uC2B5\uB2C8\uB2E4.", J("1", "\uCE21\uC815\uB780")],
      ["\uCD5C\uB300\uC804\uB825\uC758 \uC9C0\uCE68\uACFC \uBC30\uC728", "\uB2F9\uC6D4\uCD5C\uB300\uC804\uB825\uC744 \uC5B4\uB5BB\uAC8C \uACC4\uC0B0\uD588\uB294\uC9C0 \uB2E4\uC2DC \uD655\uC778\uD560 \uC218 \uC788\uC2B5\uB2C8\uB2E4.", J("1", "\uCE21\uC815\uB780")],
      ["\uACC4\uB7C9\uAE30 \uBC88\uD638\uC758 \uC774\uB984\uACFC \uC0AC\uC6A9\uB7C9", "\uACC4\uB7C9\uAE30 \uC885\uB958\uB97C \uB4F1\uB85D\uD55C \uC218\uC6A9\uAC00\uB294 \uBC88\uD638 \uC606\uC5D0 \uC774\uB984\uC774 \uB098\uC635\uB2C8\uB2E4.", J("1", "\uCE21\uC815\uB780")],
      ["\uC138 \uBC88\uC9F8 \uBC45\uD06C", "\uCD5C\uCD08 \uC591\uC2DD\uC740 \uB450 \uACF3\uAE4C\uC9C0\uC600\uC2B5\uB2C8\uB2E4.", J("1", "\uCE21\uC815\uB780")],
      ["\uB204\uC124\uC804\uB958\uC758 \uC0C1\uBCC4 \uCE78 \uC774\uB984", "\uC0C1\uB9C8\uB2E4 \uB530\uB85C \uC801\uC2B5\uB2C8\uB2E4. \uD558\uB098\uB85C \uC801\uC740 \uC608\uC804 \uAE30\uB85D\uC740 \uADF8\uB300\uB85C \uBCF4\uC785\uB2C8\uB2E4.", J("1", "\uCE21\uC815\uB780")],
      ["\uBD80\uC801\uD569 \uB0B4\uC6A9\uACFC \uC870\uCE58 \uB0B4\uC6A9, \uC644\uB8CC\uC77C", "\uCC98\uB9AC\uD588\uB294\uC9C0 \uBC14\uB85C \uC54C \uC218 \uC788\uAC8C \uB098\uB234\uC2B5\uB2C8\uB2E4.", "\uAC1C\uC120 \uAD8C\uACE0(\uC81C8\uC870)"],
      ["\uC815\uC804 \uC791\uC5C5 \uC548\uB0B4 \uBB38\uAD6C", "\uAC1C\xB7\uBCF4\uC218 \uC791\uC5C5\uC740 \uC815\uC804\uC0C1\uD0DC\uC5D0\uC11C \uD558\uB3C4\uB85D \uC54C\uB9BD\uB2C8\uB2E4.", J("1", "\uC885\uD569\uC758\uACAC")],
      ["\uC810\uAC80\uB2F4\uB2F9\uC790 \uC774\uB984", "\uC548\uC804\uAD00\uB9AC\uC790\uC640 \uC2E4\uC81C \uC810\uAC80\uC790\uAC00 \uB2E4\uB97C \uB54C \uC801\uC2B5\uB2C8\uB2E4.", J("1", "\uD655\uC778\uB780, \uC81C6\uC870")]
    ],
    changed: [
      ["\uC0C1 \uD45C\uAE30: R, S, T \u2192 L1, L2, L3", "\uD604\uC7A5 \uB2F4\uB2F9\uC790\uC758 \uC694\uCCAD\uC73C\uB85C \uBC14\uAFE8\uC2B5\uB2C8\uB2E4. \uC608\uC804 \uAE30\uB85D\uC758 \uAC12\uC740 \uADF8\uB300\uB85C \uC774\uC5B4\uC9D1\uB2C8\uB2E4.", "\uD604\uC7A5 \uC694\uCCAD"],
      ["\uC219\uC9C0\uC0AC\uD56D \uBB38\uAD6C", '\uC61B \uC6A9\uC5B4\uC778 "3\uC885 \uC811\uC9C0\uACF5\uC0AC"\uB97C "\uC811\uC9C0\uACF5\uC0AC"\uB85C, \uC624\uD0C0 "\uCC28\uB2E8\uAC00"\uB97C "\uCC28\uB2E8\uAE30"\uB85C \uACE0\uCE58\uACE0 \uBB38\uC7A5\uC744 \uB2E4\uB4EC\uC5C8\uC2B5\uB2C8\uB2E4.', "KEC 140, \uC624\uD0C0"]
    ],
    kept: "\uACB0\uC7AC\uB780, \u5B89\u5168\u7B2C\u4E00, \uC124\uBE44 \uD310\uC815 \uD56D\uBAA9, \uC5ED\uB960, \uB2F9\uC6D4\uCD5C\uB300\uC804\uB825, \uACC4\uB7C9\uAE30 4~8\uBC88, BANK1\uACFC BANK2, \uC810\uAC80\uACB0\uACFC, \uC11C\uBA85\uB780",
    rules: [
      ["\uC124\uBE44 \uD310\uC815", "\u25CB \uC801\uD569, \xD7 \uBD80\uC801\uD569, / \uD574\uB2F9\uC5C6\uC74C"],
      ["\uC804\uB958 \uBD88\uD3C9\uD615\uB960", `${STANDARD.unbalanceMaxPct} %\uB97C \uB118\uC73C\uBA74 \uC54C\uB9BC (\uBCC4\uC9C0 8\uD638\uC758 \uAE30\uC900\uC744 \uCC38\uACE0\uB85C \uC500)`],
      ["\uC5ED\uB960", `${STANDARD.powerFactorMinPct} % \uBBF8\uB9CC\uC774\uBA74 \uC54C\uB9BC (\uBCC4\uC9C0 8\uD638\uC758 \uAE30\uC900\uC744 \uCC38\uACE0\uB85C \uC500)`],
      ["\uB204\uC124\uC804\uB958", `${STANDARD.leakMaxMa} mA\uB97C \uB118\uC73C\uBA74 \uC54C\uB9BC. \uC774 \uAE30\uC900\uC740 \uC800\uD56D\uC131 \uB204\uC124\uC804\uB958\uC5D0 \uC4F0\uB294 \uAC12\uC774\uB77C \uCE21\uC815 \uBC29\uBC95\uC744 \uD568\uAED8 \uD655\uC778\uD574\uC57C \uD568 (\uBCC4\uC9C0 2\uD638)`]
    ],
    history: [...HISTORY("1")]
  },
  thermal: {
    added: [
      ["\uBD84\uAE30, \uBC18\uAE30, \uC5F0\uCC28 \uC120\uD0DD", "\uBD84\uAE30\uB85C \uACE0\uC815\uB418\uC5B4 \uC788\uC5C8\uC2B5\uB2C8\uB2E4.", J("7", "\uC81C\uBAA9")],
      ["\uCE21\uC815\uC790 \uC11C\uBA85", "\uC804\uAE30\uC548\uC804\uAD00\uB9AC\uC790\uC640 \uC810\uAC80\uC790\uAC00 \uAC19\uC73C\uBA74 \uC0DD\uB7B5\uD560 \uC218 \uC788\uC2B5\uB2C8\uB2E4.", J("7", "\uC81C6\uC870")],
      ["\uC0AC\uC6A9\uC804\uC555", "\uBCC4\uC9C0\uC5D0 \uC788\uB294 \uD56D\uBAA9\uC785\uB2C8\uB2E4.", J("7", "\uAE30\uBCF8\uB780")],
      ["\uCE21\uC815\uC870\uAC74(\uBD80\uD558\uC804\uB958, \uC678\uAE30\uC628\uB3C4, \uBC29\uC0AC\uC728)", "\uBD80\uD558\uAC00 \uC791\uC73C\uBA74 \uC774\uC0C1\uC774 \uC788\uC5B4\uB3C4 \uC628\uB3C4\uAC00 \uB0AE\uAC8C \uB098\uC62C \uC218 \uC788\uC5B4 \uC870\uAC74\uC744 \uB0A8\uAE41\uB2C8\uB2E4.", J("7", "\uAE30\uBCF8\uB780")],
      ["\uC138 \uC9C0\uC810 \uC628\uB3C4(Point 1, 2, 3)", "\uAC19\uC740 \uBD80\uC704\uC758 \uC138 \uC9C0\uC810\uC744 \uBE44\uAD50\uD574\uC57C \uD310\uC815\uD560 \uC218 \uC788\uC2B5\uB2C8\uB2E4. \uC628\uB3C4 \uBC94\uC704 \uCE78\uB3C4 \uADF8\uB300\uB85C \uC788\uC2B5\uB2C8\uB2E4.", J("7", "\uBD80\uC704\uBCC4 \uCE21\uC815\uC628\uB3C4")],
      ["\uC628\uB3C4\uCC28", "\uD310\uC815\uC5D0 \uC4F0\uB294 \uAC12\uC778\uB370 \uCE78\uC774 \uC5C6\uC5C8\uC2B5\uB2C8\uB2E4.", J("7", "\uC628\uB3C4\uCC28")],
      ["\uC0AC\uC9C4\uB9C8\uB2E4 \uCE21\uC815\uBD80\uC704\uC640 \uC0AC\uC9C4\uBC88\uD638", "\uC628\uB3C4\uC640 \uC0AC\uC9C4\uC744 \uC5F0\uACB0\uD569\uB2C8\uB2E4.", J("7", "Thermographic")]
    ],
    changed: [
      ["\uCE21\uC815\uBD80\uC704\uB97C \uD55C \uC904\uC5D0 \uD558\uB098\uC529", "\uC5EC\uB7EC \uC124\uBE44\uB97C \uD55C \uC904\uC5D0 \uBB36\uC73C\uBA74 \uC5B4\uB290 \uC124\uBE44\uAC00 \uB728\uAC70\uC6B4\uC9C0 \uC54C \uC218 \uC5C6\uC2B5\uB2C8\uB2E4.", J("7", "\uBD80\uC704\uBCC4 \uCE21\uC815\uC628\uB3C4")],
      ["\uD310\uC815\uC744 \uC815\uC0C1, \uC694\uC8FC\uC758, \uC774\uC0C1\uC73C\uB85C", "\uC801\uD569\uB9CC \uC801\uC73C\uBA74 \uC694\uC8FC\uC758\uAC00 \uB4DC\uB7EC\uB098\uC9C0 \uC54A\uC2B5\uB2C8\uB2E4. \uC608\uC804\uC5D0 \uC801\uC740 \uD310\uC815\uC740 \uC801\uD78C \uADF8\uB300\uB85C \uBCF4\uC785\uB2C8\uB2E4.", J("7", "\uD310\uC815\uAE30\uC900")],
      ["\uC815\uC0C1 \uAE30\uC900: 5 \u2103 \uBBF8\uB9CC \u2192 5 \u2103 \uC774\uD558", "\uC815\uD655\uD788 5 \u2103\uC77C \uB54C \uACE0\uC2DC\uC640 \uD310\uC815\uC774 \uB2EC\uB790\uC2B5\uB2C8\uB2E4.", J("7", "\uD310\uC815\uAE30\uC900")],
      ["\uD310\uC815\uBC29\uBC95\uC744 \uBBF8\uB9AC \uC778\uC1C4", '\uBE44\uC5B4 \uC788\uB294 \uC77C\uC774 \uC5C6\uB3C4\uB85D "3\uC0C1 \uBE44\uAD50\uBC95"\uC744 \uB123\uC5C8\uC2B5\uB2C8\uB2E4.', "\uAC1C\uC120 \uAD8C\uACE0"],
      ["\uC628\uB3C4\uD328\uD134\uBC95\uC744 \uCC38\uACE0\uB85C \uD45C\uC2DC", "\uBCC4\uC9C0 7\uD638\uC5D0 \uC5C6\uB294 \uAE30\uC900\uC774\uB77C \uACE0\uC2DC \uD310\uC815\uACFC \uB098\uB234\uC2B5\uB2C8\uB2E4.", "\uAC1C\uC120 \uAD8C\uACE0"]
    ],
    kept: "\uC0C1\uD638, \uAD6C\uBD84, \uCE21\uC815\uC7A5\uBE44, \uCE21\uC815\uB300\uC0C1, \uCE21\uC815\uBD80\uC704 10\uC904, \uC628\uB3C4 \uBC94\uC704, \uD310\uC815, \uC2E4\uD654\uC0C1\uACFC \uC5F4\uD654\uC0C1 \uC0AC\uC9C4, \uC0AC\uC9C4 \uC7A5\uC758 \uCE21\uC815\uAC12, \uC885\uD569\uC758\uACAC, \uC628\uB3C4\uD328\uD134\uBC95",
    rules: [
      ["\uC815\uC0C1", `\uC628\uB3C4\uCC28 ${STANDARD.thermalNormalMaxC} \u2103 \uC774\uD558`],
      ["\uC694\uC8FC\uC758", `\uC628\uB3C4\uCC28 ${STANDARD.thermalNormalMaxC} \u2103 \uCD08\uACFC, ${STANDARD.thermalBadMinC} \u2103 \uBBF8\uB9CC`],
      ["\uC774\uC0C1", `\uC628\uB3C4\uCC28 ${STANDARD.thermalBadMinC} \u2103 \uC774\uC0C1. \uBCC4\uC9C0\uC5D0\uC11C ${STANDARD.thermalBadMinC} \u2103\uB294 \uC694\uC8FC\uC758\uC640 \uC774\uC0C1\uC5D0 \uBAA8\uB450 \uAC78\uB824 \uC548\uC804\uD55C \uCABD\uC73C\uB85C \uBD04`],
      ["\uD310\uC815 \uBABB \uD568", "\uC628\uB3C4\uB97C \uBC94\uC704\uB85C\uB9CC \uC801\uC740 \uACBD\uC6B0"]
    ],
    history: [...HISTORY("7")]
  },
  quality: {
    added: [
      ["\uCE21\uC815\uC790\uC640 \uC11C\uBA85", "\uC804\uAE30\uC548\uC804\uAD00\uB9AC\uC790\uC640 \uC810\uAC80\uC790\uAC00 \uAC19\uC73C\uBA74 \uC11C\uBA85\uC740 \uC0DD\uB7B5\uD560 \uC218 \uC788\uC2B5\uB2C8\uB2E4.", J("8", "\uC81C6\uC870")],
      ["\uB124 \uACF3\uAE4C\uC9C0 \uAE30\uB85D", "\uCD5C\uCD08 \uC591\uC2DD\uC740 \uD55C \uACF3\uB9CC \uC801\uC5C8\uC2B5\uB2C8\uB2E4.", J("8", "\uCE21\uC815\uB780")],
      ["\uC7AC\uCE21\uC815 \uC608\uC815\uC77C\uACFC \uACB0\uACFC", "\uCE21\uC815\uC5D0 \uC2E4\uD328\uD55C \uAE30\uB85D\uC774 \uADF8\uB300\uB85C \uB05D\uB098\uC9C0 \uC54A\uAC8C \uD569\uB2C8\uB2E4.", "\uAC1C\uC120 \uAD8C\uACE0"]
    ],
    changed: [
      ["NaN\uC740 \uC694\uC8FC\uC758\uAC00 \uC544\uB2C8\uB77C \uC7AC\uCE21\uC815", "NaN\uC740 \uACC4\uC0B0\uD558\uC9C0 \uBABB\uD588\uB2E4\uB294 \uB73B\uC774\uB77C \uAE30\uC900\uACFC \uBE44\uAD50\uD560 \uC218 \uC5C6\uC2B5\uB2C8\uB2E4.", J("8", "\uD310\uC815\uAE30\uC900, \uC81C6\uC870")],
      ['THD\uC5D0 "\uD544\uC694\uC2DC" \uD45C\uC2DC', "\uC7AC\uC9C0 \uC54A\uC740 \uBE48\uCE78\uC774 \uB204\uB77D\uC73C\uB85C \uBCF4\uC774\uC9C0 \uC54A\uAC8C \uD569\uB2C8\uB2E4.", J("8", "\uBE44\uACE0")],
      ["\uACE0\uC870\uD30C(IEEE 519)\uB97C \uCC38\uACE0\uB85C \uBD84\uB9AC", "\uACE0\uC2DC\uC758 \uD310\uC815 \uD56D\uBAA9\uC740 \uBD88\uD3C9\uD615\uB960, \uC5ED\uB960, \uC804\uB825 \uC138 \uAC00\uC9C0\uC785\uB2C8\uB2E4. \uAE30\uC900\uD45C\uB294 \uADF8\uB300\uB85C \uB0A8\uACBC\uC2B5\uB2C8\uB2E4.", J("8", "\uD310\uC815\uAE30\uC900")]
    ],
    kept: "\uBA85\uCE6D \uBC0F \uC6A9\uB7C9, \uCD5C\uB300\uC804\uB825, \uC5ED\uB960, \uC804\uC555\uACFC \uC804\uB958, THD, \uBD88\uD3C9\uD615\uB960, \uACB0\uACFC, \uC885\uD569 \uC758\uACAC, IEEE 519 \uAE30\uC900\uD45C",
    rules: [
      ["\uC804\uB958 \uBD88\uD3C9\uD615\uB960", `${STANDARD.unbalanceMaxPct} % \uC774\uD558 \uC801\uD569, \uCD08\uACFC \uC694\uC8FC\uC758`],
      ["\uC5ED\uB960", `${STANDARD.powerFactorMinPct} % \uC774\uC0C1 \uC801\uD569, \uBBF8\uB9CC \uC694\uC8FC\uC758`],
      ["\uC804\uB825", "\uC124\uBE44\uC6A9\uB7C9 \uC774\uD558 \uC801\uD569, \uCD08\uACFC \uC694\uC8FC\uC758"],
      ["\uC7AC\uCE21\uC815", "\uBE48\uCE78, NaN \uB4F1 \uC22B\uC790\uAC00 \uC544\uB2CC \uAC12"]
    ],
    history: [...HISTORY("8")]
  }
};
function specView(m, rec) {
  const s = SPECS[m.id], notes = (l) => l.map(([t, w, b]) => `<li><b>${esc(t)}</b><span>${esc(w)}</span><small>${esc(b)}</small></li>`).join(""), pairs = (l) => `<dl class="spec">${l.map(([k, v]) => `<div><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`).join("")}</dl>`;
  const was = rec?.formVer, at = rec ? [["\uC810\uAC80\uC77C", rec.date], ["\uC791\uC131\uD560 \uB54C\uC758 \uC591\uC2DD", was ?? "\uB0A8\uC544 \uC788\uC9C0 \uC54A\uC74C (\uC591\uC2DD \uBC84\uC804\uC744 \uC801\uAE30 \uC804\uC758 \uAE30\uB85D)"], ["\uC9C0\uAE08 \uCD9C\uB825\uB418\uB294 \uC591\uC2DD", m.version.ver], [rec.status === "done" ? "\uD655\uC815\uD560 \uB54C\uC758 \uAE30\uC900" : "\uC801\uC6A9 \uC911\uC778 \uAE30\uC900", rec.standard || "\uB0A8\uC544 \uC788\uC9C0 \uC54A\uC74C"]] : [];
  return `<header class="hero small"><a href="#${rec ? `form-${esc(rec.id)}` : "modules-set"}">${rec ? "\uC591\uC2DD" : "\uAD00\uB9AC"}</a><h1>${esc(m.title)} \uC591\uC2DD \uC815\uBCF4</h1><p>\uC591\uC2DD ${esc(m.version.ver)} \xB7 ${esc(m.version.date)} \uC801\uC6A9</p></header>
  ${rec ? `<section><h2>\uC774 \uAE30\uB85D\uC5D0 \uC801\uC6A9\uB41C \uC591\uC2DD</h2><p>${esc(rec.customer.name)}</p>${pairs(at)}${was && was !== m.version.ver ? `<p class="find info">\uC791\uC131\uD55C \uB4A4\uC5D0 \uC591\uC2DD\uC774 \uBC14\uB00C\uC5C8\uC2B5\uB2C8\uB2E4. \uC801\uC740 \uAC12\uC740 \uADF8\uB300\uB85C\uC774\uACE0, \uCD9C\uB825\uC740 \uC591\uC2DD ${esc(m.version.ver)}\uB85C \uD569\uB2C8\uB2E4.</p>` : ""}</section>` : ""}
  <section><h2>\uC9C0\uAE08 \uC591\uC2DD</h2>${pairs([["\uBC84\uC804", m.version.ver], ["\uC801\uC6A9\uC77C", m.version.date], ["\uC810\uAC80 \uC8FC\uAE30", m.period], ["\uACE0\uC2DC \uC11C\uC2DD", m.form], ["\uD310\uC815 \uAE30\uC900", STANDARD.id]])}</section>
  <section><h2>\uD310\uC815 \uAE30\uC900</h2>${pairs(s.rules)}</section>
  <section><h2>\uB354\uD55C \uCE78 ${s.added.length}\uAC1C</h2><p class="hint">\uCD5C\uCD08 \uC885\uC774 \uC591\uC2DD\uC5D0 \uC5C6\uB358 \uCE78\uC785\uB2C8\uB2E4.</p><ul class="notes">${notes(s.added)}</ul></section>
  <section><h2>\uACE0\uCE5C \uB0B4\uC6A9 ${s.changed.length}\uAC1C</h2><ul class="notes">${notes(s.changed)}</ul></section>
  <section><h2>\uADF8\uB300\uB85C \uB454 \uCE78</h2><p>${esc(s.kept)}</p><p class="hint">\uCD5C\uCD08 \uC591\uC2DD\uC758 \uCE78\uC740 \uBE7C\uC9C0 \uC54A\uC544 \uC608\uC804 \uC885\uC774 \uAE30\uB85D\uB3C4 \uC62E\uACA8 \uC801\uC744 \uC218 \uC788\uC2B5\uB2C8\uB2E4.</p></section>
  <section><h2>\uC591\uC2DD \uBC84\uC804 \uC774\uB825</h2>${pairs(s.history.map(([v, d, t]) => [`${v} (${d})`, t]))}</section>`;
}

// src/version.ts
var VERSION = "0.16.0";
var BUILD = 20;
var RELEASED = "2026-12-30";
var CHANGES = [
  "\uC591\uC2DD \uC815\uBCF4: \uC6D4\uAC04, \uC5F4\uD654\uC0C1, \uC804\uC6D0\uD488\uC9C8 \uC591\uC2DD\uC758 \uBC84\uC804, \uD310\uC815 \uAE30\uC900, \uCD5C\uCD08 \uC591\uC2DD\uC5D0\uC11C \uB354\uD55C \uCE78\uC744 \uBCFC \uC218 \uC788\uC2B5\uB2C8\uB2E4",
  "\uAE30\uB85D\uC758 \uC591\uC2DD \uD654\uBA74\uC5D0\uC11C \uADF8 \uAE30\uB85D\uC744 \uC791\uC131\uD560 \uB54C\uC758 \uC591\uC2DD \uBC84\uC804\uACFC \uAE30\uC900\uC744 \uBCFC \uC218 \uC788\uC2B5\uB2C8\uB2E4"
];

// src/core/history.ts
function diff(before, after, label) {
  const keys = /* @__PURE__ */ new Set([...Object.keys(before), ...Object.keys(after)]);
  const out = [];
  for (const key2 of keys) {
    const from = before[key2] ?? "", to = after[key2] ?? "";
    if (from === to) continue;
    const sign = key2.startsWith("sign."), done2 = /^(fix\.|same$|r\d+\.skip$)/.test(key2), photo = key2.startsWith("photo.");
    const page = /^photo\.scan\.(\d+)$/.exec(key2);
    out.push({ key: key2, label: page ? `\uC6D0\uBCF8 \uC0AC\uC9C4 ${page[1]}` : label(key2), from: sign ? from ? "\uC11C\uBA85 \uC788\uC74C" : "" : photo ? from ? "\uC0AC\uC9C4 \uC788\uC74C" : "" : done2 ? from ? "\uC608" : "\uC544\uB2C8\uC624" : from, to: sign ? to ? "\uC0C8 \uC11C\uBA85" : "" : photo ? to ? "\uC0C8 \uC0AC\uC9C4" : "" : done2 ? to ? "\uC608" : "\uC544\uB2C8\uC624" : to });
  }
  return out;
}
function makeRevision(rec, base, mod, reason, at) {
  const rev = rec.rev + 1;
  const changes = base ? diff(base.data, rec.data, (k) => mod.label(k, rec)) : [];
  if (base && base.date !== rec.date) changes.unshift({ key: "date", label: "\uC810\uAC80\uC77C", from: base.date, to: rec.date });
  return {
    id: `${rec.id}-r${rev}`,
    inspectionId: rec.id,
    rev,
    at,
    by: rec.data["inspector"] || "\uC774\uB984 \uC5C6\uC74C",
    reason,
    changes,
    data: { ...rec.data },
    date: rec.date
  };
}

// src/core/members.ts
var ROUNDS = 2e5;
var B64 = { on: (b) => btoa(String.fromCharCode(...b)), off: (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0)) };
var MIN_PIN = 4;
async function derive(pin, salt, rounds) {
  const k = await crypto.subtle.importKey("raw", new TextEncoder().encode(pin.normalize("NFC")), "PBKDF2", false, ["deriveBits"]);
  return B64.on(new Uint8Array(await crypto.subtle.deriveBits({ name: "PBKDF2", hash: "SHA-256", salt, iterations: rounds }, k, 256)));
}
async function makePin(pin) {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  return `${ROUNDS}:${B64.on(salt)}:${await derive(pin, salt, ROUNDS)}`;
}
async function checkPin(pin, saved) {
  if (!saved) return true;
  const [r, s, v] = saved.split(":"), n = Number(r);
  if (!s || !v || !Number.isInteger(n) || n < 1 || n > 5e6) return false;
  try {
    return await derive(pin, B64.off(s), n) === v;
  } catch {
    return false;
  }
}
var active3 = (staff2) => staff2.filter((s) => !s.gone).sort((a, b) => a.name.localeCompare(b.name, "ko"));
var workers = (staff2) => active3(staff2).filter((s) => !s.desk);
var divided = (staff2) => active3(staff2).some((s) => s.admin);
var ticket = (s) => `${s.id}|${s.pin ?? ""}`;
var whoIs = (staff2, saved) => active3(staff2).find((s) => ticket(s) === saved) ?? null;
function visible(all, staff2, me2, pick2 = "") {
  if (!divided(staff2)) return { customers: all.customers, inspections: all.inspections };
  if (!me2) return { customers: [], inspections: [] };
  const id = me2.admin ? pick2 : me2.id;
  if (!id) return { customers: all.customers, inspections: all.inspections };
  const customers2 = all.customers.filter((c) => c.staff === id), ids = new Set(customers2.map((c) => c.id));
  return { customers: customers2, inspections: all.inspections.filter((r) => ids.has(r.customerId)) };
}
var quarter = (d) => `${d.slice(0, 4)}-${Math.ceil(+d.slice(5, 7) / 3)}`;
function dueOf(c, inspections2, now) {
  const mine2 = inspections2.filter((r) => r.customerId === c.id), ok = mine2.filter((r) => r.status === "done"), of = (m) => ok.filter((r) => r.module === m);
  const done2 = of("monthly").filter((r) => r.date.slice(0, 7) === now.slice(0, 7)).length, need = visitPlan(c).times ?? 1;
  return {
    c,
    done: done2,
    need,
    finished: done2 >= need,
    heat: of("thermal").some((r) => quarter(r.date) === quarter(now)),
    power: of("quality").some((r) => r.date.slice(0, 4) === now.slice(0, 4)),
    open: mine2.reduce((n, r) => n + moduleOf(r.module).defects(r).filter((d) => !d.fixed).length, 0),
    last: ok.map((r) => r.date).sort().pop() ?? ""
  };
}
var sumOf = (staff2, dues) => {
  const add = (f) => dues.reduce((n, d) => n + f(d), 0);
  return { staff: staff2, dues, finished: add((d) => +d.finished), done: add((d) => Math.min(d.done, d.need)), need: add((d) => d.need), open: add((d) => d.open), heat: add((d) => +d.heat), power: add((d) => +d.power), weight: Math.round(add((d) => visitPlan(d.c).weight ?? 0) * 10) / 10, last: dues.map((d) => d.last).sort().pop() ?? "" };
};
function summary2(all, staff2, now) {
  const team = workers(staff2), dues = all.customers.map((c) => dueOf(c, all.inspections, now));
  return { people: team.map((s) => sumOf(s, dues.filter((d) => d.c.staff === s.id))), free: sumOf(null, dues.filter((d) => !team.some((s) => s.id === d.c.staff))), total: sumOf(null, dues) };
}

// src/core/staff.ts
var PER_HEAD = 60;
var PER_PERSON = 78;
var officeOf = (s) => s.office.trim() || "\uBCF8\uC0AC\uBB34\uC18C";
var loadOf = (list) => {
  const w = list.map((c) => visitPlan(c).weight).filter((x) => x !== null);
  return { n: list.length, sum: Math.round(w.reduce((s, x) => s + x, 0) * 10) / 10, unknown: list.length - w.length };
};
function loads(customers2, staff2) {
  const mine2 = customers2.filter((c) => c.mode === "\uB300\uD589" && agentOf(c) === "\uB300\uD589\uC0AC\uC5C5\uC790"), on = staff2.filter((s) => !s.gone && !s.desk).sort((a, b) => a.name.localeCompare(b.name, "ko"));
  const none = mine2.filter((c) => !on.some((s) => s.id === c.staff)), names = [...new Set(on.map(officeOf))].sort((a, b) => a.localeCompare(b, "ko")), freeIn = names.length === 1;
  const offices = names.map((office) => {
    const team = on.filter((s) => officeOf(s) === office), people = team.map((s) => {
      const l2 = loadOf(mine2.filter((c) => c.staff === s.id));
      return { ...l2, staff: s, over: l2.sum > PER_PERSON };
    });
    const l = loadOf([...mine2.filter((c) => team.some((s) => s.id === c.staff)), ...freeIn ? none : []]), limit = team.length * PER_HEAD;
    return { ...l, office, people, limit, over: l.sum > limit };
  });
  return { offices, free: loadOf(none), freeIn, total: loadOf(mine2) };
}

// src/core/idb.ts
var TABLES = ["customers", "inspections", "revisions", "photos", "staff"];
var NAME = "esi";
var MARK = "esi.idb";
var ask = (r) => new Promise((ok, no) => {
  r.onsuccess = () => ok(r.result);
  r.onerror = () => no(r.error);
});
var done = (t) => new Promise((ok, no) => {
  t.oncomplete = () => ok();
  t.onabort = t.onerror = () => no(t.error ?? new Error("\uC800\uC7A5\uD558\uC9C0 \uBABB\uD588\uC2B5\uB2C8\uB2E4"));
});
var IdbStore = class _IdbStore {
  constructor(db) {
    this.db = db;
    this.tabs?.addEventListener("message", (e) => {
      if (e.data === "wipe") this.onWipe?.();
      else void this.tell(e.data);
    });
    db.onversionchange = () => db.close();
  }
  db;
  kind = "device";
  onPut;
  onWipe;
  subs = [];
  tabs = typeof BroadcastChannel === "undefined" ? null : new BroadcastChannel("esi");
  /** 이미 이 저장소를 쓴 기기에서 열지 못하면, 빈 목록을 보여 주지 않고 오류로 알린다. */
  static async open() {
    let used2 = false;
    try {
      used2 = localStorage.getItem(MARK) === "1";
    } catch {
    }
    try {
      const r = indexedDB.open(NAME, 1);
      r.onupgradeneeded = () => {
        for (const t of TABLES) if (!r.result.objectStoreNames.contains(t)) r.result.createObjectStore(t, { keyPath: "id" });
      };
      const s = new _IdbStore(await ask(r));
      await s.move();
      localStorage.setItem(MARK, "1");
      return s;
    } catch (e) {
      if (used2) throw e;
      console.warn(e);
      return null;
    }
  }
  /** 예전 localStorage 기록을 한 번에 옮긴다. 모두 저장된 뒤에만 옛 것을 지운다. */
  async move() {
    const old = TABLES.map((t) => [t, localStorage.getItem("esi." + t)]).filter((x) => !!x[1]);
    if (!old.length) return;
    const rows = old.map(([t, s]) => [t, Object.values(JSON.parse(s))]), tx = this.db.transaction(TABLES, "readwrite"), end = done(tx);
    for (const [t, l] of rows) for (const x of l) {
      const o = tx.objectStore(t), q = o.getKey(x.id);
      q.onsuccess = () => {
        if (q.result === void 0) o.put(x);
      };
    }
    await end;
    for (const [t] of old) localStorage.removeItem("esi." + t);
  }
  all(t) {
    return ask(this.db.transaction(t).objectStore(t).getAll());
  }
  async tell(t) {
    const subs = this.subs.filter((s) => s[0] === t);
    if (!subs.length) return;
    try {
      const rows = await this.all(t);
      for (const [, cb] of subs) cb(structuredClone(rows));
    } catch (e) {
      for (const [, , err] of subs) err(String(e?.message ?? e));
    }
  }
  watch(t, cb, err) {
    this.subs.push([t, cb, err]);
    void this.all(t).then(cb, (e) => err(String(e?.message ?? e)));
  }
  async get(t, id) {
    return await ask(this.db.transaction(t).objectStore(t).get(id)) ?? null;
  }
  async wipe() {
    const tx = this.db.transaction(TABLES, "readwrite", { durability: "strict" }), end = done(tx);
    for (const t of TABLES) tx.objectStore(t).clear();
    await end;
    this.tabs?.postMessage("wipe");
  }
  async put(t, row4, quiet = false) {
    const tx = this.db.transaction(t, "readwrite", { durability: "strict" }), end = done(tx);
    tx.objectStore(t).put(JSON.parse(JSON.stringify(row4)));
    await end;
    this.tabs?.postMessage(t);
    if (t !== "photos") await this.tell(t);
    if (!quiet) this.onPut?.();
  }
};

// src/core/store.ts
var CloudStore = class {
  constructor(db) {
    this.db = db;
  }
  db;
  kind = "cloud";
  q = /* @__PURE__ */ new Map();
  watch(t, cb, err) {
    this.db.collection(t).onSnapshot(
      (s) => cb(s.docs.map((d) => ({ ...d.data(), id: d.id }))),
      (e) => err(String(e?.message ?? e))
    );
  }
  async get(t, id) {
    const s = await this.db.doc(`${t}/${id}`).get();
    return s.exists ? { ...s.data(), id } : null;
  }
  /** 같은 문서의 쓰기는 차례로 보낸다. */
  put(t, row4) {
    const path = `${t}/${row4.id}`, body = JSON.parse(JSON.stringify(row4));
    const p = (this.q.get(path) ?? Promise.resolve()).catch(() => {
    }).then(() => this.db.doc(path).set(body)).then(() => {
    });
    this.q.set(path, p);
    return p;
  }
};
var DeviceStore = class {
  kind = "device";
  onPut;
  subs = [];
  read(t) {
    try {
      return JSON.parse(localStorage.getItem("esi." + t) ?? "{}");
    } catch {
      return {};
    }
  }
  watch(t, cb) {
    this.subs.push([t, cb]);
    cb(Object.values(this.read(t)));
  }
  async get(t, id) {
    return this.read(t)[id] ?? null;
  }
  async put(t, row4, quiet = false) {
    const all = this.read(t);
    all[row4.id] = row4;
    localStorage.setItem("esi." + t, JSON.stringify(all));
    for (const [n, cb] of this.subs) if (n === t) cb(Object.values(all));
    if (!quiet) this.onPut?.();
  }
};
var native = () => globalThis.esiNative;
async function openStore() {
  const n = native();
  if (n) return n.store();
  const claude = globalThis.claude;
  const db = claude?.use ? await claude.use("db") : null;
  return db ? new CloudStore(db) : await IdbStore.open() ?? new DeviceStore();
}

// src/core/backup.ts
var KIND = "esi-backup";
var pack = (d) => ({ kind: KIND, version: 4, photos: [], staff: [], at: (/* @__PURE__ */ new Date()).toISOString(), ...d });
var ID = /^[A-Za-z0-9_-]{1,80}$/;
function readBackup(text) {
  let j;
  try {
    j = JSON.parse(text);
  } catch {
    throw new Error("\uBC31\uC5C5 \uD30C\uC77C\uC774 \uC544\uB2D9\uB2C8\uB2E4.");
  }
  if (j?.kind !== KIND || ![1, 2, 3, 4].includes(j.version)) throw new Error("\uC774 \uD504\uB85C\uADF8\uB7A8\uC758 \uBC31\uC5C5 \uD30C\uC77C\uC774 \uC544\uB2D9\uB2C8\uB2E4.");
  const list = (k, ok) => {
    if (!Array.isArray(j[k]) || !j[k].every((x) => x && typeof x.id === "string" && ID.test(x.id) && ok(x))) throw new Error("\uBC31\uC5C5 \uD30C\uC77C\uC774 \uC190\uC0C1\uB418\uC5C8\uC2B5\uB2C8\uB2E4.");
    return j[k];
  };
  const cust = (c) => c && typeof c.name === "string" && Array.isArray(c.banks);
  const flat = (d) => d && typeof d === "object" && Object.values(d).every((v) => typeof v === "string");
  if (j.version === 1) j.photos = [];
  if (j.version < 3) j.staff = [];
  return {
    photos: list("photos", (p) => typeof p.data === "string" && IMAGE.test(p.data)),
    staff: list("staff", (s) => typeof s.name === "string" && typeof s.office === "string" && typeof s.updatedAt === "string"),
    customers: list("customers", cust),
    inspections: list("inspections", (r) => cust(r.customer) && flat(r.data) && typeof r.date === "string" && Number.isInteger(r.rev) && ["draft", "done"].includes(r.status)),
    revisions: list("revisions", (r) => typeof r.inspectionId === "string" && Array.isArray(r.changes) && Number.isInteger(r.rev))
  };
}
var photoIds = (rows) => [...new Set(rows.flatMap((r) => Object.keys(r.data).filter((k) => k.startsWith("photo.")).map((k) => r.data[k]).filter(Boolean)))];
function merge(mine2, theirs) {
  const by = (l) => new Map(l.map((x) => [x.id, x]));
  const c = by(mine2.customers), i = by(mine2.inspections), r = by(mine2.revisions), s = by(mine2.staff ?? []);
  const clash = new Set(theirs.revisions.filter((x) => {
    const m = r.get(x.id);
    return m && m.at !== x.at;
  }).map((x) => x.inspectionId));
  return {
    staff: (theirs.staff ?? []).filter((x) => {
      const m = s.get(x.id);
      return !m || x.updatedAt > m.updatedAt;
    }),
    customers: theirs.customers.filter((x) => {
      const m = c.get(x.id);
      return !m || x.updatedAt > m.updatedAt;
    }),
    inspections: theirs.inspections.filter((x) => {
      const m = i.get(x.id);
      return !clash.has(x.id) && (!m || x.rev > m.rev || x.rev === m.rev && x.status === "draft" && m.status === "draft" && x.updatedAt > m.updatedAt);
    }),
    revisions: theirs.revisions.filter((x) => !r.has(x.id) && !clash.has(x.inspectionId)),
    conflicts: [...clash].map((id) => {
      const x = i.get(id);
      return x ? `${x.customer.name} ${x.date}` : id;
    })
  };
}

// src/core/lock.ts
var KIND2 = "esi-locked";
var ROUNDS2 = 6e5;
var MIN_PASSWORD = 8;
var enc = (b) => {
  let s = "";
  for (let i = 0; i < b.length; i += 32768) s += String.fromCharCode(...b.subarray(i, i + 32768));
  return btoa(s);
};
var dec = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
async function key(password, salt, rounds) {
  const raw = await crypto.subtle.importKey("raw", new TextEncoder().encode(password.normalize("NFC")), "PBKDF2", false, ["deriveKey"]);
  return crypto.subtle.deriveKey({ name: "PBKDF2", hash: "SHA-256", salt, iterations: rounds }, raw, { name: "AES-GCM", length: 256 }, false, ["encrypt", "decrypt"]);
}
async function lock(text, password) {
  if (password.length < MIN_PASSWORD) throw new Error(`\uBE44\uBC00\uBC88\uD638\uB294 ${MIN_PASSWORD}\uC790 \uC774\uC0C1\uC774\uC5B4\uC57C \uD569\uB2C8\uB2E4.`);
  const salt = crypto.getRandomValues(new Uint8Array(16)), iv = crypto.getRandomValues(new Uint8Array(12));
  const data = new Uint8Array(await crypto.subtle.encrypt({ name: "AES-GCM", iv }, await key(password, salt, ROUNDS2), new TextEncoder().encode(text)));
  return JSON.stringify({ kind: KIND2, version: 1, rounds: ROUNDS2, salt: enc(salt), iv: enc(iv), data: enc(data) });
}
function isLocked(text) {
  try {
    return JSON.parse(text)?.kind === KIND2;
  } catch {
    return false;
  }
}
async function unlock(text, password) {
  const broken = new Error("\uC7A0\uAE34 \uBC31\uC5C5 \uD30C\uC77C\uC774 \uC190\uC0C1\uB418\uC5C8\uC2B5\uB2C8\uB2E4.");
  let salt, iv, data, j;
  try {
    j = JSON.parse(text);
    salt = dec(j.salt);
    iv = dec(j.iv);
    data = dec(j.data);
  } catch {
    throw broken;
  }
  if (j.kind !== KIND2) throw broken;
  if (j.version !== 1) throw new Error("\uC0C8 \uBC84\uC804 \uC571\uC73C\uB85C \uB9CC\uB4E0 \uBC31\uC5C5\uC785\uB2C8\uB2E4. \uC571\uC744 \uC0C8 \uBC84\uC804\uC73C\uB85C \uBC14\uAFD4 \uC8FC\uC138\uC694.");
  if (!Number.isInteger(j.rounds) || j.rounds < 1e5 || j.rounds > 5e6 || iv.length !== 12 || salt.length < 16) throw broken;
  try {
    return new TextDecoder().decode(await crypto.subtle.decrypt({ name: "AES-GCM", iv }, await key(password, salt, j.rounds), data));
  } catch {
    throw new Error("\uBE44\uBC00\uBC88\uD638\uAC00 \uB9DE\uC9C0 \uC54A\uAC70\uB098 \uD30C\uC77C\uC774 \uC190\uC0C1\uB418\uC5C8\uC2B5\uB2C8\uB2E4.");
  }
}

// src/core/drive.ts
var API = "https://www.googleapis.com/drive/v3";
var UP = "https://www.googleapis.com/upload/drive/v3";
var FOLDER = "application/vnd.google-apps.folder";
var FORMAT = 1;
var SMALL = 4e6;
var LoginNeeded = class extends Error {
  constructor() {
    super("\uAD6C\uAE00 \uB85C\uADF8\uC778\uC774 \uD544\uC694\uD569\uB2C8\uB2E4");
  }
};
var KEYS = ["customers", "staff", "revisions", "inspections"];
function stamp(t, r) {
  return t === "photos" ? "1" : t === "revisions" ? r.at : t === "inspections" ? `${r.rev}/${r.status}/${r.updatedAt}` : r.updatedAt;
}
var Drive = class {
  constructor(token2, expired, http = (...a) => fetch(...a), wait = (ms) => new Promise((r) => setTimeout(r, ms))) {
    this.token = token2;
    this.expired = expired;
    this.http = http;
    this.wait = wait;
  }
  token;
  expired;
  http;
  wait;
  root = "";
  async call(url, init = {}) {
    for (let n = 0; ; n++) {
      const t = this.token();
      if (!t) throw new LoginNeeded();
      const r = await this.http(url, { ...init, headers: { ...init.headers, Authorization: `Bearer ${t}` } });
      if (r.ok) return r;
      if (r.status === 401) {
        this.expired();
        throw new LoginNeeded();
      }
      const why = await r.text().catch(() => "");
      if (n < 4 && (r.status === 429 || r.status >= 500 || r.status === 403 && /rateLimit/i.test(why))) {
        await this.wait(500 * 2 ** n + Math.random() * 300);
        continue;
      }
      if (/storageQuota/i.test(why)) throw new Error("\uAD6C\uAE00 \uB4DC\uB77C\uC774\uBE0C \uC800\uC7A5 \uACF5\uAC04\uC774 \uAC00\uB4DD \uCC3C\uC2B5\uB2C8\uB2E4");
      if (/insufficient.*(scope|permission)/i.test(why)) {
        this.expired();
        throw new Error("\uB4DC\uB77C\uC774\uBE0C \uAD8C\uD55C\uC744 \uD5C8\uC6A9\uD558\uC9C0 \uC54A\uC558\uC2B5\uB2C8\uB2E4. \uB2E4\uC2DC \uC5F0\uACB0\uD558\uBA74\uC11C \uAD8C\uD55C\uC744 \uCCB4\uD06C\uD574 \uC8FC\uC138\uC694");
      }
      throw new Error(`\uAD6C\uAE00 \uB4DC\uB77C\uC774\uBE0C \uC624\uB958 ${r.status}`);
    }
  }
  /** 계정을 바꿀 때 앞 계정의 폴더를 잊는다. */
  reset() {
    this.root = "";
  }
  async who() {
    return (await (await this.call(`${API}/about?fields=user(emailAddress)`)).json()).user.emailAddress;
  }
  async find(q) {
    const out = [];
    for (let page = ""; ; ) {
      const j = await (await this.call(`${API}/files?${new URLSearchParams({ q: `${q} and trashed = false`, spaces: "drive", pageSize: "1000", fields: "nextPageToken,incompleteSearch,files(id,name,createdTime,appProperties)", ...page ? { pageToken: page } : {} })}`)).json();
      if (j.incompleteSearch) throw new Error("\uB4DC\uB77C\uC774\uBE0C \uBAA9\uB85D\uC744 \uB2E4 \uC77D\uC9C0 \uBABB\uD588\uC2B5\uB2C8\uB2E4");
      out.push(...j.files);
      page = j.nextPageToken ?? "";
      if (!page) return out;
    }
  }
  has(kind) {
    return `appProperties has { key='esi' and value='${kind}' }`;
  }
  async folder() {
    if (this.root) return this.root;
    const old = (await this.find(`${this.has("folder")} and mimeType = '${FOLDER}'`)).sort((a, b) => a.createdTime.localeCompare(b.createdTime))[0];
    return this.root = old?.id ?? (await (await this.call(`${API}/files?fields=id`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ name: "\uC804\uAE30\uC810\uAC80", mimeType: FOLDER, appProperties: { esi: "folder" } }) })).json()).id;
  }
  async send(name2, props, body, id) {
    const meta = JSON.stringify({ name: name2, appProperties: props, ...id ? {} : { mimeType: "application/json", parents: [await this.folder()] } }), url = `${UP}/files${id ? "/" + id : ""}`, method = id ? "PATCH" : "POST", data = new Blob([body], { type: "application/json" });
    if (data.size < SMALL) {
      const b = "esi" + Math.random().toString(36).slice(2) + Date.now();
      await this.call(`${url}?uploadType=multipart&fields=id`, { method, headers: { "Content-Type": `multipart/related; boundary=${b}` }, body: new Blob([`--${b}\r
Content-Type: application/json; charset=UTF-8\r
\r
${meta}\r
--${b}\r
Content-Type: application/json\r
\r
`, data, `\r
--${b}--`]) });
    } else {
      const to = (await this.call(`${url}?uploadType=resumable&fields=id`, { method, headers: { "Content-Type": "application/json; charset=UTF-8" }, body: meta })).headers.get("Location");
      if (!to || !to.startsWith(UP)) throw new Error("\uB4DC\uB77C\uC774\uBE0C\uC5D0 \uD070 \uD30C\uC77C\uC744 \uC62C\uB9AC\uC9C0 \uBABB\uD588\uC2B5\uB2C8\uB2E4");
      await this.call(to, { method: "PUT", body: data });
    }
  }
  async read(f) {
    const j = await (await this.call(`${API}/files/${f.id}?alt=media`)).json();
    if (j?.kind !== "esi-row" || !j.row || j.row.id !== f.appProperties["k"]) throw new Error(`\uB4DC\uB77C\uC774\uBE0C\uC758 \uD30C\uC77C\uC774 \uC190\uC0C1\uB418\uC5C8\uC2B5\uB2C8\uB2E4: ${f.name}`);
    if (j.format > FORMAT) throw new Error("\uB4DC\uB77C\uC774\uBE0C\uC5D0 \uC0C8 \uBC84\uC804 \uC571\uC73C\uB85C \uB9CC\uB4E0 \uAE30\uB85D\uC774 \uC788\uC2B5\uB2C8\uB2E4. \uC571\uC744 \uC0C8 \uBC84\uC804\uC73C\uB85C \uBC14\uAFD4 \uC8FC\uC138\uC694");
    return j.row;
  }
  put(t, row4, id) {
    return this.send(`${t}_${row4.id}.json`, { esi: "row", t, k: row4.id, v: stamp(t, row4) }, JSON.stringify({ kind: "esi-row", format: FORMAT, table: t, row: row4 }), id);
  }
  /** 겹쳐 고친 기록에서 밀려난 쪽. 지우지 않고 따로 둔다. */
  keep(r) {
    return this.send(`\uACB9\uCE68\uBCF4\uAD00_${r.date}_${r.customer.name}_${r.updatedAt.slice(0, 19).replace(/:/g, "")}.json`, { esi: "kept", k: r.id }, JSON.stringify({ kind: "esi-row", format: FORMAT, table: "inspections", row: r }));
  }
  /** 양쪽을 맞춘다. base는 지난번에 맞춘 뒤의 표로, 양쪽에서 따로 고친 작성 중 기록을 가려낸다. */
  async sync(mine2, io) {
    const files = /* @__PURE__ */ new Map();
    for (const f of await this.find(this.has("row"))) {
      const k = `${f.appProperties["t"]}/${f.appProperties["k"]}`, o = files.get(k);
      if (!o || order(f.appProperties["v"], o.appProperties["v"]) > 0) files.set(k, f);
    }
    const theirs = { customers: [], staff: [], revisions: [], inspections: [] }, seen2 = /* @__PURE__ */ new Set();
    const local2 = new Map(KEYS.flatMap((t) => mine2[t].map((r) => [`${t}/${r.id}`, stamp(t, r)])));
    const need = [...files].filter(([k, f]) => !k.startsWith("photos/") && local2.get(k) !== f.appProperties["v"]);
    await pool(need, async ([k, f]) => {
      const t = k.split("/")[0];
      if (KEYS.includes(t)) theirs[t].push(await this.read(f));
    });
    const safe = readBackup(JSON.stringify(pack(theirs))), get2 = merge(mine2, safe);
    const mineNew = Object.fromEntries(KEYS.map((t) => [t, mine2[t].filter((r) => files.get(`${t}/${r.id}`)?.appProperties["v"] !== stamp(t, r))]));
    const give = merge(safe, mineNew), clash = new Set(safe.revisions.filter((x) => mine2.revisions.some((m) => m.id === x.id && m.at !== x.at)).map((x) => x.inspectionId));
    const hold = (id) => id === io.skip || clash.has(id), base = { ...io.base }, conflicts = get2.conflicts;
    let kept = 0, down = 0, up = 0;
    const both = (id, a, b) => a && b && base[id] !== stamp("inspections", a) && base[id] !== stamp("inspections", b) && JSON.stringify([a.data, a.date]) !== JSON.stringify([b.data, b.date]);
    const down1 = get2.inspections.filter((r) => !hold(r.id)), down2 = get2.revisions.filter((r) => !hold(r.inspectionId));
    await pool(photoIds([...mine2.inspections, ...mine2.revisions, ...down1, ...down2]), async (id) => {
      const f = files.get("photos/" + id), have = await io.photo(id);
      if (!have && f) {
        const [p] = readBackup(JSON.stringify(pack({ ...EMPTY, photos: [await this.read(f)] }))).photos;
        await io.save("photos", p);
      } else if (have && !f) await this.put("photos", { id, data: have.data });
    });
    for (const r of down2) await io.save("revisions", r);
    for (const s of get2.staff) if (await io.save("staff", s)) down++;
    for (const c of get2.customers) if (await io.save("customers", c)) down++;
    for (const r of down1) {
      const m = mine2.inspections.find((x) => x.id === r.id);
      if (both(r.id, m, r)) {
        await this.keep(m);
        kept++;
      }
      if (await io.save("inspections", r)) {
        down++;
        base[r.id] = stamp("inspections", r);
      }
    }
    await pool(give.revisions.filter((r) => !hold(r.inspectionId)), (r) => this.put("revisions", r));
    await pool([...give.staff.map((r) => ["staff", r]), ...give.customers.map((r) => ["customers", r])], async ([t, r]) => {
      await this.put(t, r, files.get(`${t}/${r.id}`)?.id);
      up++;
    });
    await pool(give.inspections.filter((r) => !hold(r.id)), async (r) => {
      const o = safe.inspections.find((x) => x.id === r.id);
      if (both(r.id, r, o)) {
        await this.keep(o);
        kept++;
      }
      await this.put("inspections", r, files.get("inspections/" + r.id)?.id);
      up++;
      base[r.id] = stamp("inspections", r);
    });
    for (const r of mine2.inspections) if (files.get("inspections/" + r.id)?.appProperties["v"] === stamp("inspections", r)) base[r.id] = stamp("inspections", r);
    return { down, up, kept, conflicts, base };
  }
  /** 달마다 하나씩, 그날의 모든 기록과 사진을 한 파일로 남긴다. 이미 있으면 만들지 않는다. 옛 백업은 지우지 않는다. */
  async monthly(day, make) {
    const m = day.slice(0, 7);
    if ((await this.find(`${this.has("backup")} and appProperties has { key='m' and value='${m}' }`)).length) return false;
    await this.send(`\uC804\uAE30\uC810\uAC80_\uC6D4\uBC31\uC5C5_${day}.json`, { esi: "backup", m }, await make());
    return true;
  }
};
var EMPTY = { customers: [], staff: [], revisions: [], inspections: [] };
function order(a, b) {
  const [x, y] = [a, b].map((s) => s.split("/"));
  return x.length === 3 && y.length === 3 ? +x[0] - +y[0] || x[1].localeCompare(y[1]) * -1 || x[2].localeCompare(y[2]) : a.localeCompare(b);
}
async function pool(list, work) {
  const q = [...list];
  let bad;
  await Promise.all(Array.from({ length: 4 }, async () => {
    while (q.length && !bad) try {
      await work(q.shift());
    } catch (e) {
      bad ??= e;
    }
  }));
  if (bad) throw bad;
}

// src/core/google.ts
var SCOPE = "https://www.googleapis.com/auth/drive.file";
var MAIL = "https://www.googleapis.com/auth/gmail.send";
var pass = null;
var script = null;
var configured = () => DRIVE_CLIENT_ID !== "";
var token = () => pass && pass.until > Date.now() ? pass.token : null;
var canMail = () => !!token() && !!pass?.mail;
var forget = () => {
  pass = null;
};
function ready() {
  return script ??= new Promise((ok, no) => {
    const s = document.createElement("script");
    s.src = "https://accounts.google.com/gsi/client";
    s.onload = () => ok();
    s.onerror = () => {
      script = null;
      s.remove();
      no(new Error("\uAD6C\uAE00\uC5D0 \uC5F0\uACB0\uD558\uC9C0 \uBABB\uD588\uC2B5\uB2C8\uB2E4. \uC778\uD130\uB137 \uC5F0\uACB0\uC744 \uD655\uC778\uD558\uC138\uC694"));
    };
    document.head.append(s);
  });
}
async function login(hint, mail = false) {
  await ready();
  const g2 = globalThis.google.accounts.oauth2;
  await new Promise((ok, no) => {
    g2.initTokenClient({
      client_id: DRIVE_CLIENT_ID,
      scope: mail ? `${SCOPE} ${MAIL}` : SCOPE,
      ...hint ? { login_hint: hint } : {},
      callback: (r) => {
        if (r.error) return no(new Error(r.error === "access_denied" ? "\uAD6C\uAE00 \uB85C\uADF8\uC778\uC5D0\uC11C \uD5C8\uC6A9\uD558\uC9C0 \uC54A\uC558\uC2B5\uB2C8\uB2E4" : `\uAD6C\uAE00 \uB85C\uADF8\uC778 \uC624\uB958: ${r.error}`));
        if (!g2.hasGrantedAllScopes(r, SCOPE)) return no(new Error("\uB4DC\uB77C\uC774\uBE0C \uAD8C\uD55C\uC774 \uCCB4\uD06C\uB418\uC9C0 \uC54A\uC558\uC2B5\uB2C8\uB2E4. \uB2E4\uC2DC \uC5F0\uACB0\uD558\uBA74\uC11C \uCCB4\uD06C\uD574 \uC8FC\uC138\uC694"));
        pass = { token: r.access_token, until: Date.now() + (Number(r.expires_in) - 60) * 1e3, mail: g2.hasGrantedAllScopes(r, MAIL) };
        if (mail && !pass.mail) return no(new Error("\uBA54\uC77C \uBCF4\uB0B4\uAE30 \uAD8C\uD55C\uC774 \uCCB4\uD06C\uB418\uC9C0 \uC54A\uC558\uC2B5\uB2C8\uB2E4. \uB2E4\uC2DC \uB204\uB974\uACE0 \uCCB4\uD06C\uD574 \uC8FC\uC138\uC694"));
        ok();
      },
      error_callback: (e) => no(new Error(e.type === "popup_failed_to_open" ? "\uB85C\uADF8\uC778 \uCC3D\uC774 \uB9C9\uD614\uC2B5\uB2C8\uB2E4. \uBE0C\uB77C\uC6B0\uC800\uC5D0\uC11C \uC774 \uC0AC\uC774\uD2B8\uC758 \uD31D\uC5C5\uC744 \uD5C8\uC6A9\uD574 \uC8FC\uC138\uC694" : "\uAD6C\uAE00 \uB85C\uADF8\uC778\uC744 \uB9C8\uCE58\uC9C0 \uC54A\uC558\uC2B5\uB2C8\uB2E4"))
    }).requestAccessToken({ prompt: hint ? "" : "select_account" });
  });
}

// src/core/mail.ts
var ONE = /^[^\s@<>"',;:()?&]+@[^\s@<>"',;:()?&]+\.[^\s@<>"',;:()?&.]{2,}$/;
function emails(text) {
  const all = [...new Set((text ?? "").split(/[\s,;]+/).filter(Boolean))];
  return { ok: all.filter((x) => ONE.test(x)), bad: all.filter((x) => !ONE.test(x)) };
}
function draft(rec, title, open, to, staff2, writer2) {
  const by = writer2 ?? staff2, mail = emails(by?.email).ok[0];
  const d = rec.date.split("-").map(Number);
  return {
    to: emails(to.email).ok.join(", "),
    cc: emails((staff2 ?? writer2)?.email).ok.join(", "),
    subject: `[${title}] ${rec.customer.name} ${rec.date}${rec.rev > 1 ? ` (\uAC1C\uC815 ${rec.rev})` : ""}`,
    body: `${to.contact?.trim() ? `${to.contact.trim()}\uB2D8` : "\uB2F4\uB2F9\uC790\uB2D8"}, \uC548\uB155\uD558\uC138\uC694.
${COMPANY.name}\uC785\uB2C8\uB2E4.

${d[0]}\uB144 ${d[1]}\uC6D4 ${d[2]}\uC77C ${title} \uAE30\uB85D\uD45C\uB97C PDF\uB85C \uBCF4\uB0B4\uB4DC\uB9BD\uB2C8\uB2E4.${open ? `
\uC870\uCE58\uAC00 \uD544\uC694\uD55C \uD56D\uBAA9\uC774 ${open}\uAC74 \uC788\uC73C\uB2C8 \uD655\uC778 \uBD80\uD0C1\uB4DC\uB9BD\uB2C8\uB2E4.` : ""}
${by ? `
\uB2F4\uB2F9: ${by.name}` : ""}
\uBB38\uC758: ${by?.tel?.trim() || COMPANY.tel}${mail ? `
\uC774\uBA54\uC77C: ${mail}` : ""}`
  };
}
function mailto(m) {
  const e = encodeURIComponent, list = (s) => emails(s).ok.map((x) => e(x).replace(/%40/g, "@")).join(",");
  const make = (body) => `mailto:${list(m.to)}?${[list(m.cc) && `cc=${list(m.cc)}`, `subject=${e(m.subject)}`, body && `body=${e(body.replace(/\r?\n/g, "\r\n"))}`].filter(Boolean).join("&")}`;
  const full = make(m.body);
  return full.length <= 2e3 ? { url: full, cut: false } : { url: make(""), cut: true };
}

// src/core/gmail.ts
var URL_SEND = "https://gmail.googleapis.com/upload/gmail/v1/users/me/messages/send?uploadType=media";
var MAX_PDF = 17e6;
var b64 = (b) => {
  let s = "";
  for (let i = 0; i < b.length; i += 32768) s += String.fromCharCode(...b.subarray(i, i + 32768));
  return btoa(s);
};
var lines = (s) => s.replace(/.{76}/g, "$&\r\n").replace(/\r\n$/, "");
var utf = (s) => new TextEncoder().encode(s);
function word(text) {
  const out = [];
  let part = "";
  for (const ch of text.replace(/[\r\n\0]+/g, " ")) {
    if (utf(part + ch).length > 42) {
      out.push(part);
      part = "";
    }
    part += ch;
  }
  return [...out, part].map((p) => `=?UTF-8?B?${b64(utf(p))}?=`).join("\r\n ");
}
function mime(m, reply, name2, pdf, mark2 = "esi" + crypto.randomUUID().replace(/-/g, "")) {
  const to = emails(m.to).ok, cc = emails(m.cc).ok.filter((x) => !to.includes(x)), back = emails(reply).ok[0];
  if (!to.length) throw new Error("\uBC1B\uB294 \uC0AC\uB78C \uC774\uBA54\uC77C\uC744 \uC801\uC73C\uC138\uC694");
  const file = encodeURIComponent(name2.replace(/[\r\n"]/g, "")).replace(/['()*]/g, (c) => "%" + c.charCodeAt(0).toString(16).toUpperCase());
  return [
    `To: ${to.join(",\r\n ")}`,
    ...cc.length ? [`Cc: ${cc.join(",\r\n ")}`] : [],
    ...back ? [`Reply-To: ${back}`] : [],
    `Subject: ${word(m.subject)}`,
    "MIME-Version: 1.0",
    `Content-Type: multipart/mixed; boundary="${mark2}"`,
    "",
    `--${mark2}`,
    "Content-Type: text/plain; charset=UTF-8",
    "Content-Transfer-Encoding: base64",
    "",
    lines(b64(utf(m.body.replace(/\r?\n/g, "\r\n")))),
    `--${mark2}`,
    `Content-Type: application/pdf; name="${word(name2)}"`,
    "Content-Transfer-Encoding: base64",
    `Content-Disposition: attachment; filename*=UTF-8''${file}`,
    "",
    lines(b64(pdf)),
    `--${mark2}--`,
    ""
  ].join("\r\n");
}
async function sendMail(token2, raw, http = (...a) => fetch(...a)) {
  let r;
  try {
    r = await http(URL_SEND, { method: "POST", headers: { Authorization: `Bearer ${token2}`, "Content-Type": "message/rfc822" }, body: raw });
  } catch {
    throw new Error("\uB2F5\uC744 \uBC1B\uC9C0 \uBABB\uD588\uC2B5\uB2C8\uB2E4. \uC774\uBBF8 \uBCF4\uB0B4\uC84C\uC744 \uC218 \uC788\uC73C\uB2C8 Gmail\uC758 \uBCF4\uB0B8\uD3B8\uC9C0\uD568\uC744 \uBA3C\uC800 \uD655\uC778\uD558\uC138\uC694");
  }
  if (r.ok) return;
  const why = await r.text().catch(() => "");
  if (r.status === 401) throw new Error("\uAD6C\uAE00 \uB85C\uADF8\uC778\uC774 \uD480\uB838\uC2B5\uB2C8\uB2E4. \uB2E4\uC2DC \uB20C\uB7EC \uB85C\uADF8\uC778\uD558\uC138\uC694");
  if (/accessNotConfigured|SERVICE_DISABLED|has not been used/i.test(why)) throw new Error("\uAD6C\uAE00 \uC124\uC815\uC5D0\uC11C Gmail \uAE30\uB2A5\uC774 \uC544\uC9C1 \uCF1C\uC9C0\uC9C0 \uC54A\uC558\uC2B5\uB2C8\uB2E4");
  if (/insufficient/i.test(why)) throw new Error("\uBA54\uC77C \uBCF4\uB0B4\uAE30 \uAD8C\uD55C\uC774 \uC5C6\uC2B5\uB2C8\uB2E4. \uB2E4\uC2DC \uB20C\uB7EC \uAD8C\uD55C\uC744 \uCCB4\uD06C\uD574 \uC8FC\uC138\uC694");
  if (r.status === 429 || /limit|quota/i.test(why)) throw new Error("\uAD6C\uAE00\uC758 \uBCF4\uB0B4\uAE30 \uD55C\uB3C4\uC5D0 \uAC78\uB838\uC2B5\uB2C8\uB2E4. \uC7A0\uC2DC \uB4A4\uC5D0 \uB2E4\uC2DC \uD558\uC138\uC694");
  throw new Error(r.status >= 500 ? "\uAD6C\uAE00 \uC11C\uBC84 \uC624\uB958\uC785\uB2C8\uB2E4. \uC774\uBBF8 \uBCF4\uB0B4\uC84C\uC744 \uC218 \uC788\uC73C\uB2C8 \uBCF4\uB0B8\uD3B8\uC9C0\uD568\uC744 \uBA3C\uC800 \uD655\uC778\uD558\uC138\uC694" : `Gmail \uC624\uB958 ${r.status}`);
}

// src/core/pdf.ts
async function svgToPdf(svg) {
  const W3 = 1654, H2 = 2339;
  const url = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(svg);
  const img = new Image();
  img.width = W3;
  img.height = H2;
  await new Promise((ok, no) => {
    img.onload = () => ok();
    img.onerror = () => no(new Error("\uC591\uC2DD \uADF8\uB9BC\uC744 \uB9CC\uB4E4\uC9C0 \uBABB\uD588\uC2B5\uB2C8\uB2E4"));
    img.src = url;
  });
  const c = document.createElement("canvas");
  c.width = W3;
  c.height = H2;
  const g2 = c.getContext("2d");
  g2.fillStyle = "#fff";
  g2.fillRect(0, 0, W3, H2);
  g2.drawImage(img, 0, 0, W3, H2);
  const bin = atob(c.toDataURL("image/jpeg", 0.92).split(",")[1]);
  const jpg = Uint8Array.from(bin, (x2) => x2.charCodeAt(0));
  const enc2 = new TextEncoder(), parts = [], off2 = [];
  let len = 0;
  const add = (x2) => {
    const b = typeof x2 === "string" ? enc2.encode(x2) : x2;
    parts.push(b);
    len += b.length;
  };
  const obj = (s) => {
    off2.push(len);
    add(`${off2.length} 0 obj
${s}
endobj
`);
  };
  const draw = "q 595 0 0 842 0 0 cm /I Do Q";
  add("%PDF-1.4\n");
  obj("<</Type/Catalog/Pages 2 0 R>>");
  obj("<</Type/Pages/Kids[3 0 R]/Count 1>>");
  obj("<</Type/Page/Parent 2 0 R/MediaBox[0 0 595 842]/Resources<</XObject<</I 4 0 R>>>>/Contents 5 0 R>>");
  off2.push(len);
  add(`4 0 obj
<</Type/XObject/Subtype/Image/Width ${W3}/Height ${H2}/ColorSpace/DeviceRGB/BitsPerComponent 8/Filter/DCTDecode/Length ${jpg.length}>>
stream
`);
  add(jpg);
  add("\nendstream\nendobj\n");
  obj(`<</Length ${draw.length}>>
stream
${draw}
endstream`);
  const x = len;
  add(`xref
0 6
0000000000 65535 f 
${off2.map((o) => String(o).padStart(10, "0") + " 00000 n \n").join("")}trailer
<</Size 6/Root 1 0 R>>
startxref
${x}
%%EOF`);
  return new Blob(parts, { type: "application/pdf" });
}

// src/core/photo.ts
var SIDE = 1e3;
var LIMIT2 = 2e5;
var SCAN_SIZE = { side: 2e3, limit: 7e5 };
async function shrink(file, size = { side: SIDE, limit: LIMIT2 }) {
  const url = URL.createObjectURL(file), img = new Image();
  try {
    await new Promise((ok, no) => {
      img.onload = () => ok();
      img.onerror = () => no(new Error("\uC77D\uC744 \uC218 \uC5C6\uB294 \uADF8\uB9BC\uC785\uB2C8\uB2E4. JPG\uB098 PNG\uB85C \uBC14\uAFD4 \uC8FC\uC138\uC694."));
      img.src = url;
    });
    const c = document.createElement("canvas"), g2 = c.getContext("2d");
    for (let side = size.side, q = 0.82; ; side *= 0.85, q = Math.max(0.6, q - 0.06)) {
      const s = Math.min(1, side / Math.max(img.naturalWidth, img.naturalHeight));
      c.width = Math.max(1, Math.round(img.naturalWidth * s));
      c.height = Math.max(1, Math.round(img.naturalHeight * s));
      g2.fillStyle = "#fff";
      g2.fillRect(0, 0, c.width, c.height);
      g2.drawImage(img, 0, 0, c.width, c.height);
      const out = c.toDataURL("image/jpeg", q);
      if (out.length <= size.limit || side < 300) return out;
    }
  } finally {
    URL.revokeObjectURL(url);
  }
}

// src/core/scan.ts
var SCAN = "esi-scan";
var str = (v, n = 500) => typeof v === "string" && v.length <= n;
var realDate = (s) => /^\d{4}-\d\d-\d\d$/.test(s) && !isNaN(+new Date(s)) && new Date(s).toISOString().slice(0, 10) === s;
function readScan(text) {
  let j;
  try {
    j = JSON.parse(text.replace(/^\uFEFF/, ""));
  } catch {
    throw new Error("\uD310\uB3C5 \uD30C\uC77C\uC774 \uC544\uB2D9\uB2C8\uB2E4.");
  }
  if (j?.kind !== SCAN || j.version !== 1) throw new Error("\uC774 \uD504\uB85C\uADF8\uB7A8\uC758 \uD310\uB3C5 \uD30C\uC77C\uC774 \uC544\uB2D9\uB2C8\uB2E4.");
  const c = j.customer ?? {}, flat = (o) => o && typeof o === "object" && !Array.isArray(o) && Object.values(o).every((v) => str(v));
  if (!str(j.module, 40) || !str(j.date, 10) || j.date && !realDate(j.date) || !flat(j.data) || !Array.isArray(j.doubt ?? []) || !(j.doubt ?? []).every((x) => str(x, 80)) || typeof c !== "object" || !["name", "no", "volt", "kw", "genKw", "solarKw"].every((k) => c[k] === void 0 || str(c[k], 80)) || !(c.banks === void 0 || Array.isArray(c.banks) && c.banks.length <= 20 && c.banks.every((b) => b && str(b.name, 40) && str(b.kva, 40)))) throw new Error("\uD310\uB3C5 \uD30C\uC77C\uC774 \uC190\uC0C1\uB418\uC5C8\uC2B5\uB2C8\uB2E4.");
  return { module: j.module, date: j.date, customer: c, data: { ...j.data }, doubt: [...j.doubt ?? []] };
}
var fields = (html) => new Set([...html.matchAll(/data-(?:k|pick)="([^"]+)"/g)].map((m) => m[1].replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&amp;/g, "&")));
var picks = (html) => new Set([...html.matchAll(/data-pick="([^"]+)"/g)].map((m) => m[1].replace(/&amp;/g, "&")));
function applyScan(rec, r, mod) {
  const c = structuredClone(rec.customer);
  for (const k of ["no", "volt", "kw", "genKw", "solarKw"]) if (r.customer[k]?.trim()) c[k] = r.customer[k];
  if (r.customer.banks?.length) c.banks = structuredClone(r.customer.banks);
  const next = { ...rec, customer: c, date: r.date || rec.date, data: { ...rec.data, ...r.data } };
  const html = mod.view({ rec: next, prev: null, siblings: [] }), ok = fields(html), mark2 = picks(html), dropped = [], todo = [];
  next.data = { ...rec.data };
  for (const [k, v] of Object.entries(r.data)) {
    const t = v.trim();
    if (!t) continue;
    if (!ok.has(k) || mark2.has(k) && !["\u25CB", "\xD7", "/"].includes(t)) {
      dropped.push(k);
      continue;
    }
    next.data[k] = t;
    todo.push(k);
  }
  const doubt = todo.filter((k) => r.doubt.includes(k));
  next.scan = { todo: ["date", ...doubt, ...todo.filter((k) => !doubt.includes(k))], doubt: r.doubt.includes("date") ? ["date", ...doubt] : doubt };
  return { rec: next, dropped };
}
var scanPages = (rec) => Object.keys(rec.data).filter((k) => /^photo\.scan\.\d+$/.test(k) && rec.data[k]).sort();

// src/core/app.ts
var $ = (s, r = document) => r.querySelector(s);
var main = $("#main");
var note = $("#note");
var state = $("#state");
var store;
var customers = [];
var inspections = [];
var revisions = [];
var staff = [];
var loaded = { customers: false, inspections: false, revisions: false, staff: false };
var only = "";
var me = () => whoIs(staff, local.get("esi.me"));
var writer = () => me() ?? (!divided(staff) && active3(staff).length === 1 ? active3(staff)[0] : null);
var boss = () => !divided(staff) || !!me()?.admin;
var mine = () => visible({ customers, inspections }, staff, me(), only);
var nameOf2 = (id) => staff.find((s) => s.id === id && !s.gone)?.name ?? "";
var edit = null;
var search = "";
var timer = 0;
var editingCustomer = null;
var editingStaff = null;
var say = (t, bad = false) => {
  note.textContent = t;
  note.className = bad ? "bad show" : "show";
  clearTimeout(+note.dataset["t"]);
  note.dataset["t"] = String(setTimeout(() => note.className = "", bad ? 8e3 : 3e3));
};
var status = (t, bad = false) => {
  state.textContent = t;
  state.className = bad ? "bad" : "";
};
var local = { get: (k) => {
  try {
    return localStorage.getItem(k);
  } catch {
    return null;
  }
}, set: (k, v) => {
  try {
    v === null ? localStorage.removeItem(k) : localStorage.setItem(k, v);
  } catch {
  }
} };
var go = (h) => {
  if (location.hash === "#" + h) render();
  else location.hash = h;
};
var sameLine = (r) => inspections.filter((x) => x.customerId === r.customerId && x.module === r.module && x.id !== r.id);
function context(rec) {
  const siblings = sameLine(rec).filter((x) => x.date <= rec.date);
  const prev = siblings.filter((x) => x.status === "done").sort((a, b) => b.date.localeCompare(a.date))[0] ?? null;
  return { rec, prev, siblings, photo: (id) => photos.get(id) };
}
var photos = /* @__PURE__ */ new Map();
async function loadPhotos(rec) {
  const ids = photoIds([rec]).filter((id) => !photos.has(id));
  await Promise.all(ids.map(async (id) => {
    photos.set(id, (await store.get("photos", id))?.data ?? "");
  }));
  return ids.length > 0;
}
function showPhotos() {
  main.querySelectorAll("img[data-img]").forEach((i) => {
    const key2 = i.dataset["img"], id = edit?.rec.data[key2], src = id && photos.get(id);
    i.hidden = !src;
    if (src) i.src = src;
    else i.removeAttribute("src");
    const off2 = main.querySelector(`[data-nophoto="${key2}"]`);
    if (off2) off2.hidden = !id;
  });
}
var badge = (r) => {
  const n = moduleOf(r.module).defects(r).filter((d) => !d.fixed).length;
  return r.status === "draft" ? '<em class="tag draft">\uC791\uC131 \uC911</em>' : n ? `<em class="tag bad">\uBBF8\uC870\uCE58 ${n}</em>` : '<em class="tag">\uC644\uB8CC</em>';
};
var row3 = (r) => `<a class="row" href="#${r.status === "draft" ? "rec" : "form"}-${esc(r.id)}"><span><b>${esc(r.customer.name)}</b><small>${esc(r.date)} \xB7 ${esc(moduleOf(r.module).title)}${r.rev > 1 ? ` \xB7 \uAC1C\uC815 ${r.rev}` : ""}</small></span>${badge(r)}</a>`;
function backupHtml() {
  if (store.kind === "cloud" || !inspections.length || !boss()) return "";
  const last2 = [local.get("esi.backup"), local.get("esi.drive.month")].filter(Boolean).sort().pop();
  return (last2 ?? "").slice(0, 7) === today().slice(0, 7) ? "" : `<section><a class="find warn" href="#modules-set">${last2 ? `\uC774\uB2EC \uBC31\uC5C5\uC744 \uC544\uC9C1 \uD558\uC9C0 \uC54A\uC558\uC2B5\uB2C8\uB2E4 (\uB9C8\uC9C0\uB9C9 ${esc(last2)})` : "\uC544\uC9C1 \uBC31\uC5C5\uD55C \uC801\uC774 \uC5C6\uC2B5\uB2C8\uB2E4"}. ${onDrive() ? "\uAD6C\uAE00 \uB4DC\uB77C\uC774\uBE0C\uC5D0 \uC5F0\uACB0\uD558\uBA74 \uC790\uB3D9\uC73C\uB85C \uB9CC\uB4ED\uB2C8\uB2E4." : "\uBC31\uC5C5 \uD30C\uC77C\uC744 \uB9CC\uB4E4\uC5B4 \uB2E4\uB978 \uACF3\uC5D0 \uBCF4\uAD00\uD558\uC138\uC694."}</a></section>`;
}
var onDrive = () => store.kind === "device" && configured();
var syncing = false;
var waiting = false;
var again = false;
var driveNote = "";
var soon = 0;
var other = "";
var drive = new Drive(token, forget);
var linked = () => local.get("esi.drive.who");
var driveState = () => {
  if (store.kind === "device" && !onDrive()) status("\uC774 \uAE30\uAE30\uC5D0 \uC800\uC7A5");
  if (onDrive()) {
    const on = linked() && token();
    status(syncing ? "\uB4DC\uB77C\uC774\uBE0C\uC5D0 \uB9DE\uCD94\uB294 \uC911" : on && waiting && !driveNote ? navigator.onLine ? "\uB4DC\uB77C\uC774\uBE0C\uC5D0 \uC62C\uB9AC\uB294 \uC911" : "\uC778\uD130\uB137 \uC5F0\uACB0\uB418\uBA74 \uC62C\uB9BC" : on ? driveNote ? "\uB4DC\uB77C\uC774\uBE0C \uD655\uC778 \uD544\uC694" : "\uB4DC\uB77C\uC774\uBE0C\uC5D0 \uC800\uC7A5\uB428" : linked() ? "\uB4DC\uB77C\uC774\uBE0C \uB85C\uADF8\uC778 \uD544\uC694" : "\uC774 \uAE30\uAE30\uC5D0\uB9CC \uC800\uC7A5", !syncing && (!on || !!driveNote));
  }
};
function driveHtml(full = false) {
  if (!onDrive()) return "";
  void ready().catch(() => {
  });
  const who = linked(), on = who && token(), at = local.get("esi.drive.at");
  if (other) return `<section class="drive"><h2>\uB2E4\uB978 \uAD6C\uAE00 \uACC4\uC815\uC785\uB2C8\uB2E4</h2><p>\uC774 \uAE30\uAE30\uC758 \uAE30\uB85D\uC740 <b>${esc(local.get("esi.drive.last"))}</b> \uACC4\uC815\uACFC \uB9DE\uCD94\uB358 \uAC83\uC785\uB2C8\uB2E4. \uACC4\uC18D\uD558\uBA74 \uC218\uC6A9\uAC00 ${customers.length}\uACF3\uACFC \uC810\uAC80 \uAE30\uB85D ${inspections.length}\uAC74\uC774 <b>${esc(other)}</b> \uB4DC\uB77C\uC774\uBE0C\uC5D0 \uBAA8\uB450 \uC62C\uB77C\uAC11\uB2C8\uB2E4.</p><p class="hint">\uC62C\uB9AC\uC9C0 \uC54A\uC73C\uB824\uBA74 \uCDE8\uC18C\uD558\uACE0, \uAD00\uB9AC \uD654\uBA74\uC758 "\uC774 \uAE30\uAE30\uC758 \uAE30\uB85D \uC9C0\uC6B0\uAE30"\uB97C \uBA3C\uC800 \uD558\uC138\uC694.</p><div class="acts"><button type="button" class="btn line" data-drive="no">\uCDE8\uC18C</button><button type="button" class="btn" data-drive="yes">\uC774 \uACC4\uC815\uC5D0 \uC62C\uB9AC\uAE30</button></div></section>`;
  if (!full) return on && !driveNote ? "" : `<section class="drive"><p>${driveNote ? esc(driveNote) : who ? "\uB4DC\uB77C\uC774\uBE0C \uB85C\uADF8\uC778\uC774 \uD480\uB838\uC2B5\uB2C8\uB2E4. \uAE30\uB85D\uC740 \uC774 \uAE30\uAE30\uC5D0 \uC800\uC7A5\uB418\uACE0 \uC788\uACE0, \uB2E4\uC2DC \uB85C\uADF8\uC778\uD558\uBA74 \uB4DC\uB77C\uC774\uBE0C\uC5D0 \uC62C\uB77C\uAC11\uB2C8\uB2E4." : "\uAD6C\uAE00 \uB4DC\uB77C\uC774\uBE0C\uC5D0 \uC5F0\uACB0\uD558\uBA74 \uAE30\uB85D\uC774 \uB4DC\uB77C\uC774\uBE0C\uC5D0 \uC800\uC7A5\uB418\uACE0, \uB2E4\uB978 \uAE30\uAE30\uC5D0\uC11C\uB3C4 \uC774\uC5B4\uC11C \uBCFC \uC218 \uC788\uC2B5\uB2C8\uB2E4."}</p><button type="button" class="btn" data-drive="go">${on ? "\uB2E4\uC2DC \uB9DE\uCD94\uAE30" : who ? "\uB4DC\uB77C\uC774\uBE0C \uB85C\uADF8\uC778" : "\uAD6C\uAE00 \uB4DC\uB77C\uC774\uBE0C \uC5F0\uACB0"}</button></section>`;
  return `<section class="drive"><h2>\uAD6C\uAE00 \uB4DC\uB77C\uC774\uBE0C</h2><p>${who ? `${esc(who)} \uB4DC\uB77C\uC774\uBE0C\uC758 "\uC804\uAE30\uC810\uAC80" \uD3F4\uB354\uC5D0 \uC800\uC7A5\uD569\uB2C8\uB2E4.` : '\uC5F0\uACB0\uD558\uBA74 \uC774 \uAE30\uAE30\uC758 \uAE30\uB85D\uC774 \uB0B4 \uB4DC\uB77C\uC774\uBE0C\uC758 "\uC804\uAE30\uC810\uAC80" \uD3F4\uB354\uC5D0 \uC800\uC7A5\uB429\uB2C8\uB2E4. \uAC19\uC740 \uAD6C\uAE00 \uACC4\uC815\uC73C\uB85C \uC5F0\uACB0\uD55C \uAE30\uAE30\uB07C\uB9AC \uAE30\uB85D\uC774 \uB9DE\uCDB0\uC9D1\uB2C8\uB2E4.'}</p>${driveNote ? `<p class="find warn">${esc(driveNote)}</p>` : ""}
  <p class="hint">\uC0C1\uD638, \uC11C\uBA85, \uC0AC\uC9C4\uB3C4 \uD568\uAED8 \uC62C\uB77C\uAC11\uB2C8\uB2E4. \uC774 \uC571\uC740 \uC790\uAE30\uAC00 \uB9CC\uB4E0 \uD30C\uC77C\uB9CC \uBCFC \uC218 \uC788\uC2B5\uB2C8\uB2E4.${at ? `<br>\uB9C8\uC9C0\uB9C9\uC73C\uB85C \uB9DE\uCD98 \uB54C: ${esc(new Date(at).toLocaleString("ko-KR"))}` : ""}${who ? `<br>\uC6D4 \uBC31\uC5C5: ${esc(local.get("esi.drive.month") ?? "\uC544\uC9C1 \uC5C6\uC74C")} (\uB9E4\uB2EC \uD55C \uBC88 \uC790\uB3D9)` : ""}</p>
  <div class="acts"><button type="button" class="btn" data-drive="go">${on ? "\uC9C0\uAE08 \uB9DE\uCD94\uAE30" : who ? "\uB4DC\uB77C\uC774\uBE0C \uB85C\uADF8\uC778" : "\uAD6C\uAE00 \uB4DC\uB77C\uC774\uBE0C \uC5F0\uACB0"}</button>${who ? '<button type="button" class="btn line" data-drive="off">\uC5F0\uACB0 \uB04A\uAE30</button>' : ""}</div></section>`;
}
async function driveGo(sure = false) {
  try {
    if (!token()) await login(linked() ?? (other || null));
    const mail = await drive.who(), was = linked();
    if (was && was !== mail) {
      forget();
      throw new Error(`\uC9C0\uB09C\uBC88 \uACC4\uC815(${was})\uACFC \uB2E4\uB978 \uACC4\uC815\uC785\uB2C8\uB2E4. \uACC4\uC815\uC744 \uBC14\uAFB8\uB824\uBA74 \uBA3C\uC800 \uC5F0\uACB0\uC744 \uB04A\uC5B4 \uC8FC\uC138\uC694`);
    }
    const last2 = local.get("esi.drive.last");
    if (!was && last2 && last2 !== mail && (customers.length || inspections.length || staff.length) && !(sure && mail === other)) {
      other = mail;
      driveState();
      render();
      return;
    }
    other = "";
    local.set("esi.drive.who", mail);
    local.set("esi.drive.last", mail);
    driveNote = "";
  } catch (e) {
    say(e.message, true);
    driveState();
    if (!["rec", "mail"].includes(route()[0])) render();
    return;
  }
  await driveSync(true);
}
function driveOff() {
  forget();
  drive.reset();
  other = "";
  for (const k of ["who", "at", "base", "month"]) local.set("esi.drive." + k, null);
  driveNote = "";
}
var typing = () => [...main.querySelectorAll("[data-hold]")].some((x) => x.value || x === document.activeElement);
function driveSoon(ms = 4e3) {
  if (!onDrive() || !linked() || !token()) return;
  waiting = true;
  driveState();
  clearTimeout(soon);
  soon = window.setTimeout(() => void driveSync(), ms);
}
async function driveSync(loud = false) {
  if (!onDrive() || !linked() || !token()) {
    driveState();
    return;
  }
  if (syncing) {
    again = true;
    return;
  }
  if (!loaded.revisions || !navigator.onLine) {
    driveSoon(15e3);
    return;
  }
  syncing = true;
  waiting = false;
  driveState();
  const full = { customers: [...customers], inspections: [...inspections], revisions: [...revisions], staff: [...staff] };
  const find = (t, id) => ({ customers, inspections, revisions, staff })[t]?.find((x) => x.id === id);
  const before = new Map(["customers", "inspections", "revisions", "staff"].flatMap((t) => full[t].map((r) => [`${t}/${r.id}`, stamp(t, r)])));
  try {
    const r = await drive.sync(full, {
      photo: (id) => store.get("photos", id),
      base: JSON.parse(local.get("esi.drive.base") ?? "{}"),
      ...edit ? { skip: edit.rec.id } : {},
      // 맞추는 사이에 이 기기에서 고쳤으면 덮어쓰지 않고 다음번에 맞춘다.
      save: async (t, row4) => {
        if (t !== "photos") {
          const now = find(t, row4.id);
          if ((now ? stamp(t, now) : void 0) !== before.get(`${t}/${row4.id}`) || edit?.rec.id === row4.id || editingCustomer?.id === row4.id || editingStaff?.id === row4.id) {
            again = true;
            return false;
          }
        }
        await store.put(t, row4, true);
        if (t === "photos") photos.set(row4.id, row4.data);
        return true;
      }
    });
    local.set("esi.drive.base", JSON.stringify(r.base));
    local.set("esi.drive.at", (/* @__PURE__ */ new Date()).toISOString());
    driveNote = r.conflicts.length ? `\uC591\uCABD\uC5D0\uC11C \uB2E4\uB974\uAC8C \uACE0\uCE5C \uD655\uC815 \uAE30\uB85D ${r.conflicts.length}\uAC74\uC740 \uD569\uCE58\uC9C0 \uC54A\uACE0 \uADF8\uB300\uB85C \uB450\uC5C8\uC2B5\uB2C8\uB2E4: ${r.conflicts.join(", ")}` : "";
    if (inspections.length && await drive.monthly(today(), async () => JSON.stringify(pack({ customers, inspections, revisions, staff, photos: await allPhotos() })))) say("\uC774\uB2EC \uBC31\uC5C5\uC744 \uB4DC\uB77C\uC774\uBE0C\uC5D0 \uB9CC\uB4E4\uC5C8\uC2B5\uB2C8\uB2E4");
    else if (r.kept) say(`\uB450 \uAE30\uAE30\uC5D0\uC11C \uD568\uAED8 \uACE0\uCE5C \uC791\uC131 \uC911 \uAE30\uB85D ${r.kept}\uAC74\uC740 \uB098\uC911 \uAC83\uC744 \uC4F0\uACE0, \uBA3C\uC800 \uAC83\uC740 \uB4DC\uB77C\uC774\uBE0C\uC5D0 \uB530\uB85C \uB450\uC5C8\uC2B5\uB2C8\uB2E4`, true);
    else if (loud || r.down) say(`\uB4DC\uB77C\uC774\uBE0C\uC640 \uB9DE\uCDC4\uC2B5\uB2C8\uB2E4. \uBC1B\uC740 \uAC83 ${r.down}\uAC74, \uC62C\uB9B0 \uAC83 ${r.up}\uAC74`);
    if (inspections.length && local.get("esi.drive.month")?.slice(0, 7) !== today().slice(0, 7)) local.set("esi.drive.month", today());
  } catch (e) {
    console.error(e);
    if (!(e instanceof LoginNeeded)) driveNote = e instanceof TypeError ? "\uB4DC\uB77C\uC774\uBE0C\uC5D0 \uC5F0\uACB0\uD558\uC9C0 \uBABB\uD588\uC2B5\uB2C8\uB2E4. \uAE30\uB85D\uC740 \uC774 \uAE30\uAE30\uC5D0 \uC800\uC7A5\uB418\uC5B4 \uC788\uC2B5\uB2C8\uB2E4." : `\uB4DC\uB77C\uC774\uBE0C\uC5D0 \uB9DE\uCD94\uC9C0 \uBABB\uD588\uC2B5\uB2C8\uB2E4. ${e.message}`;
  }
  syncing = false;
  driveState();
  if (!["rec", "mail"].includes(route()[0]) && !editingCustomer && !editingStaff && document.activeElement?.id !== "q" && !typing()) render();
  if (again) {
    again = false;
    driveSoon(8e3);
  }
}
function overHtml() {
  const o = loads(customers, staff).offices, t = [...o.filter((x) => x.over && boss()).map((x) => `${x.office} ${fmt(x.sum)} / ${fmt(x.limit)}\uC810`), ...o.flatMap((x) => x.people).filter((p) => p.over && (boss() || p.staff.id === me()?.id)).map((p) => `${p.staff.name} ${fmt(p.sum)} / ${PER_PERSON}\uC810`)];
  return t.length ? `<section><a class="find bad" href="#modules-people">\uAC00\uC911\uCE58 \uD55C\uB3C4\uB97C \uB118\uC5C8\uC2B5\uB2C8\uB2E4: ${esc(t.join(", "))}</a></section>` : "";
}
function home() {
  const { customers: customers2, inspections: inspections2 } = mine(), month = today().slice(0, 7), all = divided(staff) && boss() && !only, list = [...inspections2].sort((a, b) => b.date.localeCompare(a.date) || b.updatedAt.localeCompare(a.updatedAt));
  const q = search.trim(), hit = q ? list.filter((r) => r.customer.name.includes(q) || r.date.includes(q)) : list;
  const due = customers2.map((c) => ({ ...dueOf(c, inspections2, today()), plan: visitPlan(c) }));
  return `<header class="hero"><h1>${+month.slice(5)}\uC6D4 \uC810\uAC80</h1><p>${due.length ? `\uC218\uC6A9\uAC00 ${due.length}\uACF3 \uC911 ${due.filter((x) => x.finished).length}\uACF3\uC744 \uB9C8\uCCE4\uC2B5\uB2C8\uB2E4.` : "\uBA3C\uC800 \uC218\uC6A9\uAC00\uB97C \uB4F1\uB85D\uD558\uC138\uC694."}</p>
  <div class="due">${due.map((x) => `<div><span><b>${esc(x.c.name)}</b><small>${all ? `${esc(nameOf2(x.c.staff) || "\uB2F4\uB2F9 \uC5C6\uC74C")} \xB7 ` : ""}\uC6D4\uAC04 ${x.done} / ${x.need}\uD68C${x.plan.times ? "" : x.c.mode === "\uB300\uD589" ? " (\uC6A9\uB7C9 \uBBF8\uB4F1\uB85D)" : ""} \xB7 \uC774\uBC88 \uBD84\uAE30 \uC5F4\uD654\uC0C1 ${x.heat ? "\uC644\uB8CC" : "\uC804"} \xB7 \uC62C\uD574 \uC804\uC6D0\uD488\uC9C8 ${x.power ? "\uC644\uB8CC" : "\uC804"}</small></span><span class="bar"><i style="width:${Math.min(100, x.done / x.need * 100)}%"></i></span><div class="starts">${modules.map((m) => `<button type="button" data-start="${esc(x.c.id)}" data-mod="${m.id}">${esc(m.title)}</button>`).join("")}</div></div>`).join("")}</div>
  ${due.length ? "" : '<a class="btn" href="#customers">\uC218\uC6A9\uAC00 \uB4F1\uB85D</a>'}</header>${driveHtml()}${overHtml()}${backupHtml()}
  <section><div class="sh"><h2>\uC810\uAC80 \uAE30\uB85D</h2>${customers2.length ? '<a class="btn line" href="#scan">\uAE30\uC874 \uC885\uC774 \uAE30\uB85D \uB123\uAE30</a>' : ""}<input id="q" type="search" placeholder="\uC0C1\uD638, \uB0A0\uC9DC \uAC80\uC0C9" aria-label="\uAE30\uB85D \uAC80\uC0C9" value="${esc(search)}"></div>${hit.map(row3).join("") || `<p class="hint">${q ? "\uCC3E\uB294 \uAE30\uB85D\uC774 \uC5C6\uC2B5\uB2C8\uB2E4." : "\uC544\uC9C1 \uAE30\uB85D\uC774 \uC5C6\uC2B5\uB2C8\uB2E4."}</p>`}${store.kind === "cloud" || onDrive() ? "" : '<p class="hint">\uC790\uB8CC\uB294 \uC774 \uAE30\uAE30\uC5D0\uB9CC \uC800\uC7A5\uB429\uB2C8\uB2E4. <a href="#modules-set">\uC800\uC7A5 \uC704\uCE58\uC640 \uBC31\uC5C5 \uBCF4\uAE30</a></p>'}</section>`;
}
var scanView = () => `<header class="hero small"><a href="#home">\uBAA9\uB85D</a><h1>\uAE30\uC874 \uC885\uC774 \uAE30\uB85D \uB123\uAE30</h1><p>\uC885\uC774 \uAE30\uB85D \uD55C \uAC74\uC744 \uC0AC\uC9C4\uACFC \uD568\uAED8 \uC62E\uAE41\uB2C8\uB2E4.</p></header>
  ${mine().customers.length ? `<form id="scan" novalidate><section><div class="grid"><label class="fld"><span>\uC218\uC6A9\uAC00</span><i><select id="s-c">${mine().customers.map((c) => `<option value="${esc(c.id)}">${esc(c.name)}</option>`).join("")}</select></i></label>
  <label class="fld"><span>\uC591\uC2DD</span><i><select id="s-m">${modules.map((m) => `<option value="${esc(m.id)}">${esc(m.title)}</option>`).join("")}</select></i></label>
  <label class="fld"><span>\uC885\uC774\uC5D0 \uC801\uD78C \uB0A0\uC9DC</span><i><input id="s-d" type="date"></i></label></div>
  <h3>1. \uC6D0\uBCF8 \uC0AC\uC9C4\uC774\uB098 \uC2A4\uCE94 (JPG, PNG)</h3><input id="s-p" type="file" accept="image/*" multiple aria-label="\uC6D0\uBCF8 \uC0AC\uC9C4 \uACE0\uB974\uAE30"><p class="hint">\uAE00\uC528\uAC00 \uB610\uB837\uD558\uACE0 \uADF8\uB9BC\uC790\uAC00 \uC5C6\uAC8C, \uC885\uC774 \uD55C \uC7A5\uC774 \uD654\uBA74\uC5D0 \uAF49 \uCC28\uAC8C \uCC0D\uC2B5\uB2C8\uB2E4. \uC5EC\uB7EC \uC7A5\uC774\uBA74 \uD568\uAED8 \uACE0\uB974\uC138\uC694.</p>
  <h3>2. \uD310\uB3C5 \uD30C\uC77C (\uC788\uC744 \uB54C\uB9CC)</h3><input id="s-j" type="file" accept=".json,application/json" aria-label="\uD310\uB3C5 \uD30C\uC77C \uACE0\uB974\uAE30"><p class="hint">\uD310\uB3C5 \uD30C\uC77C\uC774 \uC788\uC73C\uBA74 \uC77D\uC740 \uAC12\uC774 \uCE78\uC5D0 \uCC44\uC6CC\uC9C0\uACE0, \uC218\uC6A9\uAC00 \uB9D0\uACE0 \uC591\uC2DD\uACFC \uB0A0\uC9DC\uB294 \uD30C\uC77C\uC744 \uB530\uB985\uB2C8\uB2E4. \uC5C6\uC73C\uBA74 \uC0AC\uC9C4\uC744 \uBCF4\uBA70 \uC9C1\uC811 \uC785\uB825\uD569\uB2C8\uB2E4.</p>
  <div class="acts"><button class="btn">\uB9CC\uB4E4\uACE0 \uB300\uC870\uD558\uAE30</button></div></section></form>` : '<p class="hint">\uBA3C\uC800 \uC218\uC6A9\uAC00\uB97C \uB4F1\uB85D\uD558\uC138\uC694.</p>'}`;
var viewer = (rec) => {
  const p = scanPages(rec);
  return p.length ? `<div class="scanview"><div class="scanbar"><b>\uC6D0\uBCF8 \uC0AC\uC9C4</b><button type="button" data-zoom="-1" aria-label="\uC6D0\uBCF8 \uC791\uAC8C">\uFF0D</button><button type="button" data-zoom="1" aria-label="\uC6D0\uBCF8 \uD06C\uAC8C">\uFF0B</button></div><div class="scanimg">${p.map((k, i) => `<img alt="\uC6D0\uBCF8 ${i + 1}\uCABD" data-img="${k}" hidden>`).join("")}</div></div>` : "";
};
function todoHtml(rec) {
  const s = rec.scan, mod = moduleOf(rec.module), of = (k) => `<button type="button" data-jump="${esc(k)}">${esc(mod.label(k, rec))}: <b>${esc(k === "date" ? rec.date : rec.data[k])}</b></button>`;
  if (!s.todo.length) return '<h2>\uC6D0\uBCF8 \uB300\uC870</h2><p class="find ok">\uC77D\uC740 \uAC12\uC744 \uBAA8\uB450 \uD655\uC778\uD588\uC2B5\uB2C8\uB2E4.</p>';
  const d = s.todo.filter((k) => s.doubt.includes(k)), rest = s.todo.filter((k) => !s.doubt.includes(k)), pack2 = rest.slice(0, 8);
  return `<h2>\uC6D0\uBCF8 \uB300\uC870 <small>\uB0A8\uC740 \uAC12 ${s.todo.length}\uAC1C</small></h2><p class="hint">\uC6D0\uBCF8\uACFC \uB2E4\uB974\uBA74 \uAC12\uC744 \uB20C\uB7EC \uACE0\uCE58\uC138\uC694. \uACE0\uCE5C \uAC12\uC740 \uD655\uC778\uD55C \uAC83\uC73C\uB85C \uBD05\uB2C8\uB2E4.</p>
  ${d.length ? `<h3>\uAE00\uC528\uAC00 \uD5F7\uAC08\uB9AC\uB294 \uAC12</h3>${d.map((k) => `<div class="pair bad">${of(k)}<button type="button" class="btn line" data-seen="${esc(JSON.stringify([k]))}">\uB9DE\uC74C</button></div>`).join("")}` : ""}
  ${pack2.length ? `<h3>\uC77D\uC740 \uAC12</h3><div class="chips">${pack2.map(of).join("")}</div><div class="acts"><button type="button" class="btn line" data-seen="${esc(JSON.stringify(pack2))}">\uBCF4\uC774\uB294 ${pack2.length}\uAC1C \uBAA8\uB450 \uB9DE\uC74C</button></div>` : ""}`;
}
var missingOf = (rec) => moduleOf(rec.module).missing(context(rec)).filter((x) => !(rec.scan && x.key.startsWith("sign.")));
var seen = (keys) => {
  const s = edit?.rec.scan;
  if (s) s.todo = s.todo.filter((k) => !keys.includes(k));
};
async function startScan(btn) {
  const files = [...$("#s-p").files ?? []], json = $("#s-j").files?.[0];
  if (!files.length) {
    say("\uC6D0\uBCF8 \uC0AC\uC9C4\uC744 \uACE8\uB77C \uC8FC\uC138\uC694", true);
    return;
  }
  btn.disabled = true;
  try {
    const r = json ? readScan(await json.text()) : null, mod = modules.find((m) => m.id === (r?.module ?? $("#s-m").value)), c = customers.find((x) => x.id === $("#s-c").value);
    if (!mod) throw new Error("\uC774 \uD504\uB85C\uADF8\uB7A8\uC5D0 \uC5C6\uB294 \uC591\uC2DD\uC785\uB2C8\uB2E4.");
    const date = r?.date || $("#s-d").value;
    if (!date) throw new Error("\uC885\uC774\uC5D0 \uC801\uD78C \uB0A0\uC9DC\uB97C \uC785\uB825\uD558\uC138\uC694.");
    const plain = (s) => s.replace(/\(주\)|㈜|주식회사|\s/g, "");
    if (r?.customer.name && plain(r.customer.name) !== plain(c.name)) throw new Error(`\uD310\uB3C5 \uD30C\uC77C\uC758 \uC0C1\uD638(${r.customer.name})\uAC00 \uACE0\uB978 \uC218\uC6A9\uAC00(${c.name})\uC640 \uB2E4\uB985\uB2C8\uB2E4.`);
    if (inspections.some((x) => x.customerId === c.id && x.module === mod.id && x.date === date)) throw new Error(`${date} \uAE30\uB85D\uC774 \uC774\uBBF8 \uC788\uC2B5\uB2C8\uB2E4. \uBAA9\uB85D\uC5D0\uC11C \uD655\uC778\uD558\uC138\uC694.`);
    const data = {}, kind = mod.init(c, null)["kind"];
    if (kind) data["kind"] = kind;
    const shots = [];
    for (const f of files) shots.push({ id: uid(), data: await shrink(f, SCAN_SIZE) });
    for (const [i, p] of shots.entries()) {
      await store.put("photos", p);
      photos.set(p.id, p.data);
      data[`photo.scan.${i + 1}`] = p.id;
    }
    let rec = { id: uid(), module: mod.id, customerId: c.id, customer: structuredClone(c), date, status: "draft", data, rev: 0, standard: STANDARD.id, formVer: mod.version.ver, origin: "\uAE30\uC874 \uC885\uC774 \uAE30\uB85D\uC5D0\uC11C \uC62E\uAE34 \uC790\uB8CC\uC785\uB2C8\uB2E4.", updatedAt: (/* @__PURE__ */ new Date()).toISOString(), scan: { todo: [], doubt: [] } }, dropped = [];
    if (r) ({ rec, dropped } = applyScan(rec, r, mod));
    await store.put("inspections", rec);
    inspections = [...inspections.filter((x) => x.id !== rec.id), rec];
    edit = { rec: structuredClone(rec), base: null, dirty: false };
    if (dropped.length) say(`\uC591\uC2DD\uC5D0 \uC5C6\uB294 \uAC12 ${dropped.length}\uAC1C\uB294 \uB123\uC9C0 \uC54A\uC558\uC2B5\uB2C8\uB2E4: ${dropped.slice(0, 5).join(", ")}`, true);
    go("rec-" + rec.id);
  } catch (x) {
    btn.disabled = false;
    say(`\uB123\uC9C0 \uBABB\uD588\uC2B5\uB2C8\uB2E4. ${x instanceof DOMException && x.name === "QuotaExceededError" ? "\uC774 \uBE0C\uB77C\uC6B0\uC800\uC758 \uC800\uC7A5 \uACF5\uAC04\uC774 \uCC3C\uC2B5\uB2C8\uB2E4." : x.message}`, true);
    console.error(x);
  }
}
function recordView(id) {
  if (!edit || edit.rec.id !== id) {
    const r = mine().inspections.find((x) => x.id === id);
    if (!r) return '<p class="hint">\uAE30\uB85D\uC744 \uCC3E\uC9C0 \uBABB\uD588\uC2B5\uB2C8\uB2E4.</p>';
    const saved = local.get("esi.edit." + id);
    let kept = null;
    try {
      kept = saved ? JSON.parse(saved) : null;
    } catch {
      kept = null;
    }
    if (kept && kept.rec.rev === r.rev && (r.status === "done" ? !!kept.base : kept.rec.updatedAt >= r.updatedAt)) edit = { ...kept, dirty: true };
    else if (r.status === "done") {
      const c2 = structuredClone(r);
      for (const k of Object.keys(c2.data)) if (k.startsWith("sign.")) delete c2.data[k];
      edit = { rec: c2, base: structuredClone(r), dirty: false };
    } else edit = { rec: structuredClone(r), base: null, dirty: false };
  }
  const { rec, base } = edit, mod = moduleOf(rec.module), c = rec.customer;
  return `<header class="hero small"><a href="#home">\uBAA9\uB85D</a><h1>${esc(c.name)}</h1><p>${esc(mod.title)} \xB7 ${c.volt ? fmt(num(c.volt) ?? 0) + " V" : "\uC804\uC555 \uBBF8\uB4F1\uB85D"} \xB7 ${esc(c.kw || "-")} kW${base ? ` \xB7 \uAC1C\uC815 ${rec.rev} \uC815\uC815 \uC911` : ""}</p></header>
  ${rec.origin ? `<p class="origin">${esc(rec.origin)}</p>` : ""}${base ? '<p class="origin">\uD655\uC815\uD55C \uAE30\uB85D\uC744 \uACE0\uCE58\uACE0 \uC788\uC2B5\uB2C8\uB2E4. \uC774\uC804 \uB0B4\uC6A9\uC740 \uC774\uB825\uC5D0 \uB0A8\uACE0, \uC11C\uBA85\uC740 \uC0C8\uB85C \uBC1B\uC544\uC57C \uD569\uB2C8\uB2E4.</p>' : ""}
  ${viewer(rec)}<form id="rec" novalidate>${rec.scan && !base ? '<section id="todo"></section>' : ""}${mod.view(context(rec))}<section id="check"></section>
  <section class="end">${base ? `<label>\uC815\uC815 \uC0AC\uC720<input id="reason" placeholder="\uC608: \uBD80\uC801\uD569 \uC870\uCE58 \uC644\uB8CC"></label>` : ""}<div id="missing"></div><div class="acts"><a class="btn line" href="#form-${esc(id)}">\uC591\uC2DD \uBCF4\uAE30</a><button type="submit" class="btn">${base ? "\uC815\uC815 \uD655\uC815" : "\uC810\uAC80 \uD655\uC815"}</button></div></section></form>`;
}
function formView(id) {
  const live = edit?.rec.id === id && !edit.base ? edit.rec : mine().inspections.find((x) => x.id === id);
  if (!live) return '<p class="hint">\uAE30\uB85D\uC744 \uCC3E\uC9C0 \uBABB\uD588\uC2B5\uB2C8\uB2E4.</p>';
  const revs = revisions.filter((r) => r.inspectionId === id).sort((a, b) => b.rev - a.rev);
  return `<header class="hero small"><a href="#home">\uBAA9\uB85D</a><h1>${esc(live.customer.name)}</h1><p>${esc(live.date)} \xB7 ${esc(moduleOf(live.module).title)} \uC591\uC2DD ${esc(moduleOf(live.module).version.ver)} ${badge(live)}</p><div class="acts"><button type="button" class="btn" id="pdf" data-id="${esc(id)}" hidden>PDF \uC800\uC7A5</button>${live.status === "done" ? `<a class="btn" id="mail" href="#mail-${esc(id)}" hidden>\uBA54\uC77C \uBCF4\uB0B4\uAE30</a>` : ""}<a class="btn line" href="#rec-${esc(id)}">${live.status === "done" ? "\uC815\uC815\uD558\uAE30" : "\uC774\uC5B4\uC11C \uC791\uC131"}</a><a class="btn line" href="#spec-${esc(id)}">\uC591\uC2DD \uC815\uBCF4</a></div></header>
  <div class="paper">${moduleOf(live.module).paper(context(live))}</div>${scanPages(live).length ? `<section><h2>\uC6D0\uBCF8 \uC885\uC774 \uAE30\uB85D</h2>${scanPages(live).map((k, i) => {
    const p = photos.get(live.data[k]);
    return p ? `<img class="scanfull" alt="\uC6D0\uBCF8 ${i + 1}\uCABD" src="${esc(p)}">` : '<p class="hint">\uC0AC\uC9C4\uC744 \uBD88\uB7EC\uC624\uB294 \uC911\uC774\uAC70\uB098 \uCC3E\uC9C0 \uBABB\uD588\uC2B5\uB2C8\uB2E4.</p>';
  }).join("")}</section>` : ""}
  <section><h2>\uBCC0\uACBD \uC774\uB825</h2>${revs.map((r) => `<details ${r.rev === revs[0].rev ? "open" : ""}><summary><b>\uAC1C\uC815 ${r.rev}</b> ${esc(when(r.at))} \xB7 ${esc(r.by)}</summary><p>${esc(r.reason)}</p>${r.changes.length ? `<ul>${r.changes.map((c) => `<li><b>${esc(c.label)}</b> <del>${esc(c.from || "\uBE48\uCE78")}</del> \u2192 <ins>${esc(c.to || "\uBE48\uCE78")}</ins></li>`).join("")}</ul>` : ""}</details>`).join("") || '<p class="hint">\uD655\uC815\uD558\uBA74 \uCCAB \uC774\uB825\uC774 \uC0DD\uAE41\uB2C8\uB2E4.</p>'}</section>`;
}
var phone = () => !!native() || matchMedia("(pointer: coarse)").matches && !!navigator.canShare?.({ files: [new File([""], "a.pdf", { type: "application/pdf" })] });
var pdfName = (r) => `${r.date}_${r.customer.name.replace(/[\\/:*?"<>|]/g, "")}_${moduleOf(r.module).title.replace(/ /g, "")}.pdf`;
var pdfOf = async (r) => (await loadPhotos(r), svgToPdf(moduleOf(r.module).paper(context(r))));
var mailPdf = null;
function mailView(id) {
  const r = mine().inspections.find((x) => x.id === id && x.status === "done");
  if (!r) return '<p class="hint">\uD655\uC815\uD55C \uAE30\uB85D\uB9CC \uBA54\uC77C\uB85C \uBCF4\uB0BC \uC218 \uC788\uC2B5\uB2C8\uB2E4.</p>';
  const c = customers.find((x) => x.id === r.customerId) ?? r.customer, m = draft(r, moduleOf(r.module).title, moduleOf(r.module).defects(r).filter((d) => !d.fixed).length, c, staff.find((s) => s.id === c.staff && !s.gone), writer() ?? void 0), p = phone(), g2 = !!(onDrive() && linked()), sent = local.get("esi.sent." + id);
  const f = (k, t, more = "") => `<label class="fld"><span>${t}</span><i><input id="m-${k}" ${more} value="${esc(m[k])}"></i></label>`, mail = 'type="text" inputmode="email" autocapitalize="off" autocorrect="off" spellcheck="false"';
  if (g2) void ready().catch(() => {
  });
  return `<header class="hero small"><a href="#form-${esc(id)}">\uC591\uC2DD</a><h1>\uBA54\uC77C \uBCF4\uB0B4\uAE30</h1><p>${esc(r.customer.name)} \xB7 ${esc(r.date)} \xB7 ${esc(moduleOf(r.module).title)}</p></header>
  <section>${m.to ? "" : `<p class="find warn">\uB4F1\uB85D\uB41C \uB2F4\uB2F9\uC790 \uC774\uBA54\uC77C\uC774 \uC5C6\uC2B5\uB2C8\uB2E4. \uC544\uB798\uC5D0 \uC9C1\uC811 \uC801\uAC70\uB098, \uC218\uC6A9\uAC00 \uC815\uBCF4\uC5D0 \uB4F1\uB85D\uD558\uBA74 \uB2E4\uC74C\uBD80\uD130 \uC790\uB3D9\uC73C\uB85C \uCC44\uC6CC\uC9D1\uB2C8\uB2E4.</p>`}
  ${f("to", "\uBC1B\uB294 \uC0AC\uB78C (\uC27C\uD45C\uB85C \uC5EC\uB7EC \uBA85)", mail)}<div class="acts"><button type="button" class="btn line" data-copy="to">\uBC1B\uB294 \uC0AC\uB78C \uC8FC\uC18C \uBCF5\uC0AC</button></div>${f("cc", "\uCC38\uC870 (\uC791\uC131\uC790)", mail)}${f("subject", "\uC81C\uBAA9")}
  <label class="fld"><span>\uB0B4\uC6A9</span><i><textarea id="m-body" rows="9">${esc(m.body)}</textarea></i></label>
  <p class="hint">\uCCA8\uBD80: ${esc(pdfName(r))} <span id="m-ready">(\uB9CC\uB4DC\uB294 \uC911)</span></p>
  ${sent ? `<p class="find info">\uC774 \uAE30\uAE30\uC5D0\uC11C \uC774\uBBF8 \uBCF4\uB0C8\uC2B5\uB2C8\uB2E4: ${esc(sent)}</p>` : ""}${g2 ? `<div class="acts"><button type="button" class="btn" data-mail="gmail" disabled>Gmail\uB85C \uBC14\uB85C \uBCF4\uB0B4\uAE30</button></div><p class="hint">\uB204\uB974\uBA74 <b>${esc(linked())}</b> \uACC4\uC815\uC5D0\uC11C \uC704 \uB0B4\uC6A9 \uADF8\uB300\uB85C \uBC14\uB85C \uB098\uAC11\uB2C8\uB2E4. PDF, \uBC1B\uB294 \uC0AC\uB78C, \uCC38\uC870\uAC00 \uBAA8\uB450 \uB4E4\uC5B4\uAC11\uB2C8\uB2E4. \uCC98\uC74C \uD55C \uBC88\uC740 \uBA54\uC77C \uBCF4\uB0B4\uAE30 \uAD8C\uD55C\uC744 \uBB3B\uC2B5\uB2C8\uB2E4.</p><h3>\uB2E4\uB978 \uBC29\uBC95</h3>` : onDrive() ? '<p class="hint">\uAD00\uB9AC \uD654\uBA74\uC5D0\uC11C \uAD6C\uAE00 \uB4DC\uB77C\uC774\uBE0C\uB97C \uC5F0\uACB0\uD558\uBA74 \uBC1B\uB294 \uC0AC\uB78C\uACFC PDF\uAE4C\uC9C0 \uB123\uC5B4 Gmail\uB85C \uBC14\uB85C \uBCF4\uB0BC \uC218 \uC788\uC2B5\uB2C8\uB2E4.</p>' : ""}
  <div class="acts"><button type="button" class="btn${g2 ? " line" : ""}" data-mail="${p ? "share" : "pc"}" disabled>${p ? "PDF \uCCA8\uBD80\uD574\uC11C \uBCF4\uB0B4\uAE30" : "PDF \uBC1B\uACE0 \uBA54\uC77C \uC4F0\uAE30"}</button>${p ? '<button type="button" class="btn line" data-mail="write" disabled>\uBA54\uC77C \uC571\uB9CC \uC5F4\uAE30</button>' : ""}</div>
  <p class="hint">${p ? "<b>PDF \uCCA8\uBD80\uD574\uC11C \uBCF4\uB0B4\uAE30</b>: \uACF5\uC720 \uCC3D\uC5D0\uC11C \uBA54\uC77C \uC571\uC744 \uACE0\uB974\uBA74 PDF\uC640 \uB0B4\uC6A9\uC774 \uB4E4\uC5B4\uAC11\uB2C8\uB2E4. \uD734\uB300\uD3F0\uC758 \uACF5\uC720 \uCC3D\uC740 \uBC1B\uB294 \uC0AC\uB78C\uC744 \uBA54\uC77C \uC571\uC5D0 \uB118\uAE30\uC9C0 \uBABB\uD569\uB2C8\uB2E4. \uC8FC\uC18C\uB97C \uBCF5\uC0AC\uD574 \uB450\uB2C8, \uBA54\uC77C\uC758 \uBC1B\uB294\uC0AC\uB78C \uCE78\uC744 \uAE38\uAC8C \uB20C\uB7EC <b>\uBD99\uC5EC\uB123\uAE30</b> \uD558\uC138\uC694.<br><b>\uBA54\uC77C \uC571\uB9CC \uC5F4\uAE30</b>: \uBC1B\uB294 \uC0AC\uB78C\uACFC \uCC38\uC870\uAE4C\uC9C0 \uCC44\uC6CC\uC9C0\uC9C0\uB9CC PDF\uB294 \uC9C1\uC811 \uCCA8\uBD80\uD574\uC57C \uD569\uB2C8\uB2E4." : "PDF\uB97C \uB2E4\uC6B4\uB85C\uB4DC \uD3F4\uB354\uC5D0 \uC800\uC7A5\uD558\uACE0 \uBA54\uC77C \uC571\uC744 \uC5FD\uB2C8\uB2E4. \uBC1B\uC740 PDF\uB97C \uBA54\uC77C\uC5D0 \uCCA8\uBD80\uD558\uC138\uC694. \uBA54\uC77C \uC571\uC774 \uC5F4\uB9AC\uC9C0 \uC54A\uC73C\uBA74 \uC708\uB3C4\uC6B0 \uC124\uC815\uC758 \uAE30\uBCF8 \uC571\uC5D0\uC11C \uBA54\uC77C \uC571\uC744 \uC815\uD574 \uC8FC\uC138\uC694."}<br>\uC774 \uBC29\uBC95\uC740 \uB9C8\uC9C0\uB9C9 \uBCF4\uB0B4\uAE30\uB97C \uBA54\uC77C \uC571\uC5D0\uC11C \uC9C1\uC811 \uB204\uB985\uB2C8\uB2E4.</p></section>`;
}
async function mailReady(id) {
  const r = inspections.find((x) => x.id === id && x.status === "done"), note2 = $("#m-ready");
  if (!r || !note2) return;
  mailPdf = null;
  try {
    const data = await pdfOf(r);
    if (location.hash !== "#mail-" + id) return;
    mailPdf = { id, data };
    note2.textContent = `(\uC900\uBE44\uB428, ${fmt(data.size / 1e6, 1)} MB)`;
    main.querySelectorAll("[data-mail]").forEach((b) => b.disabled = false);
  } catch (e) {
    note2.textContent = "(\uB9CC\uB4E4\uC9C0 \uBABB\uD588\uC2B5\uB2C8\uB2E4. \uD654\uBA74\uC744 \uB2E4\uC2DC \uC5F4\uC5B4 \uC8FC\uC138\uC694)";
    console.error(e);
  }
}
async function mailGo(how) {
  const id = route()[1], r = inspections.find((x) => x.id === id), v = (k) => $("#m-" + k).value;
  if (!r || mailPdf?.id !== id) return;
  const m = { to: v("to"), cc: v("cc"), subject: v("subject").trim(), body: v("body") };
  for (const k of ["to", "cc"]) {
    const { bad } = emails(m[k]);
    if (bad.length) {
      say(`\uC774\uBA54\uC77C \uC8FC\uC18C\uB97C \uD655\uC778\uD558\uC138\uC694: ${bad.join(", ")}`, true);
      $("#m-" + k).focus();
      return;
    }
  }
  if (!emails(m.to).ok.length) {
    say("\uBC1B\uB294 \uC0AC\uB78C \uC774\uBA54\uC77C\uC744 \uC801\uC73C\uC138\uC694", true);
    $("#m-to").focus();
    return;
  }
  if (how === "gmail") return gmailGo(id, r, m, mailPdf.data);
  if (how === "share") {
    void navigator.clipboard?.writeText(emails(m.to).ok.join(", ")).then(() => say("\uBC1B\uB294 \uC0AC\uB78C \uC8FC\uC18C\uB97C \uBCF5\uC0AC\uD588\uC2B5\uB2C8\uB2E4. \uBA54\uC77C\uC758 \uBC1B\uB294\uC0AC\uB78C \uCE78\uC5D0 \uBD99\uC5EC \uB123\uC73C\uC138\uC694"), () => say("\uC8FC\uC18C\uB97C \uBCF5\uC0AC\uD558\uC9C0 \uBABB\uD588\uC2B5\uB2C8\uB2E4. \uBC1B\uB294 \uC0AC\uB78C\uC740 \uC9C1\uC811 \uC801\uC5B4 \uC8FC\uC138\uC694", true));
    const n = native(), name2 = pdfName(r), files = [new File([mailPdf.data], name2, { type: "application/pdf" })];
    try {
      if (n) await n.share(name2, mailPdf.data, m);
      else await navigator.share({ files, title: m.subject, text: m.body });
    } catch (e) {
      if (e.name !== "AbortError") {
        say('\uACF5\uC720 \uCC3D\uC744 \uC5F4\uC9C0 \uBABB\uD588\uC2B5\uB2C8\uB2E4. "\uBA54\uC77C \uC571\uB9CC \uC5F4\uAE30"\uB97C \uB20C\uB7EC \uC8FC\uC138\uC694.', true);
        console.error(e);
      }
    }
    return;
  }
  if (how === "pc") await exportFile(pdfName(r), mailPdf.data);
  const { url, cut } = mailto(m);
  if (cut) {
    await navigator.clipboard?.writeText(m.body).catch(() => {
    });
    say("\uB0B4\uC6A9\uC774 \uAE38\uC5B4 \uBCF5\uC0AC\uD574 \uB450\uC5C8\uC2B5\uB2C8\uB2E4. \uBA54\uC77C \uBCF8\uBB38\uC5D0 \uBD99\uC5EC \uB123\uC73C\uC138\uC694.", true);
  }
  const a = document.createElement("a");
  a.href = url;
  document.body.append(a);
  a.click();
  a.remove();
}
async function gmailGo(id, r, m, pdf) {
  const all = main.querySelectorAll("[data-mail]"), b = $("[data-mail=gmail]"), set = (t, off2) => {
    b.textContent = t;
    all.forEach((x) => x.disabled = off2);
  };
  if (!m.subject) {
    say("\uC81C\uBAA9\uC744 \uC801\uC73C\uC138\uC694", true);
    $("#m-subject").focus();
    return;
  }
  if (pdf.size > MAX_PDF) {
    say("PDF\uAC00 \uB108\uBB34 \uCEE4\uC11C Gmail\uB85C \uBCF4\uB0BC \uC218 \uC5C6\uC2B5\uB2C8\uB2E4", true);
    return;
  }
  if (!navigator.onLine) {
    say("\uC778\uD130\uB137 \uC5F0\uACB0\uC744 \uD655\uC778\uD558\uC138\uC694", true);
    return;
  }
  const to = emails(m.to).ok.join(", ");
  set("\uBCF4\uB0B4\uB294 \uC911\u2026", true);
  try {
    if (!canMail()) {
      await login(linked(), true);
      const who = await drive.who();
      if (who !== linked()) {
        forget();
        driveState();
        throw new Error(`\uC5F0\uACB0\uD55C \uACC4\uC815(${linked()})\uC774 \uC544\uB2CC ${who}(\uC73C)\uB85C \uB85C\uADF8\uC778\uD588\uC2B5\uB2C8\uB2E4`);
      }
      driveState();
    }
    const raw = mime(m, writer()?.email ?? "", pdfName(r), new Uint8Array(await pdf.arrayBuffer()));
    try {
      await sendMail(token(), raw);
    } catch (e) {
      if (/로그인이 풀|권한이 없/.test(e.message)) forget();
      throw e;
    }
    const at = `${(/* @__PURE__ */ new Date()).toLocaleString("ko-KR")}, ${to}`;
    local.set("esi.sent." + id, at);
    say(`\uBCF4\uB0C8\uC2B5\uB2C8\uB2E4: ${to}`);
    if (location.hash === "#mail-" + id) go("form-" + id);
  } catch (e) {
    set("Gmail\uB85C \uBC14\uB85C \uBCF4\uB0B4\uAE30", false);
    driveState();
    say(`\uBCF4\uB0B4\uC9C0 \uBABB\uD588\uC2B5\uB2C8\uB2E4. ${e.message}`, true);
    console.error(e);
  }
}
function defectsView() {
  const all = mine().inspections.flatMap((r) => moduleOf(r.module).defects(r).map((d) => ({ r, d }))).sort((a, b) => +a.d.fixed - +b.d.fixed || b.r.date.localeCompare(a.r.date));
  return `<header class="hero small"><h1>\uBD80\uC801\uD569</h1><p>\uBBF8\uC870\uCE58 ${all.filter((x) => !x.d.fixed).length}\uAC74</p></header><section>${all.map(({ r, d }) => `<a class="row" href="#rec-${esc(r.id)}"><span><b>${esc(d.label)}</b><small>${esc(r.customer.name)} \xB7 ${esc(r.date)} \xB7 ${esc(d.note || "\uB0B4\uC6A9 \uC5C6\uC74C")}</small></span><em class="tag ${d.fixed ? "" : "bad"}">${d.fixed ? "\uC870\uCE58 \uC644\uB8CC" : "\uBBF8\uC870\uCE58"}</em></a>`).join("") || '<p class="hint">\uB4F1\uB85D\uB41C \uBD80\uC801\uD569\uC774 \uC5C6\uC2B5\uB2C8\uB2E4.</p>'}</section>`;
}
var blank = () => ({ id: uid(), staff: me() && !me().desk && !me().admin ? me().id : only || (me() && !me().desk ? me().id : ""), name: "", no: "", volt: "22,900", kw: "", genKw: "", genVolt: "", solarKw: "", mult: "", contact: "", email: "", meter: "3\uC885", mode: "\uB300\uD589", banks: [{ name: "BANK1", kva: "" }], memo: "", updatedAt: "" });
function planHtml(c) {
  const p = visitPlan(c), out = [];
  const line = (t, l = "") => out.push(`<p class="${l ? `find ${l}` : "hint"}">${esc(t)}</p>`);
  out.push(`<p class="calc">${p.times ? `\uD544\uC694 \uD69F\uC218 \uC6D4 ${p.times}\uD68C${p.gap ? `, ${p.gap}\uC77C \uC774\uC0C1 \uAC04\uACA9` : ""}` : c.mode === "\uB300\uD589" ? "\uC218\uC804\uC804\uC555\uACFC \uC218\uC804\uC6A9\uB7C9\uC744 \uB123\uC73C\uBA74 \uD544\uC694 \uD69F\uC218\uAC00 \uB098\uC635\uB2C8\uB2E4" : "\uC0C1\uC8FC\uB294 \uBC95\uC5D0 \uC815\uD55C \uC6D4 \uBC29\uBB38 \uD69F\uC218\uAC00 \uC5C6\uC2B5\uB2C8\uB2E4"}</p>`);
  if (p.law) line(`\uBC95\uC815 \uCD5C\uC18C \uC6D4 ${p.law}\uD68C${p.contract ? ` \xB7 \uACC4\uC57D \uC6D4 ${p.contract}\uD68C` : ""} \xB7 \uAC00\uC911\uCE58 ${p.weight === null ? "\uC5C6\uC74C(\uBCC4\uD45C 9\uC5D0 \uAC1C\uC778\uB300\uD589\uC790 \uC810\uC218\uAC00 \uC5C6\uB294 \uC6A9\uB7C9)" : `${fmt(p.weight)}\uC810 (${agentOf(c)})`}`);
  if ((c.times ?? "").trim() && p.contract === null) line("\uACC4\uC57D \uD69F\uC218\uB294 1~31 \uC0AC\uC774\uC758 \uC815\uC218\uB85C \uC785\uB825\uD558\uC138\uC694. \uC9C0\uAE08\uC740 \uC4F0\uC9C0 \uC54A\uC2B5\uB2C8\uB2E4.", "warn");
  else if (p.law && p.contract && p.contract < p.law) line(`\uACC4\uC57D \uC6D4 ${p.contract}\uD68C\uB294 \uBC95\uC815 \uCD5C\uC18C ${p.law}\uD68C\uBCF4\uB2E4 \uC801\uC5B4 \uBC95\uC815 \uD69F\uC218\uB97C \uC501\uB2C8\uB2E4.`, "bad");
  if (p.over) line(`${agentOf(c)}\uB294 \uC218\uC6A9\uC124\uBE44 \uC6A9\uB7C9 ${fmt(p.over)} kW \uBBF8\uB9CC\uAE4C\uC9C0 \uB300\uD589\uD560 \uC218 \uC788\uC2B5\uB2C8\uB2E4. \uC6A9\uB7C9\uACFC \uAD00\uB9AC \uD615\uD0DC\uB97C \uD655\uC778\uD558\uC138\uC694.`, "warn");
  const who = staff.find((s) => s.id === c.staff && !s.gone);
  if (who && c.mode === "\uB300\uD589" && agentOf(c) === "\uB300\uD589\uC0AC\uC5C5\uC790") {
    const o = loads([...customers.filter((x) => x.id !== c.id), c], staff).offices.find((x) => x.office === officeOf(who)), m = o.people.find((x) => x.staff.id === who.id);
    line(`${who.name} \uB2F4\uB2F9 \uD569\uACC4 ${fmt(m.sum)} / ${PER_PERSON}\uC810${m.over ? ", \uD55C \uC0AC\uB78C \uD55C\uB3C4\uB97C \uB118\uC2B5\uB2C8\uB2E4" : ""}`, m.over ? "bad" : "");
    if (o.over) line(`${o.office} \uD569\uACC4 ${fmt(o.sum)} / ${fmt(o.limit)}\uC810, \uC0AC\uBB34\uC18C \uD55C\uB3C4\uB97C \uB118\uC2B5\uB2C8\uB2E4`, "bad");
  }
  return out.join("");
}
function weightHtml() {
  const w = loads(customers, staff), solo = customers.filter((c) => c.mode === "\uB300\uD589" && agentOf(c) === "\uAC1C\uC778\uB300\uD589\uC790"), alone = Math.round(solo.reduce((s, c) => s + (visitPlan(c).weight ?? 0), 0) * 10) / 10;
  const skip = (n) => n ? `, \uC6A9\uB7C9 \uBBF8\uB4F1\uB85D ${n}\uACF3 \uC81C\uC678` : "";
  const bar2 = (sum, limit, over) => `<span class="bar${over ? " over" : ""}"><i style="width:${Math.min(100, sum / limit * 100)}%"></i></span>`;
  const body = w.offices.map((o) => `<div class="load"><p><b>${esc(o.office)}</b> ${fmt(o.sum)} / ${fmt(o.limit)}\uC810 <small>${o.people.length}\uBA85 \xD7 ${PER_HEAD}\uC810 \xB7 ${o.n}\uACF3${skip(o.unknown)}</small></p>${bar2(o.sum, o.limit, o.over)}${o.over ? `<p class="find bad">\uC0AC\uBB34\uC18C \uD55C\uB3C4\uB97C ${fmt(o.sum - o.limit)}\uC810 \uB118\uC5C8\uC2B5\uB2C8\uB2E4.</p>` : ""}
    ${o.people.map((p) => `<div class="row"><span><b>${esc(p.staff.name)}</b><small>${fmt(p.sum)} / ${PER_PERSON}\uC810 \xB7 ${p.n}\uACF3${skip(p.unknown)}</small></span><em class="tag${p.over ? " bad" : ""}">${p.over ? `\uD55C\uB3C4 ${fmt(p.sum - PER_PERSON)}\uC810 \uB118\uC74C` : "\uD55C\uB3C4 \uC548"}</em></div>`).join("")}</div>`).join("");
  return `<section><h2>\uAC00\uC911\uCE58 \uD55C\uB3C4</h2>${body || `<p>${w.total.n ? `\uB300\uD589\uC0AC\uC5C5\uC790 \uAC00\uC911\uCE58 \uD569\uACC4 ${fmt(w.total.sum)}\uC810 \xB7 ${w.total.n}\uACF3${skip(w.total.unknown)}` : ""}</p><p class="hint">\uAD6C\uC131\uC6D0\uC744 \uB4F1\uB85D\uD558\uBA74 \uD55C\uB3C4\uC640 \uBE44\uAD50\uD569\uB2C8\uB2E4.</p>`}
  ${body && w.free.n ? `<p class="find warn">\uB2F4\uB2F9\uC790\uAC00 \uC5C6\uB294 \uC218\uC6A9\uAC00 ${w.free.n}\uACF3, ${fmt(w.free.sum)}\uC810${w.freeIn ? " (\uC0AC\uBB34\uC18C \uD569\uACC4\uC5D0\uB294 \uB4E4\uC5B4 \uC788\uC2B5\uB2C8\uB2E4)" : " (\uC5B4\uB290 \uC0AC\uBB34\uC18C\uC5D0\uB3C4 \uB4E4\uC5B4 \uC788\uC9C0 \uC54A\uC2B5\uB2C8\uB2E4)"}</p>` : ""}
  ${solo.length ? `<p class="find ${alone > PER_HEAD ? "bad" : "info"}">\uAC1C\uC778\uB300\uD589\uC790\uB85C \uB4F1\uB85D\uD55C ${solo.length}\uACF3 ${fmt(alone)} / ${PER_HEAD}\uC810${alone > PER_HEAD ? ", \uD55C\uB3C4\uB97C \uB118\uC5C8\uC2B5\uB2C8\uB2E4" : ""}</p>` : ""}
  <details class="base"><summary>\uD55C\uB3C4\uB294 \uC5B4\uB5BB\uAC8C \uC815\uD574\uC9C0\uB098\uC694?</summary><p>\uC2DC\uD589\uADDC\uCE59 \uBCC4\uD45C 9\uC5D0 \uB530\uB77C \uB300\uD589\uC0AC\uC5C5\uC790\uB294 \uC0AC\uBB34\uC18C\uB9C8\uB2E4 \uC18C\uC18D \uAE30\uC220\uC778\uB825 \uC218 \xD7 ${PER_HEAD}\uC810\uAE4C\uC9C0 \uB9E1\uC744 \uC218 \uC788\uACE0, \uD55C \uC0AC\uB78C\uC740 ${PER_PERSON}\uC810\uAE4C\uC9C0 \uB9E1\uC744 \uC218 \uC788\uC2B5\uB2C8\uB2E4. \uC810\uC218\uB294 \uC218\uC804\uC6A9\uB7C9\uC73C\uB85C\uB9CC \uC149\uB2C8\uB2E4. \uBC1C\uC804\uAE30, \uD0DC\uC591\uAD11, \uC804\uAE30\uC800\uC7A5\uC7A5\uCE58 \uC810\uC218\uB294 \uB4E4\uC5B4 \uC788\uC9C0 \uC54A\uC2B5\uB2C8\uB2E4.</p></details></section>`;
}
function customersView() {
  const e = editingCustomer;
  const f = (k, t, dec2 = false) => `<label class="fld"><span>${t}</span><i><input id="c-${k}" data-c="${k}" ${dec2 ? 'inputmode="decimal"' : ""} value="${esc(e[k])}"></i></label>`;
  return `<header class="hero small"><h1>\uC218\uC6A9\uAC00</h1><p>\uC6A9\uB7C9\uACFC \uBC30\uC728\uC740 \uC810\uAC80 \uB54C \uC790\uB3D9\uC73C\uB85C \uCC44\uC6CC\uC9D1\uB2C8\uB2E4.</p></header>
  ${e ? `<form id="cust" class="cust" novalidate><section><h2>${customers.some((c) => c.id === e.id) ? "\uC218\uC6A9\uAC00 \uC218\uC815" : "\uC0C8 \uC218\uC6A9\uAC00"}</h2><div class="grid">${f("name", "\uC0C1\uD638")}${f("no", "\uC218\uC6A9\uAC00\uBC88\uD638")}${f("volt", "\uC218\uC804\uC804\uC555 (V)", true)}${f("kw", "\uC218\uC804\uC6A9\uB7C9 (kW)", true)}${f("genVolt", "\uBC1C\uC804\uC804\uC555 (V)", true)}${f("genKw", "\uBC1C\uC804\uC6A9\uB7C9 (kW)", true)}${f("solarKw", "\uD0DC\uC591\uAD11 (kW)", true)}${f("mult", "\uACC4\uB7C9\uAE30 \uBC30\uC728", true)}
  <label class="fld"><span>\uACC4\uB7C9\uAE30 \uC885\uB958 (\uD55C\uC804 \uACE0\uC555\uC6A9)</span><i><select id="c-meter" data-c="meter"><option value="">\uBAA8\uB984\xB7\uADF8 \uBC16 (\uBC88\uD638\uB9CC \uAE30\uB85D)</option>${METER_TYPES.map((m) => `<option value="${esc(m.id)}" ${e.meter === m.id ? "selected" : ""}>${esc(m.id === m.use || m.id.includes(m.use) ? m.id : `${m.id} \xB7 ${m.use}`)}</option>`).join("")}</select></i></label>
  <label class="fld"><span>\uAD00\uB9AC \uD615\uD0DC</span><i><select id="c-mode" data-c="mode">${["\uB300\uD589", "\uC0C1\uC8FC"].map((m) => `<option ${e.mode === m ? "selected" : ""}>${m}</option>`).join("")}</select></i></label>
  <label class="fld"><span>\uB300\uD589\uD558\uB294 \uACF3</span><i><select id="c-agent" data-c="agent">${AGENTS.map((m) => `<option ${agentOf(e) === m ? "selected" : ""}>${m}</option>`).join("")}</select></i></label>
  ${boss() ? `<label class="fld"><span>\uB2F4\uB2F9 \uAD6C\uC131\uC6D0</span><i><select id="c-staff" data-c="staff"><option value="">\uC815\uD558\uC9C0 \uC54A\uC74C</option>${workers(staff).map((s) => `<option value="${esc(s.id)}" ${e.staff === s.id ? "selected" : ""}>${esc(s.name)} (${esc(officeOf(s))})</option>`).join("")}</select></i></label>` : ""}${f("times", "\uACC4\uC57D \uD69F\uC218 (\uC6D4, \uBE44\uC6B0\uBA74 \uBC95\uC815)", true)}${f("contact", "\uC218\uC6A9\uAC00 \uB2F4\uB2F9\uC790 \uC774\uB984")}</div><label class="fld"><span>\uB2F4\uB2F9\uC790 \uC774\uBA54\uC77C (\uC27C\uD45C\uB85C \uC5EC\uB7EC \uBA85)</span><i><input id="c-email" data-c="email" inputmode="email" autocapitalize="off" autocorrect="off" spellcheck="false" value="${esc(e.email)}"></i></label>
  <div id="c-plan" aria-live="polite">${planHtml(e)}</div>
  <details class="base" open><summary>\uACC4\uB7C9\uAE30 1\uC885, 2\uC885, 3\uC885\uC740 \uBB34\uC5C7\uC774 \uB2E4\uB978\uAC00\uC694?</summary><p>\uD55C\uC804 \uACE0\uC555 \uACC4\uB7C9\uAE30\uB294 \uACC4\uC57D\uC885\uBCC4\uC5D0 \uB530\uB77C \uD45C\uC2DC \uBC88\uD638\uAC00 \uB2E4\uB985\uB2C8\uB2E4. \uAC19\uC740 5\uBC88\uC774\uB77C\uB3C4 3\uC885\uC740 \uC720\uD6A8\uC804\uB825\uB7C9, 1\uC885\uC740 \uBB34\uD6A8\uC804\uB825\uB7C9\uC785\uB2C8\uB2E4. \uC804\uAE30\uC694\uAE08 \uCCAD\uAD6C\uC11C\uC758 \uACC4\uC57D\uC885\uBCC4\uC744 \uBCF4\uACE0 \uACE0\uB974\uC138\uC694.</p>
  <dl class="meters">${[...METER_TYPES].sort((a, b) => a.id.localeCompare(b.id, "ko")).map((m) => `<dt>${esc(m.id)}${m.id.includes(m.use) ? "" : ` <small>${esc(m.use)}</small>`}</dt><dd>${esc(m.about)}<br>\uC801\uB294 \uBC88\uD638: ${esc([...m.readings, ...m.peaks].map((x) => `${x.no}\uBC88 ${x.name}`).join(", "))}${m.peaks.length ? "" : ". \uCD5C\uB300\uC804\uB825\uACFC \uC5ED\uB960\uC740 \uBC88\uD638 \uC5C6\uC774 \uB530\uB85C \uC801\uC2B5\uB2C8\uB2E4."}</dd>`).join("")}<dt>\uBAA8\uB984\xB7\uADF8 \uBC16</dt><dd>\uC800\uC555 \uACC4\uB7C9\uAE30\uC774\uAC70\uB098 \uC885\uB958\uB97C \uBAA8\uB97C \uB54C \uACE0\uB985\uB2C8\uB2E4. \uBC88\uD638\uC758 \uB73B\uC744 \uC9D0\uC791\uD558\uC9C0 \uC54A\uACE0 4~8\uBC88 \uC9C0\uCE68\uB9CC \uC801\uC2B5\uB2C8\uB2E4.</dd></dl></details>
  <h3>\uBCC0\uC555\uAE30 \uBC45\uD06C</h3>${e.banks.map((b, i) => `<div class="grid bank"><label class="fld"><span>\uC774\uB984</span><i><input id="c-bn${i}" data-bn="${i}" value="${esc(b.name)}"></i></label><label class="fld"><span>\uC6A9\uB7C9 (kVA)</span><i><input id="c-bk${i}" data-bk="${i}" inputmode="decimal" value="${esc(b.kva)}"></i></label></div>`).join("")}
  <div class="acts"><button type="button" class="btn line" id="addbank">\uBC45\uD06C \uCD94\uAC00</button>${e.banks.length > 1 ? '<button type="button" class="btn line" id="delbank">\uB9C8\uC9C0\uB9C9 \uBC45\uD06C \uBE7C\uAE30</button>' : ""}</div>
  <label class="fld"><span>\uBA54\uBAA8</span><i><input id="c-memo" data-c="memo" value="${esc(e.memo)}"></i></label><div class="acts"><button type="button" class="btn line" id="cancelc">\uCDE8\uC18C</button><button class="btn">\uC800\uC7A5</button></div></section></form>` : '<section><button type="button" class="btn" id="newc">\uC0C8 \uC218\uC6A9\uAC00 \uB4F1\uB85D</button></section>'}
  <section>${mine().customers.map((c) => {
    const v = visitPlan(c);
    return `<button type="button" class="row" data-editc="${esc(c.id)}"><span><b>${esc(c.name)}</b><small>${esc(c.volt)} V \xB7 ${esc(c.kw || "-")} kW \xB7 \uBC30\uC728 ${esc(c.mult || "\uBBF8\uB4F1\uB85D")} \xB7 \uACC4\uB7C9\uAE30 ${esc(c.meter || "\uC885\uB958 \uBBF8\uB4F1\uB85D")}${v.times ? ` \xB7 \uC6D4 ${v.times}\uD68C${v.gap ? `, ${v.gap}\uC77C \uC774\uC0C1` : ""}${v.contract && v.contract > (v.law ?? 0) ? " (\uACC4\uC57D)" : ""}` : c.mode === "\uB300\uD589" ? " \xB7 \uC6A9\uB7C9 \uBBF8\uB4F1\uB85D" : ""}${v.weight !== null ? ` \xB7 ${fmt(v.weight)}\uC810` : ""}${((n) => n ? ` \xB7 \uB2F4\uB2F9 ${esc(n)}` : "")(staff.find((s) => s.id === c.staff && !s.gone)?.name)}${c.email ? " \xB7 \uC774\uBA54\uC77C \uB4F1\uB85D" : ""}${c.memo ? `<br>${esc(c.memo)}` : ""}</small></span><em class="tag">\uC218\uC815</em></button>`;
  }).join("") || '<p class="hint">\uB4F1\uB85D\uB41C \uC218\uC6A9\uAC00\uAC00 \uC5C6\uC2B5\uB2C8\uB2E4.</p>'}</section>`;
}
function whereHtml() {
  if (store.kind === "cloud") return "";
  const app = !!native(), n = inspections.length;
  return `<section id="where"><h2>\uC790\uB8CC\uAC00 \uC800\uC7A5\uB418\uB294 \uACF3</h2><dl class="where">
  <dt>\uC810\uAC80 \uAE30\uB85D, \uC0AC\uC9C4, \uC11C\uBA85, \uC218\uC6A9\uAC00\uC640 \uB2F4\uB2F9\uC790 \uC774\uBA54\uC77C</dt><dd>${app ? "\uC774 \uD734\uB300\uD3F0\uC758 \uC571 \uC804\uC6A9 \uC800\uC7A5 \uACF5\uAC04. \uD734\uB300\uD3F0\uC758 \uAD6C\uAE00 \uBC31\uC5C5\uC744 \uCF1C \uB450\uC5C8\uB2E4\uBA74 \uADF8 \uBC31\uC5C5\uC5D0\uB3C4 \uB4E4\uC5B4\uAC08 \uC218 \uC788\uC2B5\uB2C8\uB2E4" : onDrive() && linked() ? "\uC774 \uAE30\uAE30\uC758 \uBE0C\uB77C\uC6B0\uC800\uC640 \uB0B4 \uAD6C\uAE00 \uB4DC\uB77C\uC774\uBE0C" : "\uC9C0\uAE08 \uC4F0\uB294 \uC774 \uAE30\uAE30\uC758 \uBE0C\uB77C\uC6B0\uC800 \uC548. \uC778\uD130\uB137 \uC11C\uBC84\uB85C \uBCF4\uB0B4\uC9C0 \uC54A\uC2B5\uB2C8\uB2E4."}</dd>
  <dt>PDF\uC640 \uBC31\uC5C5 \uD30C\uC77C</dt><dd>${app ? "\uACF5\uC720 \uCC3D\uC5D0\uC11C \uACE0\uB978 \uACF3(\uB0B4 \uD30C\uC77C, \uCE74\uCE74\uC624\uD1A1, \uB4DC\uB77C\uC774\uBE0C \uB4F1)" : "\uD734\uB300\uD3F0\uC740 \uACF5\uC720 \uCC3D\uC5D0\uC11C \uACE0\uB978 \uACF3(\uB0B4 \uD30C\uC77C, \uCE74\uCE74\uC624\uD1A1, \uB4DC\uB77C\uC774\uBE0C \uB4F1), \uCEF4\uD4E8\uD130\uB294 \uB2E4\uC6B4\uB85C\uB4DC \uD3F4\uB354"}</dd>
  <dt>\uC9C0\uAE08 \uC800\uC7A5\uB41C \uC591</dt><dd>\uC218\uC6A9\uAC00 ${customers.length}\uACF3, \uC810\uAC80 \uAE30\uB85D ${n}\uAC74<span id="used"></span></dd></dl>
  <p class="hint">${app ? "\uC571\uC744 \uC9C0\uC6B0\uBA74 \uAE30\uB85D\uB3C4 \uD568\uAED8 \uC9C0\uC6CC\uC9D1\uB2C8\uB2E4." : onDrive() && linked() ? "\uAC19\uC740 \uAD6C\uAE00 \uACC4\uC815\uC73C\uB85C \uC5F0\uACB0\uD55C \uAE30\uAE30\uB07C\uB9AC \uAE30\uB85D\uC774 \uB9DE\uCDB0\uC9D1\uB2C8\uB2E4. \uB85C\uADF8\uC778\uC774 \uD480\uB9B0 \uB3D9\uC548 \uC801\uC740 \uAE30\uB85D\uC740 \uC774 \uAE30\uAE30\uC5D0\uB9CC \uC788\uB2E4\uAC00, \uB2E4\uC2DC \uB85C\uADF8\uC778\uD558\uBA74 \uC62C\uB77C\uAC11\uB2C8\uB2E4." : "\uAE30\uAE30\uC640 \uBE0C\uB77C\uC6B0\uC800\uB9C8\uB2E4 \uB530\uB85C \uC800\uC7A5\uB429\uB2C8\uB2E4. \uD06C\uB86C\uC5D0\uC11C \uC801\uC740 \uAE30\uB85D\uC740 \uB2E4\uB978 \uBE0C\uB77C\uC6B0\uC800\uB098 \uB2E4\uB978 \uD734\uB300\uD3F0\uC5D0\uC11C \uBCF4\uC774\uC9C0 \uC54A\uC2B5\uB2C8\uB2E4. \uBE0C\uB77C\uC6B0\uC800\uC758 \uC0AC\uC774\uD2B8 \uC790\uB8CC\uB97C \uC9C0\uC6B0\uAC70\uB098 \uC544\uC774\uD3F0\uC5D0\uC11C \uD648 \uD654\uBA74\uC758 \uC571\uC744 \uC9C0\uC6B0\uBA74 \uAE30\uB85D\uB3C4 \uC9C0\uC6CC\uC9D1\uB2C8\uB2E4."}</p></section>`;
}
async function showUsed() {
  if (store.kind !== "device" || !navigator.storage?.estimate) return;
  const [e, kept] = await Promise.all([navigator.storage.estimate(), navigator.storage.persisted?.() ?? false]), mb = (e.usage ?? 0) / 1e6, el = $("#used");
  if (el) el.textContent = ` (\uC774 \uC8FC\uC18C\uC758 \uC571\uB4E4\uC774 \uC4F0\uB294 \uACF5\uAC04 \uC57D ${mb < 0.1 ? "0.1" : fmt(mb, 1)} MB). ${kept ? "\uBE0C\uB77C\uC6B0\uC800\uAC00 \uC2A4\uC2A4\uB85C \uC9C0\uC6B0\uC9C0 \uC54A\uB3C4\uB85D \uBCF4\uD638\uB428" : "\uD648 \uD654\uBA74\uC5D0 \uC124\uCE58\uD558\uBA74 \uB354 \uC548\uC804\uD558\uAC8C \uBCF4\uAD00\uB429\uB2C8\uB2E4"}`;
}
function wipeHtml() {
  if (!store.wipe || !(customers.length || inspections.length || staff.length)) return "";
  const safe = linked() && token() && !waiting && !driveNote;
  return `<section><h2>\uC774 \uAE30\uAE30\uC758 \uAE30\uB85D \uC9C0\uC6B0\uAE30</h2><p>\uC5EC\uB7EC \uC0AC\uB78C\uC774 \uC4F0\uB294 \uAE30\uAE30\uC774\uAC70\uB098, \uAE30\uAE30\uB97C \uB118\uACA8\uC8FC\uAC70\uB098, \uB2E4\uB978 \uAD6C\uAE00 \uACC4\uC815\uC73C\uB85C \uBC14\uAFC0 \uB54C \uC501\uB2C8\uB2E4. \uC774 \uBE0C\uB77C\uC6B0\uC800\uC5D0 \uC788\uB294 \uC218\uC6A9\uAC00 ${customers.length}\uACF3, \uC810\uAC80 \uAE30\uB85D ${inspections.length}\uAC74\uACFC \uC0AC\uC9C4, \uC791\uC131 \uC911\uC778 \uB0B4\uC6A9\uC744 \uBAA8\uB450 \uC9C0\uC6C1\uB2C8\uB2E4.</p><p class="find warn">\uB418\uB3CC\uB9B4 \uC218 \uC5C6\uC2B5\uB2C8\uB2E4. ${safe ? "\uB4DC\uB77C\uC774\uBE0C\uC5D0 \uC62C\uB77C\uAC04 \uAE30\uB85D\uC740 \uADF8\uB300\uB85C \uC788\uACE0, \uB2E4\uC2DC \uC5F0\uACB0\uD558\uBA74 \uBC1B\uC544 \uC635\uB2C8\uB2E4." : linked() ? "\uB4DC\uB77C\uC774\uBE0C\uC5D0 \uC544\uC9C1 \uC62C\uB77C\uAC00\uC9C0 \uC54A\uC740 \uAE30\uB85D\uC774 \uC788\uC744 \uC218 \uC788\uC2B5\uB2C8\uB2E4. \uBA3C\uC800 \uB4DC\uB77C\uC774\uBE0C\uC5D0 \uB85C\uADF8\uC778\uD574 \uB9DE\uCD94\uC138\uC694." : "\uB4DC\uB77C\uC774\uBE0C\uB098 \uBC31\uC5C5 \uD30C\uC77C\uC5D0 \uC5C6\uB294 \uAE30\uB85D\uC740 \uC601\uC601 \uC0AC\uB77C\uC9D1\uB2C8\uB2E4. \uBA3C\uC800 \uBC31\uC5C5 \uD30C\uC77C\uC744 \uB9CC\uB4DC\uC138\uC694."}</p>
  <label class="fld"><span>\uC9C0\uC6B0\uB824\uBA74 "\uC9C0\uC6B0\uAE30"\uB77C\uACE0 \uC801\uC73C\uC138\uC694</span><i><input id="w-sure" data-hold autocomplete="off"></i></label><div class="acts"><button type="button" class="btn line" id="wipe">\uC774 \uAE30\uAE30\uC758 \uAE30\uB85D \uC9C0\uC6B0\uAE30</button></div></section>`;
}
var settingsHtml = () => `<section>${modules.map((m) => `<a class="row" href="#spec-${esc(m.id)}"><span><b>${esc(m.title)}</b><small>${esc(m.period)} \xB7 ${esc(m.form)} \xB7 <b>\uC591\uC2DD ${esc(m.version.ver)}</b> (${esc(m.version.date.replace(/-/g, "\u2011"))})</small></span><em class="tag">\uC591\uC2DD \uC815\uBCF4</em></a>`).join("")}${planned.map((m) => `<div class="row off"><span><b>${esc(m.title)}</b><small>${esc(m.period)} \xB7 ${esc(m.form)}</small></span><em class="tag draft">\uC608\uC815</em></div>`).join("")}</section><section><h2>\uD310\uC815 \uAE30\uC900</h2><p>${esc(STANDARD.id)}</p><p class="hint">\uD655\uC815\uD55C \uAE30\uB85D\uC5D0\uB294 \uB2F9\uC2DC \uAE30\uC900 \uC774\uB984\uC774 \uD568\uAED8 \uB0A8\uC2B5\uB2C8\uB2E4.</p></section>
  ${driveHtml(true)}${whereHtml()}${boss() ? backupBox() : '<section><h2>\uBC31\uC5C5</h2><p class="hint">\uBC31\uC5C5 \uB9CC\uB4E4\uAE30\uC640 \uAC00\uC838\uC624\uAE30, \uAE30\uAE30\uC758 \uAE30\uB85D \uC9C0\uC6B0\uAE30\uB294 \uAD00\uB9AC\uC790\uAC00 \uD569\uB2C8\uB2E4.</p></section>'}<section><h2>\uBC84\uC804 \uC815\uBCF4</h2><p><b>${VERSION}</b> (\uBC88\uD638 ${BUILD}) \xB7 ${RELEASED}</p><ul>${CHANGES.map((x) => `<li>${esc(x)}</li>`).join("")}</ul></section>`;
var backupBox = () => `<section><h2>\uBC31\uC5C5\uACFC \uC62E\uAE30\uAE30</h2><p>\uD734\uB300\uD3F0\uC744 \uBC14\uAFB8\uAC70\uB098 \uC783\uC5B4\uBC84\uB9B4 \uB54C\uB97C \uB300\uBE44\uD574 \uD55C \uB2EC\uC5D0 \uD55C \uBC88 \uBC31\uC5C5 \uD30C\uC77C\uC744 \uB9CC\uB4E4\uC5B4 \uB450\uC138\uC694. \uB2E4\uB978 \uAE30\uAE30\uB85C \uC62E\uAE38 \uB54C\uB294 \uADF8 \uAE30\uAE30\uC5D0\uC11C "\uBC31\uC5C5 \uAC00\uC838\uC624\uAE30"\uB97C \uB204\uB985\uB2C8\uB2E4.</p><p class="hint">${local.get("esi.backup") ? `\uB9C8\uC9C0\uB9C9 \uBC31\uC5C5: ${esc(local.get("esi.backup"))}` : "\uC774 \uAE30\uAE30\uC5D0\uC11C \uB9CC\uB4E0 \uBC31\uC5C5\uC774 \uC544\uC9C1 \uC5C6\uC2B5\uB2C8\uB2E4."}</p>${sealed ? `<form id="unlock" novalidate><p><b>\uC7A0\uAE34 \uBC31\uC5C5 \uD30C\uC77C\uC785\uB2C8\uB2E4.</b> \uB9CC\uB4E4 \uB54C \uC815\uD55C \uBE44\uBC00\uBC88\uD638\uB97C \uC801\uC73C\uC138\uC694.</p><label class="fld"><span>\uBC31\uC5C5 \uBE44\uBC00\uBC88\uD638</span><i><input id="u-pw" type="password" data-hold autocomplete="off"></i></label><div class="acts"><button type="button" class="btn line" id="unlockno">\uCDE8\uC18C</button><button class="btn">\uC5F4\uC5B4\uC11C \uAC00\uC838\uC624\uAE30</button></div></form>` : `<div class="grid"><label class="fld"><span>\uBC31\uC5C5 \uBE44\uBC00\uBC88\uD638 (${MIN_PASSWORD}\uC790 \uC774\uC0C1, \uC120\uD0DD)</span><i><input id="b-pw" type="password" data-hold autocomplete="new-password"></i></label><label class="fld"><span>\uBE44\uBC00\uBC88\uD638 \uD55C \uBC88 \uB354</span><i><input id="b-pw2" type="password" data-hold autocomplete="new-password"></i></label></div><p class="hint">\uBE44\uBC00\uBC88\uD638\uB97C \uBE44\uC6B0\uBA74 \uD30C\uC77C\uC744 \uBC1B\uC740 \uC0AC\uB78C\uC740 \uB204\uAD6C\uB098 \uC0C1\uD638, \uC774\uBA54\uC77C, \uC11C\uBA85\uC744 \uBCFC \uC218 \uC788\uC2B5\uB2C8\uB2E4. <b>\uBE44\uBC00\uBC88\uD638\uB97C \uC78A\uC73C\uBA74 \uC544\uBB34\uB3C4 \uC5F4 \uC218 \uC5C6\uC73C\uB2C8</b> \uB530\uB85C \uC801\uC5B4 \uB450\uC138\uC694.</p>`}<div class="acts"${sealed ? " hidden" : ""}><button type="button" class="btn" id="export" hidden>\uBC31\uC5C5 \uD30C\uC77C \uB9CC\uB4E4\uAE30</button><button type="button" class="btn line" id="import">\uBC31\uC5C5 \uAC00\uC838\uC624\uAE30</button><input id="backup" type="file" accept=".json,application/json" hidden></div></section>
  ${wipeHtml()}`;
var misses = 0;
var lockedUntil = 0;
var lastBoss = (id) => divided(staff) && !active3(staff).some((s) => s.admin && s.id !== id);
var gateView = () => `<header class="hero"><h1>\uB204\uAC00 \uC4F0\uC2DC\uB098\uC694?</h1><p>\uAD6C\uC131\uC6D0\uB9C8\uB2E4 \uC790\uAE30 \uC218\uC6A9\uAC00\uC640 \uC810\uAC80 \uAE30\uB85D\uB9CC \uBCF4\uC785\uB2C8\uB2E4.</p></header>
  <form id="gate" novalidate><section><label class="fld"><span>\uC774\uB984</span><i><select id="g-who">${active3(staff).map((s) => `<option value="${esc(s.id)}">${esc(s.name)}${s.admin ? " (\uAD00\uB9AC\uC790)" : ""}</option>`).join("")}</select></i></label>
  <label class="fld"><span>\uBE44\uBC00\uBC88\uD638 (\uC815\uD558\uC9C0 \uC54A\uC558\uC73C\uBA74 \uBE44\uC6CC \uB450\uC138\uC694)</span><i><input id="g-pin" type="password" data-hold autocomplete="off"></i></label><div class="acts"><button class="btn">\uB4E4\uC5B4\uAC00\uAE30</button></div>
  <p class="hint">\uBE44\uBC00\uBC88\uD638\uB97C \uC78A\uC73C\uBA74 \uAD00\uB9AC\uC790\uAC00 \uC0C8\uB85C \uC815\uD574 \uC904 \uC218 \uC788\uC2B5\uB2C8\uB2E4.</p></section></form>${driveHtml()}`;
function whoBar(v) {
  const m = me();
  if (!divided(staff) || !m || ["rec", "form", "mail", "scan", "spec"].includes(v)) return "";
  return `<div class="who"><span><b>${esc(m.name)}</b>${m.admin ? only ? ` \uAD00\uB9AC\uC790 \xB7 <b>${esc(nameOf2(only))}</b> \uC790\uB8CC\uB9CC \uBCF4\uB294 \uC911` : " \uAD00\uB9AC\uC790 \xB7 \uBAA8\uB450 \uBCF4\uB294 \uC911" : " \uB2D8\uC758 \uC790\uB8CC"}</span>${m.admin && only ? '<button type="button" data-only="">\uBAA8\uB450 \uBCF4\uAE30</button>' : ""}<button type="button" id="leave">\uB098\uAC00\uAE30</button></div>`;
}
function manageView(tab) {
  const split = divided(staff), tabs = [...boss() ? [["all", "\uD1B5\uD569 \uD604\uD669"]] : [], ["people", boss() ? "\uAD6C\uC131\uC6D0\xB7\uC791\uC131\uC790" : "\uB0B4 \uC815\uBCF4"], ["set", "\uC800\uC7A5\xB7\uC124\uC815"]], now = tabs.some((t) => t[0] === tab) ? tab : split && boss() ? "all" : "people";
  return `<header class="hero small"><h1>\uAD00\uB9AC</h1><p>${now === "all" ? `${+today().slice(5, 7)}\uC6D4 ${+today().slice(8)}\uC77C \uAE30\uC900 \uAD6C\uC131\uC6D0\uBCC4 \uC9C4\uD589 \uC0C1\uD669` : now === "people" ? "\uBA54\uC77C\uACFC \uC810\uAC80\uC790 \uCE78\uC5D0 \uB4E4\uC5B4\uAC00\uB294 \uC791\uC131\uC790 \uC815\uBCF4" : "\uC800\uC7A5 \uC704\uCE58, \uBC31\uC5C5, \uC591\uC2DD\uACFC \uBC84\uC804"}</p></header>
  <div class="tabs" role="group" aria-label="\uAD00\uB9AC \uBA54\uB274">${tabs.map(([k, t]) => `<a href="#modules-${k}"${k === now ? ' aria-current="page"' : ""}>${t}</a>`).join("")}</div>${now === "all" ? allHtml() : now === "people" ? peopleHtml() : settingsHtml()}`;
}
function allHtml() {
  const w = summary2({ customers, inspections }, staff, today()), t = w.total;
  if (!w.people.length) return '<section><p>\uAD6C\uC131\uC6D0\uC744 \uB4F1\uB85D\uD558\uACE0 \uC218\uC6A9\uAC00\uB9C8\uB2E4 \uB2F4\uB2F9\uC744 \uC815\uD558\uBA74, \uAD6C\uC131\uC6D0\uBCC4 \uC9C4\uD589 \uC0C1\uD669\uC774 \uC5EC\uAE30\uC5D0 \uBAA8\uC785\uB2C8\uB2E4.</p><a class="btn" href="#modules-people">\uAD6C\uC131\uC6D0 \uB4F1\uB85D</a></section>';
  const line = (d) => `<li><span><b>${esc(d.c.name)}</b><small>\uC6D4\uAC04 ${d.done} / ${d.need}\uD68C \xB7 \uC5F4\uD654\uC0C1 ${d.heat ? "\uC644\uB8CC" : "\uC804"} \xB7 \uC804\uC6D0\uD488\uC9C8 ${d.power ? "\uC644\uB8CC" : "\uC804"}${d.last ? ` \xB7 \uB9C8\uC9C0\uB9C9 ${esc(d.last)}` : ""}</small></span>${d.open ? `<em class="tag bad">\uBBF8\uC870\uCE58 ${d.open}</em>` : `<em class="tag${d.finished ? "" : " draft"}">${d.finished ? "\uC644\uB8CC" : "\uB0A8\uC74C"}</em>`}</li>`;
  const card = (s) => `<section class="mem"><div class="sh"><h2>${esc(s.staff?.name ?? "\uB2F4\uB2F9\uC774 \uC5C6\uB294 \uC218\uC6A9\uAC00")} <small>${s.staff ? esc(officeOf(s.staff)) : ""}</small></h2>${s.staff && divided(staff) ? `<button type="button" class="btn line" data-only="${esc(s.staff.id)}">\uC774 \uC790\uB8CC\uB9CC \uBCF4\uAE30</button>` : ""}</div>
    ${s.dues.length ? `<p>\uC218\uC6A9\uAC00 ${s.dues.length}\uACF3 \uC911 <b>${s.finished}\uACF3</b> \uC644\uB8CC \xB7 \uBC29\uBB38 ${s.done} / ${s.need}\uD68C</p><span class="bar"><i style="width:${s.need ? Math.min(100, s.done / s.need * 100) : 0}%"></i></span><p class="hint">\uBBF8\uC870\uCE58 \uBD80\uC801\uD569 ${s.open}\uAC74 \xB7 \uC774\uBC88 \uBD84\uAE30 \uC5F4\uD654\uC0C1 ${s.heat}\uACF3 \xB7 \uC62C\uD574 \uC804\uC6D0\uD488\uC9C8 ${s.power}\uACF3 \xB7 \uAC00\uC911\uCE58 ${fmt(s.weight)}\uC810${s.last ? ` \xB7 \uB9C8\uC9C0\uB9C9 \uC810\uAC80 ${esc(s.last)}` : ""}</p>
    <details><summary>\uC218\uC6A9\uAC00 ${s.dues.length}\uACF3 \uBCF4\uAE30</summary><ul>${[...s.dues].sort((a, b) => b.open - a.open || +a.finished - +b.finished).map(line).join("")}</ul></details>` : '<p class="hint">\uB9E1\uC740 \uC218\uC6A9\uAC00\uAC00 \uC5C6\uC2B5\uB2C8\uB2E4.</p>'}</section>`;
  return `<section class="total"><div><small>\uC218\uC6A9\uAC00</small><b>${t.dues.length}<i>\uACF3</i></b></div><div><small>\uC774\uBC88 \uB2EC \uC644\uB8CC</small><b>${t.finished}<i>\uACF3</i></b></div><div><small>\uB0A8\uC740 \uBC29\uBB38</small><b>${t.need - t.done}<i>\uD68C</i></b></div><div class="${t.open ? "bad" : ""}"><small>\uBBF8\uC870\uCE58 \uBD80\uC801\uD569</small><b>${t.open}<i>\uAC74</i></b></div></section>
  ${w.free.dues.length ? `<section><p class="find warn">\uB2F4\uB2F9\uC774 \uC5C6\uB294 \uC218\uC6A9\uAC00\uAC00 ${w.free.dues.length}\uACF3 \uC788\uC2B5\uB2C8\uB2E4. \uAD00\uB9AC\uC790\uC5D0\uAC8C\uB9CC \uBCF4\uC774\uB2C8, \uC218\uC6A9\uAC00 \uD654\uBA74\uC5D0\uC11C \uB2F4\uB2F9 \uAD6C\uC131\uC6D0\uC744 \uC815\uD558\uC138\uC694.</p></section>` : ""}<div class="mems">${w.people.map(card).join("")}${w.free.dues.length ? card(w.free) : ""}</div>`;
}
function peopleHtml() {
  const e = editingStaff, split = divided(staff), m = me(), list = boss() ? active3(staff) : m ? [m] : [], role = (s) => s.desk ? "\uAD00\uB9AC\uC790 (\uC810\uAC80 \uC548 \uD568)" : s.admin ? "\uAD6C\uC131\uC0AC\uC5C5\uC790 \uACB8 \uAD00\uB9AC\uC790" : "\uAD6C\uC131\uC0AC\uC5C5\uC790";
  const f = (k, t, v, more = "") => `<label class="fld"><span>${t}</span><i><input id="st-${k}" ${more} value="${esc(v)}"></i></label>`, pw = 'type="password" autocomplete="new-password"';
  if (e) return `<form id="staff" novalidate><section><h2>${staff.some((x) => x.id === e.id) ? "\uC815\uBCF4 \uC218\uC815" : "\uAD6C\uC131\uC6D0 \uB4F1\uB85D"}</h2><div class="grid">${f("name", "\uC774\uB984", e.name)}${f("office", "\uC0AC\uBB34\uC18C\xB7\uC0C1\uD638 (\uD55C \uACF3\uC774\uBA74 \uBE44\uC6CC\uB3C4 \uB429\uB2C8\uB2E4)", e.office, 'list="offices"')}${f("email", "\uC774\uBA54\uC77C (\uBA54\uC77C \uCC38\uC870\uC640 \uB05D\uC778\uC0AC)", e.email, 'inputmode="email" autocapitalize="off" autocorrect="off" spellcheck="false"')}${f("tel", "\uC804\uD654\uBC88\uD638 (\uBA54\uC77C \uB05D\uC778\uC0AC)", e.tel, 'inputmode="tel"')}
  ${boss() ? `<label class="fld"><span>\uC5ED\uD560</span><i><select id="st-role">${[["work", "\uAD6C\uC131\uC0AC\uC5C5\uC790"], ["both", "\uAD6C\uC131\uC0AC\uC5C5\uC790 \uACB8 \uAD00\uB9AC\uC790"], ["desk", "\uAD00\uB9AC\uC790 (\uC810\uAC80 \uC548 \uD568)"]].map(([v, t]) => `<option value="${v}" ${(e.desk ? "desk" : e.admin ? "both" : "work") === v ? "selected" : ""}>${t}</option>`).join("")}</select></i></label>` : ""}
  ${f("pin", `\uBE44\uBC00\uBC88\uD638 (${MIN_PIN}\uC790 \uC774\uC0C1${e.pin ? ", \uBE44\uC6B0\uBA74 \uADF8\uB300\uB85C" : ""})`, "", pw)}${f("pin2", "\uBE44\uBC00\uBC88\uD638 \uD55C \uBC88 \uB354", "", pw)}</div><datalist id="offices">${[...new Set(active3(staff).map(officeOf))].map((o) => `<option value="${esc(o)}">`).join("")}</datalist>
  <p class="hint">\uAD00\uB9AC\uC790\uB97C \uC815\uD558\uBA74 \uADF8\uB54C\uBD80\uD130 \uAD6C\uC131\uC6D0\uB9C8\uB2E4 \uC790\uAE30 \uC218\uC6A9\uAC00\uB9CC \uBCF4\uC774\uACE0, \uC571\uC744 \uC5F4 \uB54C \uC774\uB984\uACFC \uBE44\uBC00\uBC88\uD638\uB97C \uBB3B\uC2B5\uB2C8\uB2E4.</p>
  <div class="acts">${boss() && staff.some((x) => x.id === e.id) ? '<button type="button" class="btn line" id="gones">\uBA85\uB2E8\uC5D0\uC11C \uBE7C\uAE30</button>' : ""}<button type="button" class="btn line" id="cancels">\uCDE8\uC18C</button><button class="btn">\uC800\uC7A5</button></div></section></form>`;
  return `<section><h2>${boss() ? `\uAD6C\uC131\uC6D0 <small>${list.length}\uBA85</small>` : "\uB0B4 \uC815\uBCF4"}</h2>${list.map((s) => `<button type="button" class="row" data-edits="${esc(s.id)}"><span><b>${esc(s.name)}</b><small>${role(s)} \xB7 ${esc(officeOf(s))}<br>${esc(s.email || "\uC774\uBA54\uC77C \uBBF8\uB4F1\uB85D")} \xB7 ${esc(s.tel || "\uC804\uD654\uBC88\uD638 \uBBF8\uB4F1\uB85D")}${split && !s.pin ? " \xB7 \uBE44\uBC00\uBC88\uD638 \uC5C6\uC74C" : ""}</small></span><em class="tag">\uC218\uC815</em></button>`).join("") || '<p class="hint">\uAD6C\uC131\uC0AC\uC5C5\uC790\uB97C \uB4F1\uB85D\uD558\uBA74 \uC774\uB984, \uC774\uBA54\uC77C, \uC804\uD654\uBC88\uD638\uAC00 \uC810\uAC80\uD45C\uC640 \uBA54\uC77C\uC5D0 \uC790\uB3D9\uC73C\uB85C \uB4E4\uC5B4\uAC11\uB2C8\uB2E4.</p>'}
  ${boss() ? '<div class="acts"><button type="button" class="btn" id="news">\uAD6C\uC131\uC6D0 \uB4F1\uB85D</button></div>' : ""}</section>
  ${boss() && list.length ? `<section><h2>\uAC1C\uC778\uBCC4 \uAD6C\uBD84</h2><p>${split ? "\uCF1C\uC838 \uC788\uC2B5\uB2C8\uB2E4. \uAD6C\uC131\uC6D0\uC740 \uB2F4\uB2F9\uC73C\uB85C \uC815\uD574\uC9C4 \uC218\uC6A9\uAC00\uB9CC \uBCF4\uACE0, \uAD00\uB9AC\uC790\uB294 \uBAA8\uB450 \uBD05\uB2C8\uB2E4." : "\uAEBC\uC838 \uC788\uC2B5\uB2C8\uB2E4. \uD55C \uC0AC\uB78C\uC758 \uC5ED\uD560\uC744 \uAD00\uB9AC\uC790\uB85C \uBC14\uAFB8\uBA74 \uCF1C\uC9D1\uB2C8\uB2E4."}</p><p class="hint">\uC5EC\uB7EC \uAE30\uAE30\uC5D0\uC11C \uC4F0\uB824\uBA74 <b>\uBAA8\uB4E0 \uAE30\uAE30\uB97C \uAC19\uC740 \uAD6C\uAE00 \uACC4\uC815\uC758 \uB4DC\uB77C\uC774\uBE0C\uC5D0 \uC5F0\uACB0</b>\uD558\uC138\uC694. \uC11C\uBC84\uAC00 \uC5C6\uB294 \uC571\uC774\uB77C \uD654\uBA74\uC744 \uB098\uB204\uB294 \uAE30\uB2A5\uC774\uACE0, \uC5F0\uACB0\uD55C \uAE30\uAE30 \uC548\uC5D0\uB294 \uBAA8\uB4E0 \uAD6C\uC131\uC6D0\uC758 \uC790\uB8CC\uAC00 \uB4E4\uC5B4 \uC788\uC2B5\uB2C8\uB2E4. \uAD00\uB9AC\uC790 \uBE44\uBC00\uBC88\uD638\uB97C \uC78A\uC744 \uB54C\uB97C \uB300\uBE44\uD574 \uAD00\uB9AC\uC790\uB97C \uB450 \uBA85 \uB450\uB294 \uAC83\uC774 \uC548\uC804\uD569\uB2C8\uB2E4.</p>${split ? '<div class="acts"><button type="button" class="btn line" id="merge">\uAD6C\uBD84 \uB044\uAE30</button></div>' : ""}</section>` : ""}
  ${boss() ? weightHtml() : ""}`;
}
var dashPick = "";
var plantId = "";
var plantPick = { layer: "state", open: "" };
var plantCustomer = () => {
  const { customers: customers2, inspections: inspections2 } = mine();
  return customers2.find((c) => c.id === plantId) ?? customers2.find((c) => inspections2.some((r) => r.customerId === c.id && r.status === "done")) ?? customers2[0] ?? null;
};
function metersView() {
  const { customers: customers2, inspections: inspections2 } = mine(), pick2 = dashPick === SIM || customers2.some((c) => c.id === dashPick) ? dashPick : customers2.find((c) => inspections2.some((r) => r.customerId === c.id && r.module === "monthly" && r.status === "done"))?.id ?? customers2[0]?.id ?? SIM;
  if (pick2 === SIM) {
    const s = simulate(today().slice(0, 7));
    return dashboard(customers2, SIM, s.customer, s.recs);
  }
  return dashboard(customers2, pick2, customers2.find((c) => c.id === pick2), inspections2.filter((r) => r.customerId === pick2));
}
function showTip(e) {
  const hit = e.target.closest(".hit");
  if (!hit) return;
  const f = hit.closest("figure"), h = f.querySelector(".hair");
  f.querySelector(".tip").textContent = hit.dataset["tip"];
  h.setAttribute("x1", hit.dataset["x"]);
  h.setAttribute("x2", hit.dataset["x"]);
  h.setAttribute("visibility", "visible");
}
for (const t of ["pointerover", "click", "focusin"]) main.addEventListener(t, showTip);
$("#ver").textContent = `\uBC84\uC804 ${VERSION}`;
function route() {
  const h = location.hash.slice(1) || "home", i = h.indexOf("-");
  return i < 0 ? [h, ""] : [h.slice(0, i), h.slice(i + 1)];
}
function specPage(id) {
  const m = modules.find((x) => x.id === id);
  if (m) return specView(m);
  const r = edit?.rec.id === id && !edit.base ? edit.rec : mine().inspections.find((x) => x.id === id);
  return r ? specView(moduleOf(r.module), r) : '<p class="hint">\uC591\uC2DD\uC744 \uCC3E\uC9C0 \uBABB\uD588\uC2B5\uB2C8\uB2E4.</p>';
}
function render() {
  const [v, id] = route();
  if (!loaded.customers || !loaded.inspections || !loaded.staff) return;
  if (v !== "rec" && edit) void saveDraft();
  const gate = divided(staff) && !me();
  document.body.classList.toggle("gate", gate);
  if (gate) {
    document.documentElement.dataset["view"] = "gate";
    main.innerHTML = gateView();
    return;
  }
  main.innerHTML = whoBar(v) + (v === "rec" ? recordView(id) : v === "form" ? formView(id) : v === "mail" ? mailView(id) : v === "spec" ? specPage(id) : v === "defects" ? defectsView() : v === "customers" ? customersView() : v === "modules" ? manageView(id) : v === "scan" ? scanView() : v === "meters" ? metersView() : v === "plant" ? plantView(mine().customers, plantCustomer(), inspections, plantPick, today()) : home());
  document.documentElement.dataset["view"] = v;
  document.querySelectorAll("nav a").forEach((a) => a.toggleAttribute("aria-current", a.getAttribute("href") === "#" + (["rec", "form", "mail", "scan"].includes(v) ? "home" : v === "spec" ? modules.some((m) => m.id === id) ? "modules" : "home" : v)));
  if (v === "rec" && edit) {
    refresh();
    main.querySelectorAll("canvas[data-sign]").forEach(signPad);
    showPhotos();
    void loadPhotos(edit.rec).then(showPhotos);
  }
  if (v === "form") {
    const r = edit?.rec.id === id ? edit.rec : inspections.find((x) => x.id === id);
    if (r) void loadPhotos(r).then((y) => {
      if (y && location.hash === "#form-" + id) render();
    });
  }
  if (v === "mail") void mailReady(id);
  if (v === "modules") void showUsed().catch(() => {
  });
  if (v === "form" || v === "modules") void canExport().then((y) => {
    const b = $(v === "form" ? "#pdf" : "#export");
    if (y && b) b.hidden = false;
    const m = $("#mail");
    if (y && m) m.hidden = false;
  });
}
function refresh() {
  if (!edit) return;
  const ctx = context(edit.rec), mod = moduleOf(edit.rec.module), calc4 = mod.calc(ctx);
  main.querySelectorAll("[data-calc]").forEach((e) => e.textContent = calc4[e.dataset["calc"]] ?? "");
  main.querySelectorAll("[data-show]").forEach((e) => e.hidden = !calc4[e.dataset["show"]]);
  const f = mod.check(ctx), m = missingOf(edit.rec), todo = $("#todo");
  if (todo) todo.innerHTML = todoHtml(edit.rec);
  $("#check").innerHTML = `<h2>\uC790\uB3D9 \uD655\uC778</h2>${f.map((x) => x.key ? `<button type="button" class="find ${x.level}" data-jump="${esc(x.key)}">${esc(x.text)}</button>` : `<p class="find ${x.level}">${esc(x.text)}</p>`).join("") || '<p class="find ok">\uD655\uC778\uD560 \uBB38\uC81C\uAC00 \uC5C6\uC2B5\uB2C8\uB2E4.</p>'}`;
  $("#missing").innerHTML = m.length ? `<p class="hint">\uB0A8\uC740 \uCE78 ${m.length}\uAC1C</p><div class="chips">${m.slice(0, 6).map((x) => `<button type="button" data-jump="${esc(x.key)}">${esc(x.label)}</button>`).join("")}</div><label class="chk"><input type="checkbox" id="allow"> \uBE48\uCE78\uC744 \uB450\uACE0 \uD655\uC815\uD569\uB2C8\uB2E4</label>` : '<p class="hint">\uBAA8\uB4E0 \uCE78\uC744 \uCC44\uC6E0\uC2B5\uB2C8\uB2E4.</p>';
}
function touch() {
  if (!edit) return;
  edit.dirty = true;
  edit.rec.updatedAt = (/* @__PURE__ */ new Date()).toISOString();
  local.set("esi.edit." + edit.rec.id, JSON.stringify(edit));
  clearTimeout(timer);
  timer = window.setTimeout(saveDraft, 1200);
  status(edit.base ? "\uC815\uC815 \uB0B4\uC6A9\uC740 \uD655\uC815\uD560 \uB54C \uC800\uC7A5\uB429\uB2C8\uB2E4" : "\uC800\uC7A5 \uC911\u2026");
}
async function saveDraft() {
  clearTimeout(timer);
  const e = edit;
  if (!e || e.base || !e.dirty) return;
  const sent = structuredClone(e.rec);
  e.dirty = false;
  try {
    await store.put("inspections", sent);
    if (!e.dirty) {
      local.set("esi.edit." + sent.id, null);
      onDrive() ? driveState() : status("\uC800\uC7A5\uB428");
    }
  } catch (x) {
    e.dirty = true;
    status("\uC800\uC7A5\uD558\uC9C0 \uBABB\uD588\uC2B5\uB2C8\uB2E4. \uC774 \uAE30\uAE30\uC5D0 \uBCF4\uAD00 \uC911\uC785\uB2C8\uB2E4", true);
    console.error(x);
  }
}
async function confirmRecord(btn) {
  const e = edit;
  const mod = moduleOf(e.rec.module), miss = missingOf(e.rec);
  const reasonBox = $("#reason"), reason = reasonBox?.value.trim() ?? "";
  if (!e.rec.date) {
    say("\uC810\uAC80\uC77C\uC744 \uC785\uB825\uD558\uC138\uC694", true);
    jump("date");
    return;
  }
  if (e.base && !reason) {
    say("\uC815\uC815 \uC0AC\uC720\uB97C \uC785\uB825\uD558\uC138\uC694", true);
    reasonBox.focus();
    return;
  }
  if (e.base && !diff(e.base.data, e.rec.data, (k) => k).some((c) => !c.key.startsWith("sign.")) && e.base.date === e.rec.date) {
    say("\uBC14\uB010 \uB0B4\uC6A9\uC774 \uC5C6\uC2B5\uB2C8\uB2E4", true);
    return;
  }
  if (!e.base && e.rec.scan?.todo.length) {
    say(`\uC6D0\uBCF8\uACFC \uB300\uC870\uD558\uC9C0 \uC54A\uC740 \uAC12\uC774 ${e.rec.scan.todo.length}\uAC1C \uC788\uC2B5\uB2C8\uB2E4`, true);
    $("#todo")?.scrollIntoView({ block: "center" });
    return;
  }
  if (miss.length && !$("#allow")?.checked) {
    say(`\uB0A8\uC740 \uCE78\uC774 ${miss.length}\uAC1C \uC788\uC2B5\uB2C8\uB2E4`, true);
    jump(miss[0].key);
    return;
  }
  btn.disabled = true;
  clearTimeout(timer);
  try {
    if (!e.base) await saveDraft();
    const now = await store.get("inspections", e.rec.id);
    if (now && (now.rev !== e.rec.rev || now.status === "done" !== !!e.base)) throw new Error("\uB2E4\uB978 \uAE30\uAE30\uC5D0\uC11C \uBA3C\uC800 \uD655\uC815\uD588\uC2B5\uB2C8\uB2E4. \uBAA9\uB85D\uC5D0\uC11C \uB2E4\uC2DC \uC5EC\uC138\uC694.");
    const at = (/* @__PURE__ */ new Date()).toISOString();
    const rev = makeRevision(e.rec, e.base, mod, (e.base ? reason : e.rec.scan ? "\uC885\uC774 \uAE30\uB85D\uC5D0\uC11C \uC62E\uAE40" : "\uCD5C\uCD08 \uD655\uC815") + (miss.length ? ` (\uBE48\uCE78 ${miss.length}\uAC1C)` : ""), at);
    const done2 = { ...structuredClone(e.rec), status: "done", rev: rev.rev, standard: STANDARD.id, formVer: moduleOf(e.rec.module).version.ver, updatedAt: at, origin: e.rec.scan ? e.rec.origin : "" };
    await store.put("revisions", rev);
    await store.put("inspections", done2);
    local.set("esi.edit." + done2.id, null);
    edit = null;
    inspections = [...inspections.filter((x) => x.id !== done2.id), done2];
    if (!revisions.some((r) => r.id === rev.id)) revisions = [...revisions, rev];
    status("\uC800\uC7A5\uB428");
    say(`\uAC1C\uC815 ${rev.rev}\uB85C \uD655\uC815\uD588\uC2B5\uB2C8\uB2E4`);
    go("form-" + done2.id);
  } catch (x) {
    btn.disabled = false;
    say(`\uD655\uC815\uD558\uC9C0 \uBABB\uD588\uC2B5\uB2C8\uB2E4. ${x.message}`, true);
  }
}
function renewNeed(r, c) {
  const old = r.data["visit.need"] ?? "";
  return r.module !== "monthly" || old && old !== String(visitPlan(r.customer).times ?? "") ? r.data : { ...r.data, "visit.need": String(visitPlan(c).times ?? "") };
}
async function start(cid, mid) {
  const c = customers.find((x) => x.id === cid), mod = moduleOf(mid);
  const open = inspections.find((r) => r.customerId === cid && r.module === mod.id && r.status === "draft" && !r.scan);
  if (open) {
    say("\uC791\uC131 \uC911\uC778 \uAE30\uB85D\uC744 \uC5FD\uB2C8\uB2E4");
    go("rec-" + open.id);
    return;
  }
  const rec = { id: uid(), module: mod.id, customerId: cid, customer: structuredClone(c), date: today(), status: "draft", data: {}, rev: 0, standard: STANDARD.id, formVer: mod.version.ver, origin: "", updatedAt: (/* @__PURE__ */ new Date()).toISOString() };
  const ctx = context(rec);
  rec.data = mod.init(c, ctx.prev);
  rec.data["inspector"] = writer()?.name ?? local.get("esi.name") ?? "";
  if ("visit" in rec.data) rec.data["visit"] = String(ctx.siblings.filter((s) => s.date.slice(0, 7) === rec.date.slice(0, 7)).length + 1);
  inspections = [...inspections, rec];
  edit = { rec: structuredClone(rec), base: null, dirty: true };
  go("rec-" + rec.id);
  void saveDraft();
}
function jump(key2) {
  const e = document.getElementById("f-" + key2);
  e?.closest("details")?.setAttribute("open", "");
  e?.scrollIntoView({ block: "center" });
  if (e?.matches("input,select,textarea")) e.focus({ preventScroll: true });
  e?.classList.add("flash");
  setTimeout(() => e?.classList.remove("flash"), 1500);
}
function signPad(c) {
  const g2 = c.getContext("2d"), key2 = c.dataset["sign"];
  let on = false, moved = false;
  g2.lineWidth = 6;
  g2.lineCap = "round";
  g2.lineJoin = "round";
  g2.strokeStyle = "#1b3f9c";
  const v = edit?.rec.data[key2];
  if (v?.startsWith("data:image/png")) {
    const i = new Image();
    i.onload = () => g2.drawImage(i, 0, 0, c.width, c.height);
    i.src = v;
  }
  const at = (e) => {
    const r = c.getBoundingClientRect();
    return [(e.clientX - r.left) * c.width / r.width, (e.clientY - r.top) * c.height / r.height];
  };
  c.onpointerdown = (e) => {
    on = true;
    moved = false;
    try {
      c.setPointerCapture(e.pointerId);
    } catch {
    }
    g2.beginPath();
    g2.moveTo(...at(e));
  };
  c.onpointermove = (e) => {
    if (!on) return;
    moved = true;
    g2.lineTo(...at(e));
    g2.stroke();
  };
  c.onpointerup = c.onpointercancel = () => {
    if (!on) return;
    on = false;
    if (!moved || !edit) return;
    const s = document.createElement("canvas");
    s.width = 300;
    s.height = 110;
    s.getContext("2d").drawImage(c, 0, 0, 300, 110);
    edit.rec.data[key2] = s.toDataURL("image/png");
    touch();
    refresh();
  };
}
async function canExport() {
  const c = globalThis.claude;
  return !c?.use || !!native() || !!await c.use("downloads");
}
async function exportFile(name2, data) {
  const n = native();
  if (n) return n.share(name2, data);
  const claude = globalThis.claude;
  if (!claude?.use) return saveFile(name2, data);
  const d = await claude.use("downloads");
  if (!d) throw new Error("\uC774 \uD654\uBA74\uC5D0\uC11C\uB294 \uD30C\uC77C\uC744 \uC800\uC7A5\uD560 \uC218 \uC5C6\uC2B5\uB2C8\uB2E4");
  await d.save({ filename: name2, data });
  return true;
}
async function saveFile(name2, data) {
  const files = [new File([data], name2, { type: data.type })];
  if (matchMedia("(pointer: coarse)").matches && navigator.canShare?.({ files })) {
    try {
      await navigator.share({ files });
      return true;
    } catch (e) {
      if (e.name === "AbortError") return false;
    }
  }
  const a = document.createElement("a"), url = URL.createObjectURL(data);
  a.href = url;
  a.download = name2;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 6e4);
  say("\uD30C\uC77C\uC744 \uB0B4\uB824\uBC1B\uC558\uC2B5\uB2C8\uB2E4");
  return true;
}
async function allPhotos() {
  const out = [];
  for (const id of photoIds([...inspections, ...revisions])) {
    const p = await store.get("photos", id);
    if (!p) throw new Error("\uC0AC\uC9C4\uC744 \uC77D\uC9C0 \uBABB\uD588\uC2B5\uB2C8\uB2E4: " + id);
    out.push({ id, data: p.data });
  }
  return out;
}
async function addPhoto(t) {
  const file = t.files?.[0], key2 = t.dataset["photo"], rid = edit?.rec.id;
  if (!file || !rid) return;
  t.disabled = true;
  try {
    const p = { id: uid(), data: await shrink(file) };
    await store.put("photos", p);
    photos.set(p.id, p.data);
    if (edit?.rec.id !== rid) return;
    edit.rec.data[key2] = p.id;
    const no = "pno." + key2.split(".")[1], box = document.getElementById("f-" + no);
    if (key2.endsWith(".ir") && box && !box.value) box.value = edit.rec.data[no] = file.name.replace(/\.\w+$/, "");
    touch();
    refresh();
    showPhotos();
  } catch (x) {
    say(`\uC0AC\uC9C4\uC744 \uB123\uC9C0 \uBABB\uD588\uC2B5\uB2C8\uB2E4. ${x instanceof DOMException && x.name === "QuotaExceededError" ? "\uC774 \uBE0C\uB77C\uC6B0\uC800\uC758 \uC800\uC7A5 \uACF5\uAC04\uC774 \uCC3C\uC2B5\uB2C8\uB2E4." : x.message}`, true);
    console.error(x);
  } finally {
    t.disabled = false;
    t.value = "";
  }
}
main.addEventListener("input", (ev) => {
  const t = ev.target;
  if (t.id === "q") {
    search = t.value;
    const p = t.selectionStart;
    render();
    const q = $("#q");
    q.focus();
    try {
      q.setSelectionRange(p, p);
    } catch {
    }
    return;
  }
  if (editingCustomer) {
    const d = t.dataset;
    if (d["c"]) editingCustomer[d["c"]] = t.value;
    if (d["bn"]) editingCustomer.banks[+d["bn"]].name = t.value;
    if (d["bk"]) editingCustomer.banks[+d["bk"]].kva = t.value;
    if (d["c"]) $("#c-plan").innerHTML = planHtml(editingCustomer);
  }
  if (!edit) return;
  if (t.matches("[data-date]")) {
    edit.rec.date = t.value;
    seen(["date"]);
  } else if (t.dataset["k"]) {
    edit.rec.data[t.dataset["k"]] = t.type === "checkbox" ? t.checked ? "1" : "" : t.value;
    seen([t.dataset["k"]]);
    if (t.dataset["k"] === "inspector" && !edit.rec.scan) local.set("esi.name", t.value);
  } else return;
  touch();
  if (edit.rec.date) refresh();
});
var setPick = (key2, v) => {
  edit.rec.data[key2] = v;
  seen([key2]);
  main.querySelectorAll("[data-pick]").forEach((b) => {
    if (b.dataset["pick"] === key2) {
      b.setAttribute("aria-pressed", String(b.dataset["v"] === v));
      const d = b.closest(".item").querySelector(".defect");
      if (d) d.hidden = v !== "\xD7";
    }
  });
};
main.addEventListener("click", async (ev) => {
  const b = ev.target.closest("button");
  if (!b) return;
  const d = b.dataset;
  if (d["start"]) return void start(d["start"], d["mod"]);
  if (d["jump"]) return jump(d["jump"]);
  if (d["seen"] && edit) {
    seen(JSON.parse(d["seen"]));
    touch();
    refresh();
    return;
  }
  if (d["zoom"]) {
    const v = b.closest(".scanview"), z = Math.min(4, Math.max(1, +(v.dataset["z"] ?? 1) + +d["zoom"] * 0.5));
    v.dataset["z"] = String(z);
    v.style.setProperty("--z", String(z));
    return;
  }
  if (d["pick"] && edit) {
    setPick(d["pick"], edit.rec.data[d["pick"]] === d["v"] ? "" : d["v"]);
    touch();
    refresh();
    return;
  }
  if (d["na"] && edit) {
    edit.rec.data[d["na"]] = "/";
    $("#f-" + CSS.escape(d["na"])).value = "/";
    touch();
    refresh();
    return;
  }
  if (d["groupna"] && edit) {
    main.querySelectorAll(`[data-pick^="${d["groupna"]}."][data-v="/"],[data-na^="${d["groupna"]}."]`).forEach((x) => {
      const k = x.dataset["pick"] ?? x.dataset["na"];
      if (edit.rec.data[k]) return;
      if (x.dataset["na"]) {
        edit.rec.data[k] = "/";
        $("#f-" + CSS.escape(k)).value = "/";
      } else setPick(k, "/");
    });
    touch();
    refresh();
    return;
  }
  if (d["clear"] && edit) {
    delete edit.rec.data[d["clear"]];
    const c = $(`canvas[data-sign="${d["clear"]}"]`);
    c.getContext("2d").clearRect(0, 0, c.width, c.height);
    touch();
    refresh();
    return;
  }
  if (d["fill"] && edit) {
    const k = d["fill"], v = moduleOf(edit.rec.module).calc(context(edit.rec))["fill." + k];
    if (v) {
      edit.rec.data[k] = v;
      $("#f-" + CSS.escape(k)).value = v;
      touch();
      refresh();
    }
    return;
  }
  if (d["nophoto"] && edit) {
    delete edit.rec.data[d["nophoto"]];
    touch();
    refresh();
    showPhotos();
    return;
  }
  if (d["editc"]) {
    editingCustomer = structuredClone(customers.find((c) => c.id === d["editc"]));
    render();
    scrollTo(0, 0);
    return;
  }
  if (d["edits"] && (boss() || d["edits"] === me()?.id)) {
    editingStaff = structuredClone(staff.find((s) => s.id === d["edits"]));
    render();
    $("#st-name").focus();
    return;
  }
  if (d["copy"]) {
    const { ok } = emails($("#m-to").value);
    if (!ok.length) {
      say("\uBC1B\uB294 \uC0AC\uB78C \uC774\uBA54\uC77C\uC744 \uC801\uC73C\uC138\uC694", true);
      $("#m-to").focus();
      return;
    }
    try {
      await navigator.clipboard.writeText(ok.join(", "));
      say(`\uBCF5\uC0AC\uD588\uC2B5\uB2C8\uB2E4: ${ok.join(", ")}`);
    } catch {
      $("#m-to").select();
      say("\uC790\uB3D9\uC73C\uB85C \uBCF5\uC0AC\uD558\uC9C0 \uBABB\uD588\uC2B5\uB2C8\uB2E4. \uC120\uD0DD\uB41C \uC8FC\uC18C\uB97C \uAE38\uAC8C \uB20C\uB7EC \uBCF5\uC0AC\uD558\uC138\uC694", true);
    }
    return;
  }
  if (d["only"] !== void 0) {
    only = d["only"];
    go("home");
    scrollTo(0, 0);
    return;
  }
  if (b.id === "leave") {
    if (edit) await saveDraft();
    edit = null;
    editingCustomer = null;
    editingStaff = null;
    only = "";
    search = "";
    local.set("esi.me", null);
    go("home");
    return;
  }
  if (b.id === "merge") {
    if (!d["sure"]) {
      d["sure"] = "1";
      b.textContent = "\uBAA8\uB450\uAC00 \uC804\uCCB4 \uC790\uB8CC\uB97C \uBD05\uB2C8\uB2E4. \uD55C \uBC88 \uB354 \uB204\uB974\uC138\uC694";
      return;
    }
    try {
      for (const s of staff.filter((x) => x.admin)) {
        const row4 = { ...s, updatedAt: (/* @__PURE__ */ new Date()).toISOString() };
        delete row4.admin;
        await store.put("staff", row4);
        staff = staff.map((x) => x.id === row4.id ? row4 : x);
      }
      only = "";
      say("\uAC1C\uC778\uBCC4 \uAD6C\uBD84\uC744 \uAED0\uC2B5\uB2C8\uB2E4");
    } catch (x) {
      say("\uC800\uC7A5\uD558\uC9C0 \uBABB\uD588\uC2B5\uB2C8\uB2E4. \uB2E4\uC2DC \uB20C\uB7EC \uC8FC\uC138\uC694.", true);
      console.error(x);
    }
    render();
    return;
  }
  if (b.id === "news") {
    editingStaff = { id: uid(), name: "", office: "", updatedAt: "" };
    render();
    $("#st-name").focus();
    return;
  }
  if (b.id === "cancels") {
    editingStaff = null;
    render();
    return;
  }
  if (b.id === "gones") {
    if (lastBoss(editingStaff.id)) {
      say("\uAD00\uB9AC\uC790\uAC00 \uD55C \uBA85\uC740 \uC788\uC5B4\uC57C \uD569\uB2C8\uB2E4. \uB2E4\uB978 \uAD00\uB9AC\uC790\uB97C \uBA3C\uC800 \uC815\uD558\uC138\uC694", true);
      return;
    }
    const n = customers.filter((c) => c.staff === editingStaff.id).length;
    if (!d["sure"]) {
      d["sure"] = "1";
      b.textContent = n ? `\uB2F4\uB2F9 ${n}\uACF3\uC774 \uBE44\uC6CC\uC9D1\uB2C8\uB2E4. \uBE7C\uAE30` : "\uD55C \uBC88 \uB354 \uB204\uB974\uBA74 \uBE8D\uB2C8\uB2E4";
      return;
    }
    return void saveStaff({ ...editingStaff, gone: true }, "\uBA85\uB2E8\uC5D0\uC11C \uBE90\uC2B5\uB2C8\uB2E4");
  }
  if (b.id === "newc") {
    editingCustomer = blank();
    render();
    return;
  }
  if (b.id === "cancelc") {
    editingCustomer = null;
    render();
    return;
  }
  if (b.id === "addbank") {
    editingCustomer.banks.push({ name: `BANK${editingCustomer.banks.length + 1}`, kva: "" });
    render();
    return;
  }
  if (b.id === "delbank") {
    editingCustomer.banks.pop();
    render();
    return;
  }
  if (b.id === "export") {
    const p = $("#b-pw"), p2 = $("#b-pw2");
    if (p.value !== p2.value) {
      say("\uBE44\uBC00\uBC88\uD638 \uB450 \uCE78\uC774 \uC11C\uB85C \uB2E4\uB985\uB2C8\uB2E4", true);
      p2.focus();
      return;
    }
    if (p.value && p.value.length < MIN_PASSWORD) {
      say(`\uBE44\uBC00\uBC88\uD638\uB294 ${MIN_PASSWORD}\uC790 \uC774\uC0C1\uC73C\uB85C \uC801\uC73C\uC138\uC694`, true);
      p.focus();
      return;
    }
    b.disabled = true;
    try {
      let text = JSON.stringify(pack({ customers, inspections, revisions, staff, photos: await allPhotos() }));
      if (p.value) text = await lock(text, p.value);
      if (await exportFile(`\uC804\uAE30\uC810\uAC80_\uBC31\uC5C5_${today()}${p.value ? "_\uC7A0\uAE40" : ""}.json`, new Blob([text], { type: "application/json" }))) {
        local.set("esi.backup", today());
        p.value = p2.value = "";
        render();
      }
    } catch (x) {
      say("\uBC31\uC5C5 \uD30C\uC77C\uC744 \uB9CC\uB4E4\uC9C0 \uBABB\uD588\uC2B5\uB2C8\uB2E4. \uB2E4\uC2DC \uB20C\uB7EC \uC8FC\uC138\uC694.", true);
      console.error(x);
    }
    b.disabled = false;
    return;
  }
  if (b.id === "unlockno") {
    sealed = null;
    render();
    return;
  }
  if (b.id === "wipe") {
    if ($("#w-sure").value.trim() !== "\uC9C0\uC6B0\uAE30") {
      say('\uC9C0\uC6B0\uB824\uBA74 \uCE78\uC5D0 "\uC9C0\uC6B0\uAE30"\uB77C\uACE0 \uC801\uC73C\uC138\uC694', true);
      $("#w-sure").focus();
      return;
    }
    if (syncing) {
      say("\uB4DC\uB77C\uC774\uBE0C\uC5D0 \uB9DE\uCD94\uB294 \uC911\uC785\uB2C8\uB2E4. \uB05D\uB09C \uB4A4\uC5D0 \uB2E4\uC2DC \uB204\uB974\uC138\uC694", true);
      return;
    }
    b.disabled = true;
    clearTimeout(soon);
    clearTimeout(timer);
    edit = null;
    try {
      driveOff();
      await store.wipe();
      forgetLocal();
      say("\uC774 \uAE30\uAE30\uC758 \uAE30\uB85D\uC744 \uC9C0\uC6E0\uC2B5\uB2C8\uB2E4");
      setTimeout(() => {
        location.hash = "home";
        location.reload();
      }, 1200);
    } catch (x) {
      b.disabled = false;
      say("\uC9C0\uC6B0\uC9C0 \uBABB\uD588\uC2B5\uB2C8\uB2E4. \uB2E4\uC2DC \uB20C\uB7EC \uC8FC\uC138\uC694.", true);
      console.error(x);
    }
    return;
  }
  if (d["layer"] || d["node"]) {
    const jump2 = !!(d["layer"] && d["node"]), same = !jump2 && plantPick.open === d["node"];
    plantPick = { layer: d["layer"] ?? plantPick.layer, open: d["node"] ? same ? "" : d["node"] : plantPick.open };
    render();
    const back = $(d["node"] ? `.flow [data-node="${d["node"]}"]` : `.seg [data-layer="${d["layer"]}"]`);
    back?.focus({ preventScroll: !jump2 });
    if (jump2) back?.scrollIntoView({ block: "center" });
    return;
  }
  if (d["drive"] === "go") {
    b.disabled = true;
    return void driveGo();
  }
  if (d["drive"] === "yes") {
    b.disabled = true;
    return void driveGo(true);
  }
  if (d["drive"] === "no") {
    other = "";
    forget();
    drive.reset();
    driveState();
    render();
    return;
  }
  if (d["drive"] === "off") {
    driveOff();
    driveState();
    say("\uC5F0\uACB0\uC744 \uB04A\uC5C8\uC2B5\uB2C8\uB2E4. \uAE30\uB85D\uC740 \uC774 \uAE30\uAE30\uC640 \uB4DC\uB77C\uC774\uBE0C\uC5D0 \uADF8\uB300\uB85C \uC788\uC2B5\uB2C8\uB2E4. \uC5EC\uB7EC \uC0AC\uB78C\uC774 \uC4F0\uB294 \uAE30\uAE30\uB77C\uBA74 \uC544\uB798\uC5D0\uC11C \uC774 \uAE30\uAE30\uC758 \uAE30\uB85D\uC744 \uC9C0\uC6B0\uC138\uC694", true);
    render();
    return;
  }
  if (d["mail"]) return void mailGo(d["mail"]).catch((e) => {
    say("\uBA54\uC77C \uC571\uC744 \uC5F4\uC9C0 \uBABB\uD588\uC2B5\uB2C8\uB2E4", true);
    console.error(e);
  });
  if (b.id === "import") {
    $("#backup").click();
    return;
  }
  if (b.id === "pdf") {
    const r = edit?.rec.id === d["id"] && !edit.base ? edit.rec : inspections.find((x) => x.id === d["id"]);
    b.disabled = true;
    try {
      await exportFile(pdfName(r), await pdfOf(r));
    } catch (x) {
      say("PDF\uB97C \uC800\uC7A5\uD558\uC9C0 \uBABB\uD588\uC2B5\uB2C8\uB2E4. \uB2E4\uC2DC \uB20C\uB7EC \uC8FC\uC138\uC694.", true);
      console.error(x);
    }
    b.disabled = false;
  }
});
main.addEventListener("change", async (ev) => {
  const t = ev.target;
  if (t.id === "plantpick") {
    plantId = t.value;
    plantPick = { ...plantPick, open: "" };
    render();
    $("#plantpick")?.focus();
    return;
  }
  if (t.id === "dashpick") {
    dashPick = t.value;
    render();
    return;
  }
  if (t.dataset["photo"]) return void addPhoto(t);
  if (t.id !== "backup" || !t.files?.[0]) return;
  try {
    if (edit) await saveDraft();
    edit = null;
    const text = await t.files[0].text();
    t.value = "";
    if (isLocked(text)) {
      sealed = text;
      render();
      $("#u-pw")?.focus();
      return;
    }
    await restore(text);
  } catch (x) {
    say(`\uAC00\uC838\uC624\uC9C0 \uBABB\uD588\uC2B5\uB2C8\uB2E4. ${x.message}`, true);
  }
  t.value = "";
});
var sealed = null;
async function restore(text) {
  const file = readBackup(text), plan = merge({ customers, inspections, revisions, staff }, file);
  const wanted = new Set(photoIds([...plan.inspections, ...plan.revisions]));
  for (const p of file.photos) if (wanted.has(p.id) && !await store.get("photos", p.id)) {
    await store.put("photos", p);
    photos.set(p.id, p.data);
  }
  for (const r of plan.revisions) await store.put("revisions", r);
  for (const s of plan.staff) await store.put("staff", s);
  for (const c of plan.customers) await store.put("customers", c);
  for (const r of plan.inspections) await store.put("inspections", r);
  say(`\uC810\uAC80 \uAE30\uB85D ${plan.inspections.length}\uAC74, \uC218\uC6A9\uAC00 ${plan.customers.length}\uACF3, \uAD6C\uC131\uC6D0 ${plan.staff.length}\uBA85\uC744 \uAC00\uC838\uC654\uC2B5\uB2C8\uB2E4${plan.conflicts.length ? `. \uC591\uCABD\uC5D0\uC11C \uB2E4\uB974\uAC8C \uACE0\uCE5C ${plan.conflicts.length}\uAC74\uC740 \uADF8\uB300\uB85C \uB450\uC5C8\uC2B5\uB2C8\uB2E4: ${plan.conflicts.join(", ")}` : ""}`, plan.conflicts.length > 0);
}
function forgetLocal() {
  try {
    for (const k of Object.keys(localStorage)) if (k.startsWith("esi.") && k !== "esi.install") localStorage.removeItem(k);
  } catch {
  }
}
async function saveStaff(s, done2) {
  const was = local.get("esi.me"), self = me()?.id === s.id || !divided(staff) && !!s.admin;
  if (self) local.set("esi.me", ticket(s));
  try {
    const row4 = { ...s, updatedAt: (/* @__PURE__ */ new Date()).toISOString() };
    await store.put("staff", row4);
    staff = [...staff.filter((x) => x.id !== row4.id), row4];
    editingStaff = null;
    say(done2);
  } catch (x) {
    if (self) local.set("esi.me", was);
    say("\uAD6C\uC131\uC6D0\uC744 \uC800\uC7A5\uD558\uC9C0 \uBABB\uD588\uC2B5\uB2C8\uB2E4. \uB2E4\uC2DC \uB20C\uB7EC \uC8FC\uC138\uC694.", true);
    console.error(x);
  }
  render();
}
main.addEventListener("submit", async (ev) => {
  ev.preventDefault();
  const f = ev.target, btn = f.querySelector("button:not([type=button])");
  if (f.id === "rec") return void confirmRecord(btn);
  if (f.id === "unlock") {
    btn.disabled = true;
    try {
      const text = await unlock(sealed, $("#u-pw").value);
      sealed = null;
      await restore(text);
      render();
    } catch (x) {
      btn.disabled = false;
      say(`\uAC00\uC838\uC624\uC9C0 \uBABB\uD588\uC2B5\uB2C8\uB2E4. ${x.message}`, true);
      $("#u-pw")?.focus();
    }
    return;
  }
  if (f.id === "scan") return void startScan(btn);
  if (f.id === "gate") {
    const s = staff.find((x) => x.id === $("#g-who").value), pin = $("#g-pin"), wait = Math.ceil((lockedUntil - Date.now()) / 1e3);
    if (!s) {
      say("\uC774\uB984\uC744 \uACE0\uB974\uC138\uC694", true);
      return;
    }
    if (wait > 0) {
      say(`${wait}\uCD08 \uB4A4\uC5D0 \uB2E4\uC2DC \uD574 \uC8FC\uC138\uC694`, true);
      return;
    }
    btn.disabled = true;
    const ok = await checkPin(pin.value, s.pin);
    btn.disabled = false;
    if (!ok) {
      if (++misses >= 5) {
        misses = 0;
        lockedUntil = Date.now() + 3e4;
      }
      say("\uBE44\uBC00\uBC88\uD638\uAC00 \uB9DE\uC9C0 \uC54A\uC2B5\uB2C8\uB2E4", true);
      pin.value = "";
      pin.focus();
      return;
    }
    misses = 0;
    only = "";
    local.set("esi.me", ticket(s));
    go(s.admin ? "modules" : "home");
    return;
  }
  if (f.id === "staff") {
    const role = $("#st-role")?.value, pin = $("#st-pin").value;
    const s = { ...editingStaff, tel: $("#st-tel").value.trim(), ...role === void 0 ? {} : { admin: role !== "work", desk: role === "desk" }, name: $("#st-name").value.trim(), office: $("#st-office").value.trim(), email: $("#st-email").value.trim() };
    if (emails(s.email).bad.length) {
      say(`\uC774\uBA54\uC77C \uC8FC\uC18C\uB97C \uD655\uC778\uD558\uC138\uC694: ${emails(s.email).bad.join(", ")}`, true);
      $("#st-email").focus();
      return;
    }
    if (!s.name) {
      say("\uC774\uB984\uC744 \uC785\uB825\uD558\uC138\uC694", true);
      $("#st-name").focus();
      return;
    }
    if (staff.some((x) => !x.gone && x.id !== s.id && x.name === s.name && officeOf(x) === officeOf(s))) {
      say("\uAC19\uC740 \uC0AC\uBB34\uC18C\uC5D0 \uAC19\uC740 \uC774\uB984\uC774 \uC788\uC2B5\uB2C8\uB2E4. \uAD6C\uBD84\uB418\uAC8C \uC801\uC5B4 \uC8FC\uC138\uC694.", true);
      $("#st-name").focus();
      return;
    }
    if (!s.admin && lastBoss(s.id)) {
      say("\uAD00\uB9AC\uC790\uAC00 \uD55C \uBA85\uC740 \uC788\uC5B4\uC57C \uD569\uB2C8\uB2E4. \uB2E4\uB978 \uAD00\uB9AC\uC790\uB97C \uBA3C\uC800 \uC815\uD558\uC138\uC694", true);
      return;
    }
    if (s.desk && customers.some((c2) => c2.staff === s.id)) {
      say("\uB9E1\uC740 \uC218\uC6A9\uAC00\uAC00 \uC788\uC5B4 \uAD00\uB9AC\uB9CC \uD558\uB294 \uC0AC\uB78C\uC73C\uB85C \uBC14\uAFC0 \uC218 \uC5C6\uC2B5\uB2C8\uB2E4. \uC218\uC6A9\uAC00\uC758 \uB2F4\uB2F9\uC744 \uBA3C\uC800 \uBC14\uAFB8\uC138\uC694", true);
      return;
    }
    if (pin && pin.length < MIN_PIN) {
      say(`\uBE44\uBC00\uBC88\uD638\uB294 ${MIN_PIN}\uC790 \uC774\uC0C1\uC73C\uB85C \uC801\uC73C\uC138\uC694`, true);
      $("#st-pin").focus();
      return;
    }
    if (pin !== $("#st-pin2").value) {
      say("\uBE44\uBC00\uBC88\uD638 \uB450 \uCE78\uC774 \uC11C\uB85C \uB2E4\uB985\uB2C8\uB2E4", true);
      $("#st-pin2").focus();
      return;
    }
    if (s.admin && !s.pin && !pin) {
      say("\uAD00\uB9AC\uC790\uB294 \uBE44\uBC00\uBC88\uD638\uAC00 \uC788\uC5B4\uC57C \uD569\uB2C8\uB2E4", true);
      $("#st-pin").focus();
      return;
    }
    btn.disabled = true;
    try {
      if (pin) s.pin = await makePin(pin);
    } catch (x) {
      btn.disabled = false;
      say("\uBE44\uBC00\uBC88\uD638\uB97C \uB9CC\uB4E4\uC9C0 \uBABB\uD588\uC2B5\uB2C8\uB2E4. \uB2E4\uC2DC \uB20C\uB7EC \uC8FC\uC138\uC694.", true);
      console.error(x);
      return;
    }
    editingStaff = s;
    return void saveStaff(s, "\uAD6C\uC131\uC6D0\uC744 \uC800\uC7A5\uD588\uC2B5\uB2C8\uB2E4");
  }
  const c = editingCustomer;
  c.name = c.name.trim();
  if (!c.name) {
    say("\uC0C1\uD638\uB97C \uC785\uB825\uD558\uC138\uC694", true);
    $("#c-name").focus();
    return;
  }
  const bad = [["volt", "\uC218\uC804\uC804\uC555"], ["kw", "\uC218\uC804\uC6A9\uB7C9"], ["genVolt", "\uBC1C\uC804\uC804\uC555"], ["genKw", "\uBC1C\uC804\uC6A9\uB7C9"], ["solarKw", "\uD0DC\uC591\uAD11"], ["mult", "\uBC30\uC728"]].find(([k]) => (c[k] ?? "").trim() && num(c[k]) === null);
  if (bad) {
    say(`${bad[1]}\uC740 \uC22B\uC790\uB85C \uC785\uB825\uD558\uC138\uC694`, true);
    $("#c-" + bad[0]).focus();
    return;
  }
  if ((c.times ?? "").trim() && contractOf(c) === null) {
    say("\uACC4\uC57D \uD69F\uC218\uB294 1~31 \uC0AC\uC774\uC758 \uC815\uC218\uB85C \uC785\uB825\uD558\uC138\uC694", true);
    $("#c-times").focus();
    return;
  }
  if (emails(c.email).bad.length) {
    say(`\uC774\uBA54\uC77C \uC8FC\uC18C\uB97C \uD655\uC778\uD558\uC138\uC694: ${emails(c.email).bad.join(", ")}`, true);
    $("#c-email").focus();
    return;
  }
  btn.disabled = true;
  c.updatedAt = (/* @__PURE__ */ new Date()).toISOString();
  try {
    await store.put("customers", c);
    customers = [...customers.filter((x) => x.id !== c.id), c].sort((a, b) => a.name.localeCompare(b.name, "ko"));
    for (const r of inspections.filter((x) => x.customerId === c.id && x.status === "draft" && !x.scan)) {
      const n = { ...r, customer: structuredClone(c), data: renewNeed(r, c), updatedAt: (/* @__PURE__ */ new Date()).toISOString() };
      await store.put("inspections", n);
      inspections = inspections.map((x) => x.id === n.id ? n : x);
      if (edit?.rec.id === n.id) edit = null;
    }
    editingCustomer = null;
    say("\uC218\uC6A9\uAC00\uB97C \uC800\uC7A5\uD588\uC2B5\uB2C8\uB2E4");
    render();
  } catch (x) {
    btn.disabled = false;
    say("\uC218\uC6A9\uAC00\uB97C \uC800\uC7A5\uD558\uC9C0 \uBABB\uD588\uC2B5\uB2C8\uB2E4. \uB2E4\uC2DC \uB20C\uB7EC \uC8FC\uC138\uC694.", true);
    console.error(x);
  }
});
addEventListener("hashchange", () => {
  render();
  scrollTo(0, 0);
  main.classList.remove("enter");
  void main.offsetWidth;
  main.classList.add("enter");
});
main.addEventListener("animationend", (e) => {
  if (e.target === main) main.classList.remove("enter");
});
async function boot(kept) {
  if (kept?.edit) edit = kept.edit;
  if (kept?.editingCustomer) editingCustomer = kept.editingCustomer;
  const slow = setTimeout(() => {
    main.innerHTML = '<p class="hint">\uC800\uC7A5\uC18C \uC5F0\uACB0\uC774 \uB2A6\uC5B4\uC9C0\uACE0 \uC788\uC2B5\uB2C8\uB2E4. \uB85C\uADF8\uC778 \uC0C1\uD0DC\uC640 \uC778\uD130\uB137 \uC5F0\uACB0\uC744 \uD655\uC778\uD558\uC138\uC694.</p>';
  }, 1e4);
  try {
    store = await openStore();
  } catch (e) {
    clearTimeout(slow);
    status("\uC800\uC7A5\uC18C \uC624\uB958", true);
    main.innerHTML = '<p class="hint">\uC800\uC7A5\uB41C \uAE30\uB85D\uC744 \uC5F4\uC9C0 \uBABB\uD588\uC2B5\uB2C8\uB2E4. \uAE30\uB85D\uC774 \uC9C0\uC6CC\uC9C4 \uAC83\uC740 \uC544\uB2D9\uB2C8\uB2E4. \uB2E4\uB978 \uCC3D\uC744 \uBAA8\uB450 \uB2EB\uACE0 \uB2E4\uC2DC \uC5F4\uC5B4 \uC8FC\uC138\uC694.</p>';
    console.error(e);
    return;
  }
  const quiet = () => {
    const v = route()[0];
    return v === "rec" || v === "mail" || editingCustomer !== null || editingStaff !== null || document.activeElement?.id === "q" || typing();
  };
  const got = (k, set) => {
    const first = !loaded[k];
    set();
    loaded[k] = true;
    if (loaded.customers && loaded.inspections && loaded.staff) clearTimeout(slow);
    if (first || !quiet()) render();
  };
  const fail = (m) => {
    clearTimeout(slow);
    status("\uC800\uC7A5\uC18C \uC624\uB958", true);
    say(`\uC800\uC7A5\uC18C\uB97C \uC77D\uC9C0 \uBABB\uD588\uC2B5\uB2C8\uB2E4. ${m}`, true);
  };
  store.watch("customers", (r) => got("customers", () => customers = r.sort((a, b) => a.name.localeCompare(b.name, "ko"))), fail);
  store.watch("staff", (r) => got("staff", () => staff = r), fail);
  store.watch("inspections", (r) => got("inspections", () => inspections = r), fail);
  store.watch("revisions", (r) => got("revisions", () => revisions = r), fail);
  status(store.kind === "cloud" ? "\uC800\uC7A5\uB428" : "\uD734\uB300\uD3F0\uC5D0 \uC800\uC7A5");
  driveState();
  store.onWipe = () => {
    clearTimeout(soon);
    clearTimeout(timer);
    edit = null;
    location.hash = "home";
    location.reload();
  };
  if (onDrive()) {
    store.onPut = () => driveSoon();
    document.addEventListener("visibilitychange", () => {
      if (!document.hidden) driveSoon(500);
    });
    addEventListener("online", () => driveSoon(500));
  }
}
var hot = globalThis.claude?.hot;
hot?.snapshot?.(() => ({ edit, editingCustomer }));
if (hot?.ready) hot.ready(boot);
else void boot(hot?.data ?? {});

// src/web.ts
var bar = document.createElement("div");
bar.id = "pwa";
bar.hidden = true;
document.querySelector("#top").after(bar);
var show = (text, action, close) => {
  bar.replaceChildren(Object.assign(document.createElement("span"), { textContent: text }));
  for (const [t, f, c] of [...action ? [[action[0], action[1], "btn"]] : [], ...close ? [["\uB2EB\uAE30", () => {
    bar.hidden = true;
    close();
  }, "btn line"]] : []]) {
    const b = Object.assign(document.createElement("button"), { type: "button", textContent: t, className: c });
    b.onclick = f;
    bar.append(b);
  }
  bar.hidden = false;
};
var updating = false;
var standalone = matchMedia("(display-mode: standalone)").matches || navigator.standalone === true;
var off = () => {
  try {
    return localStorage.getItem("esi.install") === "no";
  } catch {
    return false;
  }
};
var never = () => {
  try {
    localStorage.setItem("esi.install", "no");
  } catch {
  }
};
if (!standalone && !off()) {
  addEventListener("beforeinstallprompt", (e) => {
    e.preventDefault();
    if (updating) return;
    show("\uD648 \uD654\uBA74\uC5D0 \uC124\uCE58\uD558\uBA74 \uC778\uD130\uB137\uC774 \uC5C6\uC5B4\uB3C4 \uC571\uCC98\uB7FC \uC4F8 \uC218 \uC788\uC2B5\uB2C8\uB2E4.", ["\uC124\uCE58", () => {
      bar.hidden = true;
      void e.prompt();
    }], never);
  });
  if (/iPhone|iPad|iPod/.test(navigator.userAgent) || navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1) show('\uC544\uC774\uD3F0\uC740 Safari\uC758 \uACF5\uC720 \uBC84\uD2BC\uC5D0\uC11C "\uD648 \uD654\uBA74\uC5D0 \uCD94\uAC00"\uB97C \uB204\uB974\uC138\uC694. \uCD94\uAC00\uD558\uC9C0 \uC54A\uC73C\uBA74 \uC624\uB798 \uC4F0\uC9C0 \uC54A\uC744 \uB54C \uAE30\uB85D\uC774 \uC9C0\uC6CC\uC9C8 \uC218 \uC788\uC2B5\uB2C8\uB2E4.', null, never);
}
addEventListener("appinstalled", () => {
  bar.hidden = true;
});
void navigator.storage?.persist?.();
async function worker() {
  const reg = await navigator.serviceWorker.register("sw.js");
  let asked = false;
  navigator.serviceWorker.addEventListener("controllerchange", () => {
    if (asked) location.reload();
  });
  const offer = () => {
    if (!reg.waiting || !navigator.serviceWorker.controller) return;
    updating = true;
    show("\uC0C8 \uBC84\uC804\uC774 \uC788\uC2B5\uB2C8\uB2E4.", ["\uC9C0\uAE08 \uBC14\uAFB8\uAE30", () => {
      asked = true;
      reg.waiting?.postMessage("go");
    }]);
  };
  reg.addEventListener("updatefound", () => {
    const w = reg.installing;
    w?.addEventListener("statechange", () => {
      if (w.state === "installed") offer();
    });
  });
  offer();
  document.addEventListener("visibilitychange", () => {
    if (!document.hidden) void reg.update().catch(() => {
    });
  });
}
if ("serviceWorker" in navigator && isSecureContext) void worker().catch((e) => console.warn("\uC624\uD504\uB77C\uC778 \uC900\uBE44\uB97C \uD558\uC9C0 \uBABB\uD588\uC2B5\uB2C8\uB2E4", e));

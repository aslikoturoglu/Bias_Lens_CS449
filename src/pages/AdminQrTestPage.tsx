import QRCode from "qrcode";
import { useEffect, useRef, useState } from "react";
import { Link } from "react-router";
import AdminGate from "../components/AdminGate.tsx";
import QrScannerView from "../components/QrScannerView.tsx";
import { lenses, scenarios } from "../content/scenarios.ts";
import { useDataStore } from "../data/context.tsx";
import type { Lighting, QrTrial } from "../data/types.ts";
import { downloadText } from "../lib/download.ts";

const CARD_OPTIONS: { value: string; label: string }[] = [
  { value: "any", label: "Any card" },
  ...scenarios.map((s) => ({ value: s.qr, label: `${s.id} — ${s.title}` })),
  ...lenses.map((l) => ({ value: l.qr, label: `${l.id} — ${l.name}` })),
];

const PASS_MIN_TRIALS = 10;
const PASS_MIN_ACCURACY_PCT = 95;
const PASS_MAX_MEAN_MS = 2000;

interface CardStats {
  expected: string;
  trials: number;
  accuracyPct: number;
  meanMs: number;
  maxMs: number;
  pass: boolean;
}

function summarizeByCard(trials: QrTrial[]): CardStats[] {
  const groups = new Map<string, QrTrial[]>();
  for (const t of trials) {
    if (t.expected === "any") continue;
    const list = groups.get(t.expected) ?? [];
    list.push(t);
    groups.set(t.expected, list);
  }
  return [...groups.entries()]
    .map(([expected, list]) => {
      const correctCount = list.filter((t) => t.correct).length;
      const accuracyPct = (correctCount / list.length) * 100;
      const meanMs = list.reduce((sum, t) => sum + t.ms, 0) / list.length;
      const maxMs = Math.max(...list.map((t) => t.ms));
      const pass =
        list.length >= PASS_MIN_TRIALS &&
        accuracyPct >= PASS_MIN_ACCURACY_PCT &&
        meanMs < PASS_MAX_MEAN_MS;
      return { expected, trials: list.length, accuracyPct, meanMs, maxMs, pass };
    })
    .sort((a, b) => a.expected.localeCompare(b.expected));
}

function labelFor(qr: string): string {
  return CARD_OPTIONS.find((o) => o.value === qr)?.label ?? qr;
}

function AdminQrTestDashboard() {
  const store = useDataStore();
  const [selectedCard, setSelectedCard] = useState("any");
  const [lighting, setLighting] = useState<Lighting>("normal");
  const [trialActive, setTrialActive] = useState(false);
  const [trials, setTrials] = useState<QrTrial[]>([]);
  const [lastResult, setLastResult] = useState<string | null>(null);
  const [showOnScreenQr, setShowOnScreenQr] = useState(false);
  const [mirrored, setMirrored] = useState(false);
  const [rawQrDataUrl, setRawQrDataUrl] = useState<string | null>(null);
  const trialStartRef = useRef<number | null>(null);
  const qrDataUrl =
    showOnScreenQr && selectedCard !== "any" ? rawQrDataUrl : null;

  useEffect(() => {
    store.listQrTrials().then(setTrials);
  }, [store]);

  useEffect(() => {
    if (!showOnScreenQr || selectedCard === "any") return;
    let cancelled = false;
    QRCode.toDataURL(selectedCard, { margin: 1, width: 240 }).then((url) => {
      if (!cancelled) setRawQrDataUrl(url);
    });
    return () => {
      cancelled = true;
    };
  }, [showOnScreenQr, selectedCard]);

  function handleStartTrial() {
    trialStartRef.current = Date.now();
    setLastResult(null);
    setTrialActive(true);
  }

  async function handleDecode(data: string) {
    if (!trialActive || trialStartRef.current === null) return;
    const elapsed = Date.now() - trialStartRef.current;
    const correct = selectedCard === "any" ? true : data === selectedCard;
    setTrialActive(false);
    const trial = await store.saveQrTrial({
      expected: selectedCard,
      decoded: data,
      correct,
      ms: elapsed,
      lighting,
      userAgent: navigator.userAgent,
    });
    setTrials((prev) => [...prev, trial]);
    setLastResult(
      `${correct ? "Correct" : "Mismatch"} · ${elapsed} ms · decoded "${data}"`,
    );
  }

  async function handleClear() {
    await store.clearQrTrials();
    setTrials([]);
    setLastResult(null);
  }

  async function handleExport() {
    downloadText("qr_test.csv", await store.exportQrTrialsCsv());
  }

  const perCard = summarizeByCard(trials);
  const overallTrials = perCard.reduce((sum, c) => sum + c.trials, 0);
  const overallCorrect = perCard.reduce(
    (sum, c) => sum + Math.round((c.accuracyPct / 100) * c.trials),
    0,
  );
  const overallAccuracyPct =
    overallTrials > 0 ? (overallCorrect / overallTrials) * 100 : 0;
  const overallMeanMs =
    overallTrials > 0
      ? perCard.reduce((sum, c) => sum + c.meanMs * c.trials, 0) / overallTrials
      : 0;
  const allPass = perCard.length > 0 && perCard.every((c) => c.pass);

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-[720px] flex-col gap-5 px-4 py-6 pb-[max(1.5rem,env(safe-area-inset-bottom))]">
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-bold text-slate-900">QR accuracy test</h1>
        <Link
          to="/admin"
          className="text-sm font-semibold text-slate-700 underline underline-offset-2"
        >
          Back to facilitator area
        </Link>
      </div>
      <p className="text-sm text-slate-600">
        Criterion: every card scanned 10 times, correct ID ≥ 95%, mean decode
        time &lt; 2 s.
      </p>

      <div className="flex flex-col gap-3 rounded-md border border-slate-200 p-3">
        <div className="flex flex-col gap-1.5">
          <label htmlFor="card" className="text-sm font-medium text-slate-900">
            Card
          </label>
          <select
            id="card"
            value={selectedCard}
            onChange={(e) => setSelectedCard(e.target.value)}
            disabled={trialActive}
            className="min-h-11 rounded-md border border-slate-300 px-3 text-base"
          >
            {CARD_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        </div>

        <div className="flex flex-col gap-1.5">
          <span className="text-sm font-medium text-slate-900">Lighting</span>
          <div className="flex gap-2">
            {(["normal", "dim"] as const).map((option) => (
              <button
                key={option}
                type="button"
                disabled={trialActive}
                onClick={() => setLighting(option)}
                className={`min-h-11 flex-1 rounded-md border px-3 text-sm font-medium capitalize ${
                  lighting === option
                    ? "border-slate-900 bg-slate-900 text-white"
                    : "border-slate-300 text-slate-700"
                }`}
              >
                {option}
              </button>
            ))}
          </div>
        </div>

        {selectedCard !== "any" && (
          <div className="flex flex-col gap-2">
            <label className="flex items-center gap-2 text-sm text-slate-700">
              <input
                type="checkbox"
                checked={showOnScreenQr}
                onChange={(e) => setShowOnScreenQr(e.target.checked)}
                className="h-4 w-4"
              />
              Show this card's QR on screen (for testing)
            </label>
            {showOnScreenQr && (
              <label className="flex items-center gap-2 text-sm text-slate-700">
                <input
                  type="checkbox"
                  checked={mirrored}
                  onChange={(e) => setMirrored(e.target.checked)}
                  className="h-4 w-4"
                />
                Mirrored (test flipped decoding)
              </label>
            )}
            {qrDataUrl && (
              <img
                src={qrDataUrl}
                alt={`QR code for ${labelFor(selectedCard)}`}
                className="mx-auto"
                style={mirrored ? { transform: "scaleX(-1)" } : undefined}
              />
            )}
          </div>
        )}

        {!trialActive ? (
          <button
            type="button"
            onClick={handleStartTrial}
            className="min-h-11 rounded-md bg-slate-900 px-4 text-sm font-semibold text-white"
          >
            Start trial
          </button>
        ) : (
          <QrScannerView
            active
            onDecode={(data) => void handleDecode(data)}
            instructionText="Scan the card now."
          />
        )}

        {lastResult && <p className="text-sm text-slate-700">{lastResult}</p>}
      </div>

      <div className="flex flex-col gap-2">
        <h2 className="text-base font-semibold text-slate-900">
          Results per card
        </h2>
        <div className="overflow-x-auto rounded-md border border-slate-200">
          <table className="w-full min-w-[560px] border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase tracking-wide text-slate-500">
                <th className="px-3 py-2">Card</th>
                <th className="px-3 py-2">Trials</th>
                <th className="px-3 py-2">Accuracy</th>
                <th className="px-3 py-2">Mean ms</th>
                <th className="px-3 py-2">Max ms</th>
                <th className="px-3 py-2">Pass</th>
              </tr>
            </thead>
            <tbody>
              {perCard.map((c) => (
                <tr key={c.expected} className="border-b border-slate-100">
                  <td className="px-3 py-2 text-slate-900">
                    {labelFor(c.expected)}
                  </td>
                  <td className="px-3 py-2 text-slate-700">{c.trials}</td>
                  <td className="px-3 py-2 text-slate-700">
                    {c.accuracyPct.toFixed(0)}%
                  </td>
                  <td className="px-3 py-2 text-slate-700">
                    {Math.round(c.meanMs)}
                  </td>
                  <td className="px-3 py-2 text-slate-700">
                    {Math.round(c.maxMs)}
                  </td>
                  <td className="px-3 py-2">{c.pass ? "✓ Pass" : "Fail"}</td>
                </tr>
              ))}
              {perCard.length === 0 && (
                <tr>
                  <td colSpan={6} className="px-3 py-6 text-center text-slate-500">
                    No trials recorded yet.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
        <p className="text-sm text-slate-700">
          Overall: {overallTrials} trials, {overallAccuracyPct.toFixed(0)}%
          accuracy, {Math.round(overallMeanMs)} ms mean —{" "}
          <strong>{allPass ? "all cards pass" : "not all cards pass yet"}</strong>
        </p>
      </div>

      <div className="flex gap-2">
        <button
          type="button"
          onClick={() => void handleExport()}
          className="min-h-11 rounded-md border border-slate-300 px-3 text-sm font-semibold text-slate-900"
        >
          Export qr_test.csv
        </button>
        <button
          type="button"
          onClick={() => void handleClear()}
          className="min-h-11 rounded-md border border-red-300 px-3 text-sm font-semibold text-red-700"
        >
          Clear results
        </button>
      </div>
    </main>
  );
}

export default function AdminQrTestPage() {
  return (
    <AdminGate>
      <AdminQrTestDashboard />
    </AdminGate>
  );
}

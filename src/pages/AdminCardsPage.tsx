import QRCode from "qrcode";
import { useEffect, useState, type CSSProperties } from "react";
import { Link } from "react-router";
import AdminGate from "../components/AdminGate.tsx";
import { lenses, scenarios, type Lens, type Scenario } from "../content/scenarios.ts";

const ALL_CODES: string[] = [
  ...scenarios.map((s) => s.qr),
  ...lenses.map((l) => l.qr),
];
const CHAMFER = "10mm";

function chunk<T>(items: T[], size: number): T[][] {
  const out: T[][] = [];
  for (let i = 0; i < items.length; i += size) out.push(items.slice(i, i + size));
  return out;
}

function cornerClipPath(notch: string): string | undefined {
  switch (notch) {
    case "top-left":
      return `polygon(${CHAMFER} 0, 100% 0, 100% 100%, 0 100%, 0 ${CHAMFER})`;
    case "top-right":
      return `polygon(0 0, calc(100% - ${CHAMFER}) 0, 100% ${CHAMFER}, 100% 100%, 0 100%)`;
    case "bottom-left":
      return `polygon(0 0, 100% 0, 100% 100%, ${CHAMFER} 100%, 0 calc(100% - ${CHAMFER}))`;
    case "bottom-right":
      return `polygon(0 0, 100% 0, 100% calc(100% - ${CHAMFER}), calc(100% - ${CHAMFER}) 100%, 0 100%)`;
    default:
      return undefined;
  }
}

function cornerRadiusStyle(notch: string): CSSProperties {
  switch (notch) {
    case "top-left":
      return { borderTopLeftRadius: CHAMFER };
    case "top-right":
      return { borderTopRightRadius: CHAMFER };
    case "bottom-left":
      return { borderBottomLeftRadius: CHAMFER };
    case "bottom-right":
      return { borderBottomRightRadius: CHAMFER };
    default:
      return {};
  }
}

function notchStyle(lens: Lens): CSSProperties {
  if (lens.notchShape === "round") return cornerRadiusStyle(lens.notch);
  if (lens.notchShape === "diagonal") {
    return { clipPath: cornerClipPath(lens.notch) };
  }
  return {};
}

function useQrDataUrls(codes: string[]): Record<string, string> {
  const [urls, setUrls] = useState<Record<string, string>>({});
  useEffect(() => {
    let cancelled = false;
    Promise.all(
      codes.map((code) =>
        QRCode.toDataURL(code, { margin: 1, width: 480 }).then(
          (url) => [code, url] as const,
        ),
      ),
    ).then((pairs) => {
      if (!cancelled) setUrls(Object.fromEntries(pairs));
    });
    return () => {
      cancelled = true;
    };
  }, [codes]);
  return urls;
}

function PageHeader({ page, total }: { page: number; total: number }) {
  return (
    <p className="mb-3 text-center text-[9px] uppercase tracking-wide text-slate-400">
      Bias Lens · Print page {page}/{total} · A4 at 100% scale (no
      fit-to-page) · Cut along the dashed lines
    </p>
  );
}

function ScenarioCard({
  scenario,
  qrUrl,
}: {
  scenario: Scenario;
  qrUrl?: string;
}) {
  return (
    <div
      className="flex flex-col overflow-hidden border border-dashed border-slate-400 bg-white"
      style={{ width: "90mm", height: "127mm" }}
    >
      <div className="bg-slate-900 px-3 py-2 text-white">
        <p className="text-[9px] font-semibold uppercase tracking-wide text-slate-300">
          Scenario card · {scenario.id}
        </p>
        <h2 className="text-base font-bold leading-tight">
          {scenario.title}
        </h2>
      </div>
      <div className="flex flex-1 flex-col gap-2 px-3 py-2">
        <p className="text-[9px] font-semibold uppercase tracking-wide text-slate-500">
          Prompt
        </p>
        <p className="text-xs text-slate-700">&ldquo;{scenario.prompt}&rdquo;</p>
        <div className="mt-auto flex flex-col items-center gap-1 pb-1">
          {qrUrl && (
            <img
              src={qrUrl}
              alt={`QR code for ${scenario.id}`}
              style={{ width: "32mm", height: "32mm" }}
            />
          )}
          <p className="text-center text-[10px] font-bold text-slate-900">
            Hold the phone over the QR code
          </p>
          <p className="text-center text-[8px] text-slate-500">
            Code: {scenario.id} · Bias Lens · CS449 Group 13
          </p>
        </div>
      </div>
    </div>
  );
}

function LensCard({ lens, qrUrl }: { lens: Lens; qrUrl?: string }) {
  const textColor = lens.textOnColor ?? "#0B1026";
  return (
    <div
      className="flex flex-col overflow-hidden border border-dashed border-slate-400 bg-white"
      style={{ width: "90mm", height: "127mm", ...notchStyle(lens) }}
    >
      <div
        className="flex flex-col gap-1 px-3 pb-3 pt-2"
        style={{ backgroundColor: lens.color, color: textColor, flex: "0 0 56%" }}
      >
        <p className="text-center text-[9px] font-semibold uppercase tracking-wide">
          Lens card · {lens.id}
        </p>
        <span
          aria-hidden="true"
          className="flex flex-1 items-center justify-center text-5xl"
        >
          {lens.symbol}
        </span>
        <h2 className="text-center text-lg font-bold">{lens.name}</h2>
      </div>
      <div className="flex flex-1 flex-col items-center gap-2 px-3 py-2">
        <p className="text-center text-xs text-slate-700">{lens.definition}</p>
        <div className="mt-auto flex flex-col items-center gap-1 pb-1">
          {qrUrl && (
            <img
              src={qrUrl}
              alt={`QR code for ${lens.id}`}
              style={{ width: "32mm", height: "32mm" }}
            />
          )}
          <p className="text-center text-[8px] text-slate-500">
            Code: {lens.id} · Notch: {lens.notch.replace("-", " ")}
          </p>
        </div>
      </div>
    </div>
  );
}

function PrintPages({ qrUrls }: { qrUrls: Record<string, string> }) {
  const scenarioPages = chunk(scenarios, 4);
  const totalPages = scenarioPages.length + 1;

  return (
    <div className="overflow-x-auto print:overflow-visible">
      <div className="mx-auto flex w-fit flex-col gap-10 print:gap-0">
        {scenarioPages.map((page, pageIndex) => (
          <div
            key={pageIndex}
            className={
              pageIndex < totalPages - 1 ? "print:break-after-page" : undefined
            }
          >
            <PageHeader page={pageIndex + 1} total={totalPages} />
            <div
              className="grid gap-[6mm]"
              style={{ gridTemplateColumns: "repeat(2, 90mm)" }}
            >
              {page.map((scenario) => (
                <ScenarioCard
                  key={scenario.id}
                  scenario={scenario}
                  qrUrl={qrUrls[scenario.qr]}
                />
              ))}
            </div>
          </div>
        ))}

        <div>
          <PageHeader page={totalPages} total={totalPages} />
          <div
            className="grid gap-[6mm]"
            style={{ gridTemplateColumns: "repeat(2, 90mm)" }}
          >
            {lenses.map((lens) => (
              <LensCard key={lens.id} lens={lens} qrUrl={qrUrls[lens.qr]} />
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

function SingleQrView({ qrUrls }: { qrUrls: Record<string, string> }) {
  const [selected, setSelected] = useState(ALL_CODES[0]);
  const url = qrUrls[selected];

  return (
    <div className="flex flex-col items-center gap-4">
      <label className="flex flex-col gap-1.5 text-sm font-medium text-slate-900">
        Card
        <select
          value={selected}
          onChange={(e) => setSelected(e.target.value)}
          className="min-h-11 rounded-md border border-slate-300 px-3 text-base"
        >
          {ALL_CODES.map((code) => (
            <option key={code} value={code}>
              {code}
            </option>
          ))}
        </select>
      </label>
      {url && (
        <img
          src={url}
          alt={`QR code for ${selected}`}
          className="h-auto w-64 max-w-full"
        />
      )}
      <p className="text-sm text-slate-600">
        Point a phone's camera at the screen to test scanning without a
        printed card.
      </p>
    </div>
  );
}

function AdminCardsDashboard() {
  const qrUrls = useQrDataUrls(ALL_CODES);
  const [mode, setMode] = useState<"print" | "single">("print");

  return (
    <main className="mx-auto flex w-full max-w-[900px] flex-col gap-4 px-4 py-6 pb-[max(1.5rem,env(safe-area-inset-bottom))] print:max-w-none print:p-0">
      <div className="flex flex-wrap items-center justify-between gap-2 print:hidden">
        <h1 className="text-xl font-bold text-slate-900">Card print page</h1>
        <Link
          to="/admin"
          className="text-sm font-semibold text-slate-700 underline underline-offset-2"
        >
          Back to facilitator area
        </Link>
      </div>

      <div className="flex flex-wrap items-center gap-2 print:hidden">
        <button
          type="button"
          onClick={() => setMode("print")}
          className={`min-h-11 rounded-md border px-3 text-sm font-semibold ${
            mode === "print"
              ? "border-slate-900 bg-slate-900 text-white"
              : "border-slate-300 text-slate-900"
          }`}
        >
          Print layout
        </button>
        <button
          type="button"
          onClick={() => setMode("single")}
          className={`min-h-11 rounded-md border px-3 text-sm font-semibold ${
            mode === "single"
              ? "border-slate-900 bg-slate-900 text-white"
              : "border-slate-300 text-slate-900"
          }`}
        >
          Show single QR
        </button>
        {mode === "print" && (
          <button
            type="button"
            onClick={() => window.print()}
            className="min-h-11 rounded-md border border-slate-300 px-3 text-sm font-semibold text-slate-900"
          >
            Print
          </button>
        )}
      </div>

      {mode === "print" ? (
        <PrintPages qrUrls={qrUrls} />
      ) : (
        <SingleQrView qrUrls={qrUrls} />
      )}
    </main>
  );
}

export default function AdminCardsPage() {
  return (
    <AdminGate>
      <AdminCardsDashboard />
    </AdminGate>
  );
}

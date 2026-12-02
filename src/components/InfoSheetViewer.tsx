import { infoSheetText } from "../content/infoSheet.ts";

function toParagraphs(text: string): string[] {
  return text
    .split(/\n{2,}/)
    .map((p) => p.trim())
    .filter(Boolean);
}

const NUMBERED_HEADING = /^\d+\.\s+.+$/;

export default function InfoSheetViewer() {
  const paragraphs = toParagraphs(infoSheetText);
  return (
    <div className="space-y-3 text-sm leading-relaxed text-slate-700">
      {paragraphs.map((paragraph, i) => {
        if (paragraph.startsWith("# ")) {
          return (
            <h1 key={i} className="text-xl font-bold text-slate-900">
              {paragraph.slice(2)}
            </h1>
          );
        }
        if (NUMBERED_HEADING.test(paragraph)) {
          return (
            <h2 key={i} className="text-base font-semibold text-slate-900">
              {paragraph}
            </h2>
          );
        }
        return (
          <p key={i} className="whitespace-pre-line">
            {paragraph}
          </p>
        );
      })}
    </div>
  );
}

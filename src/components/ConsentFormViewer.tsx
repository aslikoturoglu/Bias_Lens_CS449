import { consentFormAppText } from "../content/consentText.ts";

function toParagraphs(markdown: string): string[] {
  return markdown
    .split(/\n{2,}/)
    .map((p) => p.trim())
    .filter(Boolean);
}

const LEAD_SENTENCE = /^([^.?]*[.?])\s*(.*)$/s;

export default function ConsentFormViewer() {
  const paragraphs = toParagraphs(consentFormAppText);
  return (
    <div className="space-y-3 text-sm leading-relaxed text-slate-700">
      {paragraphs.map((paragraph, i) => {
        if (paragraph.startsWith("# ")) {
          return (
            <h2 key={i} className="text-base font-semibold text-slate-900">
              {paragraph.slice(2)}
            </h2>
          );
        }
        const match = LEAD_SENTENCE.exec(paragraph);
        if (match && match[2]) {
          return (
            <p key={i}>
              <strong className="text-slate-900">{match[1]}</strong>{" "}
              {match[2]}
            </p>
          );
        }
        return <p key={i}>{paragraph}</p>;
      })}
    </div>
  );
}

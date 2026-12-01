export type CsvCell = string | number | boolean | null | undefined;

function escapeCell(value: CsvCell): string {
  if (value === null || value === undefined) return "";
  const str = String(value);
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

/**
 * UTF-8 BOM + CRLF rows so Excel opens the file with correct encoding
 * (needed for Turkish characters) instead of guessing Latin-1.
 */
export function toCsv(headers: string[], rows: CsvCell[][]): string {
  const lines = [headers, ...rows].map((row) =>
    row.map(escapeCell).join(","),
  );
  return "﻿" + lines.join("\r\n") + "\r\n";
}

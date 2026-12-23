import { crc32 } from "node:zlib";
import { describe, expect, it } from "vitest";
import { xlsxFile } from "./xlsx.ts";

/** Reads the archive back through its directory, checking every checksum. */
function unzip(bytes: Uint8Array): Map<string, string> {
  const view = new DataView(bytes.buffer);
  const end = bytes.length - 22;
  expect(view.getUint32(end, true)).toBe(0x06054b50);
  const files = new Map<string, string>();
  let at = view.getUint32(end + 16, true);
  for (let i = 0; i < view.getUint16(end + 10, true); i++) {
    const size = view.getUint32(at + 24, true);
    const nameLength = view.getUint16(at + 28, true);
    const start = view.getUint32(at + 42, true) + 30 + nameLength;
    const data = bytes.slice(start, start + size);
    expect(view.getUint32(at + 16, true)).toBe(crc32(data));
    const name = new TextDecoder().decode(bytes.slice(at + 46, at + 46 + nameLength));
    files.set(name, new TextDecoder().decode(data));
    at += 46 + nameLength;
  }
  return files;
}

describe("xlsxFile", () => {
  const files = unzip(
    xlsxFile([
      { name: "People", widths: [8, 20], rows: [["ID", "Name"], ["P001", "Çağrı Ş"]] },
      { name: "Details", widths: [8], rows: [["Text"], ["=1+1 & <b>\u0007"], [12.5], [null]] },
    ]),
  );

  it("writes one part per sheet and lists them in the workbook", () => {
    expect([...files.keys()]).toContain("xl/worksheets/sheet2.xml");
    expect(files.get("xl/workbook.xml")).toMatch(/name="People".*name="Details"/);
  });

  it("keeps Turkish letters, and stores typed text as text, never as a formula", () => {
    expect(files.get("xl/worksheets/sheet1.xml")).toContain("Çağrı Ş");
    const details = files.get("xl/worksheets/sheet2.xml");
    expect(details).toContain(">=1+1 &amp; &lt;b&gt;</t>");
    expect(details).toContain("<v>12.5</v>");
    expect(details).not.toContain("<f>");
  });
});

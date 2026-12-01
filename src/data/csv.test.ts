import { describe, expect, it } from "vitest";
import { toCsv } from "./csv.ts";

describe("toCsv", () => {
  it("starts with a UTF-8 BOM", () => {
    const csv = toCsv(["a"], [["1"]]);
    expect(csv.charCodeAt(0)).toBe(0xfeff);
  });

  it("joins rows with CRLF", () => {
    const csv = toCsv(["a", "b"], [["1", "2"]]);
    expect(csv).toBe("﻿a,b\r\n1,2\r\n");
  });

  it("quotes cells containing commas, quotes or newlines", () => {
    const csv = toCsv(["name"], [['O\'Brien, "Jay"'], ["line1\nline2"]]);
    expect(csv).toContain('"O\'Brien, ""Jay"""');
    expect(csv).toContain('"line1\nline2"');
  });

  it("renders null and undefined as empty cells", () => {
    const csv = toCsv(["a", "b"], [[null, undefined]]);
    expect(csv).toBe("﻿a,b\r\n,\r\n");
  });

  it("does not quote plain Turkish characters", () => {
    const csv = toCsv(["name"], [["Çağlar Öztürk"]]);
    expect(csv).toContain("Çağlar Öztürk");
    expect(csv).not.toContain('"Çağlar Öztürk"');
  });
});

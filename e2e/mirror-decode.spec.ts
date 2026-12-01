import { createRequire } from "node:module";
import { createServer, type Server } from "node:http";
import { readFile, writeFile, mkdtemp, cp } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { expect, test } from "@playwright/test";
import QRCode from "qrcode";

const require = createRequire(import.meta.url);

const MIME_TYPES: Record<string, string> = {
  ".html": "text/html",
  ".js": "text/javascript",
};

async function startStaticServer(
  dir: string,
): Promise<{ url: string; server: Server }> {
  const server = createServer((req, res) => {
    const relativePath = decodeURIComponent((req.url ?? "/").split("?")[0]);
    const filePath = path.join(dir, relativePath);
    readFile(filePath)
      .then((content) => {
        const ext = path.extname(filePath);
        res.writeHead(200, {
          "Content-Type": MIME_TYPES[ext] ?? "application/octet-stream",
        });
        res.end(content);
      })
      .catch(() => {
        res.writeHead(404);
        res.end();
      });
  });
  await new Promise<void>((resolve) => server.listen(0, resolve));
  const address = server.address();
  const port = typeof address === "object" && address ? address.port : 0;
  return { url: `http://127.0.0.1:${port}`, server };
}

test("a horizontally mirrored BL-S01 QR code still decodes to BL-S01", async ({
  page,
}) => {
  const qr = QRCode.create("BL-S01", { errorCorrectionLevel: "M" });
  const size = qr.modules.size;
  const data = Array.from(qr.modules.data);

  // qr-scanner's worker is loaded via a relative dynamic import, which needs
  // a real http(s) origin to resolve against (not about:blank or an inline
  // script with no base URL) — so serve both files from a temp static server.
  const qrScannerDir = path.dirname(
    require.resolve("qr-scanner/qr-scanner.umd.min.js"),
  );
  const tmpDir = await mkdtemp(path.join(tmpdir(), "qr-scanner-e2e-"));
  await cp(
    path.join(qrScannerDir, "qr-scanner.umd.min.js"),
    path.join(tmpDir, "qr-scanner.umd.min.js"),
  );
  await cp(
    path.join(qrScannerDir, "qr-scanner-worker.min.js"),
    path.join(tmpDir, "qr-scanner-worker.min.js"),
  );
  await writeFile(
    path.join(tmpDir, "index.html"),
    "<!doctype html><html><body></body></html>",
  );

  const { url, server } = await startStaticServer(tmpDir);
  try {
    await page.goto(`${url}/index.html`);
    await page.addScriptTag({ url: `${url}/qr-scanner.umd.min.js` });

    const decoded = await page.evaluate(
      async ({ size, data }: { size: number; data: number[] }) => {
        const moduleScale = 8;
        const margin = 4;
        const dim = (size + margin * 2) * moduleScale;

        const source = document.createElement("canvas");
        source.width = dim;
        source.height = dim;
        const ctx = source.getContext("2d")!;
        ctx.fillStyle = "white";
        ctx.fillRect(0, 0, dim, dim);
        ctx.fillStyle = "black";
        for (let row = 0; row < size; row++) {
          for (let col = 0; col < size; col++) {
            if (data[row * size + col]) {
              ctx.fillRect(
                (col + margin) * moduleScale,
                (row + margin) * moduleScale,
                moduleScale,
                moduleScale,
              );
            }
          }
        }

        const mirrored = document.createElement("canvas");
        mirrored.width = dim;
        mirrored.height = dim;
        const mctx = mirrored.getContext("2d")!;
        mctx.save();
        mctx.scale(-1, 1);
        mctx.drawImage(source, -dim, 0, dim, dim);
        mctx.restore();

        const QrScannerGlobal = (
          window as unknown as {
            QrScanner: {
              scanImage: (
                source: HTMLCanvasElement,
                options: { returnDetailedScanResult: true },
              ) => Promise<{ data: string }>;
            };
          }
        ).QrScanner;

        const result = await QrScannerGlobal.scanImage(mirrored, {
          returnDetailedScanResult: true,
        });
        return result.data;
      },
      { size, data },
    );

    expect(decoded).toBe("BL-S01");
  } finally {
    server.close();
  }
});

import type { IScannerControls } from "@zxing/browser";
import { useCallback, useEffect, useRef, useState } from "react";
import QrScanner from "qr-scanner";
import { drawMirroredFrame } from "../lib/mirrorFrame.ts";

export type CameraStatus =
  | "idle"
  | "starting"
  | "active"
  | "denied"
  | "not-found"
  | "in-use"
  | "insecure"
  | "error";

interface Props {
  /** Camera runs only while true (e.g. false while a confirm dialog covers the screen). */
  active: boolean;
  onDecode: (data: string) => void;
  instructionText: string;
  /** Change this value to trigger a brief green success flash on the frame. */
  flashKey?: number;
  onStatusChange?: (status: CameraStatus) => void;
  /** Smaller viewfinder, for screens where the camera isn't the primary input (e.g. lens scanning). */
  compact?: boolean;
}

const DECODE_DEDUP_MS = 1500;
const MIRROR_CHECK_INTERVAL_MS = 500;

function classifyMediaError(err: unknown): CameraStatus {
  const name =
    err instanceof DOMException
      ? err.name
      : typeof err === "object" && err !== null && "name" in err
        ? String((err as { name: unknown }).name)
        : "";
  switch (name) {
    case "NotAllowedError":
    case "PermissionDeniedError":
      return "denied";
    case "NotFoundError":
    case "DevicesNotFoundError":
      return "not-found";
    case "NotReadableError":
    case "TrackStartError":
      return "in-use";
    case "SecurityError":
      return "insecure";
    default:
      return "error";
  }
}

function cameraErrorMessage(status: CameraStatus, fallbackHint: string): string {
  switch (status) {
    case "denied":
      return `Camera permission was denied. ${fallbackHint}`;
    case "not-found":
      return `No camera was found on this device. ${fallbackHint}`;
    case "in-use":
      return `The camera is being used by another app or tab. ${fallbackHint}`;
    case "insecure":
      return `Camera access needs a secure (HTTPS) connection. ${fallbackHint}`;
    default:
      return `The camera could not be started. ${fallbackHint}`;
  }
}

export default function QrScannerView({
  active,
  onDecode,
  instructionText,
  flashKey,
  onStatusChange,
  compact,
}: Props) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const scannerRef = useRef<QrScanner | null>(null);
  const zxingControlsRef = useRef<IScannerControls | null>(null);
  const lastDecodeRef = useRef<{ data: string; at: number } | null>(null);
  const onDecodeRef = useRef(onDecode);

  useEffect(() => {
    onDecodeRef.current = onDecode;
  }, [onDecode]);

  const [asyncStatus, setAsyncStatus] = useState<CameraStatus>("idle");
  const [usingFallback, setUsingFallback] = useState(false);
  const [tabHidden, setTabHidden] = useState(document.hidden);
  const [hasFlash, setHasFlash] = useState(false);
  const [flashOn, setFlashOn] = useState(false);
  const [cameras, setCameras] = useState<QrScanner.Camera[]>([]);
  const [cameraIndex, setCameraIndex] = useState(0);
  const [showSuccessFlash, setShowSuccessFlash] = useState(false);

  const handleDecodedText = useCallback((data: string) => {
    const now = Date.now();
    const last = lastDecodeRef.current;
    if (last && last.data === data && now - last.at < DECODE_DEDUP_MS) return;
    lastDecodeRef.current = { data, at: now };
    onDecodeRef.current(data);
  }, []);

  useEffect(() => {
    const onVisibility = () => setTabHidden(document.hidden);
    document.addEventListener("visibilitychange", onVisibility);
    return () => document.removeEventListener("visibilitychange", onVisibility);
  }, []);

  const shouldRun = active && !tabHidden;
  const insecure =
    !window.isSecureContext || !navigator.mediaDevices?.getUserMedia;
  const status: CameraStatus = !shouldRun
    ? "idle"
    : insecure
      ? "insecure"
      : asyncStatus;

  useEffect(() => {
    onStatusChange?.(status);
  }, [status, onStatusChange]);

  useEffect(() => {
    if (!shouldRun || insecure) return;

    const video = videoRef.current;
    if (!video) return;

    let cancelled = false;

    const startFallback = async () => {
      try {
        const { BrowserQRCodeReader } = await import("@zxing/browser");
        const reader = new BrowserQRCodeReader();
        const controls = await reader.decodeFromVideoDevice(
          undefined,
          video,
          (result) => {
            if (result) handleDecodedText(result.getText());
          },
        );
        if (cancelled) {
          controls.stop();
          return;
        }
        zxingControlsRef.current = controls;
        setUsingFallback(true);
        setAsyncStatus("active");
      } catch (fallbackErr) {
        if (!cancelled) setAsyncStatus(classifyMediaError(fallbackErr));
      }
    };

    const scanner = new QrScanner(
      video,
      (result) => handleDecodedText(result.data),
      {
        preferredCamera: "environment",
        returnDetailedScanResult: true,
        highlightScanRegion: false,
        highlightCodeOutline: false,
      },
    );
    scannerRef.current = scanner;

    scanner
      .start()
      .then(async () => {
        if (cancelled) return;
        setAsyncStatus("active");
        const [flash, cams] = await Promise.all([
          scanner.hasFlash().catch(() => false),
          QrScanner.listCameras(true).catch(() => []),
        ]);
        if (!cancelled) {
          setHasFlash(flash);
          setCameras(cams);
        }
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        const classified = classifyMediaError(err);
        if (classified === "error") {
          scanner.destroy();
          scannerRef.current = null;
          void startFallback();
        } else {
          setAsyncStatus(classified);
        }
      });

    return () => {
      cancelled = true;
      scannerRef.current?.destroy();
      scannerRef.current = null;
      zxingControlsRef.current?.stop();
      zxingControlsRef.current = null;
      setAsyncStatus("idle");
      setUsingFallback(false);
      setFlashOn(false);
      setHasFlash(false);
      setCameras([]);
    };
  }, [shouldRun, insecure, handleDecodedText]);

  // Fallback for codes presented mirrored (e.g. reflected in a mirror, or
  // shown flipped on another screen): periodically also try decoding a
  // horizontally-flipped copy of the frame. Only runs against the primary
  // engine — the CSS/display layer is never mirrored, so this never affects
  // normal (non-mirrored) decoding.
  useEffect(() => {
    if (status !== "active" || usingFallback) return;
    const video = videoRef.current;
    if (!video) return;

    const canvas = document.createElement("canvas");
    let cancelled = false;
    let timer: ReturnType<typeof setTimeout>;

    const check = () => {
      if (cancelled) return;
      const drew = drawMirroredFrame(video, canvas);
      const attempt = drew
        ? QrScanner.scanImage(canvas, { returnDetailedScanResult: true })
            .then((result) => {
              if (!cancelled) handleDecodedText(result.data);
            })
            .catch(() => {
              // no QR code found in the mirrored frame — expected most of the time
            })
        : Promise.resolve();
      attempt.finally(() => {
        if (!cancelled) timer = setTimeout(check, MIRROR_CHECK_INTERVAL_MS);
      });
    };
    timer = setTimeout(check, MIRROR_CHECK_INTERVAL_MS);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [status, usingFallback, handleDecodedText]);

  useEffect(() => {
    if (flashKey === undefined) return;
    const frame = requestAnimationFrame(() => setShowSuccessFlash(true));
    const t = setTimeout(() => setShowSuccessFlash(false), 400);
    return () => {
      cancelAnimationFrame(frame);
      clearTimeout(t);
    };
  }, [flashKey]);

  async function handleToggleFlash() {
    const scanner = scannerRef.current;
    if (!scanner) return;
    await scanner.toggleFlash().catch(() => {});
    setFlashOn(scanner.isFlashOn());
  }

  async function handleSwitchCamera() {
    const scanner = scannerRef.current;
    if (!scanner || cameras.length < 2) return;
    const nextIndex = (cameraIndex + 1) % cameras.length;
    await scanner.setCamera(cameras[nextIndex].id).catch(() => {});
    setCameraIndex(nextIndex);
  }

  const isErrorStatus =
    status === "denied" ||
    status === "not-found" ||
    status === "in-use" ||
    status === "insecure" ||
    status === "error";

  const fallbackHint = compact
    ? "Use the buttons below."
    : "Use the code entry below.";

  return (
    <div className="flex flex-col gap-2">
      <div
        className={`relative mx-auto aspect-square w-full overflow-hidden rounded-xl bg-slate-900 ${
          compact ? "max-w-[200px]" : "max-w-sm"
        }`}
      >
        <video
          ref={videoRef}
          className="h-full w-full object-cover"
          muted
          playsInline
        />
        {status === "active" && (
          <div
            aria-hidden="true"
            className={`pointer-events-none absolute inset-6 rounded-lg border-4 motion-safe:transition-colors motion-safe:duration-300 ${
              showSuccessFlash ? "border-emerald-400" : "border-white/70"
            }`}
          />
        )}
        {(status === "starting" || status === "idle") && (
          <div className="absolute inset-0 flex items-center justify-center p-4 text-center text-sm text-white/80">
            Starting camera…
          </div>
        )}
        {isErrorStatus && (
          <div className="absolute inset-0 flex items-center justify-center p-4 text-center text-sm text-white">
            {cameraErrorMessage(status, fallbackHint)}
          </div>
        )}
        {status === "active" && !usingFallback && (hasFlash || cameras.length > 1) && (
          <div className="absolute bottom-2 right-2 flex gap-2">
            {hasFlash && (
              <button
                type="button"
                onClick={handleToggleFlash}
                aria-label="Toggle torch"
                aria-pressed={flashOn}
                className="flex h-11 w-11 items-center justify-center rounded-full bg-black/50 text-lg text-white"
              >
                🔦
              </button>
            )}
            {cameras.length > 1 && (
              <button
                type="button"
                onClick={handleSwitchCamera}
                aria-label="Switch camera"
                className="flex h-11 w-11 items-center justify-center rounded-full bg-black/50 text-lg text-white"
              >
                🔄
              </button>
            )}
          </div>
        )}
      </div>
      {status === "active" && (
        <p className="text-center text-sm text-slate-600">{instructionText}</p>
      )}
      {!compact && (
        <p className="text-center text-xs text-slate-400">
          The camera is only used to read the QR code. No images are stored.
        </p>
      )}
    </div>
  );
}

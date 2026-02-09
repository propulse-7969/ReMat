import { Html5Qrcode } from "html5-qrcode";
import { useCallback, useEffect, useId, useRef, useState } from "react";
import { Capacitor } from "@capacitor/core";
import { BarcodeScanner } from "@capacitor-mlkit/barcode-scanning";

const isAndroidNative =
  Capacitor.isNativePlatform() && Capacitor.getPlatform() === "android";

type Props = {
  onScanSuccess: (text: string) => void;
  onClose?: () => void;
};

export default function QRScanner({ onScanSuccess, onClose }: Props) {
  const scannerId = useId().replace(/:/g, "-") || "qr-scanner-root";
  const html5QrcodeRef = useRef<Html5Qrcode | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [scanned, setScanned] = useState(false);
  const [isScanning, setIsScanning] = useState(false);
  const [cameraReady, setCameraReady] = useState(false);

  // Android Native Scanning - SIMPLIFIED VERSION using scan() instead of listeners
  const scanAndroid = useCallback(async () => {
    try {
      // Check if barcode scanning is supported
      const { supported } = await BarcodeScanner.isSupported();
      if (!supported) {
        setError("Barcode scanning is not supported on this device");
        return;
      }

      // Check and request camera permission
      const permissionStatus = await BarcodeScanner.checkPermissions();
      
      if (permissionStatus.camera !== 'granted') {
        const requestResult = await BarcodeScanner.requestPermissions();
        if (requestResult.camera !== 'granted') {
          setError("Camera permission denied. Please enable camera access in settings.");
          return;
        }
      }

      setIsScanning(true);
      setCameraReady(true);

      // Use the simpler scan() method - it returns a promise with the result
      const result = await BarcodeScanner.scan();
      
      // Check if we got a barcode
      if (result.barcodes && result.barcodes.length > 0) {
        const barcode = result.barcodes[0];
        const barcodeValue = barcode.displayValue || barcode.rawValue;
        
        if (barcodeValue) {
          setScanned(true);
          onScanSuccess(barcodeValue);
        }
      }

      setIsScanning(false);
      setCameraReady(false);

    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      console.error("Android scan error:", err);
      
      // Don't show error if user cancelled
      if (!message.includes('cancel') && !message.includes('Cancel')) {
        setError(message || "Failed to scan barcode");
      }
      
      setIsScanning(false);
      setCameraReady(false);
    }
  }, [onScanSuccess]);

  const stopScanAndroid = useCallback(async () => {
    try {
      setIsScanning(false);
      setCameraReady(false);
      // scan() method doesn't need explicit stop, but cleanup just in case
      await BarcodeScanner.removeAllListeners();
    } catch (err) {
      console.log("Error stopping Android scanner:", err);
    }
  }, []);

  // Web-based scanning with html5-qrcode
  const stopScan = useCallback(async () => {
    const scanner = html5QrcodeRef.current;
    if (!scanner) return;
    html5QrcodeRef.current = null;
    setIsScanning(false);
    setCameraReady(false);
    try {
      await scanner.stop();
    } catch (_) {
      console.log(_);
    }
    try {
      scanner.clear();
    } catch (_) {
      console.log(_);
    }
  }, []);

  const startScan = useCallback(async () => {
    const element = document.getElementById(scannerId);
    if (!element || scanned) return;

    setError(null);

    // Short delay for camera release
    await new Promise((r) => setTimeout(r, 400));

    try {
      const scanner = new Html5Qrcode(scannerId, { verbose: false });
      html5QrcodeRef.current = scanner;

      const cameras = await Html5Qrcode.getCameras();
      if (!cameras?.length) {
        setError("No camera found. Use HTTPS or localhost and allow camera access.");
        return;
      }

      // Prefer back/environment camera for QR scanning
      const backCamera = cameras.find(
        (c) =>
          /rear|back|environment/i.test(c.label) ||
          (c.label && c.label.toLowerCase().includes("back"))
      );
      const cameraId = backCamera?.id ?? cameras[0].id;

      await scanner.start(
        cameraId,
        {
          fps: 10,
          qrbox: { width: 250, height: 250 },
          aspectRatio: 1.333334,
        },
        (decodedText) => {
          stopScan().then(() => {
            setScanned(true);
            onScanSuccess(decodedText);
          });
        },
        () => {
          // Scan failure - keep scanning
        }
      );

      setIsScanning(true);
      setCameraReady(true);
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      if (/secure context|https|getUserMedia|NotAllowedError|NotFoundError/i.test(message)) {
        setError(
          "Camera requires a secure context. Please use https://localhost (or run the app over HTTPS) and allow camera access."
        );
      } else {
        setError(message || "Camera access denied");
      }
      setIsScanning(false);
      setCameraReady(false);
    }
  }, [scannerId, scanned, onScanSuccess, stopScan]);

  useEffect(() => {
    // Android native
    if (isAndroidNative) {
      scanAndroid();
      return () => {
        stopScanAndroid();
      };
    }

    // Web
    startScan();
    return () => {
      const scanner = html5QrcodeRef.current;
      if (scanner) {
        html5QrcodeRef.current = null;
        scanner
          .stop()
          .catch(() => {})
          .finally(() => {
            try {
              scanner.clear();
            } catch (_) {
              console.log(_);
            }
          });
      }
    };
  }, [startScan, scanAndroid, stopScanAndroid]);

  if (scanned) return null;

  return (
    <div className="w-full max-w-2xl mx-auto px-3 sm:px-0">
      <div className="bg-white/5 backdrop-blur-xl border border-white/10 rounded-xl sm:rounded-2xl overflow-hidden shadow-2xl shadow-black/20">
        {/* Scanner mount point */}
        <div className="relative bg-black aspect-video overflow-hidden flex items-center justify-center">
          {!isAndroidNative && (
            <div
              id={scannerId}
              className="w-full h-full min-h-[240px] [&>div]:!min-h-[240px] [&_video]:!object-cover [&_video]:!w-full [&_video]:!h-full"
            />
          )}
          
          {/* Android native shows camera in full screen overlay, so show placeholder */}
          {isAndroidNative && isScanning && (
            <div className="text-center text-white/80 py-12">
              <svg className="w-16 h-16 text-purple-400/60 mx-auto mb-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={1.5}
                  d="M12 4v1m6 11h2m-6 0h-2v4m0-11v3m0 0h.01M12 12h4.01M16 20h4M4 12h4m12 0h.01M5 8h2a1 1 0 001-1V5a1 1 0 00-1-1H5a1 1 0 00-1 1v2a1 1 0 001 1zm12 0h2a1 1 0 001-1V5a1 1 0 00-1-1h-2a1 1 0 00-1 1v2a1 1 0 001 1zM5 20h2a1 1 0 001-1v-2a1 1 0 00-1-1H5a1 1 0 00-1 1v2a1 1 0 001 1z"
                />
              </svg>
              <p className="text-lg font-semibold mb-2">Scanner Active</p>
              <p className="text-sm text-white/60 px-4">Point your camera at the QR code on the bin</p>
            </div>
          )}

          {/* Scan frame overlay for web */}
          {!isAndroidNative && isScanning && cameraReady && (
            <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
              <div className="w-48 h-48 sm:w-64 sm:h-64 border-2 border-purple-400/50 rounded-2xl shadow-lg shadow-purple-500/20" />
            </div>
          )}
          
          {/* Loading state */}
          {!cameraReady && !error && !isAndroidNative && (
            <div className="absolute inset-0 flex items-center justify-center bg-black/60">
              <div className="text-center text-white/80">
                <div className="w-10 h-10 border-2 border-purple-400/50 border-t-purple-400 rounded-full animate-spin mx-auto mb-2" />
                <p className="text-sm">Starting camera...</p>
              </div>
            </div>
          )}
        </div>

        <div className="px-4 sm:px-6 py-4 sm:py-6 space-y-3 sm:space-y-4">
          {error ? (
            <div className="text-center px-4 py-6 sm:py-8">
              <svg
                className="w-12 h-12 sm:w-16 sm:h-16 text-red-400/60 mx-auto mb-3 sm:mb-4"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={1.5}
                  d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"
                />
              </svg>
              <p className="text-white font-semibold mb-2 text-base sm:text-lg">
                Scan Failed
              </p>
              <p className="text-white/60 text-sm px-2 whitespace-pre-line">
                {error}
              </p>
              <button
                onClick={() => {
                  setError(null);
                  if (isAndroidNative) {
                    scanAndroid();
                  } else {
                    startScan();
                  }
                }}
                className="mt-4 sm:mt-6 px-5 py-2.5 sm:px-4 sm:py-2 bg-white/10 hover:bg-white/20 active:bg-white/15 border border-white/20 rounded-lg text-white text-sm font-medium transition-colors duration-200 min-h-[44px] touch-manipulation"
              >
                Try Again
              </button>
            </div>
          ) : (
            <>
              <div className="text-center mb-2">
                <div className="inline-flex items-center gap-2 px-3.5 sm:px-4 py-2 bg-purple-500/10 border border-purple-500/20 rounded-lg mb-3 sm:mb-4">
                  <div className="w-2 h-2 bg-purple-400 rounded-full animate-pulse" />
                  <span className="text-white/80 text-xs sm:text-sm font-medium">
                    {isAndroidNative ? "Scanning..." : "Ready to scan"}
                  </span>
                </div>
                <p className="text-white/60 text-xs sm:text-sm px-4">
                  Position the QR code in the frame
                </p>
              </div>

              <button
                onClick={() => {
                  if (isAndroidNative) {
                    stopScanAndroid().then(() => onClose?.());
                  } else {
                    stopScan().then(() => onClose?.());
                  }
                }}
                className="w-full py-3.5 sm:py-3 px-4 bg-white/5 hover:bg-white/10 active:bg-white/15 border border-white/20 text-white font-semibold rounded-lg transition-all duration-200 flex items-center justify-center gap-2 min-h-[48px] sm:min-h-[auto] touch-manipulation"
              >
                <svg
                  className="w-5 h-5"
                  fill="none"
                  stroke="currentColor"
                  viewBox="0 0 24 24"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M6 18L18 6M6 6l12 12"
                  />
                </svg>
                <span className="text-sm sm:text-base">
                  {isAndroidNative ? "Cancel" : "Stop Scanning"}
                </span>
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
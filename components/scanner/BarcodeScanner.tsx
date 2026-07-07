'use client';

import { useEffect, useRef, useState } from 'react';
import { Html5Qrcode } from 'html5-qrcode';

interface BarcodeScannerProps {
  onScanSuccess: (decodedText: string) => void;
  onScanError?: (error: string) => void;
}

export default function BarcodeScanner({ onScanSuccess, onScanError }: BarcodeScannerProps) {
  const [isScanning, setIsScanning] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const scannerRef = useRef<Html5Qrcode | null>(null);

  useEffect(() => {
    const scanner = new Html5Qrcode('scanner-container');
    scannerRef.current = scanner;

    const start = async () => {
      try {
        await scanner.start(
          { facingMode: 'environment' },
          {
            fps: 10,
            qrbox: { width: 250, height: 250 },
          },
          (decodedText) => {
            onScanSuccess(decodedText);
            // Optionally stop after success
            // scanner.stop().catch(console.error);
          },
          (errorMessage) => {
            // Ignore non‑critical errors
            if (!errorMessage?.includes('NoMultiCode')) {
              console.warn('Scan error:', errorMessage);
              onScanError?.(errorMessage);
            }
          }
        );
        setIsScanning(true);
        setError(null);
      } catch (err: any) {
        setError(err?.message || 'Failed to start camera');
        console.error('Camera start error:', err);
        onScanError?.(err?.message);
      }
    };

    start();

    return () => {
      scanner.stop().catch(console.error);
      scanner.clear();
    };
  }, [onScanSuccess, onScanError]);

  const stopScanner = () => {
    if (scannerRef.current) {
      scannerRef.current.stop().catch(console.error);
      scannerRef.current.clear();
      setIsScanning(false);
    }
  };

  return (
    <div>
      <div id="scanner-container" style={{ width: '100%', maxWidth: '400px', margin: '0 auto' }}></div>
      {isScanning && (
        <button
          onClick={stopScanner}
          className="mt-2 px-4 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700 transition-colors"
        >
          Stop Scanning
        </button>
      )}
      {error && <p className="text-red-600 text-sm mt-2">{error}</p>}
    </div>
  );
}

import React, { useEffect, useRef, useState } from 'react';
import { BrowserMultiFormatReader } from '@zxing/browser';
import { BarcodeFormat, DecodeHintType } from '@zxing/library';
import { Camera, Keyboard } from 'lucide-react';
import { playScanBeep } from '../../utils/sound';
import { Modal } from '../ui/Modal';
import { PrimaryButton } from '../ui/PrimaryButton';
import { SecondaryButton } from '../ui/SecondaryButton';
import { SelectInput } from '../ui/SelectInput';
import { TextInput } from '../ui/TextInput';
import { InputLabel } from '../ui/InputLabel';

interface BarcodeScannerModalProps {
  open: boolean;
  onDetected: (code: string) => void;
  onClose: () => void;
}

interface NativeBarcodeDetector {
  detect: (source: CanvasImageSource) => Promise<Array<{ rawValue?: string }>>;
}

declare global {
  interface Window {
    BarcodeDetector?: {
      new (options?: { formats?: string[] }): NativeBarcodeDetector;
      getSupportedFormats?: () => Promise<string[]>;
    };
  }
}

function createFastZxingReader(): BrowserMultiFormatReader {
  const hints = new Map<DecodeHintType, unknown>();
  hints.set(DecodeHintType.POSSIBLE_FORMATS, [BarcodeFormat.CODE_128, BarcodeFormat.CODE_39]);
  hints.set(DecodeHintType.TRY_HARDER, true);
  return new BrowserMultiFormatReader(hints);
}

export const BarcodeScannerModal: React.FC<BarcodeScannerModalProps> = ({
  open,
  onDetected,
  onClose,
}) => {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const onDetectedRef = useRef(onDetected);
  const onCloseRef = useRef(onClose);

  onDetectedRef.current = onDetected;
  onCloseRef.current = onClose;

  const [devices, setDevices] = useState<MediaDeviceInfo[]>([]);
  const [selectedDeviceId, setSelectedDeviceId] = useState<string>('');
  const [activeDeviceId, setActiveDeviceId] = useState<string>('');
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [manualCode, setManualCode] = useState('');

  useEffect(() => {
    const stopStream = () => {
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((t) => t.stop());
        streamRef.current = null;
      }
    };

    if (!open) {
      stopStream();
      return;
    }

    let cancelled = false;
    let timerId: number | null = null;
    setCameraError(null);

    const finishWithCode = (rawText: string) => {
      const text = rawText.trim();
      if (!text || cancelled) return false;
      cancelled = true;
      if (timerId !== null) window.clearTimeout(timerId);
      playScanBeep(true);
      stopStream();
      onDetectedRef.current(text);
      onCloseRef.current();
      return true;
    };

    const startFocusedScanner = async () => {
      try {
        if (!navigator.mediaDevices?.getUserMedia) {
          setCameraError('Browser tidak mendukung akses kamera. Gunakan scanner USB atau input manual di bawah.');
          return;
        }

        const constraints: MediaStreamConstraints = {
          audio: false,
          video: selectedDeviceId
            ? { deviceId: { exact: selectedDeviceId }, width: { ideal: 1280 }, height: { ideal: 720 } }
            : { facingMode: { ideal: 'environment' }, width: { ideal: 1280 }, height: { ideal: 720 } },
        };

        const stream = await navigator.mediaDevices.getUserMedia(constraints);
        if (cancelled) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        streamRef.current = stream;

        const videoTrack = stream.getVideoTracks()[0];
        if (videoTrack) {
          const settings = videoTrack.getSettings?.();
          if (settings?.deviceId) {
            setActiveDeviceId(settings.deviceId);
          }
          // Aktifkan autofocus kontinu bila didukung kamera HP/laptop
          videoTrack
            .applyConstraints({ advanced: [{ focusMode: 'continuous' } as MediaTrackConstraintSet] })
            .catch(() => {});
        }

        const videoDevices = await BrowserMultiFormatReader.listVideoInputDevices();
        if (!cancelled) {
          setDevices(videoDevices);
        }

        const video = videoRef.current;
        if (!video) return;
        video.srcObject = stream;
        await video.play();

        if (!canvasRef.current) {
          canvasRef.current = document.createElement('canvas');
        }
        const canvas = canvasRef.current;
        const ctx = canvas.getContext('2d', { willReadFrequently: true });

        // Gunakan BarcodeDetector bawaan Chrome (hardware-accelerated) bila tersedia, fallback ke ZXing CODE_128
        let nativeDetector: NativeBarcodeDetector | null = null;
        if (typeof window.BarcodeDetector === 'function') {
          try {
            const supported = window.BarcodeDetector.getSupportedFormats
              ? await window.BarcodeDetector.getSupportedFormats()
              : ['code_128'];
            if (supported.includes('code_128')) {
              nativeDetector = new window.BarcodeDetector({ formats: ['code_128', 'code_39'] });
            }
          } catch {
            nativeDetector = null;
          }
        }
        const zxingReader = createFastZxingReader();

        const scanFrame = async () => {
          if (cancelled) return;

          if (video && ctx && video.readyState >= 2 && video.videoWidth > 0) {
            const vw = video.videoWidth;
            const vh = video.videoHeight;
            const cw = video.clientWidth || vw;
            const ch = video.clientHeight || vh;

            // Sesuaikan persis dengan viewport object-fit: cover agar cocok dengan kotak bidik hijau
            const videoAspect = vw / vh;
            const boxAspect = cw / ch;
            let visW = vw;
            let visH = vh;
            let visX = 0;
            let visY = 0;
            if (videoAspect > boxAspect) {
              visW = vh * boxAspect;
              visX = (vw - visW) / 2;
            } else {
              visH = vw / boxAspect;
              visY = (vh - visH) / 2;
            }

            // Kotak bidik tengah: 80% lebar x 42% tinggi (inset 29% 10%)
            const cropW = Math.max(160, Math.round(visW * 0.8));
            const cropH = Math.max(90, Math.round(visH * 0.42));
            const cropX = Math.round(visX + (visW - cropW) / 2);
            const cropY = Math.round(visY + (visH - cropH) / 2);

            const targetW = Math.min(960, cropW);
            const targetH = Math.round((targetW / cropW) * cropH);
            if (canvas.width !== targetW || canvas.height !== targetH) {
              canvas.width = targetW;
              canvas.height = targetH;
            }
            ctx.drawImage(video, cropX, cropY, cropW, cropH, 0, 0, targetW, targetH);

            if (nativeDetector) {
              try {
                const detected = await nativeDetector.detect(canvas);
                for (const item of detected) {
                  if (item.rawValue && finishWithCode(item.rawValue)) {
                    return;
                  }
                }
              } catch {
                // Abaikan error frame native detector dan lanjut ke fallback ZXing
              }
            }

            try {
              const result = zxingReader.decodeFromCanvas(canvas);
              if (finishWithCode(result.getText())) {
                return;
              }
            } catch {
              // Belum terbaca pada frame ini
            }
          }

          if (!cancelled) {
            timerId = window.setTimeout(() => {
              void scanFrame();
            }, 80);
          }
        };

        void scanFrame();
      } catch {
        if (!cancelled) {
          setCameraError(
            'Akses kamera ditolak atau tidak tersedia. Pastikan izin kamera aktif (localhost/HTTPS) atau gunakan scanner USB di bawah.'
          );
        }
      }
    };

    void startFocusedScanner();

    return () => {
      cancelled = true;
      if (timerId !== null) window.clearTimeout(timerId);
      stopStream();
    };
  }, [open, selectedDeviceId]);

  const handleManualSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = manualCode.trim();
    if (!cleaned) return;
    onDetected(cleaned);
    setManualCode('');
    onClose();
  };

  return (
    <Modal open={open} title="Scan Barcode Barang" onClose={onClose}>
      <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
        {devices.length > 1 && (
          <div className="form-group">
            <InputLabel>Pilih Kamera</InputLabel>
            <SelectInput
              value={selectedDeviceId || activeDeviceId}
              onChange={(e) => setSelectedDeviceId(e.target.value)}
            >
              {devices.map((d, idx) => (
                <option key={d.deviceId} value={d.deviceId}>
                  {d.label || `Kamera ${idx + 1}`}
                </option>
              ))}
            </SelectInput>
          </div>
        )}

        {cameraError ? (
          <div className="alert alert-danger" style={{ marginBottom: 0 }}>
            {cameraError}
          </div>
        ) : (
          <div
            style={{
              position: 'relative',
              background: '#0f172a',
              borderRadius: '10px',
              overflow: 'hidden',
              aspectRatio: '16 / 10',
              display: 'grid',
              placeItems: 'center',
            }}
          >
            <video
              ref={videoRef}
              style={{ width: '100%', height: '100%', objectFit: 'cover' }}
              muted
              playsInline
            />
            <div
              style={{
                position: 'absolute',
                inset: '29% 10%',
                border: '2px solid #22c55e',
                boxShadow: '0 0 0 9999px rgba(15, 23, 42, 0.45)',
                borderRadius: '8px',
                pointerEvents: 'none',
              }}
            />
            <div
              style={{
                position: 'absolute',
                bottom: 8,
                left: 12,
                right: 12,
                textAlign: 'center',
                fontSize: '0.75rem',
                color: '#e2e8f0',
                background: 'rgba(15, 23, 42, 0.78)',
                padding: '0.25rem 0.5rem',
                borderRadius: '6px',
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '0.4rem',
              }}
            >
              <Camera size={14} />
              Posisikan 1 kode batang di dalam kotak hijau
            </div>
          </div>
        )}

        <form
          onSubmit={handleManualSubmit}
          style={{
            paddingTop: '0.75rem',
            borderTop: '1px solid var(--border)',
            display: 'flex',
            flexDirection: 'column',
            gap: '0.5rem',
          }}
        >
          <InputLabel htmlFor="usb-scanner-input" style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            <Keyboard size={14} />
            Scanner USB / Input Kode Barcode Manual
          </InputLabel>
          <div style={{ display: 'flex', gap: '0.5rem' }}>
            <TextInput
              id="usb-scanner-input"
              value={manualCode}
              onChange={(e) => setManualCode(e.target.value)}
              placeholder="Scan dengan alat USB atau ketik misal BRG-001"
              autoFocus={Boolean(cameraError)}
            />
            <PrimaryButton type="submit">Cari</PrimaryButton>
          </div>
        </form>

        <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
          <SecondaryButton onClick={onClose}>Tutup</SecondaryButton>
        </div>
      </div>
    </Modal>
  );
};

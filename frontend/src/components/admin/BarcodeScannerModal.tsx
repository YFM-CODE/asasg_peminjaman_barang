import React, { useEffect, useRef, useState } from 'react';
import { BrowserMultiFormatReader, type IScannerControls } from '@zxing/browser';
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

export const BarcodeScannerModal: React.FC<BarcodeScannerModalProps> = ({
  open,
  onDetected,
  onClose,
}) => {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const controlsRef = useRef<IScannerControls | null>(null);

  const [devices, setDevices] = useState<MediaDeviceInfo[]>([]);
  const [selectedDeviceId, setSelectedDeviceId] = useState<string>('');
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [manualCode, setManualCode] = useState('');

  useEffect(() => {
    if (!open) {
      controlsRef.current?.stop();
      controlsRef.current = null;
      return;
    }

    let cancelled = false;
    setCameraError(null);

    const startScanner = async () => {
      try {
        const videoDevices = await BrowserMultiFormatReader.listVideoInputDevices();
        if (cancelled) return;

        setDevices(videoDevices);
        if (videoDevices.length === 0) {
          setCameraError('Kamera tidak ditemukan pada perangkat ini. Gunakan scanner USB atau input manual di bawah.');
          return;
        }

        const activeId = selectedDeviceId || videoDevices[0].deviceId;
        if (!selectedDeviceId && activeId) {
          setSelectedDeviceId(activeId);
        }

        const reader = new BrowserMultiFormatReader();
        if (!videoRef.current) return;

        const controls = await reader.decodeFromVideoDevice(
          activeId,
          videoRef.current,
          (result) => {
            if (result && !cancelled) {
              const text = result.getText().trim();
              if (text) {
                playScanBeep(true);
                controlsRef.current?.stop();
                onDetected(text);
                onClose();
              }
            }
          }
        );

        if (cancelled) {
          controls.stop();
        } else {
          controlsRef.current = controls;
        }
      } catch {
        if (!cancelled) {
          setCameraError(
            'Akses kamera ditolak atau tidak tersedia. Pastikan izin kamera aktif (localhost/HTTPS) atau gunakan scanner USB di bawah.'
          );
        }
      }
    };

    void startScanner();

    return () => {
      cancelled = true;
      controlsRef.current?.stop();
      controlsRef.current = null;
    };
  }, [open, selectedDeviceId, onDetected, onClose]);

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
              value={selectedDeviceId}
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
                inset: '20% 15%',
                border: '2px dashed rgba(99, 102, 241, 0.9)',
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
                background: 'rgba(15, 23, 42, 0.7)',
                padding: '0.25rem 0.5rem',
                borderRadius: '6px',
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '0.4rem',
              }}
            >
              <Camera size={14} />
              Arahkan barcode Code 128 ke kotak bidik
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

import React, { useEffect, useRef } from 'react';
import JsBarcode from 'jsbarcode';

interface BarcodeSvgProps {
  value: string;
  width?: number;
  height?: number;
  fontSize?: number;
  displayValue?: boolean;
  margin?: number;
}

export const BarcodeSvg: React.FC<BarcodeSvgProps> = ({
  value,
  width = 1.6,
  height = 42,
  fontSize = 12,
  displayValue = true,
  margin = 4,
}) => {
  const svgRef = useRef<SVGSVGElement | null>(null);
  const cleanValue = value.trim();

  useEffect(() => {
    if (!svgRef.current || !cleanValue) return;
    try {
      JsBarcode(svgRef.current, cleanValue, {
        format: 'CODE128',
        lineColor: '#0f172a',
        background: '#ffffff',
        width,
        height,
        displayValue,
        fontSize,
        font: 'monospace',
        margin,
      });
    } catch {
      // Abaikan jika karakter tidak valid untuk CODE128
    }
  }, [cleanValue, width, height, fontSize, displayValue, margin]);

  if (!cleanValue) {
    return <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>-</span>;
  }

  return (
    <svg
      ref={svgRef}
      style={{ maxWidth: '100%', height: 'auto', display: 'block' }}
      aria-label={`Barcode ${cleanValue}`}
    />
  );
};

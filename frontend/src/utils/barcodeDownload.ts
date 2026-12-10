import JsBarcode from 'jsbarcode';

export interface BarcodeStickerPayload {
  code: string;
  namaBarang: string;
  namaKategori?: string;
}

/**
 * Menggambar satu stiker barcode Code 128 siap tempel ke Canvas beresolusi tinggi dan mengunduhnya sebagai PNG.
 */
export function downloadBarcodeStickerPng({ code, namaBarang, namaKategori }: BarcodeStickerPayload): void {
  const safeCode = code.trim();
  if (!safeCode) return;

  const width = 560;
  const height = 290;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;

  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  // Latar belakang putih bersih
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, width, height);

  // Garis tepi putus-putus panduan potong
  ctx.save();
  ctx.strokeStyle = '#94a3b8';
  ctx.lineWidth = 2;
  ctx.setLineDash([8, 6]);
  ctx.strokeRect(10, 10, width - 20, height - 20);
  ctx.restore();

  // Header lab
  ctx.textAlign = 'center';
  ctx.fillStyle = '#475569';
  ctx.font = '700 15px system-ui, -apple-system, sans-serif';
  ctx.fillText('LAB RPL · SMK PGRI 2 PONOROGO', width / 2, 40);

  // Nama barang
  ctx.fillStyle = '#0f172a';
  ctx.font = '800 20px system-ui, -apple-system, sans-serif';
  const title = namaBarang.length > 36 ? `${namaBarang.slice(0, 34)}..` : namaBarang;
  ctx.fillText(title, width / 2, 68);

  // Render barcode batang Code 128 ke canvas sementara lalu tempel terpusat
  const barcodeCanvas = document.createElement('canvas');
  try {
    JsBarcode(barcodeCanvas, safeCode, {
      format: 'CODE128',
      width: 2.6,
      height: 112,
      displayValue: true,
      fontSize: 20,
      fontOptions: 'bold',
      margin: 12,
      background: '#ffffff',
      lineColor: '#000000',
    });

    const maxW = width - 48;
    const drawW = Math.min(maxW, barcodeCanvas.width);
    const scale = drawW / barcodeCanvas.width;
    const drawH = barcodeCanvas.height * scale;
    const drawX = (width - drawW) / 2;
    ctx.drawImage(barcodeCanvas, drawX, 82, drawW, drawH);
  } catch {
    ctx.fillStyle = '#dc2626';
    ctx.font = '700 18px monospace';
    ctx.fillText(safeCode, width / 2, 160);
  }

  // Kategori di bagian bawah
  if (namaKategori) {
    ctx.fillStyle = '#64748b';
    ctx.font = '600 14px system-ui, -apple-system, sans-serif';
    ctx.fillText(namaKategori, width / 2, height - 24);
  }

  const link = document.createElement('a');
  const filenameCode = safeCode.replace(/[^A-Za-z0-9._-]/g, '_');
  link.download = `stiker-${filenameCode}.png`;
  link.href = canvas.toDataURL('image/png');
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}

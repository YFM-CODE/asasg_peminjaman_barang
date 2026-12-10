<?php
namespace Core;

/**
 * Generator PDF 1.4 biner murni tanpa dependensi eksternal (Landscape A4).
 */
final class Pdf
{
    /** @param object{headings: callable, collection: callable, map: callable, title?: callable} $export */
    public static function build(object $export, string $title = 'Laporan'): string
    {
        if (method_exists($export, 'title')) {
            $title = (string) $export->title();
        }

        /** @var array<int, string> $headings */
        $headings = $export->headings();
        /** @var iterable<int, array<string, mixed>> $collection */
        $collection = $export->collection();

        $rows = [];
        foreach ($collection as $item) {
            $mapped = $export->map($item);
            $rows[] = array_map(static fn (mixed $v): string => (string) ($v ?? ''), array_values($mapped));
        }

        // A4 Landscape: 842 x 595 pt
        $pageWidth = 842.0;
        $pageHeight = 595.0;
        $margin = 32.0;
        $usableWidth = $pageWidth - ($margin * 2);
        $colCount = max(1, count($headings));
        $colWidth = $usableWidth / $colCount;
        $rowHeight = 20.0;
        $headerHeight = 24.0;

        $pagesContent = [];
        $currentStream = '';
        $y = $pageHeight - $margin;

        $startPage = function (bool $isFirst) use (&$currentStream, &$y, $pageHeight, $margin, $title, $headings, $colWidth, $headerHeight, $usableWidth): void {
            $currentStream = '';
            $y = $pageHeight - $margin;

            // Header Title
            $currentStream .= "BT /F2 14 Tf {$margin} {$y} Td (" . self::escapePdfText($title) . ") Tj ET\n";
            $y -= 16.0;
            $sub = 'Dicetak pada: ' . date('d-m-Y H:i:s');
            $currentStream .= "BT /F1 8 Tf {$margin} {$y} Td (" . self::escapePdfText($sub) . ") Tj ET\n";
            $y -= 18.0;

            // Table Header Row background
            $boxBottom = $y - $headerHeight;
            $currentStream .= "0.12 0.16 0.23 rg {$margin} {$boxBottom} {$usableWidth} {$headerHeight} re f\n";
            $currentStream .= "0 0 0 RG 0.5 w {$margin} {$boxBottom} {$usableWidth} {$headerHeight} re S\n";

            foreach ($headings as $i => $heading) {
                $x = $margin + ($i * $colWidth) + 4.0;
                $textY = $y - 15.0;
                $label = self::truncate($heading, (int) floor(($colWidth - 8) / 4.8));
                $currentStream .= "1 1 1 rg BT /F2 8 Tf {$x} {$textY} Td (" . self::escapePdfText($label) . ") Tj ET\n";
                if ($i > 0) {
                    $lineX = $margin + ($i * $colWidth);
                    $currentStream .= "0.8 0.85 0.9 RG {$lineX} {$boxBottom} m {$lineX} {$y} l S\n";
                }
            }

            $y = $boxBottom;
        };

        $startPage(true);

        foreach ($rows as $rowIdx => $row) {
            if ($y - $rowHeight < $margin + 20.0) {
                $pagesContent[] = $currentStream;
                $startPage(false);
            }

            $boxBottom = $y - $rowHeight;
            if ($rowIdx % 2 === 1) {
                $currentStream .= "0.96 0.97 0.99 rg {$margin} {$boxBottom} {$usableWidth} {$rowHeight} re f\n";
            }
            $currentStream .= "0.82 0.85 0.90 RG 0.4 w {$margin} {$boxBottom} {$usableWidth} {$rowHeight} re S\n";

            foreach ($row as $i => $cell) {
                if ($i >= $colCount) {
                    break;
                }
                $x = $margin + ($i * $colWidth) + 4.0;
                $textY = $y - 13.0;
                $label = self::truncate($cell, (int) floor(($colWidth - 8) / 4.5));
                $currentStream .= "0.1 0.12 0.16 rg BT /F1 8 Tf {$x} {$textY} Td (" . self::escapePdfText($label) . ") Tj ET\n";
                if ($i > 0) {
                    $lineX = $margin + ($i * $colWidth);
                    $currentStream .= "0.85 0.88 0.92 RG {$lineX} {$boxBottom} m {$lineX} {$y} l S\n";
                }
            }

            $y = $boxBottom;
        }

        if ($rows === []) {
            $boxBottom = $y - $rowHeight;
            $currentStream .= "0.82 0.85 0.90 RG 0.4 w {$margin} {$boxBottom} {$usableWidth} {$rowHeight} re S\n";
            $textY = $y - 13.0;
            $x = $margin + 6.0;
            $currentStream .= "0.4 0.4 0.4 rg BT /F1 8 Tf {$x} {$textY} Td (Tidak ada data untuk ditampilkan.) Tj ET\n";
        }

        $pagesContent[] = $currentStream;

        return self::assemblePdf($pagesContent, $pageWidth, $pageHeight);
    }

    public static function download(object $export, string $filename, string $title = 'Laporan'): never
    {
        $safeName = preg_replace('/[^a-zA-Z0-9._-]/', '_', $filename) ?: 'laporan.pdf';
        if (!str_ends_with(strtolower($safeName), '.pdf')) {
            $safeName .= '.pdf';
        }

        $binary = self::build($export, $title);
        self::sendPdf($binary, $safeName);
    }

    /**
     * Membuat file PDF stiker barcode siap potong & tempel (Grid 3 kolom pada kertas A4 Portrait).
     *
     * @param array<int, array{code: string, nama_barang: string, nama_kategori: string}> $stickers
     */
    public static function downloadBarcodeStickers(array $stickers, string $filename): never
    {
        $pageW = 595.0;
        $pageH = 842.0;
        $marginX = 24.0;
        $marginTop = 28.0;
        $gapX = 12.0;
        $gapY = 12.0;
        $cols = 3;
        $rowsPerPage = 6;
        $cardW = ($pageW - ($marginX * 2) - ($gapX * ($cols - 1))) / $cols;
        $cardH = 120.0;

        $pagesContent = [];
        $stream = '';

        foreach ($stickers as $idx => $st) {
            $posInPage = $idx % ($cols * $rowsPerPage);
            if ($posInPage === 0) {
                if ($stream !== '') {
                    $pagesContent[] = $stream;
                }
                $stream = "0.28 0.33 0.41 rg BT /F2 9 Tf {$marginX} " . ($pageH - 18.0) . " Td ("
                    . self::escapePdfText('LABEL BARCODE INVENTARIS (CODE 128) - LAB RPL SMK PGRI 2 PONOROGO') . ") Tj ET\n";
            }

            $col = $posInPage % $cols;
            $row = intdiv($posInPage, $cols);
            $x = $marginX + ($col * ($cardW + $gapX));
            $topY = $pageH - $marginTop - ($row * ($cardH + $gapY));
            $bottomY = $topY - $cardH;
            $cx = $x + ($cardW / 2.0);

            // Border putus-putus stiker
            $stream .= "q 0.58 0.64 0.72 RG 0.7 w [3 2] 0 d {$x} {$bottomY} {$cardW} {$cardH} re S Q\n";

            // Header sekolah
            $school = 'LAB RPL · SMK PGRI 2 PONOROGO';
            $stream .= self::centeredText($school, 'F2', 6.5, $cx, $topY - 14.0, '0.28 0.33 0.41');

            // Nama barang
            $nama = self::truncate((string) ($st['nama_barang'] ?? ''), 24);
            $stream .= self::centeredText($nama, 'F2', 9.0, $cx, $topY - 27.0, '0.06 0.09 0.16');

            // Barcode vektor Code 128
            $code = (string) ($st['code'] ?? '');
            $stream .= Code128::toPdfBars($code, $cx, $topY - 78.0, $cardW - 24.0, 40.0);

            // Kode unit & kategori
            $stream .= self::centeredText($code, 'F2', 8.5, $cx, $topY - 91.0, '0.06 0.09 0.16');
            $kat = self::truncate((string) ($st['nama_kategori'] ?? ''), 26);
            $stream .= self::centeredText($kat, 'F1', 7.0, $cx, $topY - 104.0, '0.39 0.45 0.55');
        }

        if ($stream !== '') {
            $pagesContent[] = $stream;
        }
        if ($pagesContent === []) {
            $pagesContent[] = "BT /F1 10 Tf 32 780 Td (Tidak ada label barcode.) Tj ET\n";
        }

        self::sendPdf(self::assemblePdf($pagesContent, $pageW, $pageH), $filename);
    }

    /**
     * Membuat file PDF berbentuk Struk Transaksi (mode 80mm atau A5 Portrait).
     *
     * @param array<string, mixed> $struk
     */
    public static function downloadReceipt(array $struk, string $filename, string $mode = '80mm'): never
    {
        $isA5 = strtolower($mode) === 'a5';
        $pageW = $isA5 ? 420.0 : 227.0;
        $marginX = $isA5 ? 28.0 : 14.0;
        $usableW = $pageW - ($marginX * 2);
        $cx = $pageW / 2.0;

        $id = str_pad((string) ($struk['id_peminjaman'] ?? 0), 5, '0', STR_PAD_LEFT);
        $denda = (float) ($struk['denda'] ?? 0);
        $hasReturn = ($struk['id_pengembalian'] ?? null) !== null;
        $tarif = (float) ($struk['tarif_denda_per_hari'] ?? 2000);

        $lineH = $isA5 ? 15.0 : 12.5;
        $fontSize = $isA5 ? 9.0 : 7.5;
        $estimatedRows = 14 + (!empty($struk['telp_peminjam']) ? 1 : 0) + (!empty($struk['catatan']) ? 1 : 0)
            + ($hasReturn ? 7 + ($denda > 0 ? 2 : 0) : 0);
        $contentH = 190.0 + ($estimatedRows * $lineH);
        $pageH = $isA5 ? max(595.0, $contentH) : max(360.0, $contentH);

        $y = $pageH - ($isA5 ? 28.0 : 18.0);
        $stream = '';

        // Bingkai kertas struk tipis pada A5
        if ($isA5) {
            $stream .= "q 0.8 0.84 0.88 RG 0.8 w [3 2] 0 d 14 14 " . ($pageW - 28.0) . " " . ($pageH - 28.0) . " re S Q\n";
        }

        // Header struk terpusat
        $stream .= self::centeredText('LAB RPL · SMK PGRI 2 PONOROGO', 'F2', $isA5 ? 11.5 : 8.5, $cx, $y, '0.06 0.09 0.16');
        $y -= $isA5 ? 14.0 : 11.0;
        $stream .= self::centeredText('BUKTI PEMINJAMAN & PENGEMBALIAN ALAT', 'F1', $isA5 ? 8.5 : 6.8, $cx, $y, '0.28 0.33 0.41');
        $y -= $isA5 ? 12.0 : 10.0;
        $stream .= self::centeredText("No. Transaksi: #INV-{$id}", 'F1', $isA5 ? 8.5 : 6.8, $cx, $y, '0.39 0.45 0.55');
        $y -= $isA5 ? 12.0 : 9.0;

        $drawDivider = static function () use (&$stream, &$y, $marginX, $pageW, $isA5): void {
            $stream .= "q 0.58 0.64 0.72 RG 0.6 w [3 2] 0 d {$marginX} {$y} m " . ($pageW - $marginX) . " {$y} l S Q\n";
            $y -= $isA5 ? 13.0 : 10.5;
        };

        $drawRow = static function (string $left, string $right, bool $boldRight = false, bool $boldBoth = false) use (&$stream, &$y, $marginX, $pageW, $fontSize, $lineH, $usableW): void {
            $maxChars = (int) floor(($usableW * 0.55) / ($fontSize * 0.52));
            $lText = self::truncate($left, $maxChars);
            $rText = self::truncate($right, $maxChars);
            $lFont = $boldBoth ? 'F2' : 'F1';
            $rFont = ($boldRight || $boldBoth) ? 'F2' : 'F1';
            $stream .= "0.06 0.09 0.16 rg BT /{$lFont} {$fontSize} Tf {$marginX} {$y} Td (" . self::escapePdfText($lText) . ") Tj ET\n";
            $rW = self::estimateTextWidth($rText, $fontSize);
            $rx = max($marginX + ($usableW * 0.42), $pageW - $marginX - $rW);
            $stream .= "0.06 0.09 0.16 rg BT /{$rFont} {$fontSize} Tf {$rx} {$y} Td (" . self::escapePdfText($rText) . ") Tj ET\n";
            $y -= $lineH;
        };

        $drawDivider();
        $drawRow('Status', strtoupper((string) ($struk['status'] ?? '-')), true);
        $drawRow('Peminjam', (string) ($struk['nama_peminjam'] ?? '-') . ' (' . (string) ($struk['username_peminjam'] ?? '-') . ')');
        if (!empty($struk['telp_peminjam'])) {
            $drawRow('No. Telp', (string) $struk['telp_peminjam']);
        }
        $drawRow('Tgl Pinjam', (string) ($struk['tgl_pinjam'] ?? '-'));
        $drawRow('Rencana Kembali', (string) ($struk['tgl_kembali_rencana'] ?? '-'));
        $drawRow('Petugas Penyetuju', (string) ($struk['nama_petugas_penyetuju'] ?? '-'));

        $drawDivider();
        $stream .= "0.06 0.09 0.16 rg BT /F2 {$fontSize} Tf {$marginX} {$y} Td (Rincian Barang:) Tj ET\n";
        $y -= $lineH;
        $drawRow(
            (string) ($struk['nama_barang'] ?? '-') . ' [' . (string) ($struk['kode_barang'] ?? '-') . ']',
            (string) ($struk['jumlah'] ?? 0) . ' unit',
            true
        );
        $drawRow(
            'Kategori: ' . (string) ($struk['nama_kategori'] ?? '-'),
            'Barcode: ' . (string) ($struk['barcode'] ?? $struk['kode_barang'] ?? '-')
        );
        if (!empty($struk['catatan'])) {
            $cat = self::truncate('Catatan: ' . (string) $struk['catatan'], (int) floor($usableW / ($fontSize * 0.52)));
            $stream .= "0.28 0.33 0.41 rg BT /F1 " . ($fontSize - 0.5) . " Tf {$marginX} {$y} Td (" . self::escapePdfText($cat) . ") Tj ET\n";
            $y -= $lineH;
        }

        if ($hasReturn) {
            $drawDivider();
            $stream .= "0.06 0.09 0.16 rg BT /F2 {$fontSize} Tf {$marginX} {$y} Td (Data Pengembalian:) Tj ET\n";
            $y -= $lineH;
            $drawRow('Tgl Kembali', (string) ($struk['tgl_kembali'] ?? '-'));
            $drawRow('Kondisi Kembali', (string) ($struk['kondisi_kembali'] ?? '-'));
            $drawRow('Petugas Penerima', (string) ($struk['nama_petugas_penerima'] ?? '-'));
            $drawRow('Keterlambatan', (string) ($struk['hari_terlambat'] ?? 0) . ' hari');
            $drawRow('TOTAL DENDA', 'Rp ' . number_format($denda, 0, ',', '.'), true, true);
            if ($denda > 0) {
                $drawRow('Status Denda', ($struk['status_denda'] ?? '') === 'lunas' ? 'LUNAS' : 'BELUM LUNAS', true);
                if (!empty($struk['tgl_bayar_denda'])) {
                    $drawRow('Tgl Pelunasan', (string) $struk['tgl_bayar_denda']);
                }
            }
        }

        $drawDivider();

        // Barcode vektor Code 128 di bagian bawah struk
        $barcodeVal = (string) ($struk['barcode'] ?? $struk['kode_barang'] ?? '');
        $barH = $isA5 ? 36.0 : 28.0;
        $y -= $barH;
        $stream .= Code128::toPdfBars($barcodeVal, $cx, $y, $usableW - 24.0, $barH);
        $y -= 11.0;
        $stream .= self::centeredText($barcodeVal, 'F2', $isA5 ? 8.5 : 7.0, $cx, $y, '0.06 0.09 0.16');
        $y -= 13.0;

        $stream .= self::centeredText(
            'Tarif denda: Rp ' . number_format($tarif, 0, ',', '.') . '/hari/unit',
            'F1',
            $isA5 ? 7.5 : 6.5,
            $cx,
            $y,
            '0.39 0.45 0.55'
        );
        $y -= 10.0;
        $stream .= self::centeredText(
            'Dicetak oleh: ' . (string) ($struk['dicetak_oleh'] ?? '-'),
            'F1',
            $isA5 ? 7.5 : 6.5,
            $cx,
            $y,
            '0.39 0.45 0.55'
        );
        $y -= 10.0;
        $stream .= self::centeredText(
            'Waktu cetak: ' . (string) ($struk['waktu_cetak'] ?? date('Y-m-d H:i:s')),
            'F1',
            $isA5 ? 7.5 : 6.5,
            $cx,
            $y,
            '0.39 0.45 0.55'
        );

        self::sendPdf(self::assemblePdf([$stream], $pageW, $pageH), $filename);
    }

    private static function sendPdf(string $binary, string $filename): never
    {
        $safeName = preg_replace('/[^A-Za-z0-9._-]/', '_', $filename) ?: 'document.pdf';
        if (!str_ends_with(strtolower($safeName), '.pdf')) {
            $safeName .= '.pdf';
        }

        if (!headers_sent()) {
            header('Content-Type: application/pdf');
            header('Content-Disposition: attachment; filename="' . $safeName . '"');
            header('Content-Length: ' . strlen($binary));
            header('X-Content-Type-Options: nosniff');
        }

        echo $binary;
        exit;
    }

    private static function centeredText(string $text, string $font, float $size, float $cx, float $y, string $rgb): string
    {
        $estW = self::estimateTextWidth($text, $size);
        $x = max(4.0, round($cx - ($estW / 2.0), 2));
        return "{$rgb} rg BT /{$font} {$size} Tf {$x} {$y} Td (" . self::escapePdfText($text) . ") Tj ET\n";
    }

    private static function estimateTextWidth(string $text, float $fontSize): float
    {
        return mb_strlen($text) * $fontSize * 0.51;
    }

    /** @param array<int, string> $pagesContent */
    private static function assemblePdf(array $pagesContent, float $width, float $height): string
    {
        $objects = [];
        $pageObjectIds = [];

        // 1: Catalog, 2: Pages, 3: Font F1 (Helvetica), 4: Font F2 (Helvetica-Bold)
        $objects[3] = "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>";
        $objects[4] = "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>";

        $nextId = 5;
        foreach ($pagesContent as $stream) {
            $contentId = $nextId++;
            $pageId = $nextId++;
            $pageObjectIds[] = $pageId;

            $len = strlen($stream);
            $objects[$contentId] = "<< /Length {$len} >>\nstream\n{$stream}endstream";
            $objects[$pageId] = "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 {$width} {$height}] "
                . "/Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents {$contentId} 0 R >>";
        }

        $kids = implode(' ', array_map(static fn (int $id): string => "{$id} 0 R", $pageObjectIds));
        $count = count($pageObjectIds);
        $objects[1] = "<< /Type /Catalog /Pages 2 0 R >>";
        $objects[2] = "<< /Type /Pages /Kids [{$kids}] /Count {$count} >>";

        ksort($objects);

        $pdf = "%PDF-1.4\n";
        $offsets = [0 => 0];
        foreach ($objects as $id => $body) {
            $offsets[$id] = strlen($pdf);
            $pdf .= "{$id} 0 obj\n{$body}\nendobj\n";
        }

        $xrefOffset = strlen($pdf);
        $totalObjects = count($objects) + 1;
        $pdf .= "xref\n0 {$totalObjects}\n";
        $pdf .= "0000000000 65535 f \n";
        for ($i = 1; $i <= count($objects); $i++) {
            $pdf .= sprintf("%010d 00000 n \n", $offsets[$i]);
        }

        $pdf .= "trailer\n<< /Size {$totalObjects} /Root 1 0 R >>\n";
        $pdf .= "startxref\n{$xrefOffset}\n%%EOF";

        return $pdf;
    }

    private static function escapePdfText(string $text): string
    {
        $converted = @iconv('UTF-8', 'Windows-1252//TRANSLIT//IGNORE', $text);
        if ($converted === false) {
            $converted = preg_replace('/[^\x20-\x7E]/', '?', $text) ?? '';
        }
        return str_replace(['\\', '(', ')'], ['\\\\', '\\(', '\\)'], $converted);
    }

    private static function truncate(string $text, int $maxChars): string
    {
        $maxChars = max(4, $maxChars);
        if (mb_strlen($text) <= $maxChars) {
            return $text;
        }
        return mb_substr($text, 0, $maxChars - 2) . '..';
    }
}

<?php

declare(strict_types=1);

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

        if (!headers_sent()) {
            header('Content-Type: application/pdf');
            header('Content-Disposition: attachment; filename="' . $safeName . '"');
            header('Content-Length: ' . strlen($binary));
            header('X-Content-Type-Options: nosniff');
        }

        echo $binary;
        exit;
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

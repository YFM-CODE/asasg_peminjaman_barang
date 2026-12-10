<?php
namespace Core;

/**
 * Encoder Code 128B murni PHP untuk menggambar barcode vektor tajam pada PDF.
 */
final class Code128
{
    /** @var array<int, string> */
    private const PATTERNS = [
        '212222', '222122', '222221', '121223', '121322', '131222', '122213', '122312', '132212', '221213',
        '221312', '231212', '112232', '122132', '122231', '113222', '123122', '123221', '223211', '221132',
        '221231', '213212', '223112', '312131', '311222', '321122', '321221', '312212', '322112', '322211',
        '212123', '212321', '232121', '111323', '131123', '131321', '112313', '132113', '132311', '211313',
        '231113', '231311', '112133', '112331', '132131', '113123', '113321', '133121', '313121', '211331',
        '231131', '213113', '213311', '213131', '311123', '311321', '331121', '312113', '312311', '332111',
        '314111', '221411', '431111', '111224', '111422', '121124', '121421', '141122', '141221', '112214',
        '112412', '122114', '122411', '142112', '142211', '241211', '221114', '413111', '241112', '134111',
        '111242', '121142', '121241', '114212', '124112', '124211', '411212', '421112', '421211', '212141',
        '214121', '412121', '111143', '111341', '131141', '114113', '114311', '411113', '411311', '113141',
        '114131', '311141', '411131', '211412', '211214', '211232', '2331112',
    ];

    /**
     * Mengembalikan daftar bar hitam dalam satuan modul: [['x' => int, 'w' => int], ...] serta total modul.
     *
     * @return array{bars: array<int, array{x: int, w: int}>, totalModules: int}
     */
    public static function encode(string $text): array
    {
        $codes = [104]; // Start Code B
        $checksum = 104;
        $pos = 1;

        $len = strlen($text);
        for ($i = 0; $i < $len; $i++) {
            $ord = ord($text[$i]);
            if ($ord < 32 || $ord > 126) {
                continue;
            }
            $val = $ord - 32;
            $codes[] = $val;
            $checksum += $val * $pos;
            $pos++;
        }

        $codes[] = $checksum % 103;
        $codes[] = 106; // Stop

        $bars = [];
        $cursor = 0;
        foreach ($codes as $code) {
            $pattern = self::PATTERNS[$code] ?? '';
            $pLen = strlen($pattern);
            for ($j = 0; $j < $pLen; $j++) {
                $width = (int) $pattern[$j];
                if ($j % 2 === 0) {
                    $bars[] = ['x' => $cursor, 'w' => $width];
                }
                $cursor += $width;
            }
        }

        return [
            'bars' => $bars,
            'totalModules' => max(1, $cursor),
        ];
    }

    /**
     * Menghasilkan perintah vektor PDF (operator re f) agar barcode terpusat di area ($cx, $bottomY).
     */
    public static function toPdfBars(string $text, float $cx, float $bottomY, float $maxWidth, float $height): string
    {
        $encoded = self::encode($text);
        $moduleW = min(1.35, $maxWidth / $encoded['totalModules']);
        $totalW = $encoded['totalModules'] * $moduleW;
        $startX = $cx - ($totalW / 2.0);

        $out = "0 0 0 rg\n";
        foreach ($encoded['bars'] as $bar) {
            $bx = round($startX + ($bar['x'] * $moduleW), 2);
            $bw = round($bar['w'] * $moduleW, 2);
            $by = round($bottomY, 2);
            $bh = round($height, 2);
            $out .= "{$bx} {$by} {$bw} {$bh} re f\n";
        }
        return $out;
    }
}

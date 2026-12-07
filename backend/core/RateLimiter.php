<?php

declare(strict_types=1);

namespace Core;

final class RateLimiter
{
    public function __construct(private readonly string $storagePath)
    {
        if (!is_dir($this->storagePath)) {
            @mkdir($this->storagePath, 0775, true);
        }
    }

    public function tooManyAttempts(string $key, int $maxAttempts, int $decaySeconds): bool
    {
        $data = $this->readBucket($key, $decaySeconds);
        return $data['attempts'] >= $maxAttempts;
    }

    public function hit(string $key, int $decaySeconds): int
    {
        $file = $this->bucketFile($key);
        $now = time();
        $fp = fopen($file, 'c+');
        if ($fp === false) {
            return 1;
        }

        flock($fp, LOCK_EX);
        $raw = stream_get_contents($fp);
        $data = is_string($raw) && $raw !== '' ? json_decode($raw, true) : null;

        if (!is_array($data) || ($data['reset_at'] ?? 0) <= $now) {
            $data = [
                'attempts' => 1,
                'reset_at' => $now + $decaySeconds,
            ];
        } else {
            $data['attempts'] = (int) $data['attempts'] + 1;
        }

        ftruncate($fp, 0);
        rewind($fp);
        fwrite($fp, (string) json_encode($data));
        fflush($fp);
        flock($fp, LOCK_UN);
        fclose($fp);

        return (int) $data['attempts'];
    }

    public function clear(string $key): void
    {
        $file = $this->bucketFile($key);
        if (is_file($file)) {
            @unlink($file);
        }
    }

    public function availableIn(string $key, int $decaySeconds): int
    {
        $data = $this->readBucket($key, $decaySeconds);
        return max(0, (int) $data['reset_at'] - time());
    }

    /** @return array{attempts: int, reset_at: int} */
    private function readBucket(string $key, int $decaySeconds): array
    {
        $file = $this->bucketFile($key);
        $now = time();
        if (!is_file($file)) {
            return ['attempts' => 0, 'reset_at' => $now + $decaySeconds];
        }

        $raw = @file_get_contents($file);
        $data = is_string($raw) ? json_decode($raw, true) : null;
        if (!is_array($data) || ($data['reset_at'] ?? 0) <= $now) {
            return ['attempts' => 0, 'reset_at' => $now + $decaySeconds];
        }

        return [
            'attempts' => (int) ($data['attempts'] ?? 0),
            'reset_at' => (int) ($data['reset_at'] ?? ($now + $decaySeconds)),
        ];
    }

    private function bucketFile(string $key): string
    {
        return rtrim($this->storagePath, '/\\') . DIRECTORY_SEPARATOR . hash('sha256', $key) . '.json';
    }
}

<?php

declare(strict_types=1);

namespace App\Filters;

use Core\Request;

abstract class BaseFilter
{
    public readonly string $search;
    public readonly string $sortBy;
    public readonly string $sortDirection;
    public readonly int $page;
    public readonly int $perPage;
    public readonly ?string $dateFrom;
    public readonly ?string $dateTo;

    public function __construct(protected readonly Request $request)
    {
        $this->search = trim((string) $request->query('search', ''));
        $this->page = max(1, (int) $request->query('page', 1));
        $this->perPage = min(100, max(1, (int) $request->query('per_page', 10)));

        $rawSortBy = (string) $request->query('sort_by', '');
        $allowedSorts = $this->allowedSorts();
        $this->sortBy = $allowedSorts[$rawSortBy] ?? $this->defaultSortColumn();

        $dir = strtoupper((string) $request->query('sort_direction', $this->defaultSortDirection()));
        $this->sortDirection = $dir === 'ASC' ? 'ASC' : 'DESC';

        $this->dateFrom = $this->sanitizeDate($request->query('date_from'));
        $this->dateTo = $this->sanitizeDate($request->query('date_to'));
    }

    /** @return array<string, string> Mapping query key -> SQL column/expression */
    abstract protected function allowedSorts(): array;

    abstract protected function defaultSortColumn(): string;

    protected function defaultSortDirection(): string
    {
        return 'DESC';
    }

    /**
     * @param array<int, string> $conditions
     * @param array<int, mixed> $params
     * @return array{whereSql: string, params: array<int, mixed>}
     */
    final public function buildWhere(): array
    {
        $conditions = [];
        $params = [];
        $this->apply($conditions, $params);

        $whereSql = $conditions === [] ? '' : 'WHERE ' . implode(' AND ', $conditions);
        return [
            'whereSql' => $whereSql,
            'params' => $params,
        ];
    }

    public function orderBySql(): string
    {
        return "ORDER BY {$this->sortBy} {$this->sortDirection}";
    }

    public function offset(): int
    {
        return ($this->page - 1) * $this->perPage;
    }

    /**
     * @param array<int, string> $conditions
     * @param array<int, mixed> $params
     */
    abstract protected function apply(array &$conditions, array &$params): void;

    /**
     * Helper untuk filter multi-value / checkbox (CSV atau array).
     *
     * @param array<int, string> $allowed
     * @return array<int, string>
     */
    protected function parseMultiValue(mixed $raw, array $allowed): array
    {
        if ($raw === null || $raw === '') {
            return [];
        }

        $items = is_array($raw) ? $raw : explode(',', (string) $raw);
        $clean = [];
        foreach ($items as $item) {
            $val = trim((string) $item);
            if ($val !== '' && in_array($val, $allowed, true)) {
                $clean[] = $val;
            }
        }
        return array_values(array_unique($clean));
    }

    protected function sanitizeDate(mixed $raw): ?string
    {
        if (!is_string($raw) || trim($raw) === '') {
            return null;
        }
        $dt = \DateTimeImmutable::createFromFormat('Y-m-d', trim($raw));
        return ($dt !== false && $dt->format('Y-m-d') === trim($raw)) ? trim($raw) : null;
    }
}

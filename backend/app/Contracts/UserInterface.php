<?php

declare(strict_types=1);

namespace App\Contracts;

use App\Filters\UserFilter;

interface UserInterface
{
    /** @return array{items: array<int, array<string, mixed>>, meta: array<string, int>} */
    public function paginate(UserFilter $filter): array;

    /** @return array<string, mixed>|null */
    public function find(int $id): ?array;

    /** @return array<string, mixed>|null */
    public function findByUsernameWithPassword(string $username): ?array;

    /** @param array<string, mixed> $data */
    public function create(array $data): int;

    /** @param array<string, mixed> $data */
    public function update(int $id, array $data): bool;

    public function delete(int $id): bool;

    /** @return array<string, int> */
    public function getSummaryStats(): array;
}

<?php

declare(strict_types=1);

namespace Core;

abstract class Model
{
    protected string $table = '';
    protected string $primaryKey = 'id';

    /** @var array<int, string> */
    protected array $fillable = [];

    /** @var array<int, string> */
    protected array $hidden = [];

    /** @var array<string, mixed> */
    protected array $attributes = [];

    /** @param array<string, mixed> $attributes */
    public function __construct(array $attributes = [])
    {
        $this->attributes = $attributes;
    }

    public function getTable(): string
    {
        return $this->table;
    }

    public function getPrimaryKey(): string
    {
        return $this->primaryKey;
    }

    /** @return array<int, string> */
    public function getFillable(): array
    {
        return $this->fillable;
    }

    /**
     * Saring input agar hanya kolom di $fillable yang lolos (anti Mass-Assignment).
     *
     * @param array<string, mixed> $input
     * @return array<string, mixed>
     */
    public function filterFillable(array $input): array
    {
        if ($this->fillable === []) {
            return [];
        }

        return array_intersect_key($input, array_flip($this->fillable));
    }

    /**
     * @param array<string, mixed> $row
     * @return array<string, mixed>
     */
    public function stripHidden(array $row): array
    {
        if ($this->hidden === []) {
            return $row;
        }

        return array_diff_key($row, array_flip($this->hidden));
    }

    /** @return array<string, mixed> */
    public function toArray(): array
    {
        return $this->stripHidden($this->attributes);
    }

    /** @return array<string, mixed> */
    public function relations(): array
    {
        return [];
    }

    /** @return array<string, string> */
    protected function belongsTo(string $relatedClass, string $foreignKey, string $ownerKey = 'id'): array
    {
        return [
            'type' => 'belongsTo',
            'model' => $relatedClass,
            'foreign_key' => $foreignKey,
            'owner_key' => $ownerKey,
        ];
    }

    /** @return array<string, string> */
    protected function hasMany(string $relatedClass, string $foreignKey, string $localKey = 'id'): array
    {
        return [
            'type' => 'hasMany',
            'model' => $relatedClass,
            'foreign_key' => $foreignKey,
            'local_key' => $localKey,
        ];
    }

    /** @return array<string, string> */
    protected function hasOne(string $relatedClass, string $foreignKey, string $localKey = 'id'): array
    {
        return [
            'type' => 'hasOne',
            'model' => $relatedClass,
            'foreign_key' => $foreignKey,
            'local_key' => $localKey,
        ];
    }
}

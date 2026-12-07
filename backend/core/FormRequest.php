<?php

declare(strict_types=1);

namespace Core;

abstract class FormRequest
{
    /** @var array<string, mixed> */
    private array $validatedData = [];

    public function __construct(protected readonly Request $request)
    {
    }

    /** @return array<string, string> */
    abstract public function rules(): array;

    /** @return array<string, string> */
    public function messages(): array
    {
        return [];
    }

    public function rawRequest(): Request
    {
        return $this->request;
    }

    /** @return array<string, mixed> */
    public function validate(): array
    {
        $input = $this->request->all();
        $rules = $this->rules();
        $customMessages = $this->messages();
        $errors = [];
        $validated = [];

        foreach ($rules as $field => $ruleString) {
            $ruleList = array_filter(array_map('trim', explode('|', $ruleString)));
            $exists = array_key_exists($field, $input);
            $value = $exists ? $input[$field] : null;
            $isNullable = in_array('nullable', $ruleList, true);
            $isRequired = in_array('required', $ruleList, true);
            $isEmpty = !$exists || $value === null || $value === '';

            if ($isRequired && $isEmpty) {
                $errors[$field][] = $customMessages["{$field}.required"] ?? "Field {$field} wajib diisi.";
                continue;
            }

            if ($isEmpty) {
                if ($exists && $isNullable) {
                    $validated[$field] = null;
                }
                continue;
            }

            // Jika field dideklarasikan bertipe string, pastikan angka tanpa leading-zero tetap string bila diperlukan
            if (in_array('string', $ruleList, true) && (is_int($value) || is_float($value))) {
                $value = (string) $value;
            }

            $fieldFailed = false;
            foreach ($ruleList as $rule) {
                if ($rule === 'required' || $rule === 'nullable') {
                    continue;
                }

                $errorMsg = $this->checkRule($field, $value, $rule, $input, $customMessages);
                if ($errorMsg !== null) {
                    $errors[$field][] = $errorMsg;
                    $fieldFailed = true;
                }
            }

            if (!$fieldFailed) {
                if (in_array('integer', $ruleList, true) && is_numeric($value)) {
                    $value = (int) $value;
                } elseif (in_array('numeric', $ruleList, true) && is_numeric($value)) {
                    $value = str_contains((string) $value, '.') ? (float) $value : (int) $value;
                }
                $validated[$field] = $value;
            }
        }

        if ($errors !== []) {
            throw new ValidationException($errors);
        }

        $this->validatedData = $validated;
        return $this->validatedData;
    }

    /** @return array<string, mixed> */
    public function validated(): array
    {
        if ($this->validatedData === [] && $this->rules() !== []) {
            return $this->validate();
        }
        return $this->validatedData;
    }

    /**
     * @param array<string, mixed> $allInput
     * @param array<string, string> $customMessages
     */
    private function checkRule(
        string $field,
        mixed $value,
        string $rule,
        array $allInput,
        array $customMessages
    ): ?string {
        [$name, $param] = array_pad(explode(':', $rule, 2), 2, null);

        return match ($name) {
            'string' => is_string($value) ? null : ($customMessages["{$field}.string"] ?? "{$field} harus berupa teks."),
            'integer' => filter_var($value, FILTER_VALIDATE_INT) !== false
                ? null
                : ($customMessages["{$field}.integer"] ?? "{$field} harus berupa bilangan bulat."),
            'numeric' => is_numeric($value)
                ? null
                : ($customMessages["{$field}.numeric"] ?? "{$field} harus berupa angka."),
            'min' => $this->checkMin($field, $value, (float) $param, $allInput, $customMessages),
            'max' => $this->checkMax($field, $value, (float) $param, $allInput, $customMessages),
            'in' => in_array((string) $value, explode(',', (string) $param), true)
                ? null
                : ($customMessages["{$field}.in"] ?? "{$field} harus bernilai salah satu dari: {$param}."),
            'date' => $this->isValidDate((string) $value)
                ? null
                : ($customMessages["{$field}.date"] ?? "{$field} harus berupa tanggal valid (YYYY-MM-DD)."),
            'after_or_equal' => $this->checkAfterOrEqual($field, (string) $value, (string) $param, $allInput, $customMessages),
            'regex' => preg_match((string) $param, (string) $value) === 1
                ? null
                : ($customMessages["{$field}.regex"] ?? "Format {$field} tidak valid."),
            default => null,
        };
    }

    /** @param array<string, mixed> $allInput @param array<string, string> $custom */
    private function checkMin(string $field, mixed $value, float $min, array $allInput, array $custom): ?string
    {
        if (is_int($value) || is_float($value)) {
            return $value >= $min ? null : ($custom["{$field}.min"] ?? "{$field} minimal bernilai {$min}.");
        }
        $len = mb_strlen((string) $value);
        return $len >= (int) $min ? null : ($custom["{$field}.min"] ?? "{$field} minimal {$min} karakter.");
    }

    /** @param array<string, mixed> $allInput @param array<string, string> $custom */
    private function checkMax(string $field, mixed $value, float $max, array $allInput, array $custom): ?string
    {
        if (is_int($value) || is_float($value)) {
            return $value <= $max ? null : ($custom["{$field}.max"] ?? "{$field} maksimal bernilai {$max}.");
        }
        $len = mb_strlen((string) $value);
        return $len <= (int) $max ? null : ($custom["{$field}.max"] ?? "{$field} maksimal {$max} karakter.");
    }

    /** @param array<string, mixed> $allInput @param array<string, string> $custom */
    private function checkAfterOrEqual(string $field, string $value, string $targetField, array $allInput, array $custom): ?string
    {
        $target = (string) ($allInput[$targetField] ?? '');
        if ($target === '' || !$this->isValidDate($value) || !$this->isValidDate($target)) {
            return null;
        }
        return strtotime($value) >= strtotime($target)
            ? null
            : ($custom["{$field}.after_or_equal"] ?? "{$field} tidak boleh lebih awal dari {$targetField}.");
    }

    private function isValidDate(string $date): bool
    {
        $dt = \DateTimeImmutable::createFromFormat('Y-m-d', $date);
        return $dt !== false && $dt->format('Y-m-d') === $date;
    }
}

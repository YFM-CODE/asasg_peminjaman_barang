<?php

declare(strict_types=1);

namespace App\Http\Requests;

use Core\FormRequest;

final class UpdateBarangRequest extends FormRequest
{
    public function rules(): array
    {
        return [
            'id_kategori' => 'required|integer|min:1',
            'kode_barang' => 'required|string|min:2|max:20',
            'barcode' => 'nullable|string|max:30',
            'nama_barang' => 'required|string|min:2|max:100',
            'stok' => 'required|integer|min:0',
            'kondisi' => 'required|in:baik,rusak ringan,rusak berat',
            'keterangan' => 'nullable|string|max:255',
        ];
    }
}

<?php
namespace App\Http\Requests;

use Core\FormRequest;

final class StorePengembalianRequest extends FormRequest
{
    public function rules(): array
    {
        return [
            'id_peminjaman' => 'required|integer|min:1',
            'tgl_kembali' => 'required|date',
            'kondisi_kembali' => 'required|in:baik,rusak ringan,rusak berat',
            'denda_kerusakan' => 'nullable|numeric|min:0|max:50000000',
            'bebas_denda_kerusakan' => 'nullable|boolean',
            'catatan' => 'nullable|string|max:255',
        ];
    }
}

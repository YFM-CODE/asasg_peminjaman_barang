<?php

declare(strict_types=1);

namespace App\Http\Controllers;

use App\Contracts\LogAktivitasInterface;
use App\Filters\LogAktivitasFilter;
use Core\Api;
use Core\Request;
use Core\Response;

final class LogAktivitasController
{
    public function __construct(private readonly LogAktivitasInterface $logAktivitasInterface)
    {
    }

    public function index(Request $request): void
    {
        $result = $this->logAktivitasInterface->paginate(new LogAktivitasFilter($request));
        Api::response($result['items'], 'Log aktivitas berhasil dimuat.', Response::HTTP_OK, $result['meta']);
    }
}

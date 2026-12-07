<?php

declare(strict_types=1);

namespace App\Http\Controllers;

use App\Handlers\DashboardHandler;
use Core\Api;
use Core\Response;

final class DashboardController
{
    public function __construct(private readonly DashboardHandler $handler)
    {
    }

    public function index(): void
    {
        $overview = $this->handler->getAdminOverview();
        Api::response($overview, 'Ringkasan dashboard admin berhasil dimuat.', Response::HTTP_OK);
    }
}

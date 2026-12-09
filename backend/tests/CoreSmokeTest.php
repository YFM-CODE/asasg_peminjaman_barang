<?php
use App\Exports\BarangExport;
use App\Http\Controllers\AuthController;
use App\Http\Controllers\BackupController;
use App\Http\Controllers\BarangController;
use App\Http\Controllers\DashboardController;
use App\Http\Controllers\KategoriController;
use App\Http\Controllers\LogAktivitasController;
use App\Http\Controllers\PeminjamController;
use App\Http\Controllers\PengembalianController;
use App\Http\Controllers\PetugasController;
use App\Http\Controllers\TransaksiController;
use App\Http\Controllers\UserController;
use App\Http\Requests\AjukanPeminjamanRequest;
use App\Http\Requests\StoreBarangRequest;
use App\Providers\AppServiceProvider;
use Core\Auth;
use Core\Container;
use Core\Excel;
use Core\Pdf;
use Core\RateLimiter;
use Core\Request;
use Core\ValidationException;

$baseDir = dirname(__DIR__);

spl_autoload_register(static function (string $class) use ($baseDir): void {
    $prefixes = [
        'Core\\' => $baseDir . '/core/',
        'App\\' => $baseDir . '/app/',
    ];

    foreach ($prefixes as $prefix => $dir) {
        if (str_starts_with($class, $prefix)) {
            $relative = substr($class, strlen($prefix));
            $file = $dir . str_replace('\\', '/', $relative) . '.php';
            if (is_file($file)) {
                require_once $file;
                return;
            }
        }
    }
});

$config = require $baseDir . '/config/app.php';
AppServiceProvider::register($config);

$assert = static function (bool $cond, string $label): void {
    if (!$cond) {
        fwrite(STDERR, "FAIL: {$label}\n");
        exit(1);
    }
    echo "PASS: {$label}\n";
};

// 1. Auto-wiring verification for all Controllers
foreach ([
    AuthController::class,
    DashboardController::class,
    UserController::class,
    KategoriController::class,
    BarangController::class,
    TransaksiController::class,
    PengembalianController::class,
    LogAktivitasController::class,
    BackupController::class,
    PetugasController::class,
    PeminjamController::class,
] as $controllerClass) {
    $instance = Container::make($controllerClass);
    $assert($instance instanceof $controllerClass, "Auto-wire {$controllerClass}");
}

// 2. Request sanitization & smart numeric auto-cast
$req = new Request([
    'stok' => '15',
    'no_telp' => '081200000001',
    'nama_barang' => "Laptop\0 <script>alert(1)</script>Lab",
    'kode_barang' => 'BRG-001',
]);
$assert($req->input('stok') === 15, 'Request auto-casts integer string to int');
$assert($req->input('no_telp') === '081200000001', 'Request preserves leading-zero phone string');
$assert(!str_contains((string) $req->input('nama_barang'), "\0") && !str_contains((string) $req->input('nama_barang'), '<script'), 'Request strips null bytes and script tags');

// 3. FormRequest validation
$validForm = new StoreBarangRequest(new Request([
    'id_kategori' => '1',
    'kode_barang' => 'BRG-010',
    'nama_barang' => 'Kabel LAN',
    'stok' => '10',
    'kondisi' => 'baik',
]));
$validated = $validForm->validate();
$assert($validated['stok'] === 10 && $validated['id_kategori'] === 1, 'StoreBarangRequest validates and casts fields');

$pinjamForm = (new AjukanPeminjamanRequest(new Request([
    'id_barang' => '2',
    'jumlah' => '1',
    'tgl_pinjam' => '2026-12-09',
    'tgl_kembali_rencana' => '2026-12-09',
    'catatan' => 'Uji validasi',
])))->validate();
$assert($pinjamForm['id_barang'] === 2 && $pinjamForm['jumlah'] === 1, 'AjukanPeminjamanRequest validates and casts fields');

$invalidThrown = false;
try {
    (new StoreBarangRequest(new Request([
        'id_kategori' => 1,
        'kode_barang' => 'BRG-011',
        'nama_barang' => 'Invalid',
        'stok' => -5,
        'kondisi' => 'baik',
    ])))->validate();
} catch (ValidationException $e) {
    $invalidThrown = isset($e->errors['stok']);
}
$assert($invalidThrown, 'StoreBarangRequest rejects negative stok');

// 4. Dual password verification (SHA256 sample -> bcrypt upgrade)
$shaHash = hash('sha256', 'admin123');
$shaCheck = Auth::verifyPasswordWithUpgradeCheck('admin123', $shaHash);
$assert($shaCheck['valid'] === true && $shaCheck['needs_rehash'] === true, 'Auth verifies SHA256 sample hash and flags rehash');

$bcryptHash = Auth::hashPassword('admin123');
$bcryptCheck = Auth::verifyPasswordWithUpgradeCheck('admin123', $bcryptHash);
$assert($bcryptCheck['valid'] === true && $bcryptCheck['needs_rehash'] === false, 'Auth verifies bcrypt hash without unnecessary rehash');

// 5. Excel formula injection escape & XLSX generation
$assert(Excel::escapeFormula('=SUM(A1:A2)') === "'=SUM(A1:A2)", 'Excel escapes leading =');
$assert(Excel::escapeFormula('+cmd') === "'+cmd", 'Excel escapes leading +');
$assert(Excel::escapeFormula('-10+2') === "'-10+2", 'Excel escapes leading -');
$assert(Excel::escapeFormula('@SUM(1)') === "'@SUM(1)", 'Excel escapes leading @');

$xlsxBinary = Excel::buildXlsx(new BarangExport([
    ['kode_barang' => 'BRG-001', 'barcode' => 'BRG-001', 'nama_barang' => 'Laptop', 'nama_kategori' => 'Komputer', 'kondisi' => 'baik', 'stok_tersedia' => 10, 'sedang_dipinjam' => 2, 'total_aset' => 12, 'keterangan' => '=HYPERLINK("evil")'],
]));
$assert(str_starts_with($xlsxBinary, 'PK'), 'Excel builds valid ZIP/XLSX binary');

// 6. PDF binary generation
$pdfBinary = Pdf::build(new BarangExport([
    ['kode_barang' => 'BRG-001', 'barcode' => 'BRG-001', 'nama_barang' => 'Laptop Praktik', 'nama_kategori' => 'Komputer', 'kondisi' => 'baik', 'stok_tersedia' => 10, 'sedang_dipinjam' => 2, 'total_aset' => 12, 'keterangan' => 'Siap'],
]));
$assert(str_starts_with($pdfBinary, '%PDF-1.4') && str_ends_with(trim($pdfBinary), '%%EOF'), 'PDF builds valid PDF 1.4 binary');

// 7. RateLimiter check
$tmpLimitDir = sys_get_temp_dir() . '/rpl_inv_test_rl_' . uniqid('', true);
$rl = new RateLimiter($tmpLimitDir);
$rl->hit('test-key', 60);
$rl->hit('test-key', 60);
$assert($rl->tooManyAttempts('test-key', 2, 60) === true, 'RateLimiter blocks when max attempts reached');
$rl->clear('test-key');
$assert($rl->tooManyAttempts('test-key', 2, 60) === false, 'RateLimiter clears bucket cleanly');
@rmdir($tmpLimitDir);

echo "ALL CORE SMOKE TESTS PASSED\n";

<?php

declare(strict_types=1);

require_once __DIR__ . '/bootstrap.php';

try {
    Database::pdo()->query('SELECT 1');
    Response::ok([
        'ok' => true,
        'service' => 'ytkdailyseva-api',
        'database' => 'connected',
        'time' => date('c'),
    ]);
} catch (Throwable $e) {
    Response::error('Database connection failed: ' . $e->getMessage(), 503);
}

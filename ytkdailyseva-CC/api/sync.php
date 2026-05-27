<?php

declare(strict_types=1);

/**
 * GET /api/sync.php — tiny poll endpoint for multi-PC live updates (~50 bytes).
 */
require_once __DIR__ . '/bootstrap.php';
require_once __DIR__ . '/lib/SyncService.php';

if ($_SERVER['REQUEST_METHOD'] !== 'GET') {
    Response::error('Method not allowed', 405);
}

Auth::requireUser();
$state = SyncService::current();

Response::ok([
    'ok' => true,
    'revision' => $state['revision'],
    'updated_at' => $state['updated_at'],
]);

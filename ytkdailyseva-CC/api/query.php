<?php

declare(strict_types=1);

/**
 * GET /api/query.php?table=entries&order=entry_date&order_dir=desc
 * Optional: id, user_id, eq[column]=value (repeat eq as JSON: eq={"date":"2026-05-25"})
 */
require_once __DIR__ . '/bootstrap.php';
require_once __DIR__ . '/lib/QueryService.php';

if ($_SERVER['REQUEST_METHOD'] !== 'GET') {
    Response::error('Method not allowed', 405);
}

$user = Auth::requireUser();
$table = (string) ($_GET['table'] ?? '');
if ($table === '') {
    Response::error('table query param required');
}

$query = $_GET;
if (!empty($_GET['eq']) && is_string($_GET['eq'])) {
    $decoded = json_decode($_GET['eq'], true);
    if (is_array($decoded)) {
        $query['eq'] = $decoded;
    }
}

$rows = QueryService::list($table, $user['id'], $query);
Response::ok(['ok' => true, 'data' => $rows]);

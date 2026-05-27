<?php

declare(strict_types=1);

require_once dirname(__DIR__) . '/bootstrap.php';

if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    Response::error('Method not allowed', 405);
}

$token = Auth::bearerToken();
if ($token) {
    Auth::destroyToken($token);
}
Response::ok(['ok' => true]);

<?php

declare(strict_types=1);

header('Access-Control-Allow-Origin: *');
header('Access-Control-Allow-Methods: GET, POST, PUT, PATCH, DELETE, OPTIONS');
header('Access-Control-Allow-Headers: Content-Type, Authorization');

if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
    http_response_code(204);
    exit;
}

$configPath = __DIR__ . '/config.php';
if (!is_file($configPath)) {
    http_response_code(500);
    header('Content-Type: application/json');
    echo json_encode([
        'ok' => false,
        'error' => 'Missing api/config.php — copy config.example.php to config.php',
    ]);
    exit;
}

require_once __DIR__ . '/lib/Response.php';
require_once __DIR__ . '/lib/Uuid.php';
require_once __DIR__ . '/lib/Database.php';
require_once __DIR__ . '/lib/Permissions.php';
require_once __DIR__ . '/lib/Auth.php';

function json_body(): array
{
    $raw = file_get_contents('php://input') ?: '';
    if ($raw === '') {
        return [];
    }
    $data = json_decode($raw, true);
    return is_array($data) ? $data : [];
}

function username_to_email(string $username): string
{
    $clean = strtolower(preg_replace('/[^a-z0-9_.-]/', '', $username));
    return $clean . '@ytk.local';
}

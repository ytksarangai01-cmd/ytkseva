<?php

declare(strict_types=1);

require_once dirname(__DIR__) . '/bootstrap.php';

if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    Response::error('Method not allowed', 405);
}

$caller = Auth::requireUser();
if (!in_array('admin', $caller['roles'], true)) {
    Response::error('Forbidden: admin only', 403);
}

$body = json_body();
$targetId = (string) ($body['target_user_id'] ?? '');
if ($targetId === '') {
    Response::error('Missing target_user_id');
}

$stmt = Database::pdo()->prepare('SELECT * FROM profiles WHERE id = ? LIMIT 1');
$stmt->execute([$targetId]);
$profile = $stmt->fetch();
if (!$profile) {
    Response::error('User not found', 404);
}

$updates = [];
$params = [];

if (isset($body['username']) && is_string($body['username']) && trim($body['username']) !== '') {
    $clean = trim($body['username']);
    $updates[] = 'username = ?';
    $params[] = $clean;
    $updates[] = 'email = ?';
    $params[] = username_to_email($clean);
}
if (isset($body['display_name']) && is_string($body['display_name'])) {
    $updates[] = 'display_name = ?';
    $params[] = $body['display_name'];
}
if (isset($body['password']) && is_string($body['password']) && $body['password'] !== '') {
    $updates[] = 'password_hash = ?';
    $params[] = password_hash($body['password'], PASSWORD_DEFAULT);
    $updates[] = 'plaintext_password = ?';
    $params[] = $body['password'];
}

if ($updates) {
    $sql = 'UPDATE profiles SET ' . implode(', ', $updates) . ' WHERE id = ?';
    $params[] = $targetId;
    Database::pdo()->prepare($sql)->execute($params);
}

Response::ok(['ok' => true]);

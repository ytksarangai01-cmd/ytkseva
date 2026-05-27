<?php

declare(strict_types=1);

require_once dirname(__DIR__) . '/bootstrap.php';

if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    Response::error('Method not allowed', 405);
}

$caller = Auth::requireUser();
$body = json_body();
$targetId = (string) ($body['target_user_id'] ?? '');
$enabled = $body['enabled'] ?? null;

if ($targetId === '' || !is_bool($enabled)) {
    Response::error('Bad request');
}

$isAdmin = in_array('admin', $caller['roles'], true);
if (!$isAdmin && !Permissions::canManageProfile($caller['id'], $targetId)) {
    Response::error('Forbidden', 403);
}

Database::pdo()->prepare('UPDATE profiles SET login_enabled = ? WHERE id = ?')
    ->execute([(int) $enabled, $targetId]);

if (!$enabled) {
    Database::pdo()->prepare('DELETE FROM sessions WHERE user_id = ?')->execute([$targetId]);
}

Response::ok(['ok' => true]);

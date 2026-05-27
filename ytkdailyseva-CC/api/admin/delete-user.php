<?php

declare(strict_types=1);

require_once dirname(__DIR__) . '/bootstrap.php';

if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    Response::error('Method not allowed', 405);
}

$caller = Auth::requireUser();
$body = json_body();
$targetId = (string) ($body['target_user_id'] ?? '');

if ($targetId === '') {
    Response::error('target_user_id required');
}

$isAdmin = in_array('admin', $caller['roles'], true);
if (!$isAdmin && !Permissions::canManageProfile($caller['id'], $targetId)) {
    Response::error('Forbidden', 403);
}

$pdo = Database::pdo();
$pdo->prepare('DELETE FROM profiles WHERE id = ?')->execute([$targetId]);

Response::ok(['ok' => true]);

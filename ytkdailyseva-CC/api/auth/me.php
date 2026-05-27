<?php

declare(strict_types=1);

require_once dirname(__DIR__) . '/bootstrap.php';

$user = Auth::requireUser();
Response::ok([
    'ok' => true,
    'user' => ['id' => $user['id'], 'email' => $user['email']],
    'profile' => Auth::profilePublic($user),
    'roles' => $user['roles'],
]);

<?php

declare(strict_types=1);

/**
 * POST   { "table": "entries", "data": { ... } }           — insert
 * PATCH  { "table": "entries", "id": "...", "data": { ... } } — update
 * DELETE { "table": "entries", "id": "..." }               — delete
 */
require_once __DIR__ . '/bootstrap.php';
require_once __DIR__ . '/lib/QueryService.php';

$user = Auth::requireUser();
$body = json_body();
$table = (string) ($body['table'] ?? '');

if ($table === '') {
    Response::error('table required');
}

$method = $_SERVER['REQUEST_METHOD'];

if ($method === 'POST') {
    $data = $body['data'] ?? [];
    if (!is_array($data)) {
        Response::error('data must be object');
    }
    if ($table === 'entries') {
        $data['created_by'] = $data['created_by'] ?? $user['id'];
        $roles = $user['roles'];
        if (in_array('admin', $roles, true)) {
            $data['creator_role'] = $data['creator_role'] ?? 'admin';
        } elseif (in_array('user', $roles, true)) {
            $data['creator_role'] = $data['creator_role'] ?? 'user';
        } else {
            $data['creator_role'] = $data['creator_role'] ?? 'sub_user';
        }
    }
    if ($table === 'attendance' && empty($data['breaks'])) {
        $data['breaks'] = [];
    }
    if ($table === 'sevak_seva' && empty($data['assigned_users'])) {
        $data['assigned_users'] = [];
    }
    $row = QueryService::insert($table, $user['id'], $data);
    Response::ok(['ok' => true, 'data' => $row]);
}

if ($method === 'PATCH' || $method === 'PUT') {
    $id = (string) ($body['id'] ?? '');
    $data = $body['data'] ?? [];
    if ($id === '' || !is_array($data)) {
        Response::error('id and data required');
    }
    $row = QueryService::update($table, $user['id'], $id, $data);
    Response::ok(['ok' => true, 'data' => $row]);
}

if ($method === 'DELETE') {
    $id = (string) ($body['id'] ?? $_GET['id'] ?? '');
    if ($id === '') {
        Response::error('id required');
    }
    QueryService::delete($table, $user['id'], $id);
    Response::ok(['ok' => true]);
}

Response::error('Method not allowed', 405);

<?php

declare(strict_types=1);

final class QueryService
{
    private const TABLES = [
        'profiles', 'user_roles', 'entries', 'projects', 'project_assignments',
        'seva_types', 'seva_type_assignments', 'sevak_seva', 'attendance',
    ];

    private const HIDDEN_PROFILE_COLS = ['password_hash', 'plaintext_password'];

    public static function assertTable(string $table): void
    {
        if (!in_array($table, self::TABLES, true)) {
            Response::error('Unknown table', 400);
        }
    }

    public static function list(string $table, string $callerId, array $query): array
    {
        self::assertTable($table);
        [$where, $params] = self::readFilter($table, $callerId, $query);

        $orderCol = preg_replace('/[^a-z0-9_]/', '', $query['order'] ?? 'created_at');
        if ($orderCol === '') {
            $orderCol = 'created_at';
        }
        $orderDir = strtoupper($query['order_dir'] ?? 'ASC') === 'DESC' ? 'DESC' : 'ASC';

        $sql = "SELECT * FROM `{$table}` WHERE {$where} ORDER BY `{$orderCol}` {$orderDir}";
        $limit = isset($query['limit']) ? (int) $query['limit'] : 0;
        if ($limit <= 0 && $table === 'entries') {
            $limit = 2000;
        }
        if ($limit > 0) {
            $sql .= ' LIMIT ' . min($limit, 5000);
        }

        $stmt = Database::pdo()->prepare($sql);
        $stmt->execute($params);
        $rows = $stmt->fetchAll();
        return self::formatRows($table, $rows);
    }

    public static function insert(string $table, string $callerId, array $data): array
    {
        self::assertTable($table);
        self::assertWrite($table, $callerId, $data, null, true);

        if (empty($data['id'])) {
            $data['id'] = Uuid::v4();
        }

        if (in_array($table, ['projects', 'seva_types', 'sevak_seva'], true)) {
            $data = Permissions::applyApprovalDefaults($callerId, $data, true);
        }

        if ($table === 'sevak_seva' && isset($data['assigned_users']) && is_array($data['assigned_users'])) {
            $data['assigned_users'] = json_encode(array_values($data['assigned_users']));
        }
        if ($table === 'attendance' && isset($data['breaks']) && is_array($data['breaks'])) {
            $data['breaks'] = json_encode($data['breaks']);
        }

        $cols = array_keys($data);
        $placeholders = implode(',', array_fill(0, count($cols), '?'));
        $colList = implode(',', array_map(fn ($c) => "`{$c}`", $cols));
        $sql = "INSERT INTO `{$table}` ({$colList}) VALUES ({$placeholders})";
        Database::pdo()->prepare($sql)->execute(array_values($data));

        self::bumpSyncIfNeeded($table);

        return self::getOne($table, $callerId, (string) $data['id']);
    }

    public static function update(string $table, string $callerId, string $id, array $data): array
    {
        self::assertTable($table);
        $existing = self::getRaw($table, $id);
        if (!$existing) {
            Response::error('Not found', 404);
        }
        self::assertWrite($table, $callerId, $data, $existing, false);

        unset($data['id']);
        if ($table === 'sevak_seva' && isset($data['assigned_users']) && is_array($data['assigned_users'])) {
            $data['assigned_users'] = json_encode(array_values($data['assigned_users']));
        }
        if ($table === 'attendance' && isset($data['breaks']) && is_array($data['breaks'])) {
            $data['breaks'] = json_encode($data['breaks']);
        }

        if ($cols = array_keys($data)) {
            $sets = implode(',', array_map(fn ($c) => "`{$c}` = ?", $cols));
            $sql = "UPDATE `{$table}` SET {$sets} WHERE id = ?";
            Database::pdo()->prepare($sql)->execute([...array_values($data), $id]);
        }

        self::bumpSyncIfNeeded($table);

        return self::getOne($table, $callerId, $id);
    }

    public static function delete(string $table, string $callerId, string $id): void
    {
        self::assertTable($table);
        $existing = self::getRaw($table, $id);
        if (!$existing) {
            Response::error('Not found', 404);
        }
        self::assertWrite($table, $callerId, [], $existing, false, true);

        $stmt = Database::pdo()->prepare("DELETE FROM `{$table}` WHERE id = ?");
        $stmt->execute([$id]);

        self::bumpSyncIfNeeded($table);
    }

    private static function bumpSyncIfNeeded(string $table): void
    {
        static $syncTables = [
            'entries', 'projects', 'seva_types', 'sevak_seva', 'attendance',
            'project_assignments', 'seva_type_assignments', 'profiles', 'user_roles',
        ];
        if (!in_array($table, $syncTables, true)) {
            return;
        }
        require_once __DIR__ . '/SyncService.php';
        SyncService::bump();
    }

    private static function getRaw(string $table, string $id): ?array
    {
        $stmt = Database::pdo()->prepare("SELECT * FROM `{$table}` WHERE id = ? LIMIT 1");
        $stmt->execute([$id]);
        $row = $stmt->fetch();
        return $row ?: null;
    }

    public static function getOne(string $table, string $callerId, string $id): array
    {
        $rows = self::list($table, $callerId, ['id' => $id, 'limit' => 1]);
        if (!$rows) {
            Response::error('Not found', 404);
        }
        return $rows[0];
    }

    private static function readFilter(string $table, string $callerId, array $query): array
    {
        $parts = ['1=1'];
        $params = [];

        if (!empty($query['id'])) {
            $parts[] = 'id = ?';
            $params[] = $query['id'];
        }
        if (!empty($query['user_id'])) {
            $parts[] = 'user_id = ?';
            $params[] = $query['user_id'];
        }
        if (!empty($query['eq']) && is_array($query['eq'])) {
            foreach ($query['eq'] as $col => $val) {
                $col = preg_replace('/[^a-z0-9_]/', '', (string) $col);
                if ($col !== '') {
                    $parts[] = "`{$col}` = ?";
                    $params[] = $val;
                }
            }
        }

        switch ($table) {
            case 'profiles':
                [$pSql, $pParams] = Permissions::profileSelectSql($callerId);
                $parts[] = "({$pSql})";
                $params = array_merge($params, $pParams);
                break;
            case 'projects':
                [$prSql, $prParams] = Permissions::projectSelectSql($callerId);
                $parts[] = "({$prSql})";
                $params = array_merge($params, $prParams);
                break;
            case 'seva_types':
                [$sSql, $sParams] = Permissions::sevaTypeSelectSql($callerId);
                $parts[] = "({$sSql})";
                $params = array_merge($params, $sParams);
                break;
            case 'sevak_seva':
                [$ssSql, $ssParams] = Permissions::sevakSevaSelectSql($callerId);
                $parts[] = "({$ssSql})";
                $params = array_merge($params, $ssParams);
                break;
            case 'project_assignments':
                [$paSql, $paParams] = Permissions::projectAssignmentSelectSql($callerId);
                $parts[] = "({$paSql})";
                $params = array_merge($params, $paParams);
                break;
            case 'seva_type_assignments':
                [$staSql, $staParams] = Permissions::sevaTypeAssignmentSelectSql($callerId);
                $parts[] = "({$staSql})";
                $params = array_merge($params, $staParams);
                break;
            case 'entries':
                [$eSql, $eParams] = Permissions::entrySelectSql($callerId);
                $parts[] = "({$eSql})";
                $params = array_merge($params, $eParams);
                break;
            case 'attendance':
                [$aSql, $aParams] = Permissions::attendanceSelectSql($callerId);
                $parts[] = "({$aSql})";
                $params = array_merge($params, $aParams);
                break;
            case 'user_roles':
                if (!Permissions::isAdmin($callerId)) {
                    $parts[] = '(user_id = ? OR user_id IN (SELECT id FROM profiles WHERE parent_user_id = ?))';
                    $params[] = $callerId;
                    $params[] = $callerId;
                }
                break;
            default:
                break;
        }

        return [implode(' AND ', $parts), $params];
    }

    private static function assertWrite(
        string $table,
        string $callerId,
        array $data,
        ?array $existing,
        bool $isInsert,
        bool $isDelete = false
    ): void {
        switch ($table) {
            case 'profiles':
                if (!Permissions::isAdmin($callerId)) {
                    Response::error('Forbidden', 403);
                }
                break;
            case 'user_roles':
                if (!Permissions::isAdmin($callerId)) {
                    Response::error('Forbidden', 403);
                }
                break;
            case 'entries':
                if ($isDelete || !$isInsert) {
                    if (!$existing || !Permissions::canModifyEntry($callerId, $existing)) {
                        Response::error('Forbidden', 403);
                    }
                } else {
                    $assigned = (string) ($data['assigned_to'] ?? '');
                    if (!Permissions::canInsertEntry($callerId, $assigned)) {
                        Response::error('Forbidden', 403);
                    }
                    if (empty($data['created_by'])) {
                        $data['created_by'] = $callerId;
                    }
                }
                break;
            case 'attendance':
                $uid = $isInsert ? ($data['user_id'] ?? '') : ($existing['user_id'] ?? '');
                if ($uid !== $callerId && !Permissions::isAdmin($callerId)) {
                    $subs = Permissions::subordinateIds($callerId);
                    if (!in_array($uid, $subs, true) && $uid !== $callerId) {
                        Response::error('Forbidden', 403);
                    }
                }
                if ($isInsert && empty($data['user_id'])) {
                    Response::error('user_id required', 400);
                }
                break;
            case 'projects':
            case 'seva_types':
            case 'sevak_seva':
                if ($existing && ($isDelete || !$isInsert)) {
                    if (!Permissions::canModifyMasterRow($callerId, $existing)) {
                        Response::error('Forbidden', 403);
                    }
                }
                break;
            case 'project_assignments':
            case 'seva_type_assignments':
                if ($isDelete && $existing) {
                    if (!Permissions::isAdmin($callerId)
                        && ($existing['assigned_by'] ?? null) !== $callerId
                        && ($existing['assigned_to'] ?? null) !== $callerId) {
                        Response::error('Forbidden', 403);
                    }
                }
                break;
        }
    }

    private static function formatRows(string $table, array $rows): array
    {
        foreach ($rows as &$row) {
            if ($table === 'profiles') {
                foreach (self::HIDDEN_PROFILE_COLS as $col) {
                    unset($row[$col]);
                }
            }
            if ($table === 'sevak_seva' && isset($row['assigned_users']) && is_string($row['assigned_users'])) {
                $row['assigned_users'] = json_decode($row['assigned_users'], true) ?: [];
            }
            if ($table === 'attendance' && isset($row['breaks']) && is_string($row['breaks'])) {
                $row['breaks'] = json_decode($row['breaks'], true) ?: [];
            }
            foreach ($row as $k => $v) {
                if (is_string($v) && preg_match('/^\d{4}-\d{2}-\d{2} /', $v)) {
                    $row[$k] = str_replace(' ', 'T', $v) . 'Z';
                }
            }
        }
        return $rows;
    }
}

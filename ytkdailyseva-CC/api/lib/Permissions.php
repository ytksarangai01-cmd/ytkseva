<?php

declare(strict_types=1);

/**
 * Port of Supabase RLS helpers — enforced in PHP for offline MariaDB.
 */
final class Permissions
{
    public static function rolesFor(string $userId): array
    {
        $stmt = Database::pdo()->prepare('SELECT role FROM user_roles WHERE user_id = ?');
        $stmt->execute([$userId]);
        return array_column($stmt->fetchAll(), 'role');
    }

    public static function isAdmin(string $userId): bool
    {
        return in_array('admin', self::rolesFor($userId), true);
    }

    public static function isSubUser(string $userId): bool
    {
        $stmt = Database::pdo()->prepare(
            'SELECT 1 FROM profiles WHERE id = ? AND parent_user_id IS NOT NULL LIMIT 1'
        );
        $stmt->execute([$userId]);
        return (bool) $stmt->fetchColumn();
    }

    public static function getParentUser(string $userId): ?string
    {
        $stmt = Database::pdo()->prepare('SELECT parent_user_id FROM profiles WHERE id = ?');
        $stmt->execute([$userId]);
        $v = $stmt->fetchColumn();
        return $v ? (string) $v : null;
    }

    /** Profile ids this user may see (subordinates, not self). */
    public static function subordinateIds(string $userId): array
    {
        if (self::isAdmin($userId)) {
            $stmt = Database::pdo()->query('SELECT id FROM profiles');
            return array_column($stmt->fetchAll(), 'id');
        }
        $stmt = Database::pdo()->prepare('SELECT id FROM profiles WHERE parent_user_id = ?');
        $stmt->execute([$userId]);
        return array_column($stmt->fetchAll(), 'id');
    }

    public static function canManageProfile(string $callerId, string $targetId): bool
    {
        if ($callerId === $targetId) {
            return true;
        }
        if (self::isAdmin($callerId)) {
            return true;
        }
        $stmt = Database::pdo()->prepare('SELECT parent_user_id FROM profiles WHERE id = ?');
        $stmt->execute([$targetId]);
        return $stmt->fetchColumn() === $callerId;
    }

    /** All authenticated users may read profiles (matches latest Supabase policy). */
    public static function profileSelectSql(string $callerId): array
    {
        return ['1=1', []];
    }

    public static function entrySelectSql(string $callerId): array
    {
        if (self::isAdmin($callerId)) {
            return ['1=1', []];
        }
        return [
            '(created_by = ? OR assigned_to = ? OR assigned_to IN (SELECT id FROM profiles WHERE parent_user_id = ?) OR created_by IN (SELECT id FROM profiles WHERE parent_user_id = ?))',
            [$callerId, $callerId, $callerId, $callerId],
        ];
    }

    public static function attendanceSelectSql(string $callerId): array
    {
        if (self::isAdmin($callerId)) {
            return ['1=1', []];
        }
        return [
            '(user_id = ? OR user_id IN (SELECT id FROM profiles WHERE parent_user_id = ?))',
            [$callerId, $callerId],
        ];
    }

    public static function projectSelectSql(string $callerId): array
    {
        if (self::isAdmin($callerId)) {
            return ['1=1', []];
        }
        if (self::isSubUser($callerId)) {
            return [
                '(owner_id = ? OR (created_by = ? AND owner_id = ?) OR EXISTS (
                    SELECT 1 FROM project_assignments pa
                    WHERE pa.project_id = projects.id AND pa.assigned_to = ?
                ))',
                [$callerId, $callerId, $callerId, $callerId],
            ];
        }
        return [
            '(owner_id = ? OR created_by = ? OR EXISTS (
                SELECT 1 FROM project_assignments pa
                WHERE pa.project_id = projects.id AND pa.assigned_to = ?
            ) OR created_by IN (SELECT id FROM profiles WHERE parent_user_id = ?)
              OR owner_id IN (SELECT id FROM profiles WHERE parent_user_id = ?))',
            [$callerId, $callerId, $callerId, $callerId, $callerId],
        ];
    }

    public static function sevaTypeSelectSql(string $callerId): array
    {
        if (self::isAdmin($callerId)) {
            return ['1=1', []];
        }
        if (self::isSubUser($callerId)) {
            return [
                '(owner_id = ? OR (created_by = ? AND owner_id = ?) OR EXISTS (
                    SELECT 1 FROM seva_type_assignments sa
                    WHERE sa.seva_type_id = seva_types.id AND sa.assigned_to = ?
                ))',
                [$callerId, $callerId, $callerId, $callerId],
            ];
        }
        return [
            '(owner_id = ? OR created_by = ? OR EXISTS (
                SELECT 1 FROM seva_type_assignments sa
                WHERE sa.seva_type_id = seva_types.id AND sa.assigned_to = ?
            ) OR created_by IN (SELECT id FROM profiles WHERE parent_user_id = ?)
              OR owner_id IN (SELECT id FROM profiles WHERE parent_user_id = ?))',
            [$callerId, $callerId, $callerId, $callerId, $callerId],
        ];
    }

    public static function sevakSevaSelectSql(string $callerId): array
    {
        if (self::isAdmin($callerId)) {
            return ['1=1', []];
        }
        if (self::isSubUser($callerId)) {
            return [
                '(JSON_CONTAINS(assigned_users, JSON_QUOTE(?), "$")
                  OR (created_by = ? AND status IN (\'pending\', \'rejected\'))
                  OR (created_by = ? AND status = \'approved\' AND (
                    JSON_LENGTH(assigned_users) = 0 OR JSON_CONTAINS(assigned_users, JSON_QUOTE(?), "$")
                  )))',
                [$callerId, $callerId, $callerId, $callerId],
            ];
        }
        return [
            '(created_by = ? OR JSON_CONTAINS(assigned_users, JSON_QUOTE(?), "$")
              OR created_by IN (SELECT id FROM profiles WHERE parent_user_id = ?))',
            [$callerId, $callerId, $callerId],
        ];
    }

    /** Admin, owner, creator, or parent of sub-user creator/owner may change/delete master rows. */
    public static function canModifyMasterRow(string $callerId, array $row): bool
    {
        if (self::isAdmin($callerId)) {
            return true;
        }
        if (($row['created_by'] ?? '') === $callerId) {
            return true;
        }
        if (($row['owner_id'] ?? '') === $callerId) {
            return true;
        }
        foreach (['created_by', 'owner_id'] as $col) {
            $profileId = $row[$col] ?? '';
            if ($profileId === '') {
                continue;
            }
            $stmt = Database::pdo()->prepare('SELECT parent_user_id FROM profiles WHERE id = ? LIMIT 1');
            $stmt->execute([$profileId]);
            if ($stmt->fetchColumn() === $callerId) {
                return true;
            }
        }
        return false;
    }

    public static function projectAssignmentSelectSql(string $callerId): array
    {
        if (self::isAdmin($callerId)) {
            return ['1=1', []];
        }
        return [
            '(assigned_to = ? OR assigned_by = ?)',
            [$callerId, $callerId],
        ];
    }

    public static function sevaTypeAssignmentSelectSql(string $callerId): array
    {
        if (self::isAdmin($callerId)) {
            return ['1=1', []];
        }
        return [
            '(assigned_to = ? OR assigned_by = ?)',
            [$callerId, $callerId],
        ];
    }

    public static function canInsertEntry(string $callerId, string $assignedTo): bool
    {
        if (self::isAdmin($callerId)) {
            return true;
        }
        if ($assignedTo === $callerId) {
            return true;
        }
        $stmt = Database::pdo()->prepare(
            'SELECT 1 FROM profiles WHERE id = ? AND parent_user_id = ? LIMIT 1'
        );
        $stmt->execute([$assignedTo, $callerId]);
        return (bool) $stmt->fetchColumn();
    }

    public static function canModifyEntry(string $callerId, array $row): bool
    {
        if (self::isAdmin($callerId)) {
            return true;
        }
        $createdBy = $row['created_by'] ?? '';
        $assignedTo = $row['assigned_to'] ?? '';
        if ($createdBy === $callerId || $assignedTo === $callerId) {
            return true;
        }
        $subs = self::subordinateIds($callerId);
        return in_array($createdBy, $subs, true) || in_array($assignedTo, $subs, true);
    }

    public static function applyApprovalDefaults(string $callerId, array $row, bool $isInsert): array
    {
        if ($isInsert && empty($row['created_by'])) {
            $row['created_by'] = $callerId;
        }
        if ($isInsert && self::isSubUser($callerId)) {
            $row['status'] = 'pending';
            $row['approved_by'] = null;
            $row['approved_at'] = null;
        } elseif ($isInsert) {
            $row['status'] = $row['status'] ?? 'approved';
            if (($row['status'] ?? '') === 'approved') {
                $row['approved_by'] = $callerId;
                $row['approved_at'] = date('Y-m-d H:i:s');
            }
        }
        return $row;
    }
}

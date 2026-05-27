-- YTK Daily Seva — MariaDB schema (offline LAN)
-- Import in phpMyAdmin or: mysql -u root ytkdailyseva < mariadb_schema.sql

CREATE DATABASE IF NOT EXISTS ytkdailyseva
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE ytkdailyseva;

SET NAMES utf8mb4;

-- ---------------------------------------------------------------------------
-- Sessions (replaces Supabase Auth JWT)
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS sessions (
  id CHAR(36) NOT NULL PRIMARY KEY,
  user_id CHAR(36) NOT NULL,
  token CHAR(64) NOT NULL,
  expires_at DATETIME NOT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uq_sessions_token (token),
  KEY idx_sessions_user (user_id),
  KEY idx_sessions_expires (expires_at)
) ENGINE=InnoDB;

-- ---------------------------------------------------------------------------
-- Profiles (replaces auth.users + public.profiles)
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS profiles (
  id CHAR(36) NOT NULL PRIMARY KEY,
  email VARCHAR(255) NOT NULL,
  password_hash VARCHAR(255) NOT NULL,
  username VARCHAR(255) NULL,
  display_name VARCHAR(255) NULL,
  parent_user_id CHAR(36) NULL,
  login_enabled TINYINT(1) NOT NULL DEFAULT 1,
  plaintext_password TEXT NULL,
  employee_id VARCHAR(255) NULL,
  department VARCHAR(255) NULL,
  pc_number VARCHAR(255) NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY uq_profiles_email (email),
  UNIQUE KEY uq_profiles_username (username),
  KEY idx_profiles_parent (parent_user_id),
  CONSTRAINT fk_profiles_parent FOREIGN KEY (parent_user_id) REFERENCES profiles(id) ON DELETE SET NULL
) ENGINE=InnoDB;

ALTER TABLE sessions
  ADD CONSTRAINT fk_sessions_user FOREIGN KEY (user_id) REFERENCES profiles(id) ON DELETE CASCADE;

-- ---------------------------------------------------------------------------
-- Roles
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS user_roles (
  id CHAR(36) NOT NULL PRIMARY KEY,
  user_id CHAR(36) NOT NULL,
  role ENUM('admin', 'user', 'sub_user') NOT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uq_user_roles (user_id, role),
  CONSTRAINT fk_user_roles_user FOREIGN KEY (user_id) REFERENCES profiles(id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- ---------------------------------------------------------------------------
-- Master data
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS seva_types (
  id CHAR(36) NOT NULL PRIMARY KEY,
  name TEXT NOT NULL,
  is_global TINYINT(1) NOT NULL DEFAULT 0,
  owner_id CHAR(36) NULL,
  status ENUM('pending', 'approved', 'rejected') NOT NULL DEFAULT 'approved',
  approved_by CHAR(36) NULL,
  approved_at DATETIME NULL,
  rejected_reason TEXT NULL,
  created_by CHAR(36) NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  KEY idx_seva_types_owner (owner_id),
  CONSTRAINT fk_seva_types_owner FOREIGN KEY (owner_id) REFERENCES profiles(id) ON DELETE CASCADE,
  CONSTRAINT fk_seva_types_created_by FOREIGN KEY (created_by) REFERENCES profiles(id) ON DELETE SET NULL,
  CONSTRAINT fk_seva_types_approved_by FOREIGN KEY (approved_by) REFERENCES profiles(id) ON DELETE SET NULL
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS projects (
  id CHAR(36) NOT NULL PRIMARY KEY,
  name TEXT NOT NULL,
  is_global TINYINT(1) NOT NULL DEFAULT 0,
  owner_id CHAR(36) NULL,
  status ENUM('pending', 'approved', 'rejected') NOT NULL DEFAULT 'approved',
  approved_by CHAR(36) NULL,
  approved_at DATETIME NULL,
  rejected_reason TEXT NULL,
  created_by CHAR(36) NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  KEY idx_projects_owner (owner_id),
  CONSTRAINT fk_projects_owner FOREIGN KEY (owner_id) REFERENCES profiles(id) ON DELETE CASCADE,
  CONSTRAINT fk_projects_created_by FOREIGN KEY (created_by) REFERENCES profiles(id) ON DELETE SET NULL,
  CONSTRAINT fk_projects_approved_by FOREIGN KEY (approved_by) REFERENCES profiles(id) ON DELETE SET NULL
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS project_assignments (
  id CHAR(36) NOT NULL PRIMARY KEY,
  project_id CHAR(36) NOT NULL,
  assigned_to CHAR(36) NOT NULL,
  assigned_by CHAR(36) NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uq_project_assign (project_id, assigned_to),
  CONSTRAINT fk_pa_project FOREIGN KEY (project_id) REFERENCES projects(id) ON DELETE CASCADE,
  CONSTRAINT fk_pa_assigned_to FOREIGN KEY (assigned_to) REFERENCES profiles(id) ON DELETE CASCADE,
  CONSTRAINT fk_pa_assigned_by FOREIGN KEY (assigned_by) REFERENCES profiles(id) ON DELETE SET NULL
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS seva_type_assignments (
  id CHAR(36) NOT NULL PRIMARY KEY,
  seva_type_id CHAR(36) NOT NULL,
  assigned_to CHAR(36) NOT NULL,
  assigned_by CHAR(36) NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uq_seva_assign (seva_type_id, assigned_to),
  CONSTRAINT fk_sta_seva FOREIGN KEY (seva_type_id) REFERENCES seva_types(id) ON DELETE CASCADE,
  CONSTRAINT fk_sta_assigned_to FOREIGN KEY (assigned_to) REFERENCES profiles(id) ON DELETE CASCADE,
  CONSTRAINT fk_sta_assigned_by FOREIGN KEY (assigned_by) REFERENCES profiles(id) ON DELETE SET NULL
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS sevak_seva (
  id CHAR(36) NOT NULL PRIMARY KEY,
  name TEXT NOT NULL,
  description TEXT NULL,
  assigned_users JSON NOT NULL DEFAULT ('[]'),
  status ENUM('pending', 'approved', 'rejected') NOT NULL DEFAULT 'approved',
  is_active TINYINT(1) NOT NULL DEFAULT 1,
  created_by CHAR(36) NULL,
  approved_by CHAR(36) NULL,
  approved_at DATETIME NULL,
  rejected_reason TEXT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_sevak_seva_created_by FOREIGN KEY (created_by) REFERENCES profiles(id) ON DELETE CASCADE,
  CONSTRAINT fk_sevak_seva_approved_by FOREIGN KEY (approved_by) REFERENCES profiles(id) ON DELETE SET NULL
) ENGINE=InnoDB;

-- ---------------------------------------------------------------------------
-- Entries
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS entries (
  id CHAR(36) NOT NULL PRIMARY KEY,
  entry_date DATE NOT NULL,
  project_id CHAR(36) NULL,
  seva_type_id CHAR(36) NULL,
  sevak_seva_id CHAR(36) NULL,
  task TEXT NULL,
  start_time TIME NULL,
  end_time TIME NULL,
  total_hours DECIMAL(6,2) NULL,
  created_by CHAR(36) NOT NULL,
  assigned_to CHAR(36) NOT NULL,
  creator_role ENUM('admin', 'user', 'sub_user') NOT NULL,
  is_pinned TINYINT(1) NOT NULL DEFAULT 0,
  start_date DATE NULL,
  end_date DATE NULL,
  location TEXT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  KEY idx_entries_assigned_to (assigned_to),
  KEY idx_entries_created_by (created_by),
  KEY idx_entries_date (entry_date),
  CONSTRAINT fk_entries_project FOREIGN KEY (project_id) REFERENCES projects(id) ON DELETE SET NULL,
  CONSTRAINT fk_entries_seva FOREIGN KEY (seva_type_id) REFERENCES seva_types(id) ON DELETE SET NULL,
  CONSTRAINT fk_entries_sevak_seva FOREIGN KEY (sevak_seva_id) REFERENCES sevak_seva(id) ON DELETE SET NULL,
  CONSTRAINT fk_entries_created_by FOREIGN KEY (created_by) REFERENCES profiles(id) ON DELETE CASCADE,
  CONSTRAINT fk_entries_assigned_to FOREIGN KEY (assigned_to) REFERENCES profiles(id) ON DELETE CASCADE
) ENGINE=InnoDB;

DROP TRIGGER IF EXISTS trg_entries_compute_hours;
DROP TRIGGER IF EXISTS trg_entries_compute_hours_upd;
DELIMITER //
CREATE TRIGGER trg_entries_compute_hours
BEFORE INSERT ON entries
FOR EACH ROW
BEGIN
  IF NEW.total_hours IS NULL AND NEW.start_time IS NOT NULL AND NEW.end_time IS NOT NULL THEN
    SET NEW.total_hours = TIMESTAMPDIFF(SECOND, NEW.start_time, NEW.end_time) / 3600.0;
    IF NEW.total_hours < 0 THEN
      SET NEW.total_hours = NEW.total_hours + 24;
    END IF;
  END IF;
END//
CREATE TRIGGER trg_entries_compute_hours_upd
BEFORE UPDATE ON entries
FOR EACH ROW
BEGIN
  IF NEW.total_hours IS NULL AND NEW.start_time IS NOT NULL AND NEW.end_time IS NOT NULL THEN
    SET NEW.total_hours = TIMESTAMPDIFF(SECOND, NEW.start_time, NEW.end_time) / 3600.0;
    IF NEW.total_hours < 0 THEN
      SET NEW.total_hours = NEW.total_hours + 24;
    END IF;
  END IF;
END//
DELIMITER ;

-- ---------------------------------------------------------------------------
-- Attendance
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS attendance (
  id CHAR(36) NOT NULL PRIMARY KEY,
  user_id CHAR(36) NOT NULL,
  date DATE NOT NULL,
  status VARCHAR(64) NOT NULL,
  punch_in DATETIME NULL,
  punch_out DATETIME NULL,
  breaks JSON NOT NULL DEFAULT ('[]'),
  total_break_minutes INT NOT NULL DEFAULT 0,
  worked_hours DECIMAL(10,2) NULL,
  last_activity_at DATETIME NULL DEFAULT CURRENT_TIMESTAMP,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY uq_attendance_user_date (user_id, date),
  CONSTRAINT fk_attendance_user FOREIGN KEY (user_id) REFERENCES profiles(id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- ---------------------------------------------------------------------------
-- LAN sync revision (multi-PC live updates)
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS sync_revision (
  id TINYINT NOT NULL PRIMARY KEY DEFAULT 1,
  revision BIGINT UNSIGNED NOT NULL DEFAULT 0,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB;

INSERT IGNORE INTO sync_revision (id, revision) VALUES (1, 0);

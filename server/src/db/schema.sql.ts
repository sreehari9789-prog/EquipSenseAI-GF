export const SCHEMA_STATEMENTS: string[] = [
  `CREATE TABLE IF NOT EXISTS users (
    id VARCHAR(48) PRIMARY KEY,
    name VARCHAR(160) NOT NULL,
    email VARCHAR(190) NOT NULL UNIQUE,
    password_hash VARCHAR(255) NOT NULL,
    role ENUM('technician', 'supervisor', 'admin') NOT NULL DEFAULT 'technician',
    department VARCHAR(120) NOT NULL DEFAULT 'Plant Operations',
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,

  `CREATE TABLE IF NOT EXISTS equipment (
    id VARCHAR(32) PRIMARY KEY,
    name VARCHAR(160) NOT NULL,
    type VARCHAR(48) NOT NULL,
    model VARCHAR(120) NOT NULL,
    serial_number VARCHAR(80) NOT NULL,
    location VARCHAR(160) NOT NULL,
    status ENUM('healthy', 'warning', 'critical') NOT NULL DEFAULT 'healthy',
    health_score TINYINT UNSIGNED NOT NULL,
    vibration_mm_s DECIMAL(7,2) NOT NULL,
    temperature_c DECIMAL(7,2) NOT NULL,
    pressure_bar DECIMAL(7,2) NOT NULL DEFAULT 0,
    rpm DECIMAL(9,2) NOT NULL DEFAULT 0,
    current_a DECIMAL(7,2) NOT NULL DEFAULT 0,
    runtime_hours INT UNSIGNED NOT NULL DEFAULT 0,
    hourly_downtime_cost DECIMAL(10,2) NOT NULL DEFAULT 850,
    last_maintenance DATE NOT NULL,
    next_maintenance DATE NOT NULL,
    installed_at DATE NOT NULL,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_equipment_type (type),
    INDEX idx_equipment_status (status)
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,

  `CREATE TABLE IF NOT EXISTS telemetry_readings (
    id VARCHAR(48) PRIMARY KEY,
    equipment_id VARCHAR(32) NOT NULL,
    vibration_mm_s DECIMAL(7,2) NOT NULL,
    temperature_c DECIMAL(7,2) NOT NULL,
    pressure_bar DECIMAL(7,2) NOT NULL,
    rpm DECIMAL(9,2) NOT NULL,
    current_a DECIMAL(7,2) NOT NULL,
    health_score TINYINT UNSIGNED NOT NULL,
    is_anomaly TINYINT(1) NOT NULL DEFAULT 0,
    anomaly_score DECIMAL(7,3) NOT NULL DEFAULT 0,
    recorded_at DATETIME NOT NULL,
    INDEX idx_tel_equipment_time (equipment_id, recorded_at),
    INDEX idx_tel_created (recorded_at)
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,

  `CREATE TABLE IF NOT EXISTS alerts (
    id VARCHAR(48) PRIMARY KEY,
    equipment_id VARCHAR(32) NOT NULL,
    severity ENUM('info', 'warning', 'critical') NOT NULL,
    title VARCHAR(200) NOT NULL,
    message TEXT NOT NULL,
    metric_name VARCHAR(64) NOT NULL,
    metric_value DECIMAL(9,2) NOT NULL,
    threshold_value DECIMAL(9,2) NOT NULL,
    z_score DECIMAL(7,3) NOT NULL DEFAULT 0,
    ewma_value DECIMAL(9,2) NOT NULL DEFAULT 0,
    recommended_doc_id VARCHAR(64) NULL,
    recommended_section VARCHAR(190) NULL,
    status ENUM('active', 'acknowledged', 'snoozed', 'resolved') NOT NULL DEFAULT 'active',
    snoozed_until DATETIME NULL,
    acknowledged_by VARCHAR(160) NULL,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_alerts_equipment (equipment_id),
    INDEX idx_alerts_created (created_at)
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,

  `CREATE TABLE IF NOT EXISTS work_orders (
    id VARCHAR(48) PRIMARY KEY,
    equipment_id VARCHAR(32) NOT NULL,
    title VARCHAR(220) NOT NULL,
    details TEXT NOT NULL,
    priority ENUM('low', 'medium', 'high', 'critical') NOT NULL,
    status ENUM('scheduled', 'in_progress', 'completed') NOT NULL DEFAULT 'scheduled',
    due_date DATE NOT NULL,
    estimated_hours DECIMAL(5,2) NOT NULL DEFAULT 2.0,
    assigned_to VARCHAR(120) NULL,
    safety_signed_off TINYINT(1) NOT NULL DEFAULT 0,
    safety_checklist_id VARCHAR(48) NULL,
    fault_category VARCHAR(80) NULL,
    created_by VARCHAR(120) NULL,
    completed_at DATETIME NULL,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_wo_equipment (equipment_id),
    INDEX idx_wo_created (created_at)
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,

  `CREATE TABLE IF NOT EXISTS work_order_steps (
    id VARCHAR(48) PRIMARY KEY,
    work_order_id VARCHAR(48) NOT NULL,
    step_order INT NOT NULL,
    instruction TEXT NOT NULL,
    required_tools_json JSON NOT NULL,
    required_parts_json JSON NOT NULL,
    safety_note TEXT NULL,
    completed TINYINT(1) NOT NULL DEFAULT 0,
    completed_by VARCHAR(120) NULL,
    completed_at DATETIME NULL,
    INDEX idx_wos_wo (work_order_id)
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,

  `CREATE TABLE IF NOT EXISTS parts (
    id VARCHAR(48) PRIMARY KEY,
    part_number VARCHAR(64) NOT NULL,
    name VARCHAR(180) NOT NULL,
    compatible_type VARCHAR(48) NOT NULL,
    category VARCHAR(80) NOT NULL,
    stock INT NOT NULL DEFAULT 0,
    min_stock INT NOT NULL DEFAULT 2,
    unit_cost DECIMAL(10,2) NOT NULL,
    lead_time_days INT NOT NULL DEFAULT 2,
    supplier VARCHAR(140) NOT NULL,
    location_bin VARCHAR(64) NOT NULL,
    INDEX idx_parts_type (compatible_type)
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,

  `CREATE TABLE IF NOT EXISTS equipment_parts (
    equipment_id VARCHAR(32) NOT NULL,
    part_id VARCHAR(48) NOT NULL,
    quantity_per_service INT NOT NULL DEFAULT 1,
    notes VARCHAR(255) NOT NULL DEFAULT '',
    PRIMARY KEY (equipment_id, part_id),
    INDEX idx_ep_equipment (equipment_id)
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,

  `CREATE TABLE IF NOT EXISTS kb_documents (
    id VARCHAR(64) PRIMARY KEY,
    title VARCHAR(220) NOT NULL,
    doc_type VARCHAR(48) NOT NULL,
    equipment_type VARCHAR(48) NOT NULL,
    model VARCHAR(120) NOT NULL,
    version VARCHAR(32) NOT NULL,
    tags_json JSON NOT NULL,
    content_hash VARCHAR(64) NOT NULL,
    raw_content MEDIUMTEXT NOT NULL,
    source_path VARCHAR(255) NOT NULL,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_kb_doc_type (doc_type),
    INDEX idx_kb_eq_type (equipment_type)
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,

  `CREATE TABLE IF NOT EXISTS kb_chunks (
    id VARCHAR(80) PRIMARY KEY,
    doc_id VARCHAR(64) NOT NULL,
    chunk_index INT NOT NULL,
    section VARCHAR(220) NOT NULL,
    anchor VARCHAR(160) NOT NULL,
    equipment_type VARCHAR(48) NOT NULL,
    doc_type VARCHAR(48) NOT NULL,
    token_count INT NOT NULL,
    content TEXT NOT NULL,
    embedding_json JSON NULL,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_kbc_doc (doc_id),
    INDEX idx_kbc_doc_type (doc_type),
    INDEX idx_kbc_eq_type (equipment_type),
    FULLTEXT INDEX ft_kb_content (content)
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,

  `CREATE TABLE IF NOT EXISTS chat_sessions (
    id VARCHAR(64) PRIMARY KEY,
    user_id VARCHAR(48) NOT NULL,
    equipment_id VARCHAR(32) NULL,
    language VARCHAR(16) NOT NULL DEFAULT 'en',
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_cs_user (user_id),
    INDEX idx_cs_created (created_at)
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,

  `CREATE TABLE IF NOT EXISTS chat_messages (
    id VARCHAR(64) PRIMARY KEY,
    session_id VARCHAR(64) NOT NULL,
    role ENUM('user', 'assistant') NOT NULL,
    content MEDIUMTEXT NOT NULL,
    structured_json JSON NULL,
    citations_json JSON NULL,
    confidence DECIMAL(5,3) NOT NULL DEFAULT 0,
    mode VARCHAR(32) NOT NULL DEFAULT 'local-knowledge',
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_cm_session_time (session_id, created_at),
    INDEX idx_cm_created (created_at)
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,

  `CREATE TABLE IF NOT EXISTS feedback (
    id VARCHAR(48) PRIMARY KEY,
    message_id VARCHAR(64) NULL,
    session_id VARCHAR(64) NULL,
    user_id VARCHAR(48) NULL,
    question TEXT NOT NULL,
    equipment_id VARCHAR(32) NULL,
    rating ENUM('up', 'down') NOT NULL,
    confidence DECIMAL(5,3) NOT NULL DEFAULT 0,
    comment TEXT NULL,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_fb_created (created_at),
    INDEX idx_fb_equipment (equipment_id)
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,

  `CREATE TABLE IF NOT EXISTS reports (
    id VARCHAR(48) PRIMARY KEY,
    equipment_id VARCHAR(32) NULL,
    report_type VARCHAR(80) NOT NULL,
    title VARCHAR(220) NOT NULL,
    content MEDIUMTEXT NOT NULL,
    created_by VARCHAR(120) NULL,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_rep_equipment (equipment_id),
    INDEX idx_rep_created (created_at)
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,

  `CREATE TABLE IF NOT EXISTS safety_checklists (
    id VARCHAR(48) PRIMARY KEY,
    equipment_id VARCHAR(32) NOT NULL,
    work_order_id VARCHAR(48) NULL,
    checklist_type ENUM('loto', 'pre_task', 'confined_space', 'hot_work') NOT NULL DEFAULT 'loto',
    loto_steps_json JSON NOT NULL,
    ppe_items_json JSON NOT NULL,
    hazards_json JSON NOT NULL,
    zero_energy_verified TINYINT(1) NOT NULL DEFAULT 0,
    signed_by VARCHAR(120) NOT NULL,
    signed_role VARCHAR(48) NOT NULL,
    signed_at DATETIME NOT NULL,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_sc_equipment (equipment_id),
    INDEX idx_sc_created (created_at)
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,

  `CREATE TABLE IF NOT EXISTS audit_log (
    id VARCHAR(48) PRIMARY KEY,
    user_id VARCHAR(48) NULL,
    user_role VARCHAR(32) NULL,
    action VARCHAR(80) NOT NULL,
    entity_type VARCHAR(48) NOT NULL,
    entity_id VARCHAR(64) NOT NULL,
    details_json JSON NULL,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_audit_created (created_at)
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,
];

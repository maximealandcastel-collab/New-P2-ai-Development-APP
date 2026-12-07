import pool from "../../lib/db.js";

export async function runV1Migration() {
  try {
    await pool.query(`
      CREATE TABLE IF NOT EXISTS v1_gyms (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        name VARCHAR(255) NOT NULL,
        owner_name VARCHAR(255),
        owner_email VARCHAR(255) UNIQUE NOT NULL,
        owner_phone VARCHAR(50),
        brand_color VARCHAR(7) DEFAULT '#FF6600',
        brand_color_light VARCHAR(7) DEFAULT '#fff5ef',
        logo_url TEXT,
        description TEXT,
        member_access_code VARCHAR(50) UNIQUE NOT NULL,
        licensing_tier VARCHAR(20) DEFAULT 'boutique',
        status VARCHAR(20) DEFAULT 'pending',
        stripe_customer_id VARCHAR(255),
        created_at TIMESTAMP DEFAULT NOW(),
        approved_at TIMESTAMP
      )
    `);

    await pool.query(`
      CREATE TABLE IF NOT EXISTS v1_groups (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        name VARCHAR(255) NOT NULL,
        founder_name VARCHAR(255) NOT NULL,
        founder_email VARCHAR(255) UNIQUE NOT NULL,
        founder_phone VARCHAR(50),
        description TEXT,
        membership_price DECIMAL(10,2) DEFAULT 0.00,
        member_cap INTEGER,
        access_code VARCHAR(50) UNIQUE NOT NULL,
        status VARCHAR(20) DEFAULT 'pending',
        stripe_customer_id VARCHAR(255),
        created_at TIMESTAMP DEFAULT NOW(),
        approved_at TIMESTAMP
      )
    `);

    await pool.query(`
      CREATE TABLE IF NOT EXISTS v1_users (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        username VARCHAR(100) UNIQUE NOT NULL,
        password_hash VARCHAR(255) NOT NULL,
        first_name VARCHAR(100),
        last_name VARCHAR(100),
        email VARCHAR(255) UNIQUE NOT NULL,
        account_type VARCHAR(20) NOT NULL,
        gym_id UUID REFERENCES v1_gyms(id) ON DELETE SET NULL,
        group_id UUID REFERENCES v1_groups(id) ON DELETE SET NULL,
        device_token TEXT,
        watch_platform VARCHAR(20),
        current_streak INTEGER DEFAULT 0,
        join_date TIMESTAMP DEFAULT NOW(),
        last_active TIMESTAMP
      )
    `);

    await pool.query(`
      CREATE TABLE IF NOT EXISTS v1_workout_plans (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        user_id UUID REFERENCES v1_users(id) ON DELETE CASCADE,
        split_type VARCHAR(50),
        days JSONB,
        created_at TIMESTAMP DEFAULT NOW(),
        updated_at TIMESTAMP DEFAULT NOW()
      )
    `);

    await pool.query(`
      CREATE TABLE IF NOT EXISTS v1_goals (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        user_id UUID REFERENCES v1_users(id) ON DELETE CASCADE,
        label VARCHAR(255),
        current_value DECIMAL(10,2) DEFAULT 0,
        target_value DECIMAL(10,2) NOT NULL,
        unit VARCHAR(50),
        created_at TIMESTAMP DEFAULT NOW()
      )
    `);

    await pool.query(`
      CREATE TABLE IF NOT EXISTS v1_achievements (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        user_id UUID REFERENCES v1_users(id) ON DELETE CASCADE,
        name VARCHAR(255),
        description TEXT,
        icon_type VARCHAR(50),
        earned BOOLEAN DEFAULT FALSE,
        earned_at TIMESTAMP
      )
    `);

    await pool.query(`
      CREATE TABLE IF NOT EXISTS v1_trainers (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        gym_id UUID REFERENCES v1_gyms(id) ON DELETE CASCADE,
        name VARCHAR(255) NOT NULL,
        trainer_type VARCHAR(10) DEFAULT 'live',
        schedule JSONB,
        schedule_status VARCHAR(20) DEFAULT 'available',
        bio TEXT,
        avatar_url TEXT
      )
    `);

    await pool.query(`
      CREATE TABLE IF NOT EXISTS v1_messages (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        thread_key VARCHAR(255) NOT NULL,
        sender_id UUID REFERENCES v1_users(id) ON DELETE SET NULL,
        sender_type VARCHAR(20),
        content TEXT NOT NULL,
        sent_at TIMESTAMP DEFAULT NOW()
      )
    `);

    await pool.query(`
      CREATE INDEX IF NOT EXISTS idx_v1_messages_thread ON v1_messages(thread_key)
    `);

    await pool.query(`
      CREATE TABLE IF NOT EXISTS v1_devices (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        user_id UUID REFERENCES v1_users(id) ON DELETE CASCADE,
        device_token TEXT NOT NULL,
        platform VARCHAR(10) DEFAULT 'ios',
        registered_at TIMESTAMP DEFAULT NOW(),
        UNIQUE(user_id, device_token)
      )
    `);

    await pool.query(`
      CREATE TABLE IF NOT EXISTS v1_content (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        group_id UUID REFERENCES v1_groups(id) ON DELETE CASCADE,
        title VARCHAR(255),
        thumbnail_url TEXT,
        content_url TEXT,
        views INTEGER DEFAULT 0,
        published_at TIMESTAMP DEFAULT NOW()
      )
    `);

    await pool.query(`
      CREATE TABLE IF NOT EXISTS v1_merch (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        group_id UUID REFERENCES v1_groups(id) ON DELETE CASCADE,
        name VARCHAR(255),
        price DECIMAL(10,2),
        units_sold INTEGER DEFAULT 0,
        revenue DECIMAL(10,2) DEFAULT 0,
        image_url TEXT,
        created_at TIMESTAMP DEFAULT NOW()
      )
    `);

    await pool.query(`
      CREATE TABLE IF NOT EXISTS v1_watch_data (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        user_id UUID REFERENCES v1_users(id) ON DELETE CASCADE,
        date DATE DEFAULT CURRENT_DATE,
        steps INTEGER DEFAULT 0,
        calories INTEGER DEFAULT 0,
        heart_rate INTEGER DEFAULT 0,
        sleep_hours DECIMAL(4,2) DEFAULT 0,
        synced_at TIMESTAMP DEFAULT NOW(),
        UNIQUE(user_id, date)
      )
    `);

    await pool.query(`
      CREATE TABLE IF NOT EXISTS v1_audit_log (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        action VARCHAR(100) NOT NULL,
        entity_type VARCHAR(50),
        entity_id UUID,
        performed_by VARCHAR(100),
        metadata JSONB,
        created_at TIMESTAMP DEFAULT NOW()
      )
    `);

    console.log("[V1 API] All tables ready");
  } catch (err: any) {
    console.error("[V1 API] Migration error:", err.message);
  }
}

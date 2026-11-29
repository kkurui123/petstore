import pg from "pg";
import bcrypt from "bcryptjs";
import dotenv from "dotenv";


dotenv.config();


const { Pool } = pg;


export const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: { rejectUnauthorized: false }
});


export async function query(text, params = []) {
  const result = await pool.query(text, params);
  return result.rows;
}


export async function initDb() {
  try {
    await pool.query(`
      CREATE TABLE IF NOT EXISTS pets (
        id SERIAL PRIMARY KEY,
        name TEXT NOT NULL,
        type TEXT NOT NULL,
        breed TEXT NOT NULL,
        age TEXT NOT NULL,
        training TEXT NOT NULL,
        price_cents INTEGER NOT NULL,
        description TEXT NOT NULL,
        photo TEXT NOT NULL,
        available INTEGER DEFAULT 1,
        created_at TIMESTAMPTZ DEFAULT NOW()
      )
    `);


    await pool.query(`
      CREATE TABLE IF NOT EXISTS bookings (
        id SERIAL PRIMARY KEY,
        pet_id INTEGER NOT NULL REFERENCES pets(id),
        customer_name TEXT NOT NULL,
        email TEXT NOT NULL,
        phone TEXT NOT NULL,
        address TEXT NOT NULL,
        city TEXT NOT NULL,
        state TEXT NOT NULL,
        zip TEXT NOT NULL,
        delivery_date TEXT NOT NULL,
        payment_method TEXT NOT NULL,
        amount_cents INTEGER NOT NULL,
        payment_status TEXT DEFAULT 'pending_verification',
        binance_uid TEXT,
        customer_binance_uid TEXT,
        binance_tx_id TEXT,
        payment_proof_url TEXT,
        admin_note TEXT,
        created_at TIMESTAMPTZ DEFAULT NOW()
      )
    `);


    await pool.query(`
      CREATE TABLE IF NOT EXISTS admins (
        id SERIAL PRIMARY KEY,
        email TEXT UNIQUE NOT NULL,
        password_hash TEXT NOT NULL
      )
    `);


    await pool.query(`
      ALTER TABLE bookings
      ALTER COLUMN binance_uid DROP NOT NULL
    `);


    await pool.query(`
      ALTER TABLE bookings
      ALTER COLUMN customer_binance_uid DROP NOT NULL
    `);


    await pool.query(`
      ALTER TABLE bookings
      ALTER COLUMN binance_tx_id DROP NOT NULL
    `);


    await pool.query(`
      ALTER TABLE bookings
      ADD COLUMN IF NOT EXISTS payment_proof_url TEXT
    `);


    const adminLogin = process.env.ADMIN_EMAIL || process.env.ADMIN_USERNAME;
    const adminPassword = process.env.ADMIN_PASSWORD;


    if (adminLogin && adminPassword) {
      const hash = await bcrypt.hash(adminPassword, 10);
      await pool.query(
        `INSERT INTO admins (email, password_hash)
         VALUES ($1, $2)
         ON CONFLICT (email) DO UPDATE SET password_hash = EXCLUDED.password_hash`,
        [adminLogin, hash]
      );
    }


    console.log("Neon Postgres database ready");
  } catch (error) {
    console.error("Database setup failed:", error.message);
  }
}
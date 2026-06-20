import Database from "better-sqlite3";
import bcrypt from "bcryptjs";
import fs from "node:fs";
import path from "node:path";

const dataDir = path.join(process.cwd(), "data");
fs.mkdirSync(dataDir, { recursive: true });
const db = new Database(path.join(dataDir, "ideas.db"));

db.exec(`
  CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    email TEXT NOT NULL UNIQUE,
    password_hash TEXT NOT NULL,
    role TEXT NOT NULL DEFAULT 'EMPLOYEE' CHECK(role IN ('EMPLOYEE', 'LEADER')),
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
  )
`);

const name = process.env.ADMIN_NAME || "Leadership Demo";
const email = (process.env.ADMIN_EMAIL || "leader@sparkboard.local").toLowerCase();
const password = process.env.ADMIN_PASSWORD || "Leadership123!";
const passwordHash = await bcrypt.hash(password, 12);

db.prepare(`
  INSERT INTO users (name, email, password_hash, role)
  VALUES (?, ?, ?, 'LEADER')
  ON CONFLICT(email) DO UPDATE SET
    name = excluded.name,
    password_hash = excluded.password_hash,
    role = 'LEADER'
`).run(name, email, passwordHash);

console.log(`Leadership account ready: ${email}`);
if (!process.env.ADMIN_PASSWORD) console.log("Development password: Leadership123!");
db.close();

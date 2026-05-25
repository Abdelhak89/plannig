/**
 * Ajoute la table kep_planning_snapshots à la BDD KEP_PLANNING
 * node scripts/add_snapshots.js
 */
require("dotenv").config({ path: require("path").join(__dirname, "../.env") });
const sql  = require("mssql");

async function run() {
  const pool = await new sql.ConnectionPool({
    server:   process.env.DB_SERVER_KEP,
    database: process.env.PLAN_DB_DATABASE || "KEP_PLANNING",
    user:     process.env.DB_USER_KEP,
    password: process.env.DB_PASSWORD_KEP,
    port:     parseInt(process.env.DB_PORT_KEP || "1433"),
    options:  { encrypt: false, trustServerCertificate: true, enableArithAbort: true },
  }).connect();

  await pool.request().query(`
    IF NOT EXISTS (SELECT 1 FROM sysobjects WHERE name='kep_planning_snapshots' AND xtype='U')
    CREATE TABLE kep_planning_snapshots (
      id           INT IDENTITY(1,1) PRIMARY KEY,
      nom          NVARCHAR(100)  NOT NULL,
      type         NVARCHAR(20)   NOT NULL DEFAULT 'manual',
      snapshotJson NVARCHAR(MAX)  NOT NULL,
      createdAt    DATETIME2      DEFAULT GETDATE()
    )
  `);
  console.log("✅ Table kep_planning_snapshots créée.");
  await pool.close();
}

run().catch(e => { console.error("❌", e.message); process.exit(1); });

const sql = require("mssql");

const DB_CONFIG = {
  server:   process.env.DB_SERVER,
  database: process.env.DB_DATABASE,
  user:     process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  port:     parseInt(process.env.DB_PORT || "1433"),
  options: {
    encrypt:                process.env.DB_ENCRYPT    === "true",
    trustServerCertificate: process.env.DB_TRUST_CERT === "true",
    enableArithAbort:       true,
    connectTimeout:         30000,
    requestTimeout:         60000,
  },
  pool: {
    max:              10,
    min:              0,
    idleTimeoutMillis: 30000,
  },
};

let pool = null;

async function getPool() {
  if (pool) return pool;
  try {
    pool = await sql.connect(DB_CONFIG);
    console.log(`✅ SQL Server connecté → ${DB_CONFIG.server} / ${DB_CONFIG.database}`);
    pool.on("error", (err) => {
      console.error("❌ Erreur pool SQL :", err.message);
      pool = null;
    });
    return pool;
  } catch (err) {
    console.error("❌ Connexion SQL Server échouée :", err.message);
    throw err;
  }
}

module.exports = { getPool, sql };
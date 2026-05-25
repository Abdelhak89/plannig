const sql = require("mssql");

const CONFIG = {
  server:   process.env.DB_SERVER_KELIO || "172.16.249.13",
  database: process.env.DB_NAME_KELIO   || "KEP_KELIO_DB",
  user:     process.env.DB_USER_KELIO   || "kep_app",
  password: process.env.DB_PASSWORD_KELIO,
  port:     parseInt(process.env.DB_PORT_KELIO || "1433"),
  options: {
    encrypt:                false,
    trustServerCertificate: true,
    enableArithAbort:       true,
    connectTimeout:         15000,
    requestTimeout:         30000,
  },
  pool: { max: 3, min: 0, idleTimeoutMillis: 30000 },
};

let pool = null;

async function getKelioPool() {
  if (pool) return pool;
  pool = await new sql.ConnectionPool(CONFIG).connect();
  pool.on("error", () => { pool = null; });
  return pool;
}

module.exports = { getKelioPool };

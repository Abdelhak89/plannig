const sql = require("mssql");

const CONFIG = {
  server:   process.env.DB_SERVER_KEP,
  database: process.env.PLAN_DB_DATABASE || "KEP_PLANNING",
  user:     process.env.DB_USER_KEP,
  password: process.env.DB_PASSWORD_KEP,
  port:     parseInt(process.env.DB_PORT_KEP || "1433"),
  options: {
    encrypt:                false,
    trustServerCertificate: true,
    enableArithAbort:       true,
    connectTimeout:         30000,
    requestTimeout:         60000,
  },
  pool: { max: 5, min: 0, idleTimeoutMillis: 30000 },
};

let pool = null;

async function getPlanningPool() {
  if (pool) return pool;
  try {
    pool = await new sql.ConnectionPool(CONFIG).connect();
    console.log(`✅ KEP_PLANNING connecté → ${CONFIG.server} / ${CONFIG.database}`);
    pool.on("error", (err) => {
      console.error("❌ Erreur pool KEP_PLANNING :", err.message);
      pool = null;
    });
    return pool;
  } catch (err) {
    console.error("❌ Connexion KEP_PLANNING échouée :", err.message);
    throw err;
  }
}

module.exports = { getPlanningPool, sql };

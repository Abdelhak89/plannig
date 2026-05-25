/**
 * Crée le login, la base KEP_PLANNING et les droits sur KEPBI\SQLEXPRESS
 * Nécessite un compte administrateur SQL (sa ou Windows auth)
 *
 * Usage :
 *   node scripts/setup_db.js --user sa --password <mot_de_passe_sa>
 *   node scripts/setup_db.js --windows   (Windows auth)
 */

require("dotenv").config({ path: require("path").join(__dirname, "../.env") });

const sql  = require("mssql");
const args = process.argv.slice(2);

// ── Lecture des arguments CLI ──────────────────────────────────────────────
function getArg(name) {
  const idx = args.indexOf(`--${name}`);
  return idx !== -1 ? args[idx + 1] : null;
}
const useWindows = args.includes("--windows");
const adminUser  = getArg("user")     || null;
const adminPass  = getArg("password") || null;

if (!useWindows && (!adminUser || !adminPass)) {
  console.error("Usage :");
  console.error("  node scripts/setup_db.js --user sa --password <motdepasse>");
  console.error("  node scripts/setup_db.js --windows");
  process.exit(1);
}

const SERVER   = process.env.DB_SERVER_KEP;
const PORT     = parseInt(process.env.DB_PORT_KEP || "1433");
const APP_USER = process.env.DB_USER_KEP     || "kep_app";
const APP_PASS = process.env.DB_PASSWORD_KEP || "KepComex2026";
const PLAN_DB  = process.env.PLAN_DB_DATABASE || "KEP_PLANNING";

const ADMIN_CFG = {
  server: SERVER,
  port:   PORT,
  database: "master",
  options: { encrypt: false, trustServerCertificate: true, enableArithAbort: true },
  ...(useWindows
    ? { options: { encrypt: false, trustServerCertificate: true, trustedConnection: true } }
    : { user: adminUser, password: adminPass }),
};

async function setup() {
  console.log(`\n🔧  Setup KEP_PLANNING sur ${SERVER}\n`);

  const pool = await new sql.ConnectionPool(ADMIN_CFG).connect();
  console.log("✅  Connexion admin OK");

  // 1. Login applicatif
  await pool.request().query(`
    IF NOT EXISTS (SELECT 1 FROM sys.server_principals WHERE name = N'${APP_USER}')
    BEGIN
      CREATE LOGIN [${APP_USER}] WITH PASSWORD = N'${APP_PASS}',
        CHECK_POLICY = OFF, CHECK_EXPIRATION = OFF;
      PRINT 'Login ${APP_USER} créé.';
    END
  `);
  console.log(`✅  Login [${APP_USER}] prêt`);

  // 2. Base de données
  await pool.request().query(`
    IF NOT EXISTS (SELECT name FROM sys.databases WHERE name = N'${PLAN_DB}')
      CREATE DATABASE [${PLAN_DB}];
  `);
  console.log(`✅  Base [${PLAN_DB}] prête`);

  // 3. Utilisateur + droits dans la base
  await pool.request().query(`
    USE [${PLAN_DB}];
    IF NOT EXISTS (SELECT 1 FROM [${PLAN_DB}].sys.database_principals WHERE name = N'${APP_USER}')
      CREATE USER [${APP_USER}] FOR LOGIN [${APP_USER}];
    ALTER ROLE db_owner ADD MEMBER [${APP_USER}];
  `);
  console.log(`✅  Droits db_owner accordés à [${APP_USER}] sur [${PLAN_DB}]`);

  await pool.close();
  console.log("\n🎉  Setup terminé. Lance maintenant : node scripts/migrate.js\n");
}

setup().catch((e) => {
  console.error("\n❌  Erreur :", e.message);
  process.exit(1);
});

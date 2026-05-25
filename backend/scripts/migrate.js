/**
 * Migration KEP_PLANNING
 * Lance une seule fois : node scripts/migrate.js
 *
 * - Crée la base KEP_PLANNING sur le même serveur SQL que l'ERP
 * - Crée les 4 tables (kep_assignments, kep_personnel, kep_history, kep_memory)
 * - Importe les données des anciens fichiers JSON (si présents)
 */

require("dotenv").config({ path: require("path").join(__dirname, "../.env") });

const sql  = require("mssql");
const fs   = require("fs");
const path = require("path");

const PLAN_DB  = process.env.PLAN_DB_DATABASE || "KEP_PLANNING";
const DATA_DIR = path.join(__dirname, "../data");

const BASE_CFG = {
  server:   process.env.DB_SERVER_KEP,
  user:     process.env.DB_USER_KEP,
  password: process.env.DB_PASSWORD_KEP,
  port:     parseInt(process.env.DB_PORT_KEP || "1433"),
  options: {
    encrypt:                false,
    trustServerCertificate: true,
    enableArithAbort:       true,
  },
};

function readJson(file) {
  const full = path.join(DATA_DIR, file);
  if (!fs.existsSync(full)) return null;
  try { return JSON.parse(fs.readFileSync(full, "utf8")); }
  catch { return null; }
}

async function migrate() {
  console.log(`\n🚀  Migration KEP_PLANNING (serveur : ${BASE_CFG.server})\n`);
  console.log(`ℹ️   La base [${PLAN_DB}] doit déjà exister.`);
  console.log(`    Si ce n'est pas le cas, demander à l'admin d'exécuter`);
  console.log(`    scripts/create_database.sql en premier.\n`);

  // ── Connexion directe à KEP_PLANNING ───────────────────────────────────────
  const pool = await new sql.ConnectionPool({ ...BASE_CFG, database: PLAN_DB }).connect();

  // ── Étape 3 : création des tables ──────────────────────────────────────────
  await pool.request().query(`
    IF NOT EXISTS (SELECT 1 FROM sysobjects WHERE name='kep_assignments' AND xtype='U')
    CREATE TABLE kep_assignments (
      id            NVARCHAR(50)   NOT NULL PRIMARY KEY,
      lancementId   NVARCHAR(50)   NOT NULL,
      designation   NVARCHAR(255)  NULL,
      machineId     NVARCHAR(50)   NULL,
      ilotId        NVARCHAR(50)   NULL,
      dateDebut     DATE           NULL,
      operateurs    NVARCHAR(MAX)  NULL,
      notes         NVARCHAR(MAX)  NULL,
      qty           INT            NULL,
      dureeMin      DECIMAL(10,2)  NULL,
      lancementJson NVARCHAR(MAX)  NULL,
      machineJson   NVARCHAR(MAX)  NULL,
      ilotJson      NVARCHAR(MAX)  NULL,
      createdAt     DATETIME2      DEFAULT GETDATE(),
      updatedAt     DATETIME2      DEFAULT GETDATE()
    )
  `);

  await pool.request().query(`
    IF NOT EXISTS (SELECT 1 FROM sysobjects WHERE name='kep_personnel' AND xtype='U')
    CREATE TABLE kep_personnel (
      id        BIGINT         NOT NULL PRIMARY KEY,
      nom       NVARCHAR(100)  NOT NULL,
      poste     NVARCHAR(100)  NULL,
      createdAt DATETIME2      DEFAULT GETDATE()
    )
  `);

  await pool.request().query(`
    IF NOT EXISTS (SELECT 1 FROM sysobjects WHERE name='kep_history' AND xtype='U')
    CREATE TABLE kep_history (
      id          INT IDENTITY(1,1) PRIMARY KEY,
      type        NVARCHAR(50)   NOT NULL,
      lancementId NVARCHAR(50)   NULL,
      designation NVARCHAR(255)  NULL,
      ts          DATETIME2      DEFAULT GETDATE(),
      extraJson   NVARCHAR(MAX)  NULL
    )
  `);

  await pool.request().query(`
    IF NOT EXISTS (SELECT 1 FROM sysobjects WHERE name='kep_memory' AND xtype='U')
    CREATE TABLE kep_memory (
      codeArticle NVARCHAR(150)  NOT NULL,
      machineId   NVARCHAR(50)   NOT NULL,
      machineNom  NVARCHAR(100)  NULL,
      poste       NVARCHAR(50)   NULL,
      ilotId      NVARCHAR(50)   NULL,
      ilotNom     NVARCHAR(200)  NULL,
      count       INT            NOT NULL DEFAULT 1,
      lastSeen    DATETIME2      DEFAULT GETDATE(),
      PRIMARY KEY (codeArticle, machineId)
    )
  `);
  console.log("✅  Tables créées\n");

  // ── Étape 4 : import JSON → SQL ────────────────────────────────────────────

  // Assignments
  const assignments = readJson("assignments.json");
  if (assignments && assignments.length) {
    let n = 0;
    for (const a of assignments) {
      await pool.request()
        .input("id",            sql.NVarChar(50),  a.id)
        .input("lancementId",   sql.NVarChar(50),  a.lancementId || "")
        .input("designation",   sql.NVarChar(255), a.designation  || null)
        .input("machineId",     sql.NVarChar(50),  a.machineId    || null)
        .input("ilotId",        sql.NVarChar(50),  a.ilotId       || null)
        .input("dateDebut",     sql.Date,          a.dateDebut ? new Date(a.dateDebut) : null)
        .input("operateurs",    sql.NVarChar(sql.MAX), JSON.stringify(a.operateurs || []))
        .input("notes",         sql.NVarChar(sql.MAX), a.notes    || null)
        .input("qty",           sql.Int,           a.qty          || null)
        .input("dureeMin",      sql.Decimal(10,2), a.dureeMin     || null)
        .input("lancementJson", sql.NVarChar(sql.MAX), JSON.stringify(a.lancement || null))
        .input("machineJson",   sql.NVarChar(sql.MAX), JSON.stringify(a.machine   || null))
        .input("ilotJson",      sql.NVarChar(sql.MAX), JSON.stringify(a.ilot      || null))
        .query(`
          IF NOT EXISTS (SELECT 1 FROM kep_assignments WHERE id = @id)
          INSERT INTO kep_assignments
            (id,lancementId,designation,machineId,ilotId,dateDebut,
             operateurs,notes,qty,dureeMin,lancementJson,machineJson,ilotJson)
          VALUES
            (@id,@lancementId,@designation,@machineId,@ilotId,@dateDebut,
             @operateurs,@notes,@qty,@dureeMin,@lancementJson,@machineJson,@ilotJson)
        `);
      n++;
    }
    console.log(`✅  Assignments : ${n} ligne(s) importée(s)`);
  } else {
    console.log("ℹ️   Assignments : fichier absent ou vide");
  }

  // Personnel
  const personnel = readJson("personnel.json");
  if (personnel && personnel.length) {
    let n = 0;
    for (const p of personnel) {
      await pool.request()
        .input("id",   sql.BigInt,        p.id)
        .input("nom",  sql.NVarChar(100), p.nom)
        .input("poste",sql.NVarChar(100), p.poste || null)
        .query(`
          IF NOT EXISTS (SELECT 1 FROM kep_personnel WHERE id = @id)
          INSERT INTO kep_personnel (id, nom, poste) VALUES (@id, @nom, @poste)
        `);
      n++;
    }
    console.log(`✅  Personnel   : ${n} ligne(s) importée(s)`);
  } else {
    console.log("ℹ️   Personnel : fichier absent ou vide");
  }

  // History
  const history = readJson("history.json");
  if (history && history.length) {
    let n = 0;
    for (const h of history) {
      const { type, lancementId, designation, ts, ...extra } = h;
      await pool.request()
        .input("type",        sql.NVarChar(50),  type         || "UNKNOWN")
        .input("lancementId", sql.NVarChar(50),  lancementId  || null)
        .input("designation", sql.NVarChar(255), designation  || null)
        .input("ts",          sql.DateTime2,     ts ? new Date(ts) : new Date())
        .input("extraJson",   sql.NVarChar(sql.MAX),
               Object.keys(extra).length ? JSON.stringify(extra) : null)
        .query(`INSERT INTO kep_history (type,lancementId,designation,ts,extraJson)
                VALUES (@type,@lancementId,@designation,@ts,@extraJson)`);
      n++;
    }
    console.log(`✅  Historique  : ${n} ligne(s) importée(s)`);
  } else {
    console.log("ℹ️   Historique : fichier absent ou vide");
  }

  // Memory
  const memory = readJson("memory_article_machine.json");
  if (memory && Object.keys(memory).length) {
    let n = 0;
    for (const [codeArticle, machines] of Object.entries(memory)) {
      for (const [machineId, e] of Object.entries(machines)) {
        await pool.request()
          .input("codeArticle", sql.NVarChar(150), codeArticle)
          .input("machineId",   sql.NVarChar(50),  machineId)
          .input("machineNom",  sql.NVarChar(100), e.machineNom || null)
          .input("poste",       sql.NVarChar(50),  e.poste      || null)
          .input("ilotId",      sql.NVarChar(50),  e.ilotId     || null)
          .input("ilotNom",     sql.NVarChar(200), e.ilotNom    || null)
          .input("count",       sql.Int,           e.count      || 1)
          .input("lastSeen",    sql.DateTime2,     e.lastSeen ? new Date(e.lastSeen) : new Date())
          .query(`
            IF NOT EXISTS (SELECT 1 FROM kep_memory
                           WHERE codeArticle = @codeArticle AND machineId = @machineId)
            INSERT INTO kep_memory
              (codeArticle,machineId,machineNom,poste,ilotId,ilotNom,count,lastSeen)
            VALUES
              (@codeArticle,@machineId,@machineNom,@poste,@ilotId,@ilotNom,@count,@lastSeen)
          `);
        n++;
      }
    }
    console.log(`✅  Mémoire     : ${n} ligne(s) importée(s)`);
  } else {
    console.log("ℹ️   Mémoire : fichier absent ou vide");
  }

  await pool.close();
  console.log("\n🎉  Migration terminée avec succès !\n");
}

migrate().catch((e) => {
  console.error("\n❌  Migration échouée :", e.message);
  process.exit(1);
});

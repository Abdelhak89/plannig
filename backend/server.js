// ============================================================
//  KEP METAL – Serveur API Express
//  Lance avec : npm start   ou   npm run dev (avec nodemon)
// ============================================================
require("dotenv").config();
const express = require("express");
const cors    = require("cors");
const path    = require("path");

const app  = express();
const PORT = process.env.PORT || 3001;

// ── Initialisation mémoire globale des remarques ─────────────
global.serverRemarks = {};

// ── Middlewares ──────────────────────────────────────────────
app.use(cors({
  // En production, remplace * par l'IP/domaine du frontend
  // origin: "http://192.168.1.50:3000",
  origin: "*",
  methods: ["GET", "POST", "PUT", "PATCH", "DELETE"],
  allowedHeaders: ["Content-Type", "Authorization"],
}));

app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// ── Logging simple des requêtes ──────────────────────────────
app.use((req, res, next) => {
  const ts = new Date().toLocaleTimeString("fr-FR");
  console.log(`[${ts}] ${req.method} ${req.path}`);
  next();
});

// ── Routes ───────────────────────────────────────────────────
const { router: encoursRouter, saveSnapshot } = require("./routes/encours");
app.use("/encours", encoursRouter);

// ── Snapshot automatique quotidien ───────────────────────────
async function autoSnapshot() {
  const { getPlanningPool } = require("./config/planningDb");
  const mssql = require("mssql");
  try {
    const pool   = await getPlanningPool();
    const today  = new Date().toISOString().slice(0, 10);
    const result = await pool.request()
      .input("date", mssql.NVarChar(10), today)
      .query(`SELECT COUNT(*) AS n FROM kep_planning_snapshots
              WHERE type='auto' AND CONVERT(NVARCHAR(10), createdAt, 120) = @date`);
    if (result.recordset[0].n === 0) {
      await saveSnapshot(`Auto – ${today}`, "auto");
      console.log(`📸 Snapshot auto créé pour ${today}`);
    }
  } catch (e) {
    console.error("Snapshot auto échoué :", e.message);
  }
}
// Snapshot au démarrage puis toutes les 24h
setTimeout(() => {
  autoSnapshot();
  setInterval(autoSnapshot, 24 * 60 * 60 * 1000);
}, 5000);

// ── Santé du serveur ─────────────────────────────────────────
app.get("/health", (req, res) => {
  res.json({
    status:    "OK",
    timestamp: new Date().toISOString(),
    uptime:    Math.round(process.uptime()) + "s",
    port:      PORT,
  });
});

// ── Servir le frontend React buildé (optionnel) ──────────────
// Si tu veux que le même serveur serve aussi le React :
// 1. npm run build dans kep-planning/
// 2. Copie kep-planning/build/ dans kep-backend/public/
// 3. Décommente les lignes ci-dessous :
//
// const frontendPath = path.join(__dirname, "public");
// app.use(express.static(frontendPath));
// app.get("*", (req, res) => {
//   res.sendFile(path.join(frontendPath, "index.html"));
// });

// ── 404 global ───────────────────────────────────────────────
app.use((req, res) => {
  res.status(404).json({ error: `Route inconnue : ${req.method} ${req.originalUrl}` });
});

// ── Gestion erreurs globale ──────────────────────────────────
app.use((err, req, res, next) => {
  console.error("❌ Erreur non gérée :", err.message);
  res.status(500).json({ error: "Erreur interne du serveur", details: err.message });
});

// ── Démarrage ────────────────────────────────────────────────
app.listen(PORT, () => {
  console.log("╔══════════════════════════════════════════╗");
  console.log("║   KEP METAL – API Production Planning    ║");
  console.log(`║   Serveur démarré sur le port ${PORT}        ║`);
  console.log("╠══════════════════════════════════════════╣");
  console.log("║  Routes disponibles :                    ║");
  console.log("║  GET  /health                            ║");
  console.log("║  GET  /encours?poste=XX                  ║");
  console.log("║  GET  /encours/dispo?poste=XX            ║");
  console.log("║  GET  /encours/pool          ← frontend  ║");
  console.log("║  GET  /encours/status?codes=XX,YY        ║");
  console.log("║  GET  /encours/alerts?poste=XX           ║");
  console.log("║  POST /encours/remarque                  ║");
  console.log("╚══════════════════════════════════════════╝");
});

module.exports = app;

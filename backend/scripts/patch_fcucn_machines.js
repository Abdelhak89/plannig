/**
 * Corrige g-FCUCN dans kep_config :
 *  - retire les machines mF7-mF11 (anciennes "machines" qui étaient des accessoires)
 *  - retire les accessoires injectés sur mF1/mF2/mF3
 *  - ajoute les accessoires au niveau du GROUPE g-FCUCN
 * Usage : node scripts/patch_fcucn_machines.js
 */
require("dotenv").config({ path: require("path").join(__dirname, "../.env") });
const { getPlanningPool } = require("../config/planningDb");
const mssql = require("mssql");

const ACCESSOIRES = [
  { id: "acc-erowa-montage", nom: "Montage EROWA" },
  { id: "acc-4ax-mandrin",   nom: "4ème axe Mandrin" },
  { id: "acc-4ax-erowa",     nom: "4ème axe EROWA" },
  { id: "acc-etau",          nom: "Étau" },
  { id: "acc-mandrin",       nom: "Mandrin" },
];

async function run() {
  const pool = await getPlanningPool();

  const result = await pool.request()
    .query("SELECT configJson FROM kep_config WHERE configKey = 'ILOTS_CONFIG'");

  if (!result.recordset.length) {
    console.error("❌ Aucune config dans kep_config.");
    process.exit(1);
  }

  const config = JSON.parse(result.recordset[0].configJson);
  const ilot   = config.find((i) => (i.postesDeCharge || []).includes("FCUCN"));
  if (!ilot) { console.error("❌ Îlot FCUCN introuvable."); process.exit(1); }

  const groupe = ilot.groupes.find((g) => g.id === "g-FCUCN");
  if (!groupe) { console.error("❌ Groupe g-FCUCN introuvable."); process.exit(1); }

  // Retirer les fausses machines (mF7-mF11)
  const before = groupe.machines.length;
  groupe.machines = groupe.machines.filter(
    (m) => !["mF7","mF8","mF9","mF10","mF11"].includes(m.id)
  );
  if (before !== groupe.machines.length)
    console.log(`  🗑  ${before - groupe.machines.length} fausse(s) machine(s) retirée(s)`);

  // Nettoyer les accessoires éventuellement injectés sur les machines
  groupe.machines.forEach((m) => { delete m.accessoires; });

  // Ajouter les accessoires au niveau du groupe
  groupe.accessoires = ACCESSOIRES;
  console.log(`  ✅ ${ACCESSOIRES.length} accessoires ajoutés sur le groupe g-FCUCN`);

  await pool.request()
    .input("val", mssql.NVarChar(mssql.MAX), JSON.stringify(config))
    .query("UPDATE kep_config SET configJson = @val, updatedAt = GETDATE() WHERE configKey = 'ILOTS_CONFIG'");

  console.log("\n✅ kep_config mis à jour.");
  process.exit(0);
}

run().catch((e) => { console.error(e.message); process.exit(1); });

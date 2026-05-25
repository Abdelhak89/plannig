/**
 * Importe la fiche d'information montage dans kep_memory
 * Lit Feuil5 du fichier Excel et crée les affiliations article → machine(+accessoire)
 * Usage : node scripts/import_fiche_montage.js
 */
require("dotenv").config({ path: require("path").join(__dirname, "../.env") });
const { getPlanningPool } = require("../config/planningDb");
const mssql  = require("mssql");
const xlsx   = require("xlsx");
const path   = require("path");

const EXCEL_PATH = path.resolve(
  "C:/Users/aesshih/OneDrive - KEP METAL/Bureau/Fiche d'information montage.xlsx"
);

// Colonnes accessoires : index dans la feuille (0-based après les 3 premières)
const ACC_COLS = [
  { col: 3, id: "acc-erowa-montage", nom: "Montage EROWA" },
  { col: 4, id: "acc-4ax-mandrin",   nom: "4ème axe Mandrin" },
  { col: 5, id: "acc-4ax-erowa",     nom: "4ème axe EROWA" },
  { col: 6, id: "acc-etau",          nom: "Étau" },
  { col: 7, id: "acc-mandrin",       nom: "Mandrin" },
];

// Colonnes machines
const MAC_COLS = [
  { col: 8,  id: "mF4", nom: "Drill 1", poste: "FDRIL"  },
  { col: 9,  id: "mF2", nom: "Quaser",  poste: "FCUCN"  },
  { col: 10, id: "mF1", nom: "Mori",    poste: "FCUCN"  },
];

const ILOT_ID  = "ilot-fraisage";
const ILOT_NOM = "Îlot – Fraisage CNC";

function isX(v) { return v && String(v).trim().toUpperCase() === "X"; }

async function run() {
  const wb   = xlsx.readFile(EXCEL_PATH);
  const ws   = wb.Sheets["Feuil5"];
  const rows = xlsx.utils.sheet_to_json(ws, { header: 1, defval: null });

  // Skip header row
  const dataRows = rows.slice(1).filter((r) => r[0] != null);

  // Construire les entrées à insérer
  const entries = [];

  for (const row of dataRows) {
    const codeArticle = String(row[0] ?? "").trim();
    if (!codeArticle) continue;

    const accsPresents = ACC_COLS.filter((a) => isX(row[a.col]));
    const macsPresentes = MAC_COLS.filter((m) => isX(row[m.col]));

    if (macsPresentes.length === 0) continue;

    for (const mac of macsPresentes) {
      if (accsPresents.length === 0) {
        // Machine seule, sans accessoire
        entries.push({
          codeArticle,
          machineId:  mac.id,
          machineNom: mac.nom,
          poste:      mac.poste,
          ilotId:     ILOT_ID,
          ilotNom:    ILOT_NOM,
        });
      } else {
        // Une entrée par combinaison machine + accessoire
        for (const acc of accsPresents) {
          entries.push({
            codeArticle,
            machineId:  `${mac.id}__${acc.id}`,
            machineNom: `${mac.nom} · ${acc.nom}`,
            poste:      mac.poste,
            ilotId:     ILOT_ID,
            ilotNom:    ILOT_NOM,
          });
        }
      }
    }
  }

  console.log(`📋 ${entries.length} affiliation(s) à importer depuis ${dataRows.length} lignes\n`);

  const pool = await getPlanningPool();

  let inserted = 0;
  let updated  = 0;

  for (const e of entries) {
    const req = pool.request()
      .input("ca",         mssql.NVarChar(200), e.codeArticle)
      .input("machineId",  mssql.NVarChar(200), e.machineId)
      .input("machineNom", mssql.NVarChar(200), e.machineNom)
      .input("poste",      mssql.NVarChar(50),  e.poste)
      .input("ilotId",     mssql.NVarChar(100), e.ilotId)
      .input("ilotNom",    mssql.NVarChar(200), e.ilotNom);

    const exists = await req.query(
      "SELECT count FROM kep_memory WHERE codeArticle=@ca AND machineId=@machineId"
    );

    if (exists.recordset.length > 0) {
      // Déjà présent — ne pas écraser le compteur existant
      console.log(`  ⏭  ${e.codeArticle} → ${e.machineNom} (déjà présent ×${exists.recordset[0].count})`);
      updated++;
    } else {
      await pool.request()
        .input("ca",         mssql.NVarChar(200), e.codeArticle)
        .input("machineId",  mssql.NVarChar(200), e.machineId)
        .input("machineNom", mssql.NVarChar(200), e.machineNom)
        .input("poste",      mssql.NVarChar(50),  e.poste)
        .input("ilotId",     mssql.NVarChar(100), e.ilotId)
        .input("ilotNom",    mssql.NVarChar(200), e.ilotNom)
        .query(`
          INSERT INTO kep_memory (codeArticle, machineId, machineNom, poste, ilotId, ilotNom, count, lastSeen)
          VALUES (@ca, @machineId, @machineNom, @poste, @ilotId, @ilotNom, 1, GETDATE())
        `);
      console.log(`  ✅ ${e.codeArticle} → ${e.machineNom}`);
      inserted++;
    }
  }

  console.log(`\n✅ Import terminé : ${inserted} insérées, ${updated} déjà présentes.`);
  process.exit(0);
}

run().catch((e) => { console.error("❌", e.message); process.exit(1); });

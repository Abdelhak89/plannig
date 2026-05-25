// ============================================================
//  ⚠️  CONFIGURATION À ADAPTER À TON PARC MACHINE
// ============================================================

export const API_BASE = "http://localhost:3001";

export const ILOTS_CONFIG = [

  // ── Fraisage CNC ────────────────────────────────────────────
  {
    id: "ilot-fraisage",
    nom: "Îlot – Fraisage CNC",
    couleur: "#8b5cf6",
    postesDeCharge: ["FCUCN", "FDRIL", "FDRILM", "FCONV"],
    operateurs: ["Stéphane", "Nathalie", "Mohamed", "Damien", "Sylvain"],
    groupes: [
      {
        id: "g-FCUCN",
        nom: "FCUCN",
        accessoires: [
          { id: "acc-erowa-montage", nom: "Montage EROWA" },
          { id: "acc-4ax-mandrin",   nom: "4ème axe Mandrin" },
          { id: "acc-4ax-erowa",     nom: "4ème axe EROWA" },
          { id: "acc-etau",          nom: "Étau" },
          { id: "acc-mandrin",       nom: "Mandrin" },
        ],
        machines: [
          { id: "mF1", nom: "Mori",   type: "Centre usinage", poste: "FCUCN", disponible: true },
          { id: "mF2", nom: "Quaser", type: "Centre usinage", poste: "FCUCN", disponible: true },
          { id: "mF3", nom: "Akira",  type: "Centre usinage", poste: "FCUCN", disponible: true },
        ],
      },
      {
        id: "g-FDRIL",
        nom: "FDRIL / FDRILLM",
        machines: [
          { id: "mF4", nom: "Drill 1", type: "Centre perçage", poste: "FDRIL",  disponible: true },
          { id: "mF5", nom: "Drill 2", type: "Centre perçage", poste: "FDRILM", disponible: true },
        ],
      },
      {
        id: "g-FCONV",
        nom: "Fraisage conventionnel",
        machines: [
          { id: "mF6", nom: "Fraiseuse conv.", type: "Fraisage conventionnel", poste: "FCONV", disponible: true },
        ],
      },
    ],
  },

  // ── Tournage CNC ─────────────────────────────────────────────
  {
    id: "ilot-tournage",
    nom: "Îlot – Tournage CNC",
    couleur: "#0ea5e9",
    postesDeCharge: ["TSL1A", "TSL53", "THARD", "TAUTO"],
    operateurs: [],
    groupes: [
      {
        id: "g-TCN",
        nom: "TCN",
        machines: [
          { id: "mT1", nom: "TSL 1A",  type: "Tour CNC", poste: "TSL1A", disponible: true },
          { id: "mT2", nom: "TSL 53",  type: "Tour CNC", poste: "TSL53", disponible: true },
          { id: "mT3", nom: "T Hard",  type: "Tour CNC", poste: "THARD", disponible: true },
        ],
      },
      {
        id: "g-TAUTO",
        nom: "TAUTO",
        machines: [
          { id: "mT4", nom: "Tour auto", type: "Tour automatique", poste: "TAUTO", disponible: true },
        ],
      },
    ],
  },

  // ── Presses ──────────────────────────────────────────────────
  {
    id: "ilot-presses",
    nom: "Îlot – Presses",
    couleur: "#ec4899",
    postesDeCharge: ["PCOFM","PSCHO","PALFA","PBLIS","PRE98","PRIMS","REDRE","BALA1","PHYDROPR003","PLBM2","PRMECE","PELEC","MO2","PCOFM100T","PRHECE1","PM160T","PHYDROPR005","PMARQU","PHYDROPR006","LAMIN","PELEC2"],
    operateurs: [],
    groupes: [
      {
        id: "g-PRESS-MECA",
        nom: "Presses mécaniques",
        machines: [
          { id: "mPr01", nom: "Cofmo",       type: "Presse",       poste: "PCOFM",       disponible: true },
          { id: "mPr02", nom: "Scho",        type: "Presse",       poste: "PSCHO",       disponible: true },
          { id: "mPr03", nom: "Alfa",        type: "Presse",       poste: "PALFA",       disponible: true },
          { id: "mPr04", nom: "Pbliss",      type: "Presse",       poste: "PBLIS",       disponible: true },
          { id: "mPr05", nom: "Pressix 98",  type: "Presse",       poste: "PRE98",       disponible: true },
          { id: "mPr06", nom: "Prims",       type: "Presse",       poste: "PRIMS",       disponible: true },
          { id: "mPr07", nom: "Cofmo 100T",  type: "Presse 100T",  poste: "PCOFM100T",  disponible: true },
          { id: "mPr08", nom: "PM 160T",     type: "Presse 160T",  poste: "PM160T",      disponible: true },
          { id: "mPr09", nom: "Prhece 1",    type: "Presse",       poste: "PRHECE1",     disponible: true },
          { id: "mPr10", nom: "Prmece",      type: "Presse",       poste: "PRMECE",      disponible: true },
          { id: "mPr11", nom: "MO2",         type: "Presse",       poste: "MO2",         disponible: true },
        ],
      },
      {
        id: "g-PRESS-ELEC",
        nom: "Presses électriques / hydrauliques",
        machines: [
          { id: "mPr12", nom: "Pelec",         type: "Presse élec.",  poste: "PELEC",       disponible: true },
          { id: "mPr13", nom: "Pelec 2",       type: "Presse élec.",  poste: "PELEC2",      disponible: true },
          { id: "mPr14", nom: "Hydropr 003",   type: "Presse hydro.", poste: "PHYDROPR003", disponible: true },
          { id: "mPr15", nom: "Hydropr 005",   type: "Presse hydro.", poste: "PHYDROPR005", disponible: true },
          { id: "mPr16", nom: "Hydropr 006",   type: "Presse hydro.", poste: "PHYDROPR006", disponible: true },
          { id: "mPr17", nom: "LBM 2",         type: "Presse LBM",   poste: "PLBM2",       disponible: true },
          { id: "mPr18", nom: "Redresseur",    type: "Redressage",   poste: "REDRE",       disponible: true },
          { id: "mPr19", nom: "Balance 1",     type: "Balance",      poste: "BALA1",       disponible: true },
          { id: "mPr20", nom: "Marquage P",    type: "Marquage",     poste: "PMARQU",      disponible: true },
          { id: "mPr21", nom: "Laminoir",      type: "Laminoir",     poste: "LAMIN",       disponible: true },
        ],
      },
    ],
  },

  // ── Perçage ──────────────────────────────────────────────────
  {
    id: "ilot-percage",
    nom: "Îlot – Perçage",
    couleur: "#10b981",
    postesDeCharge: ["PERC1"],
    operateurs: [],
    groupes: [
      {
        id: "g-PERC",
        nom: "Perçage",
        machines: [
          { id: "mPe1", nom: "Perceuse 1", type: "Perceuse", poste: "PERC1", disponible: true },
        ],
      },
    ],
  },

  // ── Marquage ─────────────────────────────────────────────────
  {
    id: "ilot-marquage",
    nom: "Îlot – Marquage",
    couleur: "#6366f1",
    postesDeCharge: ["MARQU"],
    operateurs: [],
    groupes: [
      {
        id: "g-MARQ",
        nom: "Marquage",
        machines: [
          { id: "mM1", nom: "Laser",          type: "Marquage laser",         poste: "MARQU", disponible: true },
          { id: "mM2", nom: "Électrolytique", type: "Marquage électrolytique", poste: "MARQU", disponible: true },
          { id: "mM3", nom: "Gravographe",    type: "Gravure",                poste: "MARQU", disponible: true },
          { id: "mM4", nom: "Gravure SIC",    type: "Gravure",                poste: "MARQU", disponible: true },
        ],
      },
    ],
  },

  // ── Rivetage ─────────────────────────────────────────────────
  {
    id: "ilot-rivetage",
    nom: "Îlot – Rivetage",
    couleur: "#f59e0b",
    postesDeCharge: ["PLBM1"],
    operateurs: [],
    groupes: [
      {
        id: "g-RIVET",
        nom: "Rivetage",
        machines: [
          { id: "mR1", nom: "LBM BKE50",       type: "Presse rivetage", poste: "PLBM1", disponible: true },
          { id: "mR2", nom: "LBM 5T",          type: "Presse rivetage", poste: "PLBM1", disponible: true },
          { id: "mR3", nom: "Presse bleue 20T", type: "Presse",         poste: "PLBM1", disponible: true },
        ],
      },
    ],
  },

  // ── Soudure ──────────────────────────────────────────────────
  {
    id: "ilot-soudure",
    nom: "Îlot – Soudure",
    couleur: "#f97316",
    postesDeCharge: ["SOARC"],
    operateurs: [],
    groupes: [
      {
        id: "g-SOUD",
        nom: "Soudure",
        machines: [
          { id: "mS1", nom: "Boîte à gant 1",    type: "Boîte à gant", poste: "SOARC", disponible: true },
          { id: "mS2", nom: "Boîte à gant 2",    type: "Boîte à gant", poste: "SOARC", disponible: true },
          { id: "mS3", nom: "Établi 1",          type: "Établi",       poste: "SOARC", disponible: true },
          { id: "mS4", nom: "Établi 2",          type: "Établi",       poste: "SOARC", disponible: true },
          { id: "mS5", nom: "Établi 3",          type: "Établi",       poste: "SOARC", disponible: true },
          { id: "mS6", nom: "Grand établi TIG/MIG", type: "TIG/MIG",  poste: "SOARC", disponible: true },
        ],
      },
    ],
  },

  // ── Chaudronnerie ─────────────────────────────────────────────
  {
    id: "ilot-chaud",
    nom: "Îlot – Chaudronnerie",
    couleur: "#64748b",
    postesDeCharge: ["CHAUD"],
    operateurs: [],
    groupes: [
      {
        id: "g-CHAUD",
        nom: "Chaudronnerie",
        machines: [
          { id: "mCh1", nom: "Poste chaudronnerie", type: "Chaudronnerie", poste: "CHAUD", disponible: true },
        ],
      },
    ],
  },

  // ── Ajustage ──────────────────────────────────────────────────
  {
    id: "ilot-ajust",
    nom: "Îlot – Ajustage",
    couleur: "#0891b2",
    postesDeCharge: ["AJUST"],
    operateurs: [],
    groupes: [
      {
        id: "g-AJUST",
        nom: "Ajustage",
        machines: [
          { id: "mAj1", nom: "Poste ajustage", type: "Ajustage", poste: "AJUST", disponible: true },
        ],
      },
    ],
  },

  // ── Ressuage ──────────────────────────────────────────────────
  {
    id: "ilot-ressu",
    nom: "Îlot – Ressuage",
    couleur: "#7c3aed",
    postesDeCharge: ["RESSU"],
    operateurs: [],
    groupes: [
      {
        id: "g-RESSU",
        nom: "Ressuage",
        machines: [
          { id: "mRe1", nom: "Poste ressuage", type: "Ressuage", poste: "RESSU", disponible: true },
        ],
      },
    ],
  },

  // ── Tribofinition ─────────────────────────────────────────────
  {
    id: "ilot-tribo",
    nom: "Îlot – Tribofinition",
    couleur: "#14b8a6",
    postesDeCharge: ["EBAV2", "DEGRA2"],
    operateurs: [],
    groupes: [
      {
        id: "g-TRIBO",
        nom: "Tribofinition / Dégraissage",
        machines: [
          { id: "mTr1", nom: "Toupie 1", type: "Toupie", poste: "EBAV2",  disponible: true },
          { id: "mTr2", nom: "Toupie 2", type: "Toupie", poste: "EBAV2",  disponible: true },
          { id: "mTr3", nom: "Toupie 3", type: "Toupie", poste: "EBAV2",  disponible: true },
          { id: "mTr4", nom: "Toupie 4", type: "Toupie", poste: "EBAV2",  disponible: true },
          { id: "mTr5", nom: "Toupie 5", type: "Toupie", poste: "EBAV2",  disponible: true },
          { id: "mTr6", nom: "Toupie 6", type: "Toupie", poste: "DEGRA2", disponible: true },
          { id: "mTr7", nom: "Toupie 7", type: "Toupie", poste: "DEGRA2", disponible: true },
          { id: "mTr8", nom: "Toupie 8", type: "Toupie", poste: "DEGRA2", disponible: true },
          { id: "mTr9", nom: "Toupie 9", type: "Toupie", poste: "DEGRA2", disponible: true },
          { id: "mTr10", nom: "Toupie 10", type: "Toupie", poste: "DEGRA2", disponible: true },
          { id: "mTr11", nom: "Toupie 11", type: "Toupie", poste: "DEGRA2", disponible: true },
          { id: "mTr12", nom: "Toupie 12", type: "Toupie", poste: "DEGRA2", disponible: true },
        ],
      },
    ],
  },

  // ── Ébavurage ─────────────────────────────────────────────────
  {
    id: "ilot-ebav",
    nom: "Îlot – Ébavurage",
    couleur: "#84cc16",
    postesDeCharge: ["EBAV1", "EBAV3"],
    operateurs: [],
    groupes: [
      {
        id: "g-EBAV",
        nom: "Ébavurage",
        machines: [
          { id: "mEb1", nom: "Poste ébavurage 1", type: "Ébavurage", poste: "EBAV1", disponible: true },
          { id: "mEb2", nom: "Poste ébavurage 3", type: "Ébavurage", poste: "EBAV3", disponible: true },
        ],
      },
    ],
  },

  // ── Montage spécial ───────────────────────────────────────────
  {
    id: "ilot-montsp",
    nom: "Îlot – Montage spécial",
    couleur: "#f43f5e",
    postesDeCharge: ["MONTSP"],
    operateurs: [],
    groupes: [
      {
        id: "g-MONTSP",
        nom: "Montage spécial",
        machines: [
          { id: "mMo1", nom: "Poste montage sp.", type: "Montage", poste: "MONTSP", disponible: true },
        ],
      },
    ],
  },
];

// Helper : retourne toutes les machines à plat depuis les groupes
export function getAllMachines(ilot) {
  return (ilot.groupes || []).flatMap((g) => g.machines || []);
}

// ------------------------------------------------------------
//  CONFIGURATIONS ÉQUIPE
// ------------------------------------------------------------
export const EQUIPE_CONFIGS = {
  "3x8": {
    label: "3×8 (continu 24h)",
    heuresJour: 24,
    joursParSemaine: 7,
    isWeekend: false,
    shifts: [
      { name: "Matin",      start: 6,  end: 14 },
      { name: "Après-midi", start: 14, end: 22 },
      { name: "Nuit",       start: 22, end: 6  },
    ],
  },
  "2x8": {
    label: "2×8",
    heuresJour: 16,
    joursParSemaine: 5,
    isWeekend: false,
    shifts: [
      { name: "Matin",      start: 6,  end: 14 },
      { name: "Après-midi", start: 14, end: 22 },
    ],
  },
  journee: {
    label: "Journée",
    heuresJour: 10,
    joursParSemaine: 5,
    isWeekend: false,
    shifts: [{ name: "Journée", start: 7, end: 17 }],
  },
  "weekend-2x12": {
    label: "Week-end 2×12",
    heuresJour: 24,
    joursParSemaine: 2,
    isWeekend: true,
    shifts: [
      { name: "Jour", start: 6,  end: 18 },
      { name: "Nuit", start: 18, end: 6  },
    ],
  },
  "weekend-1x12": {
    label: "Week-end 1×12",
    heuresJour: 12,
    joursParSemaine: 1,
    isWeekend: true,
    shifts: [{ name: "Journée", start: 6, end: 18 }],
  },
};

// ------------------------------------------------------------
//  FILTRES POSTES – 1 item dans le select = N postes filtrés
// ------------------------------------------------------------
export const POSTES_FILTRES = [
  { label: "Fraisage CNC",    postes: ["FCUCN", "FDRIL", "FDRILM"] },
  { label: "Fraisage conv.",  postes: ["FCONV"] },
  { label: "Tournage CNC",    postes: ["TSL1A", "TSL53", "THARD"] },
  { label: "Tournage auto",   postes: ["TAUTO"] },
  { label: "Presses",         postes: ["PCOFM","PSCHO","PALFA","PBLIS","PRE98","PRIMS","BALA1","PHYDROPR003","PLBM2","PRMECE","PELEC","MO2","PCOFM100T","PRHECE1","PM160T","PHYDROPR005","PHYDROPR006","PELEC2"] },
  { label: "Perçage",         postes: ["PERC1"] },
  { label: "Marquage",        postes: ["MARQU"] },
  { label: "Rivetage",        postes: ["PLBM1"] },
  { label: "Soudure",         postes: ["SOARC"] },
  { label: "Chaudronnerie",   postes: ["CHAUD"] },
  { label: "Ajustage",        postes: ["AJUST"] },
  { label: "Ressuage",        postes: ["RESSU"] },
  { label: "Tribofinition",   postes: ["EBAV2", "DEGRA2"] },
  { label: "Ébavurage",       postes: ["EBAV1", "EBAV3"] },
  { label: "Montage spécial", postes: ["MONTSP"] },
];
// ============================================================
//  UTILITAIRES PARTAGÉS
// ============================================================

/** Formate des minutes en "2h30" ou "45min" */
export const fmtMin = (min) => {
  if (min === null || min === undefined) return "–";
  const v = Number(min);
  if (isNaN(v)) return "–";
  const h = Math.floor(v / 60);
  const m = Math.round(v % 60);
  return h > 0 ? `${h}h${m > 0 ? String(m).padStart(2, "0") : ""}` : `${m}min`;
};

/** Formate une date ISO en "jj/mm/aa HH:MM" */
export const fmtDate = (d) => {
  if (!d) return "–";
  try {
    return new Date(d).toLocaleDateString("fr-FR", {
      day: "2-digit", month: "2-digit", year: "2-digit",
      hour: "2-digit", minute: "2-digit",
    });
  } catch { return "–"; }
};

/** Formate une date ISO en "jj/mm/aa" */
export const fmtDateCourt = (d) => {
  if (!d) return "–";
  try {
    return new Date(d).toLocaleDateString("fr-FR", {
      day: "2-digit", month: "2-digit", year: "2-digit",
    });
  } catch { return "–"; }
};

/**
 * Calcule le cadence pc/h UNIQUEMENT sur le temps d'exécution
 * TpsUnitaireTotal = h / pièce  →  pc/h = 1 / TpsUnitaireTotal
 * (le réglage n'est PAS pris en compte)
 */
export const calcPph = (row) => {
  const t = parseFloat(
    row.TpsUnitaireTotal ?? row.Debug_TpsUnitaireTotal_h ?? 0
  );
  if (!t || t <= 0) return null;
  return Math.round((1 / t) * 10) / 10;
};

/** Durée totale prévue en minutes (réglage + exécution, champ TempsPrevu SQL) */
export const calcDureeMin = (row) => parseFloat(row.TempsPrevu || 0);

/**
 * Normalise une ligne SQL brute → objet lancement utilisé dans l'UI
 * Fonctionne pour /pool (champ Statut) ET /dispo (pas de champ Statut → étagère)
 */
export const normaliser = (row) => {
  // /pool  renvoie Statut = 'ACTIF' | 'DISPO'
  // /encours (GET /) renvoie EtatPointage = 'ACTIF'
  // /dispo  ne renvoie pas Statut → tout est étagère
  const statut =
    row.Statut === "ACTIF" || row.EtatPointage === "ACTIF"
      ? "encours"
      : "etagere";

  const tpsUnitaire = parseFloat(
    row.TpsUnitaireTotal ?? row.Debug_TpsUnitaireTotal_h ?? 0
  );
  const qte = parseFloat(row.QuantiteLancee ?? row.Debug_QuantiteLancee ?? 0);

  return {
    _raw:         row,
    id:           row.CodeLancement,
    codeArticle:  row.CodeArticle || "",
    designation:  row.CodeArticle || row.CodeLancement,
    statut,
    poste:        row.PosteDeCharge || "",
    phase:        row.Phase || "",
    datePhase:    row.DatePhase    || null,
    dispoDepuis:  row.DispoDepuis  || null,
    sourceDate:   row.SourceDate   || "",
    remarque:     row.Remarque     || "",
    isRafale:     row.IsRafale === 1 || row.IsRafale === true,
    rafalePostes: row.RafalePostes || "",
    operateur:    row.OperateurLabel || row.CodeOperateur || "",
    tempsPrevu:   calcDureeMin(row),   // minutes
    tempsTermine: parseFloat(row.TempsTermine || 0),
    tpsUnitaire,
    qte,
    pph:          calcPph(row),
    enDepassement: row.Debug_EstEnDepassement === 1,
  };
};

/** % avancement d'un lancement en cours */
export const avancement = (l) => {
  if (!l.tempsPrevu || l.tempsPrevu <= 0) return 0;
  return Math.min(100, Math.round((l.tempsTermine / l.tempsPrevu) * 100));
};

/** Génère un tableau de Date sur N jours à partir d'une date de début */
export const getWeekDays = (startDate, count) =>
  Array.from({ length: count }, (_, i) => {
    const d = new Date(startDate);
    d.setDate(d.getDate() + i);
    return d;
  });

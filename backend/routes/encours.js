const express = require("express");
const router  = express.Router();
const { getPool, sql }         = require("../config/database");
const { getPlanningPool }      = require("../config/planningDb");
const fs   = require("fs");
const path = require("path");

// ============================================================
//  PATCH MÉMOIRE : remarques saisies côté serveur
//  (ne modifie pas la BDD, stocké en RAM)
// ============================================================
function injectServerRemarks(recordset) {
  if (!recordset || !Array.isArray(recordset)) return recordset;
  return recordset.map((row) => {
    const key       = String(row.CodeLancement || "").trim().toUpperCase();
    const serverRem = global.serverRemarks?.[key];
    return {
      ...row,
      Remarque: serverRem !== undefined ? serverRem : (row.Remarque || ""),
    };
  });
}

// ============================================================
//  GET /encours  →  Lancements EN COURS pour un poste
//  Query param : ?poste=TC01
// ============================================================
router.get("/", async (req, res) => {
  try {
    const poste = (req.query.poste || "").trim();
    if (!poste) return res.status(400).json({ error: "Paramètre poste requis" });

    const pool = await getPool();

    const query = `
WITH ACTIFS AS (
  SELECT
    E.CodeLanctimprod  AS CodeLancement,
    E.CodePoste        AS PosteDeCharge,
    E.Phase,
    MAX(E.NoEnregistrement) AS DernierPointage
  FROM ETEMPS E
  WHERE
    E.CodePoste = @poste
    AND E.DateTravail >= DATEADD(day, -90, GETDATE())
    AND ISNULL(E.ExecutTerminee, '') <> 'O'
    AND NOT EXISTS (
      SELECT 1 FROM ETEMPS Ecl
      WHERE Ecl.CodeLanctimprod = E.CodeLanctimprod
        AND Ecl.CodePoste       = E.CodePoste
        AND Ecl.Phase           = E.Phase
        AND ISNULL(Ecl.ExecutTerminee, '') = 'O'
    )
  GROUP BY E.CodeLanctimprod, E.CodePoste, E.Phase
),
TEMPS_EXEC AS (
  SELECT
    E.CodeLanctimprod  AS CodeLancement,
    E.CodePoste        AS PosteDeCharge,
    E.Phase,
    SUM(ISNULL(E.DureeExecution, 0)) AS TempsExec_h
  FROM ETEMPS E
  WHERE
    E.CodePoste = @poste
    AND E.DateTravail >= DATEADD(day, -90, GETDATE())
  GROUP BY E.CodeLanctimprod, E.CodePoste, E.Phase
)
SELECT
  LCTE.CodeLancement,
  LCTE.CodeArticle,
  LCTE.Remarque1                                           AS Remarque,
  A.PosteDeCharge,
  A.Phase,
  LCTC.DateDebutPlanifiee                                  AS DatePhase,
  A.DernierPointage,
  'ACTIF'                                                  AS EtatPointage,
  CAST((ISNULL(LCTC.TpsUnitaireTotal,0) * ISNULL(LCTE.QuantiteLancee,0)) * 60.0 AS DECIMAL(10,2)) AS TempsPrevu,
  CAST(ISNULL(T.TempsExec_h,0) * 60.0                     AS DECIMAL(10,2)) AS TempsTermine,
  CAST(0                                                   AS DECIMAL(10,2)) AS TempsEnCoursBase,
  GETDATE()                                                AS TsReference,
  (SELECT TOP 1 E2.CodeOperateur
   FROM ETEMPS E2
   WHERE E2.CodeLanctimprod = A.CodeLancement AND E2.CodePoste = A.PosteDeCharge AND E2.Phase = A.Phase
   ORDER BY E2.NoEnregistrement DESC)                       AS CodeOperateur,
  (SELECT TOP 1 R.Designation1
   FROM RESSOURC R
   WHERE R.CodeRessource = (
     SELECT TOP 1 E2.CodeOperateur
     FROM ETEMPS E2
     WHERE E2.CodeLanctimprod = A.CodeLancement AND E2.CodePoste = A.PosteDeCharge AND E2.Phase = A.Phase
     ORDER BY E2.NoEnregistrement DESC
   ))                                                       AS OperateurLabel,
  CAST(ISNULL(LCTC.TpsUnitaireTotal,0)   AS DECIMAL(10,6)) AS Debug_TpsUnitaireTotal_h,
  CAST(ISNULL(LCTE.QuantiteLancee,0)     AS DECIMAL(10,2)) AS Debug_QuantiteLancee,
  CAST(ISNULL(T.TempsExec_h,0)           AS DECIMAL(10,6)) AS Debug_TempsExec_h,
  CASE
    WHEN (ISNULL(T.TempsExec_h,0) * 60.0) > ((ISNULL(LCTC.TpsUnitaireTotal,0) * ISNULL(LCTE.QuantiteLancee,0)) * 60.0)
    THEN 1 ELSE 0
  END                                                       AS Debug_EstEnDepassement,
  CASE
    WHEN UPPER(LTRIM(RTRIM(ISNULL(LCTE.Remarque1,'')))) LIKE '%RAFALE%'
    THEN 1 ELSE 0
  END                                                       AS IsRafale,
  STUFF((
    SELECT ',' + LCTC2.CodeRubrique
    FROM LCTC LCTC2
    WHERE LCTC2.CodeLancement = A.CodeLancement AND LCTC2.TypeRubrique = 'O'
    ORDER BY LCTC2.DateDebutPlanifiee ASC
    FOR XML PATH(''), TYPE
  ).value('.', 'nvarchar(max)'), 1, 1, '')                  AS RafalePostes
FROM ACTIFS A
INNER JOIN LCTE ON LCTE.CodeLancement = A.CodeLancement
INNER JOIN LCTC ON LCTC.CodeLancement = LCTE.CodeLancement
                AND LCTC.CodeRubrique  = A.PosteDeCharge
                AND LCTC.Phase         = A.Phase
LEFT  JOIN TEMPS_EXEC T
        ON T.CodeLancement  = A.CodeLancement
       AND T.PosteDeCharge  = A.PosteDeCharge
       AND T.Phase          = A.Phase
WHERE LCTE.LancementSolde <> 'O'
  AND LCTC.TypeRubrique    = 'O'
  AND LCTE.CodeLancement   LIKE 'LS%'
ORDER BY LCTC.DateDebutPlanifiee ASC, LCTE.CodeLancement ASC;
    `;

    const result = await pool.request().input("poste", sql.NVarChar, poste).query(query);
    res.json(injectServerRemarks(result.recordset));
  } catch (err) {
    console.error("GET /encours error:", err.message);
    res.status(500).json({ error: "Erreur serveur", details: err.message });
  }
});

// ============================================================
//  GET /encours/dispo  →  Lancements DISPONIBLES (étagère) pour un poste
//  Query param : ?poste=TC01
// ============================================================
router.get("/dispo", async (req, res) => {
  try {
    const poste = (req.query.poste || "").trim();
    if (!poste) return res.status(400).json({ error: "Paramètre poste requis" });

    const pool = await getPool();

    const query = `
IF OBJECT_ID('tempdb..#CONSO') IS NOT NULL DROP TABLE #CONSO;
SELECT
  CodeLancement,
  MIN(DateCreatomodifo) AS DatePremiereConso
INTO #CONSO
FROM AFLUX1
WHERE CodeTransaction  = 'COP0'
  AND QteMouvementee   > 0
  AND DateCreatomodifo >= DATEADD(day, -120, GETDATE())
GROUP BY CodeLancement;

CREATE INDEX IX_TEMP_CONSO ON #CONSO(CodeLancement);

WITH OPS AS (
  SELECT
    LCTE.CodeLancement,
    LCTE.CodeArticle,
    LCTE.Remarque1                      AS Remarque,
    ISNULL(LCTE.QuantiteLancee, 0)      AS QuantiteLancee,
    LCTC.Phase,
    LCTC.CodeRubrique                   AS PosteDeCharge,
    LCTC.DateDebutPlanifiee             AS DatePhase,
    ISNULL(LCTC.TpsUnitaireTotal, 0)    AS TpsUnitaireTotal
  FROM LCTE
  INNER JOIN LCTC ON LCTC.CodeLancement = LCTE.CodeLancement
  INNER JOIN #CONSO RC ON RC.CodeLancement = LCTE.CodeLancement
  WHERE LCTE.LancementSolde <> 'O'
    AND LCTC.TypeRubrique    = 'O'
    AND LCTE.CodeLancement   LIKE 'LS%'
),
TARGET AS (SELECT * FROM OPS WHERE PosteDeCharge = @poste),
NON_DEMARREE AS (
  SELECT T.* FROM TARGET T
  WHERE NOT EXISTS (
    SELECT 1 FROM ETEMPS E
    WHERE E.CodeLanctimprod = T.CodeLancement
      AND E.CodePoste       = T.PosteDeCharge
      AND E.Phase           = T.Phase
  )
),
DISPO AS (
  SELECT N.* FROM NON_DEMARREE N
  WHERE NOT EXISTS (
    SELECT 1 FROM OPS P
    WHERE P.CodeLancement = N.CodeLancement
      AND P.DatePhase     < N.DatePhase
      AND NOT EXISTS (
        SELECT 1 FROM ETEMPS E2
        WHERE E2.CodeLanctimprod = P.CodeLancement
          AND E2.CodePoste       = P.PosteDeCharge
          AND E2.Phase           = P.Phase
          AND E2.ExecutTerminee  = 'O'
      )
  )
),
PREV_PHASE AS (
  SELECT
    D.CodeLancement, D.PosteDeCharge, D.Phase, D.DatePhase,
    (SELECT TOP 1 P2.PosteDeCharge FROM OPS P2 WHERE P2.CodeLancement = D.CodeLancement AND P2.DatePhase < D.DatePhase ORDER BY P2.DatePhase DESC) AS PrevPoste,
    (SELECT TOP 1 P2.Phase         FROM OPS P2 WHERE P2.CodeLancement = D.CodeLancement AND P2.DatePhase < D.DatePhase ORDER BY P2.DatePhase DESC) AS PrevPhase
  FROM DISPO D
),
DISPO_CALCULEE AS (
  SELECT
    P.CodeLancement, P.PosteDeCharge, P.Phase,
    COALESCE(
      MAX(CASE WHEN E.HeureFinExecuto IS NOT NULL
               THEN DATEADD(MINUTE, E.MinuteFinExecuto, DATEADD(HOUR, E.HeureFinExecuto, CAST(E.DateTravail AS DATETIME)))
               ELSE CAST(E.DateTravail AS DATETIME) END),
      RC.DatePremiereConso
    )                                    AS DispoDepuis,
    CASE WHEN MAX(E.NoEnregistrement) IS NOT NULL THEN 'POINTAGE' ELSE 'MAGASIN' END AS SourceDate
  FROM PREV_PHASE P
  LEFT JOIN ETEMPS E
         ON E.CodeLanctimprod = P.CodeLancement
        AND E.CodePoste       = P.PrevPoste
        AND E.Phase           = P.PrevPhase
        AND E.ExecutTerminee  = 'O'
  LEFT JOIN #CONSO RC ON RC.CodeLancement = P.CodeLancement
  GROUP BY P.CodeLancement, P.PosteDeCharge, P.Phase, RC.DatePremiereConso
)
SELECT
  D.CodeLancement,
  D.CodeArticle,
  D.Remarque,
  D.PosteDeCharge,
  D.Phase,
  D.DatePhase,
  CAST((D.TpsUnitaireTotal * D.QuantiteLancee * 60.0) AS DECIMAL(10,2)) AS TempsPrevu,
  D.TpsUnitaireTotal,
  D.QuantiteLancee,
  DC.DispoDepuis,
  DC.SourceDate
FROM DISPO D
LEFT JOIN DISPO_CALCULEE DC
       ON DC.CodeLancement  = D.CodeLancement
      AND DC.PosteDeCharge  = D.PosteDeCharge
      AND DC.Phase          = D.Phase
ORDER BY DC.DispoDepuis ASC;

DROP TABLE #CONSO;
    `;

    const result = await pool.request().input("poste", sql.NVarChar, poste).query(query);
    res.json(injectServerRemarks(result.recordset));
  } catch (err) {
    console.error("GET /encours/dispo error:", err.message);
    res.status(500).json({ error: "Erreur serveur", details: err.message });
  }
});

// ============================================================
//  GET /encours/pool  →  TOUS les lancements (étagère + en cours)
//  Utilisé par le frontend React (un seul appel)
// ============================================================
router.get("/pool", async (req, res) => {
  try {
    const pool = await getPool();

    const query = `
IF OBJECT_ID('tempdb..#CONSO_POOL') IS NOT NULL DROP TABLE #CONSO_POOL;
SELECT
  CodeLancement,
  MIN(DateCreatomodifo) AS DatePremiereConso
INTO #CONSO_POOL
FROM AFLUX1
WHERE CodeTransaction  = 'COP0'
  AND QteMouvementee   > 0
  AND DateCreatomodifo >= DATEADD(day, -120, GETDATE())
GROUP BY CodeLancement;

CREATE INDEX IX_TEMP_CONSO_POOL ON #CONSO_POOL(CodeLancement);

WITH ACTIFS AS (
  SELECT
    E.CodeLanctimprod  AS CodeLancement,
    E.CodePoste        AS PosteDeCharge,
    E.Phase,
    MAX(E.NoEnregistrement) AS DernierPointage
  FROM ETEMPS E
  WHERE E.DateTravail >= DATEADD(day, -90, GETDATE())
    AND ISNULL(E.ExecutTerminee, '') <> 'O'
    AND NOT EXISTS (
      SELECT 1 FROM ETEMPS Ecl
      WHERE Ecl.CodeLanctimprod = E.CodeLanctimprod
        AND Ecl.CodePoste       = E.CodePoste
        AND Ecl.Phase           = E.Phase
        AND ISNULL(Ecl.ExecutTerminee, '') = 'O'
    )
  GROUP BY E.CodeLanctimprod, E.CodePoste, E.Phase
),
ENCOURS AS (
  SELECT
    LCTE.CodeLancement,
    LCTE.CodeArticle,
    LCTE.Remarque1                    AS Remarque,
    ISNULL(LCTE.QuantiteLancee, 0)    AS QuantiteLancee,
    ISNULL(LCTC.TpsUnitaireTotal, 0)  AS TpsUnitaireTotal,
    A.PosteDeCharge,
    A.Phase,
    LCTC.DateDebutPlanifiee           AS DatePhase,
    CAST((ISNULL(LCTC.TpsUnitaireTotal,0) * ISNULL(LCTE.QuantiteLancee,0)) * 60.0 AS DECIMAL(10,2)) AS TempsPrevu,
    (SELECT TOP 1 R.Designation1
     FROM RESSOURC R
     WHERE R.CodeRessource = (
       SELECT TOP 1 E2.CodeOperateur FROM ETEMPS E2
       WHERE E2.CodeLanctimprod = A.CodeLancement AND E2.CodePoste = A.PosteDeCharge AND E2.Phase = A.Phase
       ORDER BY E2.NoEnregistrement DESC
     ))                               AS OperateurLabel,
    CAST(TE.TempsExec_h * 60.0       AS DECIMAL(10,2)) AS TempsTermine,
    CASE WHEN (TE.TempsExec_h * 60.0) > ((ISNULL(LCTC.TpsUnitaireTotal,0) * ISNULL(LCTE.QuantiteLancee,0)) * 60.0) THEN 1 ELSE 0 END AS Debug_EstEnDepassement,
    CAST(ISNULL(LCTC.TpsUnitaireTotal,0) AS DECIMAL(10,6)) AS Debug_TpsUnitaireTotal_h,
    CAST(ISNULL(LCTE.QuantiteLancee,0)   AS DECIMAL(10,2)) AS Debug_QuantiteLancee,
    CASE WHEN UPPER(LTRIM(RTRIM(ISNULL(LCTE.Remarque1,'')))) LIKE '%RAFALE%' THEN 1 ELSE 0 END AS IsRafale,
    STUFF((
      SELECT ',' + LCTC2.CodeRubrique
      FROM LCTC LCTC2
      WHERE LCTC2.CodeLancement = A.CodeLancement AND LCTC2.TypeRubrique = 'O'
      ORDER BY LCTC2.DateDebutPlanifiee ASC
      FOR XML PATH(''), TYPE
    ).value('.','nvarchar(max)'), 1, 1, '') AS RafalePostes
  FROM ACTIFS A
  INNER JOIN LCTE ON LCTE.CodeLancement = A.CodeLancement
  INNER JOIN LCTC ON LCTC.CodeLancement = LCTE.CodeLancement AND LCTC.CodeRubrique = A.PosteDeCharge AND LCTC.Phase = A.Phase
  OUTER APPLY (
    SELECT ISNULL(SUM(E3.DureeExecution),0) AS TempsExec_h
    FROM ETEMPS E3
    WHERE E3.CodeLanctimprod = A.CodeLancement AND E3.CodePoste = A.PosteDeCharge AND E3.Phase = A.Phase
      AND E3.DateTravail >= DATEADD(day,-90,GETDATE())
  ) TE
  WHERE LCTE.LancementSolde <> 'O' AND LCTC.TypeRubrique = 'O' AND LCTE.CodeLancement LIKE 'LS%'
),
OPS AS (
  SELECT
    LCTE.CodeLancement,
    LCTE.CodeArticle,
    LCTE.Remarque1                    AS Remarque,
    ISNULL(LCTE.QuantiteLancee, 0)    AS QuantiteLancee,
    ISNULL(LCTC.TpsUnitaireTotal, 0)  AS TpsUnitaireTotal,
    LCTC.Phase,
    LCTC.CodeRubrique                 AS PosteDeCharge,
    LCTC.DateDebutPlanifiee           AS DatePhase,
    CASE WHEN UPPER(LTRIM(RTRIM(ISNULL(LCTE.Remarque1,'')))) LIKE '%RAFALE%' THEN 1 ELSE 0 END AS IsRafale,
    STUFF((
      SELECT ',' + LCTC2.CodeRubrique
      FROM LCTC LCTC2
      WHERE LCTC2.CodeLancement = LCTE.CodeLancement AND LCTC2.TypeRubrique = 'O'
      ORDER BY LCTC2.DateDebutPlanifiee ASC
      FOR XML PATH(''), TYPE
    ).value('.','nvarchar(max)'), 1, 1, '') AS RafalePostes
  FROM LCTE
  INNER JOIN LCTC ON LCTC.CodeLancement = LCTE.CodeLancement
  INNER JOIN #CONSO_POOL RC ON RC.CodeLancement = LCTE.CodeLancement
  WHERE LCTE.LancementSolde <> 'O' AND LCTC.TypeRubrique = 'O' AND LCTE.CodeLancement LIKE 'LS%'
),
NON_DEMARREE AS (
  SELECT O.* FROM OPS O
  WHERE NOT EXISTS (
    SELECT 1 FROM ETEMPS E WHERE E.CodeLanctimprod = O.CodeLancement AND E.CodePoste = O.PosteDeCharge AND E.Phase = O.Phase
  )
),
DISPO AS (
  SELECT N.* FROM NON_DEMARREE N
  WHERE NOT EXISTS (
    SELECT 1 FROM OPS P
    WHERE P.CodeLancement = N.CodeLancement AND P.DatePhase < N.DatePhase
      AND NOT EXISTS (
        SELECT 1 FROM ETEMPS E2
        WHERE E2.CodeLanctimprod = P.CodeLancement AND E2.CodePoste = P.PosteDeCharge AND E2.Phase = P.Phase AND E2.ExecutTerminee = 'O'
      )
  )
),
DISPO_AVEC_TEMPS AS (
  SELECT
    D.*,
    CAST((D.TpsUnitaireTotal * D.QuantiteLancee * 60.0) AS DECIMAL(10,2)) AS TempsPrevu,
    CAST(D.TpsUnitaireTotal AS DECIMAL(10,6)) AS Debug_TpsUnitaireTotal_h,
    CAST(D.QuantiteLancee   AS DECIMAL(10,2)) AS Debug_QuantiteLancee,
    CAST(0 AS DECIMAL(10,2)) AS TempsTermine,
    0 AS Debug_EstEnDepassement,
    NULL AS OperateurLabel,
    COALESCE(
      (SELECT MAX(CASE WHEN E.HeureFinExecuto IS NOT NULL
                       THEN DATEADD(MINUTE, E.MinuteFinExecuto, DATEADD(HOUR, E.HeureFinExecuto, CAST(E.DateTravail AS DATETIME)))
                       ELSE CAST(E.DateTravail AS DATETIME) END)
       FROM ETEMPS E
       WHERE E.CodeLanctimprod = D.CodeLancement AND E.ExecutTerminee = 'O' AND E.Phase < D.Phase),
      RC2.DatePremiereConso
    ) AS DispoDepuis,
    CASE
      WHEN EXISTS (SELECT 1 FROM ETEMPS E WHERE E.CodeLanctimprod = D.CodeLancement AND E.ExecutTerminee = 'O' AND E.Phase < D.Phase)
      THEN 'POINTAGE' ELSE 'MAGASIN'
    END AS SourceDate
  FROM DISPO D
  LEFT JOIN #CONSO_POOL RC2 ON RC2.CodeLancement = D.CodeLancement
),
ALL_ROWS AS (
  -- En cours
  SELECT
    CodeLancement, CodeArticle, Remarque, QuantiteLancee, TpsUnitaireTotal,
    PosteDeCharge, Phase, DatePhase, TempsPrevu, TempsTermine,
    Debug_TpsUnitaireTotal_h, Debug_QuantiteLancee, Debug_EstEnDepassement,
    IsRafale, RafalePostes, OperateurLabel,
    NULL AS DispoDepuis, NULL AS SourceDate,
    'ACTIF' AS Statut
  FROM ENCOURS
  UNION ALL
  -- Étagère
  SELECT
    CodeLancement, CodeArticle, Remarque, QuantiteLancee, TpsUnitaireTotal,
    PosteDeCharge, Phase, DatePhase, TempsPrevu, TempsTermine,
    Debug_TpsUnitaireTotal_h, Debug_QuantiteLancee, Debug_EstEnDepassement,
    IsRafale, RafalePostes, OperateurLabel,
    DispoDepuis, SourceDate,
    'DISPO' AS Statut
  FROM DISPO_AVEC_TEMPS
)
SELECT * FROM ALL_ROWS
ORDER BY
  CASE WHEN DatePhase IS NULL THEN 1 ELSE 0 END ASC,
  DatePhase ASC,
  CodeLancement ASC;

DROP TABLE #CONSO_POOL;
    `;

    const result = await pool.request().query(query);
    res.json(injectServerRemarks(result.recordset));
  } catch (err) {
    console.error("GET /encours/pool error:", err.message);
    res.status(500).json({ error: "Erreur serveur", details: err.message });
  }
});

// ============================================================
//  GET /encours/status  →  Vérifie si des lancements sont soldés
//  Query param : ?codes=LS001,LS002,LS003
// ============================================================
router.get("/status", async (req, res) => {
  try {
    const raw = String(req.query.codes || "").trim();
    if (!raw) return res.json([]);

    const codes = Array.from(
      new Set(raw.split(",").map((s) => s.trim()).filter(Boolean))
    ).slice(0, 250);

    const pool   = await getPool();
    const params = codes.map((_, i) => `@c${i}`).join(",");
    const query  = `
SELECT
  CodeLancement,
  CASE WHEN ISNULL(LancementSolde,'') = 'O' THEN 1 ELSE 0 END AS IsClosed
FROM LCTE
WHERE CodeLancement IN (${params})
    `;

    const request = pool.request();
    codes.forEach((c, i) => request.input(`c${i}`, sql.NVarChar, c));
    const result = await request.query(query);
    res.json(result.recordset || []);
  } catch (err) {
    console.error("GET /encours/status error:", err.message);
    res.status(500).json({ error: "Erreur status", details: err.message });
  }
});

// ============================================================
//  GET /encours/alerts  →  Alertes RAFALE (phase suivante non démarrée)
//  Query param : ?poste=TC01
// ============================================================
router.get("/alerts", async (req, res) => {
  try {
    const poste = (req.query.poste || "").trim();
    if (!poste) return res.status(400).json({ error: "Paramètre poste requis" });

    const pool = await getPool();

    const query = `
WITH RAF AS (
  SELECT LCTE.CodeLancement, LCTE.CodeArticle
  FROM LCTE
  WHERE LCTE.LancementSolde <> 'O'
    AND LCTE.CodeLancement LIKE 'LS%'
    AND UPPER(ISNULL(LCTE.Remarque1,'')) LIKE '%RAFALE%'
),
GAMME AS (
  SELECT R.CodeLancement, R.CodeArticle, C.Phase, C.CodeRubrique AS PosteDeCharge, C.DateDebutPlanifiee AS DatePhase
  FROM RAF R
  INNER JOIN LCTC C ON C.CodeLancement = R.CodeLancement
  WHERE C.TypeRubrique = 'O'
),
CIBLE AS (SELECT * FROM GAMME WHERE PosteDeCharge = @poste),
PREV AS (
  SELECT
    C.CodeLancement, C.CodeArticle,
    C.PosteDeCharge AS PosteSuivant,
    C.Phase         AS PhaseSuivant,
    C.DatePhase     AS DateCible,
    P.PrevPoste, P.PrevPhase
  FROM CIBLE C
  OUTER APPLY (
    SELECT TOP 1
      G2.PosteDeCharge AS PrevPoste,
      G2.Phase         AS PrevPhase
    FROM GAMME G2
    WHERE G2.CodeLancement = C.CodeLancement
      AND (
        (C.DatePhase IS NOT NULL AND G2.DatePhase IS NOT NULL AND G2.DatePhase < C.DatePhase) OR
        ((C.DatePhase IS NULL OR G2.DatePhase IS NULL) AND G2.Phase < C.Phase)
      )
    ORDER BY G2.DatePhase DESC, G2.Phase DESC
  ) P
),
OK_PREV_STARTED AS (
  SELECT * FROM PREV
  WHERE PrevPoste IS NOT NULL AND PrevPhase IS NOT NULL
    AND EXISTS (
      SELECT 1 FROM ETEMPS E
      WHERE E.CodeLanctimprod = CodeLancement AND E.CodePoste = PrevPoste AND E.Phase = PrevPhase
    )
)
SELECT
  O.CodeLancement,
  O.CodeArticle,
  O.PrevPoste    AS PosteActuel,
  O.PosteSuivant,
  O.PhaseSuivant AS Phase
FROM OK_PREV_STARTED O
WHERE NOT EXISTS (
  SELECT 1 FROM ETEMPS E
  WHERE E.CodeLanctimprod = O.CodeLancement AND E.CodePoste = O.PosteSuivant AND E.Phase = O.PhaseSuivant
)
AND EXISTS (
  SELECT 1 FROM GAMME P
  WHERE P.CodeLancement = O.CodeLancement
    AND (
      (O.DateCible IS NOT NULL AND P.DatePhase IS NOT NULL AND P.DatePhase < O.DateCible) OR
      ((O.DateCible IS NULL OR P.DatePhase IS NULL) AND P.Phase < O.PhaseSuivant)
    )
    AND NOT EXISTS (
      SELECT 1 FROM ETEMPS E2
      WHERE E2.CodeLanctimprod = P.CodeLancement AND E2.CodePoste = P.PosteDeCharge AND E2.Phase = P.Phase AND E2.ExecutTerminee = 'O'
    )
)
ORDER BY O.CodeLancement ASC;
    `;

    const result = await pool.request().input("poste", sql.NVarChar, poste).query(query);
    res.json(result.recordset || []);
  } catch (err) {
    console.error("GET /encours/alerts error:", err.message);
    res.status(500).json({ error: "Erreur alerts", details: err.message });
  }
});

// ============================================================
//  POST /encours/remarque  →  Sauvegarde une remarque en mémoire RAM
//  Body JSON : { codeLancement: "LS001", remarque: "Texte..." }
// ============================================================
router.post("/remarque", async (req, res) => {
  try {
    const { codeLancement, remarque } = req.body;
    if (!codeLancement) return res.status(400).json({ error: "codeLancement requis" });

    const key = String(codeLancement).trim().toUpperCase();
    if (!global.serverRemarks) global.serverRemarks = {};
    global.serverRemarks[key] = remarque || "";

    console.log(`📝 Remarque sauvegardée : ${key} → "${remarque}"`);
    res.json({ success: true, codeLancement: key, remarque });
  } catch (err) {
    console.error("POST /encours/remarque error:", err.message);
    res.status(500).json({ error: "Erreur sauvegarde remarque" });
  }
});

// ============================================================
//  GET /encours/remarques  →  Liste toutes les remarques en mémoire
// ============================================================
router.get("/remarques", (req, res) => {
  res.json(global.serverRemarks || {});
});


// ============================================================
//  ASSIGNMENTS – persistance SQL (KEP_PLANNING.kep_assignments)
// ============================================================

function rowToAssignment(r) {
  return {
    id:          r.id,
    lancementId: r.lancementId,
    designation: r.designation,
    machineId:   r.machineId,
    ilotId:      r.ilotId,
    dateDebut:   r.dateDebut ? r.dateDebut.toISOString().split("T")[0] : null,
    operateurs:  r.operateurs ? JSON.parse(r.operateurs) : [],
    notes:       r.notes,
    qty:         r.qty,
    dureeMin:    r.dureeMin !== null ? parseFloat(r.dureeMin) : null,
    lancement:   r.lancementJson ? JSON.parse(r.lancementJson) : null,
    machine:     r.machineJson   ? JSON.parse(r.machineJson)   : null,
    ilot:        r.ilotJson      ? JSON.parse(r.ilotJson)      : null,
  };
}

async function readAssignments() {
  try {
    const pool   = await getPlanningPool();
    const result = await pool.request()
      .query("SELECT * FROM kep_assignments ORDER BY createdAt ASC");
    return result.recordset.map(rowToAssignment);
  } catch (e) {
    console.error("readAssignments SQL error:", e.message);
    return [];
  }
}

// GET /assignments
router.get("/assignments", async (req, res) => {
  try { res.json(await readAssignments()); }
  catch (e) { res.status(500).json({ error: e.message }); }
});

// POST /assignments  (body = tableau complet → remplace tout)
router.post("/assignments", express.json(), async (req, res) => {
  const data = req.body;
  if (!Array.isArray(data)) return res.status(400).json({ error: "Array expected" });

  const pool = await getPlanningPool();
  const tx   = new (require("mssql").Transaction)(pool);
  try {
    await tx.begin();
    await new (require("mssql").Request)(tx).query("DELETE FROM kep_assignments");

    for (const a of data) {
      await new (require("mssql").Request)(tx)
        .input("id",            sql.NVarChar(50),  a.id)
        .input("lancementId",   sql.NVarChar(50),  a.lancementId  || "")
        .input("designation",   sql.NVarChar(255), a.designation  || null)
        .input("machineId",     sql.NVarChar(50),  a.machineId    || null)
        .input("ilotId",        sql.NVarChar(50),  a.ilotId       || null)
        .input("dateDebut",     sql.Date,          a.dateDebut ? new Date(a.dateDebut) : null)
        .input("operateurs",    sql.NVarChar(sql.MAX), JSON.stringify(a.operateurs || []))
        .input("notes",         sql.NVarChar(sql.MAX), a.notes    || null)
        .input("qty",           sql.Int,           a.qty          ?? null)
        .input("dureeMin",      sql.Decimal(10,2), a.dureeMin     ?? null)
        .input("lancementJson", sql.NVarChar(sql.MAX), JSON.stringify(a.lancement || null))
        .input("machineJson",   sql.NVarChar(sql.MAX), JSON.stringify(a.machine   || null))
        .input("ilotJson",      sql.NVarChar(sql.MAX), JSON.stringify(a.ilot      || null))
        .query(`
          INSERT INTO kep_assignments
            (id,lancementId,designation,machineId,ilotId,dateDebut,
             operateurs,notes,qty,dureeMin,lancementJson,machineJson,ilotJson)
          VALUES
            (@id,@lancementId,@designation,@machineId,@ilotId,@dateDebut,
             @operateurs,@notes,@qty,@dureeMin,@lancementJson,@machineJson,@ilotJson)
        `);
    }

    await tx.commit();
    res.json({ ok: true, count: data.length });
  } catch (e) {
    await tx.rollback().catch(() => {});
    console.error("POST /assignments error:", e.message);
    res.status(500).json({ error: e.message });
  }
});

// ============================================================
//  ADHÉRENCE AU PLANNING
//  Compare dateDebut planifiée (assignments.json) avec le
//  premier pointage réel dans ETEMPS
// ============================================================
router.get("/adherence", async (req, res) => {
  try {
    const assignments = await readAssignments();
    if (!assignments.length) return res.json([]);

    const pool = await getPool();

    const codes = [...new Set(assignments.map((a) => a.lancementId).filter(Boolean))];
    if (!codes.length) return res.json([]);

    const request = pool.request();
    codes.forEach((code, i) => {
      request.input(`code${i}`, sql.NVarChar(50), code);
    });
    const paramList = codes.map((_, i) => `@code${i}`).join(",");

    const result = await request.query(`
      SELECT
        LTRIM(RTRIM(E.CodeLanctimprod)) AS CodeLancement,
        LTRIM(RTRIM(E.CodePoste))       AS CodePoste,
        MIN(E.DateTravail)              AS PremierPointage
      FROM ETEMPS E
      WHERE LTRIM(RTRIM(E.CodeLanctimprod)) IN (${paramList})
      GROUP BY LTRIM(RTRIM(E.CodeLanctimprod)), LTRIM(RTRIM(E.CodePoste))
    `);

    const pointageMap = {};
    result.recordset.forEach((r) => {
      const key = `${r.CodeLancement}|${r.CodePoste}`;
      pointageMap[key] = r.PremierPointage;
    });

    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const adherence = assignments.map((a) => {
      const poste       = (a.lancement?.poste || a.machine?.poste || "").toUpperCase().trim();
      const lancementId = (a.lancementId || "").trim().toUpperCase();
      const key         = `${lancementId}|${poste}`;
      const premierPointage = pointageMap[key] || null;

      const datePrevu = a.dateDebut ? new Date(a.dateDebut) : null;
      if (datePrevu) datePrevu.setHours(0, 0, 0, 0);

      let retardJours = null;
      let statut;

      if (datePrevu && premierPointage) {
        const dr = new Date(premierPointage);
        dr.setHours(0, 0, 0, 0);
        retardJours = Math.round((dr - datePrevu) / 86400000);
        if (retardJours <= 1)      statut = "a_lheure";
        else if (retardJours <= 3) statut = "leger_retard";
        else                       statut = "en_retard";
      } else if (datePrevu && !premierPointage) {
        const diffFromToday = Math.round((datePrevu - today) / 86400000);
        statut = diffFromToday >= 0 ? "a_venir" : "non_demarre";
      } else if (!datePrevu && premierPointage) {
        statut = "demarre_sans_plan";
      } else {
        statut = "non_planifie";
      }

      return {
        id:           a.id,
        lancementId:  a.lancementId,
        designation:  a.designation,
        ilotId:       a.ilotId,
        ilotNom:      a.ilot?.nom,
        ilotCouleur:  a.ilot?.couleur,
        machineId:    a.machineId,
        machineNom:   a.machine?.nom,
        poste,
        datePrevu:    a.dateDebut || null,
        dateReel:     premierPointage
          ? new Date(premierPointage).toISOString().split("T")[0]
          : null,
        retardJours,
        statut,
      };
    });

    res.json(adherence);
  } catch (e) {
    console.error("Erreur /adherence :", e);
    res.status(500).json({ error: e.message });
  }
});

// ============================================================
//  PERSONNEL – persistance SQL (kep_personnel)
// ============================================================

// GET /personnel
router.get("/personnel", async (req, res) => {
  try {
    const pool   = await getPlanningPool();
    const result = await pool.request()
      .query("SELECT id, nom, poste FROM kep_personnel ORDER BY nom");
    res.json(result.recordset);
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// POST /personnel  (body = tableau complet → remplace tout)
router.post("/personnel", express.json(), async (req, res) => {
  const data = req.body;
  if (!Array.isArray(data)) return res.status(400).json({ error: "Array expected" });

  const pool = await getPlanningPool();
  const tx   = new (require("mssql").Transaction)(pool);
  try {
    await tx.begin();
    await new (require("mssql").Request)(tx).query("DELETE FROM kep_personnel");
    for (const p of data) {
      await new (require("mssql").Request)(tx)
        .input("id",   sql.BigInt,        p.id)
        .input("nom",  sql.NVarChar(100), p.nom)
        .input("poste",sql.NVarChar(100), p.poste || null)
        .query("INSERT INTO kep_personnel (id,nom,poste) VALUES (@id,@nom,@poste)");
    }
    await tx.commit();
    res.json({ ok: true, count: data.length });
  } catch (e) {
    await tx.rollback().catch(() => {});
    res.status(500).json({ error: e.message });
  }
});


// ============================================================
//  HISTORY – historisation SQL (kep_history)
// ============================================================

// GET /history?limit=100
router.get("/history", async (req, res) => {
  try {
    const limit  = Math.min(parseInt(req.query.limit || "100"), 500);
    const pool   = await getPlanningPool();
    const result = await pool.request()
      .input("limit", sql.Int, limit)
      .query(`SELECT TOP (@limit) id,type,lancementId,designation,ts,extraJson
              FROM kep_history ORDER BY ts DESC`);
    const rows = result.recordset.map((r) => ({
      type:        r.type,
      lancementId: r.lancementId,
      designation: r.designation,
      ts:          r.ts,
      ...(r.extraJson ? JSON.parse(r.extraJson) : {}),
    }));
    res.json(rows);
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// POST /history  – ajouter un événement
router.post("/history", express.json(), async (req, res) => {
  const event = req.body;
  if (!event || !event.type) return res.status(400).json({ error: "type required" });
  try {
    const { type, lancementId, designation, ...extra } = event;
    const pool = await getPlanningPool();
    await pool.request()
      .input("type",        sql.NVarChar(50),  type)
      .input("lancementId", sql.NVarChar(50),  lancementId  || null)
      .input("designation", sql.NVarChar(255), designation  || null)
      .input("extraJson",   sql.NVarChar(sql.MAX),
             Object.keys(extra).length ? JSON.stringify(extra) : null)
      .query(`INSERT INTO kep_history (type,lancementId,designation,extraJson)
              VALUES (@type,@lancementId,@designation,@extraJson)`);
    res.json({ ok: true });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// DELETE /history – vider l'historique
router.delete("/history", async (req, res) => {
  try {
    const pool = await getPlanningPool();
    await pool.request().query("DELETE FROM kep_history");
    res.json({ ok: true });
  } catch (e) { res.status(500).json({ error: e.message }); }
});


// ============================================================
//  MÉMOIRE ARTICLE → MACHINE  (apprentissage, SQL kep_memory)
// ============================================================

// GET /memory  – toute la mémoire (format compatible avec l'ancien JSON)
router.get("/memory", async (req, res) => {
  try {
    const pool   = await getPlanningPool();
    const result = await pool.request()
      .query("SELECT * FROM kep_memory ORDER BY count DESC");
    const mem = {};
    result.recordset.forEach((r) => {
      if (!mem[r.codeArticle]) mem[r.codeArticle] = {};
      mem[r.codeArticle][r.machineId] = {
        machineId: r.machineId, machineNom: r.machineNom,
        poste: r.poste, ilotId: r.ilotId, ilotNom: r.ilotNom,
        count: r.count, lastSeen: r.lastSeen,
      };
    });
    res.json(mem);
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// GET /memory/suggest?codeArticle=...
router.get("/memory/suggest", async (req, res) => {
  const { codeArticle } = req.query;
  if (!codeArticle) return res.status(400).json({ error: "codeArticle required" });
  try {
    const pool   = await getPlanningPool();
    const result = await pool.request()
      .input("ca", sql.NVarChar(150), codeArticle)
      .query("SELECT * FROM kep_memory WHERE codeArticle = @ca ORDER BY count DESC");
    if (!result.recordset.length) return res.json({ suggestion: null });
    const all = result.recordset;
    res.json({ suggestion: all[0], allMachines: all });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// POST /memory/learn  – UPSERT apprentissage
router.post("/memory/learn", express.json(), async (req, res) => {
  const { codeArticle, machineId, machineNom, poste, ilotId, ilotNom } = req.body;
  if (!codeArticle || !machineId) return res.status(400).json({ error: "codeArticle + machineId requis" });
  try {
    const pool = await getPlanningPool();
    await pool.request()
      .input("ca",         sql.NVarChar(150), String(codeArticle).trim())
      .input("machineId",  sql.NVarChar(50),  String(machineId).trim())
      .input("machineNom", sql.NVarChar(100), machineNom || null)
      .input("poste",      sql.NVarChar(50),  poste      || null)
      .input("ilotId",     sql.NVarChar(50),  ilotId     || null)
      .input("ilotNom",    sql.NVarChar(200), ilotNom    || null)
      .query(`
        IF EXISTS (SELECT 1 FROM kep_memory WHERE codeArticle=@ca AND machineId=@machineId)
          UPDATE kep_memory
          SET count = count + 1, lastSeen = GETDATE(),
              machineNom=@machineNom, poste=@poste, ilotId=@ilotId, ilotNom=@ilotNom
          WHERE codeArticle=@ca AND machineId=@machineId
        ELSE
          INSERT INTO kep_memory (codeArticle,machineId,machineNom,poste,ilotId,ilotNom,count)
          VALUES (@ca,@machineId,@machineNom,@poste,@ilotId,@ilotNom,1)
      `);
    res.json({ ok: true });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// POST /memory/unlearn  – décrémente ou supprime
router.post("/memory/unlearn", express.json(), async (req, res) => {
  const codeArticle = String(req.body.codeArticle || "").trim();
  const machineId   = String(req.body.machineId   || "").trim();
  if (!codeArticle || !machineId) return res.status(400).json({ error: "codeArticle + machineId requis" });
  try {
    const pool = await getPlanningPool();
    await pool.request()
      .input("ca",        sql.NVarChar(150), codeArticle)
      .input("machineId", sql.NVarChar(50),  machineId)
      .query(`
        UPDATE kep_memory SET count = count - 1
        WHERE codeArticle=@ca AND machineId=@machineId;
        DELETE FROM kep_memory
        WHERE codeArticle=@ca AND machineId=@machineId AND count <= 0;
      `);
    res.json({ ok: true });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// ============================================================
//  SNAPSHOTS – historique des plannings (kep_planning_snapshots)
// ============================================================

async function saveSnapshot(nom, type = "manual") {
  const assignments = await readAssignments();
  const pool        = await getPlanningPool();
  await pool.request()
    .input("nom",          sql.NVarChar(100), nom)
    .input("type",         sql.NVarChar(20),  type)
    .input("snapshotJson", sql.NVarChar(sql.MAX), JSON.stringify(assignments))
    .query(`INSERT INTO kep_planning_snapshots (nom, type, snapshotJson)
            VALUES (@nom, @type, @snapshotJson)`);
}

// GET /snapshots  – liste des snapshots (sans le JSON complet)
router.get("/snapshots", async (req, res) => {
  try {
    const pool   = await getPlanningPool();
    const result = await pool.request().query(
      `SELECT id, nom, type, createdAt,
              LEN(snapshotJson) AS taille
       FROM kep_planning_snapshots
       ORDER BY createdAt DESC`
    );
    res.json(result.recordset);
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// POST /snapshots  – créer un snapshot manuel
router.post("/snapshots", express.json(), async (req, res) => {
  const { nom } = req.body;
  if (!nom) return res.status(400).json({ error: "nom requis" });
  try {
    await saveSnapshot(nom, "manual");
    res.json({ ok: true });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// GET /snapshots/:id  – détail d'un snapshot
router.get("/snapshots/:id", async (req, res) => {
  try {
    const pool   = await getPlanningPool();
    const result = await pool.request()
      .input("id", sql.Int, parseInt(req.params.id))
      .query(`SELECT id, nom, type, createdAt, snapshotJson
              FROM kep_planning_snapshots WHERE id = @id`);
    if (!result.recordset.length) return res.status(404).json({ error: "Snapshot introuvable" });
    const row = result.recordset[0];
    res.json({ ...row, assignments: JSON.parse(row.snapshotJson) });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// DELETE /snapshots/:id
router.delete("/snapshots/:id", async (req, res) => {
  try {
    const pool = await getPlanningPool();
    await pool.request()
      .input("id", sql.Int, parseInt(req.params.id))
      .query("DELETE FROM kep_planning_snapshots WHERE id = @id");
    res.json({ ok: true });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// ============================================================
//  SYNC DIAPASON – retire les lancements clôturés du planning
// ============================================================
router.post("/assignments/sync", async (req, res) => {
  try {
    const assignments = await readAssignments();
    if (!assignments.length) return res.json({ removed: [] });

    const codes = [...new Set(assignments.map(a => a.lancementId).filter(Boolean))];
    const erpPool = await getPool();
    const req2    = erpPool.request();
    codes.forEach((c, i) => req2.input(`c${i}`, sql.NVarChar(50), c));
    const paramList = codes.map((_, i) => `@c${i}`).join(",");

    const result = await req2.query(`
      SELECT CodeLancement, ISNULL(LancementSolde,'N') AS Solde
      FROM LCTE
      WHERE CodeLancement IN (${paramList})
    `);

    const soldees = new Set(
      result.recordset
        .filter(r => r.Solde === "O")
        .map(r => r.CodeLancement.trim())
    );

    if (!soldees.size) return res.json({ removed: [] });

    const toRemove = assignments.filter(a => soldees.has((a.lancementId || "").trim()));
    const toKeep   = assignments.filter(a => !soldees.has((a.lancementId || "").trim()));

    // Sauvegarder via la route POST (remplace tout)
    const planPool = await getPlanningPool();
    const tx = new (require("mssql").Transaction)(planPool);
    await tx.begin();
    await new (require("mssql").Request)(tx).query("DELETE FROM kep_assignments");
    for (const a of toKeep) {
      await new (require("mssql").Request)(tx)
        .input("id",            sql.NVarChar(50),  a.id)
        .input("lancementId",   sql.NVarChar(50),  a.lancementId  || "")
        .input("designation",   sql.NVarChar(255), a.designation  || null)
        .input("machineId",     sql.NVarChar(50),  a.machineId    || null)
        .input("ilotId",        sql.NVarChar(50),  a.ilotId       || null)
        .input("dateDebut",     sql.Date,          a.dateDebut ? new Date(a.dateDebut) : null)
        .input("operateurs",    sql.NVarChar(sql.MAX), JSON.stringify(a.operateurs || []))
        .input("notes",         sql.NVarChar(sql.MAX), a.notes    || null)
        .input("qty",           sql.Int,           a.qty          ?? null)
        .input("dureeMin",      sql.Decimal(10,2), a.dureeMin     ?? null)
        .input("lancementJson", sql.NVarChar(sql.MAX), JSON.stringify(a.lancement || null))
        .input("machineJson",   sql.NVarChar(sql.MAX), JSON.stringify(a.machine   || null))
        .input("ilotJson",      sql.NVarChar(sql.MAX), JSON.stringify(a.ilot      || null))
        .query(`INSERT INTO kep_assignments
          (id,lancementId,designation,machineId,ilotId,dateDebut,
           operateurs,notes,qty,dureeMin,lancementJson,machineJson,ilotJson)
          VALUES
          (@id,@lancementId,@designation,@machineId,@ilotId,@dateDebut,
           @operateurs,@notes,@qty,@dureeMin,@lancementJson,@machineJson,@ilotJson)`);
    }
    await tx.commit();

    res.json({ removed: toRemove.map(a => ({ id: a.id, lancementId: a.lancementId })) });
  } catch (e) {
    console.error("Erreur /assignments/sync :", e.message);
    res.status(500).json({ error: e.message });
  }
});

// ============================================================
//  EXPORT EXCEL
// ============================================================
router.get("/assignments/export", async (req, res) => {
  try {
    const XLSX        = require("xlsx");
    const assignments = await readAssignments();

    const rows = assignments.map(a => ({
      "Lancement":      a.lancementId,
      "Désignation":    a.designation,
      "Îlot":           a.ilot?.nom  || a.ilotId,
      "Machine":        a.machine?.nom || a.machineId,
      "Poste":          a.lancement?.poste || "",
      "Date début":     a.dateDebut || "",
      "Quantité":       a.qty || "",
      "Durée (min)":    a.dureeMin || "",
      "Opérateurs":     (a.operateurs || []).join(", "),
      "Notes":          a.notes || "",
    }));

    const wb = XLSX.utils.book_new();
    const ws = XLSX.utils.json_to_sheet(rows);

    // Largeurs colonnes
    ws["!cols"] = [
      { wch: 14 }, { wch: 28 }, { wch: 24 }, { wch: 18 },
      { wch: 10 }, { wch: 12 }, { wch: 10 }, { wch: 12 },
      { wch: 24 }, { wch: 30 },
    ];

    XLSX.utils.book_append_sheet(wb, ws, "Planning");
    const buf = XLSX.write(wb, { type: "buffer", bookType: "xlsx" });

    const date = new Date().toISOString().slice(0,10);
    res.setHeader("Content-Disposition", `attachment; filename="planning_${date}.xlsx"`);
    res.setHeader("Content-Type", "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");
    res.send(buf);
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// ============================================================
//  CONFIG ÎLOTS – paramétrage persisté dans kep_config
// ============================================================

async function ensureConfigTable(pool) {
  await pool.request().query(`
    IF NOT EXISTS (SELECT 1 FROM sys.tables WHERE name = 'kep_config')
    CREATE TABLE kep_config (
      configKey NVARCHAR(100) PRIMARY KEY,
      configJson NVARCHAR(MAX),
      updatedAt DATETIME DEFAULT GETDATE()
    )
  `);
}

// GET /config
router.get("/config", async (req, res) => {
  try {
    const pool = await getPlanningPool();
    await ensureConfigTable(pool);
    const result = await pool.request()
      .input("key", sql.NVarChar(100), "ILOTS_CONFIG")
      .query("SELECT configJson FROM kep_config WHERE configKey = @key");
    if (result.recordset.length > 0) {
      res.json(JSON.parse(result.recordset[0].configJson));
    } else {
      res.json(null);
    }
  } catch (e) {
    console.error("GET /config error:", e.message);
    res.json(null);
  }
});

// PUT /config
router.put("/config", express.json(), async (req, res) => {
  const { key, value } = req.body || {};
  if (!key || !value) return res.status(400).json({ error: "key + value requis" });
  try {
    const pool = await getPlanningPool();
    await ensureConfigTable(pool);
    await pool.request()
      .input("key", sql.NVarChar(100), key)
      .input("val", sql.NVarChar(sql.MAX), JSON.stringify(value))
      .query(`
        IF EXISTS (SELECT 1 FROM kep_config WHERE configKey = @key)
          UPDATE kep_config SET configJson = @val, updatedAt = GETDATE() WHERE configKey = @key
        ELSE
          INSERT INTO kep_config (configKey, configJson) VALUES (@key, @val)
      `);
    res.json({ ok: true });
  } catch (e) {
    console.error("PUT /config error:", e.message);
    res.status(500).json({ error: e.message });
  }
});

// ── Plans DT ─────────────────────────────────────────────────────────────────
const DT_INDUS_ROOT = path.resolve("P:\\DT_INDUS");

// Scan récursif d'un répertoire, collecte tous les PDFs trouvés
function collectPdfs(dir, clientDir, out) {
  let entries;
  try { entries = fs.readdirSync(dir, { withFileTypes: true }); }
  catch { return; }
  for (const e of entries) {
    const full = path.join(dir, e.name);
    if (e.isDirectory()) {
      collectPdfs(full, clientDir, out);
    } else if (/\.pdf$/i.test(e.name)) {
      out.push({
        clientDir,
        filename: e.name,
        label:    `${clientDir} › ${path.relative(path.join(DT_INDUS_ROOT, clientDir), full)}`,
        relPath:  path.relative(DT_INDUS_ROOT, full),
      });
    }
  }
}

// Cherche dans TOUS les dossiers clients de DT_INDUS un sous-dossier portant le code article,
// puis collecte récursivement tous les PDFs trouvés dedans.
function findAllArticlePdfs(codeArticle) {
  const found = [];
  let clients;
  try {
    clients = fs.readdirSync(DT_INDUS_ROOT, { withFileTypes: true })
      .filter((e) => e.isDirectory())
      .map((e) => e.name);
  } catch { return found; }

  for (const client of clients) {
    const artDir = path.join(DT_INDUS_ROOT, client, codeArticle);
    if (fs.existsSync(artDir)) collectPdfs(artDir, client, found);
  }
  return found;
}

// GET /plans/:codeArticle  →  liste tous les PDFs liés à l'article (scan récursif)
router.get("/plans/:codeArticle", (req, res) => {
  const art = (req.params.codeArticle || "").trim().toUpperCase();
  if (art.length < 3) return res.status(400).json({ error: "Code article invalide" });
  try {
    const files = findAllArticlePdfs(art);
    if (files.length === 0)
      return res.status(404).json({ error: "Aucun plan trouvé", codeArticle: art });
    res.json({ codeArticle: art, files });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

// GET /plans/:codeArticle/file?p=relPath  →  stream un PDF
// relPath est relatif à DT_INDUS_ROOT, retourné par la route ci-dessus
router.get("/plans/:codeArticle/file", (req, res) => {
  const relPath = (req.query.p || "").trim();
  if (!relPath || !/\.pdf$/i.test(relPath))
    return res.status(400).json({ error: "Paramètre p (chemin relatif PDF) manquant ou invalide" });

  const abs = path.resolve(DT_INDUS_ROOT, relPath);
  if (!abs.startsWith(DT_INDUS_ROOT))
    return res.status(403).json({ error: "Accès refusé" });

  try {
    if (!fs.existsSync(abs)) return res.status(404).json({ error: "Fichier introuvable" });
    const fname = path.basename(abs);
    res.setHeader("Content-Type", "application/pdf");
    res.setHeader("Content-Disposition", `inline; filename="${encodeURIComponent(fname)}"`);
    fs.createReadStream(abs).pipe(res);
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

// ── Kelio (SQL direct KEP_KELIO_DB) ─────────────────────────────────────────
const { getKelioPool } = require("../config/kelioDb");

// GET /kelio/salaries
router.get("/kelio/salaries", async (req, res) => {
  try {
    const kPool = await getKelioPool();
    const result = await kPool.request().query(`
      SELECT
        employee_key  AS id,
        matricule,
        nom, prenom, nom_complet AS nomComplet,
        site, section,
        CAST(actif AS INT) AS actif,
        horaire_code AS horaireCode, horaire_lib AS horaire,
        contrat_type AS contratType,
        poste
      FROM kelio_salaries
      WHERE actif = 1
        AND site NOT IN ('ANCIEN')
        AND site IS NOT NULL
      ORDER BY nom, prenom
    `);
    res.json({ total: result.recordset.length, data: result.recordset });
  } catch (e) {
    res.status(503).json({ error: `KEP_KELIO_DB inaccessible : ${e.message}` });
  }
});

// GET /kelio/absences?start=YYYY-MM-DD&end=YYYY-MM-DD
router.get("/kelio/absences", async (req, res) => {
  try {
    const start   = req.query.start || new Date(Date.now() - 7  * 86400000).toISOString().slice(0, 10);
    const end     = req.query.end   || new Date(Date.now() + 14 * 86400000).toISOString().slice(0, 10);
    const kPool   = await getKelioPool();
    const r       = kPool.request();
    r.input("start", start);
    r.input("end",   end);
    const result  = await r.query(`
      SELECT
        employee_key AS employeeId,
        type_code    AS typeCode,
        type_lib     AS typeLib,
        CONVERT(varchar, date_debut, 23) AS dateDebut,
        CONVERT(varchar, date_fin,   23) AS dateFin,
        duree_heures AS dureeHeures,
        duree_jours  AS dureeJours,
        site
      FROM kelio_absences
      WHERE date_fin  >= @start
        AND date_debut <= @end
      ORDER BY date_debut
    `);
    res.json({ total: result.recordset.length, data: result.recordset });
  } catch (e) {
    res.status(503).json({ error: `KEP_KELIO_DB inaccessible : ${e.message}` });
  }
});

// 404 fallback
router.use((req, res) => {
  res.status(404).json({ error: `Route inconnue : ${req.method} ${req.path}` });
});

module.exports = { router, saveSnapshot };
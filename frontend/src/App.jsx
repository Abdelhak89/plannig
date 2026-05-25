import React, { useState, useEffect, useCallback, useMemo } from "react";
import {
  ILOTS_CONFIG,
  EQUIPE_CONFIGS,
  POSTES_FILTRES,
  API_BASE,
} from "./config";
import { getWeekDays } from "./utils";
import usePool from "./hooks/usePool";

import ConfigEquipe from "./views/ConfigEquipe";
import IlotsView from "./views/IlotsView";
import PlanningView from "./views/PlanningView";
import RecapView from "./views/RecapView";
import HistoryView from "./views/HistoryView";
import AdherenceView from "./views/AdherenceView";
import SnapshotsView from "./views/SnapshotsView";
import ParametrageView from "./views/ParametrageView";
import AffiliationsView from "./views/AffiliationsView";
import PrintableView from "./views/PrintableView";
import Sidebar from "./components/Sidebar";
import AssignmentModal from "./components/AssignmentModal";
import PlanModal from "./components/PlanModal";

// ── Composant Personnel Popover ──────────────────────────────────────────────
function PersonnelPopover({ personnel, onPersonnelChange, postesFiltres }) {
  const [open, setOpen] = useState(false);
  const [nom, setNom] = useState("");
  const [poste, setPoste] = useState("");

  const add = () => {
    if (!nom.trim()) return;
    onPersonnelChange([
      ...personnel,
      { id: Date.now(), nom: nom.trim(), poste: poste.trim() },
    ]);
    setNom("");
  };

  const remove = (id) =>
    onPersonnelChange(personnel.filter((p) => p.id !== id));

  return (
    <div style={{ position: "relative" }}>
      <button
        onClick={() => setOpen(!open)}
        title="Gérer le personnel"
        style={{
          padding: "6px 12px",
          borderRadius: 7,
          border: "1px solid #334155",
          background: open ? "#1e293b" : "transparent",
          color: open ? "#fff" : "#94a3b8",
          cursor: "pointer",
          fontSize: 12,
          fontWeight: 700,
          display: "flex",
          alignItems: "center",
          gap: 6,
        }}
      >
        👥 <span style={{ fontSize: 11 }}>{personnel.length}</span>
      </button>

      {open && (
        <div
          style={{
            position: "absolute",
            top: "calc(100% + 8px)",
            right: 0,
            width: 300,
            background: "#fff",
            borderRadius: 12,
            border: "1px solid #e5e7eb",
            boxShadow: "0 8px 30px rgba(0,0,0,0.15)",
            zIndex: 999,
            overflow: "hidden",
          }}
        >
          <div
            style={{
              padding: "10px 14px",
              background: "#f8fafc",
              borderBottom: "1px solid #e5e7eb",
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
            }}
          >
            <span style={{ fontWeight: 800, fontSize: 13, color: "#1e293b" }}>
              👥 Personnel
            </span>
            <button
              onClick={() => setOpen(false)}
              style={{
                background: "none",
                border: "none",
                cursor: "pointer",
                color: "#94a3b8",
                fontSize: 16,
              }}
            >
              ✕
            </button>
          </div>

          <div style={{ padding: 12 }}>
            <div style={{ display: "flex", gap: 5, marginBottom: 10 }}>
              <input
                value={nom}
                onChange={(e) => setNom(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && add()}
                placeholder="Nom prénom"
                style={{
                  flex: 1,
                  border: "1.5px solid #e5e7eb",
                  borderRadius: 7,
                  padding: "6px 9px",
                  fontSize: 11,
                  outline: "none",
                }}
              />
              <button
                onClick={add}
                style={{
                  background: "#0ea5e9",
                  color: "#fff",
                  border: "none",
                  borderRadius: 7,
                  padding: "6px 10px",
                  fontWeight: 700,
                  fontSize: 12,
                  cursor: "pointer",
                }}
              >
                +
              </button>
            </div>
            <select
              value={poste}
              onChange={(e) => setPoste(e.target.value)}
              style={{
                width: "100%",
                border: "1.5px solid #e5e7eb",
                borderRadius: 7,
                padding: "6px 8px",
                fontSize: 11,
                outline: "none",
                marginBottom: 10,
              }}
            >
              <option value="">Tous postes</option>
              {postesFiltres?.map((f) => (
                <option key={f.label} value={f.label}>
                  {f.label}
                </option>
              ))}
            </select>

            <div
              style={{
                maxHeight: 220,
                overflowY: "auto",
                display: "flex",
                flexDirection: "column",
                gap: 4,
              }}
            >
              {personnel.length === 0 && (
                <div
                  style={{
                    fontSize: 11,
                    color: "#94a3b8",
                    textAlign: "center",
                    padding: 12,
                  }}
                >
                  Aucun personnel
                </div>
              )}
              {personnel.map((p) => (
                <div
                  key={p.id}
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                    background: "#f8fafc",
                    borderRadius: 7,
                    padding: "6px 10px",
                    border: "1px solid #e5e7eb",
                  }}
                >
                  <div>
                    <div
                      style={{
                        fontSize: 12,
                        fontWeight: 700,
                        color: "#1e293b",
                      }}
                    >
                      {p.nom}
                    </div>
                    {p.poste && (
                      <div
                        style={{
                          fontSize: 10,
                          color: "#0ea5e9",
                          fontFamily: "monospace",
                        }}
                      >
                        {p.poste}
                      </div>
                    )}
                  </div>
                  <button
                    onClick={() => remove(p.id)}
                    style={{
                      background: "none",
                      border: "none",
                      cursor: "pointer",
                      color: "#ef4444",
                      fontSize: 16,
                    }}
                  >
                    ✕
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default function App() {
  const [equipe, setEquipe] = useState(
    () => localStorage.getItem("kep_equipe") || "journee"
  );

  const handleEquipeChange = (key) => {
    setEquipe(key);
    localStorage.setItem("kep_equipe", key);
  };
  const [view, setView] = useState("ilots");

  // Config îlots : chargée depuis le backend, fallback sur le fichier hardcodé
  const [ilotsConfig, setIlotsConfig] = useState(ILOTS_CONFIG);
  useEffect(() => {
    fetch(`${API_BASE}/encours/config`)
      .then((r) => r.json())
      .then((data) => { if (Array.isArray(data) && data.length > 0) setIlotsConfig(data); })
      .catch(() => {});
  }, []);

  const [weekStart, setWeekStart] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() - d.getDay() + 1);
    return d.toISOString().split("T")[0];
  });
  const [weekCount, setWeekCount] = useState(7);

  const { data: pool, loading, error, refetch } = usePool();
  const [assignments, setAssignments] = useState([]);
  const [assignmentsLoaded, setAssignmentsLoaded] = useState(false);
  const [syncStatus, setSyncStatus] = useState("idle");

  const [memory, setMemory] = useState({});
  useEffect(() => {
    fetch(`${API_BASE}/encours/memory`)
      .then((r) => r.json())
      .then((d) => { if (d && typeof d === "object") setMemory(d); })
      .catch(() => {});
  }, []);

  useEffect(() => {
    fetch(`${API_BASE}/encours/assignments`)
      .then((r) => r.json())
      .then((data) => {
        if (Array.isArray(data)) setAssignments(data);
        setAssignmentsLoaded(true);
      })
      .catch(() => setAssignmentsLoaded(true));
  }, []);

  useEffect(() => {
    if (!assignmentsLoaded) return;
    setSyncStatus("saving");
    fetch(`${API_BASE}/encours/assignments`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(assignments),
    })
      .then((r) => {
        if (!r.ok) throw new Error("Erreur serveur");
        setSyncStatus("success");
        setTimeout(() => setSyncStatus("idle"), 2000);
      })
      .catch(() => setSyncStatus("error"));
  }, [assignments, assignmentsLoaded]);

  const [personnel, setPersonnel] = useState([]);
  const [personnelLoaded, setPersonnelLoaded] = useState(false);

  useEffect(() => {
    fetch(`${API_BASE}/encours/personnel`)
      .then((r) => r.json())
      .then((data) => {
        if (Array.isArray(data)) setPersonnel(data);
        setPersonnelLoaded(true);
      })
      .catch(() => setPersonnelLoaded(true));
  }, []);

  useEffect(() => {
    if (!personnelLoaded) return;
    fetch(`${API_BASE}/encours/personnel`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(personnel),
    }).catch((e) => console.warn("Sauvegarde personnel échouée :", e));
  }, [personnel, personnelLoaded]);

  const logHistory = useCallback((event) => {
    fetch(`${API_BASE}/encours/history`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(event),
    }).catch(() => {});
  }, []);

  const handleNoteChange = (assignmentId, note) => {
    setAssignments((prev) =>
      prev.map((a) => (a.id === assignmentId ? { ...a, notes: note } : a))
    );
  };

  const handleAutoplan = useCallback((ilot) => {
    const postesIlot = new Set(ilot.postesDeCharge || []);
    const equipes = ilot.equipes || (ilot.equipe ? [ilot.equipe] : ["journee"]);
    // capacité hebdomadaire = somme(heuresJour × joursParSemaine) pour tous les régimes de l'îlot
    const totalH = equipes.reduce((s, e) => {
      const cfg = EQUIPE_CONFIGS[e];
      return cfg ? s + cfg.heuresJour * (cfg.joursParSemaine ?? 5) : s;
    }, 0) || 50;
    const maxMin = totalH * 60;

    const candidats = pool
      .filter((l) => postesIlot.has(l.poste) && !assignments.some((a) => a.lancementId === l.id))
      .sort((a, b) => {
        const da = a.dispoDepuis || a.datePhase || "9999";
        const db = b.dispoDepuis || b.datePhase || "9999";
        return da < db ? -1 : da > db ? 1 : 0;
      });

    if (candidats.length === 0) {
      alert(`Aucun lancement disponible à planifier pour ${ilot.nom}`);
      return;
    }

    const machinesByPoste = {};
    (ilot.groupes || []).forEach((g) =>
      g.machines.forEach((m) => {
        if (!m.disponible) return;
        if (!machinesByPoste[m.poste]) machinesByPoste[m.poste] = [];
        machinesByPoste[m.poste].push(m);
      })
    );

    // charge accumulée par machine (minutes)
    const machineLoad = {};
    Object.values(machinesByPoste).flat().forEach((m) => { machineLoad[m.id] = 0; });

    const today = new Date().toISOString().split("T")[0];
    const newAssigns = [];
    let counter = 0;

    const byPoste = {};
    candidats.forEach((l) => {
      if (!byPoste[l.poste]) byPoste[l.poste] = [];
      byPoste[l.poste].push(l);
    });

    Object.entries(byPoste).forEach(([poste, lancements]) => {
      const machines = machinesByPoste[poste] || [];
      if (!machines.length) return;

      lancements.forEach((l) => {
        const qty = l.qte || 0;
        const dureeMin = l.tpsUnitaire > 0
          ? Math.round(l.tpsUnitaire * qty * 60)
          : l.tempsPrevu || 0;

        // machines eligibles : charge + durée <= maxMin (ou durée inconnue → on accepte quand même)
        const eligible = dureeMin > 0
          ? machines.filter((m) => (machineLoad[m.id] || 0) + dureeMin <= maxMin)
          : machines;

        if (!eligible.length) return; // toutes les machines sont pleines

        // machine la moins chargée parmi les eligibles
        const machine = eligible.reduce((best, m) =>
          (machineLoad[m.id] || 0) < (machineLoad[best.id] || 0) ? m : best
        );

        machineLoad[machine.id] = (machineLoad[machine.id] || 0) + dureeMin;

        newAssigns.push({
          id: `A-auto-${Date.now()}-${counter++}`,
          lancementId: l.id,
          designation: l.designation,
          machineId: machine.id,
          ilotId: ilot.id,
          lancement: l,
          machine,
          ilot,
          dateDebut: today,
          operateurs: [],
          notes: "",
          qty,
          dureeMin,
        });
      });
    });

    if (!newAssigns.length) {
      alert(`Aucune machine disponible pour les postes de ${ilot.nom}`);
      return;
    }

    setAssignments((prev) => [...prev, ...newAssigns]);
    logHistory({ type: "AUTO_PLAN", designation: `Auto-plan ${ilot.nom} : ${newAssigns.length} lancement(s)` });
  }, [pool, assignments, logHistory]);

  const handleClearIlot = (ilotId, ilotNom) => {
    if (!window.confirm(`Vider l'îlot "${ilotNom}" du planning ?`)) return;
    setAssignments((prev) => prev.filter((a) => a.ilotId !== ilotId));
  };

  const [draggedLancement, setDraggedLancement] = useState(null);
  const [modalData, setModalData] = useState(null);
  const [planModal, setPlanModal] = useState(null); // { codeArticle, designation }
  const [ilotPicker, setIlotPicker] = useState(null); // { lancement, ilots[] }

  const handleOpenPlans = useCallback((codeArticle, designation) => {
    setPlanModal({ codeArticle, designation });
  }, []);

  const handleAssignMachine = useCallback((lancement, machine, ilot) => {
    const today = new Date().toISOString().split("T")[0];
    const qty = lancement.qte || 0;
    const dureeMin = lancement.tpsUnitaire > 0
      ? Math.round(lancement.tpsUnitaire * qty * 60)
      : lancement.tempsPrevu || 0;

    setAssignments((prev) => [
      ...prev,
      {
        id: `A-${Date.now()}`,
        lancementId: lancement.id,
        designation: lancement.designation,
        machineId: machine.id,
        ilotId: ilot.id,
        lancement,
        machine,
        ilot,
        dateDebut: today,
        operateurs: [],
        notes: "",
        qty,
        dureeMin,
      },
    ]);

    const artKey = lancement.codeArticle || lancement.id;
    setMemory((prev) => {
      const prevArt = prev[artKey] || {};
      const prevMach = prevArt[machine.id] || {
        machineId: machine.id, machineNom: machine.nom,
        poste: machine.poste, ilotId: ilot.id, ilotNom: ilot.nom, count: 0,
      };
      return {
        ...prev,
        [artKey]: { ...prevArt, [machine.id]: { ...prevMach, count: prevMach.count + 1, lastSeen: new Date().toISOString() } },
      };
    });

    fetch(`${API_BASE}/encours/memory/learn`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        codeArticle: artKey,
        machineId: machine.id,
        machineNom: machine.nom,
        poste: machine.poste,
        ilotId: ilot.id,
        ilotNom: ilot.nom,
      }),
    }).catch(() => {});

    logHistory({ type: "AFFECTATION", lancementId: lancement.id, designation: lancement.designation });
  }, [logHistory]);

  const handleAssignFromSidebar = useCallback((lancement) => {
    const compatible = ilotsConfig.filter((ilot) =>
      (ilot.postesDeCharge || []).includes(lancement.poste)
    );
    if (compatible.length === 0) return; // aucun îlot compatible
    if (compatible.length === 1) {
      setModalData({ lancement, machine: null, ilot: compatible[0], editId: null });
    } else {
      setIlotPicker({ lancement, ilots: compatible });
    }
  }, [ilotsConfig]);
  const [search, setSearch] = useState("");
  const [filterStatut, setFilterStatut] = useState("tous");
  const [filterPoste, setFilterPoste] = useState("tous");

  const handleFilterPoste = (poste) => {
    setFilterPoste(poste);
    if (poste !== "tous") setView("planning");
  };

  // ── Filtrage Dynamique des Îlots ──────────────────────────────────────────
  const filteredIlots = useMemo(() => {
    if (filterPoste === "tous") return ilotsConfig;

    const groupe = POSTES_FILTRES.find((f) => f.label === filterPoste);
    const postesActifs = new Set(groupe ? groupe.postes : [filterPoste]);

    return ilotsConfig.map((ilot) => {
      const groupesFiltres = (ilot.groupes || [])
        .map((g) => ({
          ...g,
          machines: (g.machines || []).filter((m) => {
            const machinePostes = m.postes || [m.poste];
            return machinePostes.some((p) => postesActifs.has(p));
          }),
        }))
        .filter((g) => g.machines.length > 0);

      if (groupesFiltres.length === 0) return null;
      return { ...ilot, groupes: groupesFiltres };
    }).filter(Boolean);
  }, [filterPoste, ilotsConfig]);

  const encoursNonPlaces = useMemo(() => {
    const manualIds = new Set(assignments.map((a) => a.lancementId));
    return pool.filter((l) => l.statut === "encours" && !manualIds.has(l.id));
  }, [pool, assignments]);

  const assignedIds = new Set([
    ...assignments.map((a) => a.lancementId),
    ...encoursNonPlaces.map((l) => l.id),
  ]);

  // Enrichit chaque affectation avec les données fraîches du pool :
  // statut ERP, avancement, tpsUnitaire à jour, dureeMin recalculée.
  // Les données de planification (dateDebut, opérateurs, notes, qty) sont conservées.
  const assignmentsEnrichis = useMemo(() => {
    const poolMap = {};
    pool.forEach((l) => {
      poolMap[`${l.id}|${l.poste}|${l.phase}`] = l;
    });

    return assignments.map((a) => {
      const poste = (a.lancement?.poste || "").trim();
      const phase = (a.lancement?.phase || "").trim();
      const fresh =
        poolMap[`${a.lancementId}|${poste}|${phase}`] ||
        pool.find((l) => l.id === a.lancementId) ||
        null;

      if (!fresh) return a; // lancement clôturé : garde l'ancienne snapshot

      const qty = a.qty ?? fresh.qte;
      const dureeMin =
        fresh.tpsUnitaire > 0
          ? Math.round(fresh.tpsUnitaire * qty * 60)
          : a.dureeMin || fresh.tempsPrevu || 0;

      return { ...a, lancement: fresh, dureeMin };
    });
  }, [assignments, pool]);

  const planningAssignments = useMemo(() => {
    if (filterPoste === "tous") return assignmentsEnrichis;
    const ids = new Set();
    filteredIlots.forEach((ilot) =>
      (ilot.groupes || []).forEach((g) =>
        (g.machines || []).forEach((m) => ids.add(m.id))
      )
    );
    return assignmentsEnrichis.filter((a) => ids.has(a.machineId));
  }, [filterPoste, filteredIlots, assignmentsEnrichis]);

  const equipeConfig = EQUIPE_CONFIGS[equipe] || EQUIPE_CONFIGS["journee"];
  const weekDays = getWeekDays(new Date(weekStart), weekCount);
  const allPostes = [
    ...new Set(pool.map((l) => l.poste).filter(Boolean)),
  ].sort();

  const filtered = pool.filter((l) => {
    if (filterStatut !== "tous" && l.statut !== filterStatut) return false;
    if (filterPoste !== "tous") {
      const groupe = POSTES_FILTRES.find((f) => f.label === filterPoste);
      const postesActifs = groupe ? groupe.postes : [filterPoste];
      if (!postesActifs.includes(l.poste)) return false;
    }
    if (search) {
      const s = search.toLowerCase();
      return (
        l.id.toLowerCase().includes(s) ||
        l.designation.toLowerCase().includes(s) ||
        l.poste?.toLowerCase().includes(s)
      );
    }
    return true;
  });

  const sortByDate = (arr, usePhase = false) =>
    [...arr].sort((a, b) => {
      const d1 = usePhase
        ? a.datePhase || a.dispoDepuis
        : a.dispoDepuis || a.datePhase;
      const d2 = usePhase
        ? b.datePhase || b.dispoDepuis
        : b.dispoDepuis || b.datePhase;
      return (
        (d1 ? new Date(d1) : new Date(9999, 0)) -
        (d2 ? new Date(d2) : new Date(9999, 0))
      );
    });

  const nonAffectes = filtered.filter((l) => !assignedIds.has(l.id));
  const sidebarItems = [
    ...sortByDate(
      nonAffectes.filter((l) => l.statut === "encours" && l.isRafale),
      true,
    ),
    ...sortByDate(
      nonAffectes.filter((l) => l.statut === "encours" && !l.isRafale),
      true,
    ),
    ...sortByDate(
      nonAffectes.filter((l) => l.statut === "etagere" && l.isRafale),
    ),
    ...sortByDate(
      nonAffectes.filter((l) => l.statut === "etagere" && !l.isRafale),
    ),
  ];

  const affectes = filtered.filter((l) => assignedIds.has(l.id));

  const handleDragStart = (e, lancement) => {
    setDraggedLancement(lancement);
    e.dataTransfer.effectAllowed = "move";
  };

  const handleDrop = (e, machine, ilot) => {
    e.preventDefault();
    if (!draggedLancement || !machine.disponible) return;
    setModalData({
      lancement: draggedLancement,
      machine,
      ilot,
      editId: null,
      editData: null,
    });
    setDraggedLancement(null);
  };

  const handleDropOnIlot = (e, ilot) => {
    e.preventDefault();
    if (!draggedLancement) return;
    setModalData({
      lancement: draggedLancement,
      machine: null,   // sélectionné dans le modal
      ilot,
      editId: null,
      editData: null,
    });
    setDraggedLancement(null);
  };

  const handleConfirm = (extra) => {
    const { lancement, ilot, editId } = modalData;
    const machine = extra.selectedMachine || modalData.machine;
    if (editId) {
      setAssignments((list) =>
        list.map((a) => (a.id === editId ? { ...a, ...extra } : a)),
      );
    } else {
      const newId = `A-${Date.now()}`;
      setAssignments((list) => [
        ...list,
        {
          id: newId,
          lancementId: lancement.id,
          designation: lancement.designation,
          machineId: machine.id,
          ilotId: ilot.id,
          lancement,
          machine,
          ilot,
          ...extra,
        },
      ]);
      fetch(`${API_BASE}/encours/memory/learn`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          codeArticle: lancement.codeArticle || lancement.id,
          machineId: machine.id,
          machineNom: machine.nom,
          poste: machine.poste,
          ilotId: ilot.id,
          ilotNom: ilot.nom,
        }),
      }).catch(() => {});
    }
    setModalData(null);
  };

  const removeAssignment = (id) => {
    const a = assignments.find((x) => x.id === id);
    if (!a) return;

    logHistory({
      type: "SUPPRESSION",
      lancementId: a.lancementId,
      designation: a.designation,
    });

    const cArt = a.lancement?.codeArticle || a.codeArticle || a.lancementId;
    const mId = a.machineId || a.machine?.id;

    if (cArt && mId) {
      fetch(`${API_BASE}/encours/memory/unlearn`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          codeArticle: String(cArt),
          machineId: String(mId),
        }),
      }).catch((e) => console.warn("Erreur unlearn :", e));
    }

    setAssignments((prev) => prev.filter((x) => x.id !== id));
  };

  const editAssignment = (a) =>
    setModalData({
      lancement: a.lancement,
      machine: a.machine,
      ilot: a.ilot,
      editId: a.id,
      editData: a,
    });

  return (
    <>
    <div
      id="app-main"
      style={{
        display: "flex",
        flexDirection: "column",
        height: "100vh",
        overflow: "hidden",
      }}
    >
      {/* TOPBAR */}
      <div style={{
        background: "linear-gradient(135deg, #0f172a 0%, #1e293b 100%)",
        padding: "0 24px",
        display: "flex",
        alignItems: "center",
        gap: 0,
        height: 70,
        borderBottom: "1px solid rgba(14,165,233,0.2)",
        boxShadow: "0 1px 12px rgba(0,0,0,0.4)",
        flexShrink: 0,
      }}>
        {/* Logo */}
        <div style={{ display: "flex", alignItems: "center", height: "100%", background: "#fff", padding: "0 18px", marginRight: 24, borderRight: "2px solid rgba(14,165,233,0.25)" }}>
          <img src="/Logo.png" alt="KEP METAL" style={{ height: 46, objectFit: "contain" }} />
        </div>

        {/* Nav */}
        <div style={{ display: "flex", gap: 2, height: "100%", alignItems: "center" }}>
          {[
            ["ilots",        "Îlots"],
            ["planning",     "Planning"],
            ["adherence",    "Adhérence"],
            ["snapshots",    "Historique"],
            ["recap",        "Récap"],
            ["affiliations", "Affiliations"],
            ["parametrage",  "Paramètres"],
          ].map(([v, label]) => (
            <button
              key={v}
              onClick={() => setView(v)}
              style={{
                height: "100%",
                padding: "0 18px",
                border: "none",
                cursor: "pointer",
                fontSize: 13,
                fontWeight: view === v ? 700 : 500,
                background: "transparent",
                color: view === v ? "#f1f5f9" : "#64748b",
                letterSpacing: 0.2,
                transition: "color 0.15s",
                borderBottom: view === v ? "3px solid #0ea5e9" : "3px solid transparent",
              }}
            >
              {label}
            </button>
          ))}
        </div>

        <div style={{ flex: 1 }} />

        {/* Actions */}
        <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
          <PersonnelPopover
            personnel={personnel}
            onPersonnelChange={setPersonnel}
            postesFiltres={POSTES_FILTRES}
          />

          <div style={{ width: 1, height: 20, background: "#1e293b", margin: "0 4px" }} />

          <button
            onClick={async () => {
              const r = await fetch(`${API_BASE}/encours/assignments/sync`, { method: "POST" });
              const d = await r.json();
              if (d.removed?.length) {
                setAssignments(prev => prev.filter(a => !d.removed.find(x => x.id === a.id)));
                alert(`${d.removed.length} lancement(s) clôturé(s) retiré(s) du planning.`);
              } else {
                alert("Planning à jour — aucun lancement clôturé.");
              }
            }}
            title="Retirer les lancements clôturés dans Diapason"
            style={{ padding: "5px 11px", borderRadius: 6, border: "1px solid #334155", background: "rgba(255,255,255,0.04)", color: "#94a3b8", fontWeight: 600, fontSize: 11, cursor: "pointer" }}
          >
            🔁 Sync
          </button>

          <a
            href={`${API_BASE}/encours/assignments/export`}
            download
            style={{ padding: "5px 11px", borderRadius: 6, border: "1px solid #334155", background: "rgba(255,255,255,0.04)", color: "#94a3b8", fontWeight: 600, fontSize: 11, cursor: "pointer", textDecoration: "none", display: "flex", alignItems: "center" }}
          >
            📤 Excel
          </a>

          <button
            onClick={() => window.print()}
            style={{ padding: "5px 11px", borderRadius: 6, border: "1px solid #334155", background: "rgba(255,255,255,0.04)", color: "#94a3b8", fontWeight: 600, fontSize: 11, cursor: "pointer" }}
          >
            🖨️ Imprimer
          </button>

          <button
            onClick={refetch}
            style={{ padding: "5px 14px", borderRadius: 6, border: "none", background: "#0ea5e9", color: "#fff", fontWeight: 700, fontSize: 11, cursor: "pointer", boxShadow: "0 0 10px rgba(14,165,233,0.3)" }}
          >
            🔄 Actualiser
          </button>
        </div>
      </div>

      {/* BODY */}
      <div style={{ flex: 1, display: "flex", overflow: "hidden" }}>
        <Sidebar
          pool={pool}
          loading={loading}
          error={error}
          refetch={refetch}
          apiBase={API_BASE}
          search={search}
          setSearch={setSearch}
          filterStatut={filterStatut}
          setFilterStatut={setFilterStatut}
          filterPoste={filterPoste}
          setFilterPoste={handleFilterPoste}
          allPostes={allPostes}
          sidebarItems={sidebarItems}
          affectes={affectes}
          onDragStart={handleDragStart}
          onOpenPlans={handleOpenPlans}
          onAssign={handleAssignFromSidebar}
        />
        <div style={{ flex: 1, overflowY: "auto", padding: 20 }}>
          {view === "ilots" && (
            <IlotsView
              ilots={filteredIlots}
              pool={pool}
              assignedIds={assignedIds}
              assignments={assignmentsEnrichis}
              onDrop={handleDrop}
              onDropOnIlot={handleDropOnIlot}
              onRemove={removeAssignment}
              onEdit={editAssignment}
              onNoteChange={handleNoteChange}
              onAutoplan={handleAutoplan}
              onClearIlot={handleClearIlot}
              onDragStart={handleDragStart}
              encoursNonPlaces={encoursNonPlaces}
              memory={memory}
              onAssignMachine={handleAssignMachine}
            />
          )}
          {view === "planning" && (
            <PlanningView
              assignments={planningAssignments}
              weekDays={weekDays}
              equipeConfig={equipeConfig}
              ilots={filteredIlots}
              onEdit={editAssignment}
            />
          )}
          {view === "recap" && (
            <RecapView
              assignments={assignmentsEnrichis}
              ilots={ilotsConfig}
              equipeConfig={equipeConfig}
              filterPoste={filterPoste}
              postesFiltres={POSTES_FILTRES}
              personnel={personnel}
              onPersonnelChange={setPersonnel}
              apiBase={API_BASE}
            />
          )}
          {view === "history" && (
            <HistoryView
              assignments={assignmentsEnrichis}
              weekDays={weekDays}
              equipeConfig={equipeConfig}
              ilots={ilotsConfig}
              apiBase={API_BASE}
            />
          )}
          {view === "adherence" && (
            <AdherenceView />
          )}
          {view === "affiliations" && (
            <AffiliationsView pool={pool} ilotsConfig={ilotsConfig} />
          )}
          {view === "snapshots" && (
            <SnapshotsView apiBase={API_BASE} />
          )}
          {view === "parametrage" && (
            <ParametrageView
              ilotsConfig={ilotsConfig}
              onConfigSave={setIlotsConfig}
              allPostes={allPostes}
            />
          )}
        </div>
      </div>

      {modalData && (
        <AssignmentModal
          lancement={modalData.lancement}
          machine={modalData.machine}
          ilot={modalData.ilot}
          equipeConfig={equipeConfig}
          editData={modalData.editData}
          personnel={personnel}
          postesFiltres={POSTES_FILTRES}
          onConfirm={handleConfirm}
          onClose={() => setModalData(null)}
          onOpenPlans={handleOpenPlans}
        />
      )}

      {/* Sélecteur d'îlot quand plusieurs îlots compatibles */}
      {ilotPicker && (
        <div
          style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.55)", zIndex: 1100, display: "flex", alignItems: "center", justifyContent: "center" }}
          onClick={(e) => { if (e.target === e.currentTarget) setIlotPicker(null); }}
        >
          <div style={{ background: "#fff", borderRadius: 16, padding: 28, width: 420, boxShadow: "0 24px 64px rgba(0,0,0,0.22)" }}>
            <div style={{ fontWeight: 800, fontSize: 16, color: "#1e293b", marginBottom: 6 }}>
              Choisir un îlot
            </div>
            <div style={{ fontSize: 12, color: "#64748b", marginBottom: 18 }}>
              Lancement <span style={{ fontFamily: "monospace", fontWeight: 700 }}>{ilotPicker.lancement.id}</span> · poste <span style={{ fontFamily: "monospace" }}>{ilotPicker.lancement.poste}</span>
            </div>
            <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
              {ilotPicker.ilots.map((ilot) => (
                <button
                  key={ilot.id}
                  onClick={() => {
                    setModalData({ lancement: ilotPicker.lancement, machine: null, ilot, editId: null });
                    setIlotPicker(null);
                  }}
                  style={{
                    padding: "12px 16px", borderRadius: 10, border: `2px solid ${ilot.couleur}40`,
                    background: `${ilot.couleur}08`, cursor: "pointer", textAlign: "left",
                    display: "flex", alignItems: "center", gap: 10,
                  }}
                >
                  <span style={{ width: 12, height: 12, borderRadius: "50%", background: ilot.couleur, flexShrink: 0 }} />
                  <div>
                    <div style={{ fontWeight: 700, fontSize: 14, color: "#1e293b" }}>{ilot.nom}</div>
                    <div style={{ fontSize: 11, color: "#64748b", marginTop: 2 }}>
                      {(ilot.groupes || []).reduce((s, g) => s + g.machines.length, 0)} machines
                    </div>
                  </div>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {planModal && (
        <PlanModal
          codeArticle={planModal.codeArticle}
          designation={planModal.designation}
          onClose={() => setPlanModal(null)}
        />
      )}
    </div>

    {/* PRINT VIEW — caché à l'écran, visible uniquement à l'impression */}
    <div id="print-view">
      <PrintableView
        assignments={assignmentsEnrichis}
        ilotsConfig={ilotsConfig}
        equipeConfig={equipeConfig}
      />
    </div>
    </>
  );
}
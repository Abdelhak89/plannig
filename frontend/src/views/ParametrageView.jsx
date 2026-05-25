import React, { useState, useEffect } from "react";
import { API_BASE } from "../config";

function deepCopy(obj) {
  return JSON.parse(JSON.stringify(obj));
}

const EQUIPE_OPTIONS = [
  { id: "journee",      label: "Journée",          detail: "10h/j · Lun–Ven",        heuresJour: 10, isWeekend: false },
  { id: "2x8",          label: "2×8",              detail: "16h/j · Lun–Ven",        heuresJour: 16, isWeekend: false },
  { id: "3x8",          label: "3×8 (continu)",    detail: "24h/j · 7j/7",           heuresJour: 24, isWeekend: false },
  { id: "weekend-2x12", label: "Week-end 2×12",    detail: "24h/j · Sam+Dim",        heuresJour: 24, isWeekend: true  },
  { id: "weekend-1x12", label: "Week-end 1×12",    detail: "12h/j · Sam ou Dim",     heuresJour: 12, isWeekend: true  },
];

export default function ParametrageView({ ilotsConfig, onConfigSave, allPostes = [] }) {
  const [config, setConfig] = useState(() => deepCopy(ilotsConfig));
  const [saving, setSaving] = useState(false);
  const [savedOk, setSavedOk] = useState(false);
  const [expandedIlots, setExpandedIlots] = useState({});
  const [editingKey, setEditingKey] = useState(null); // "ilotId|groupeId|machineId"
  const [editForm, setEditForm] = useState({});
  const [addTarget, setAddTarget] = useState(null); // { ilotId, groupeId }
  const [addForm, setAddForm] = useState({ nom: "", type: "", poste: "" });
  const [newOpInputs, setNewOpInputs] = useState({}); // ilotId → string
  const [newIlotForm, setNewIlotForm] = useState(null); // null = caché
  const [kelioPickerIlot, setKelioPickerIlot] = useState(null); // ilotId ouvert
  const [kelioSalaries, setKelioSalaries] = useState(null); // null=pas chargé, []+=chargé
  const [kelioAbsences, setKelioAbsences] = useState([]); // absences semaine courante
  const [kelioLoading, setKelioLoading] = useState(false);
  const [kelioError, setKelioError] = useState(null);
  const [kelioSearch, setKelioSearch] = useState("");

  const toggleIlot = (id) =>
    setExpandedIlots((p) => ({ ...p, [id]: !p[id] }));

  // ── Disponibilité rapide ──────────────────────────────────────
  const toggleDispo = (ilotId, groupeId, machineId) => {
    setConfig((prev) =>
      prev.map((ilot) => {
        if (ilot.id !== ilotId) return ilot;
        return {
          ...ilot,
          groupes: ilot.groupes.map((g) => {
            if (g.id !== groupeId) return g;
            return {
              ...g,
              machines: g.machines.map((m) =>
                m.id === machineId ? { ...m, disponible: !m.disponible } : m
              ),
            };
          }),
        };
      })
    );
  };

  // ── Edit machine inline ───────────────────────────────────────
  const startEdit = (ilotId, groupeId, machine) => {
    setEditingKey(`${ilotId}|${groupeId}|${machine.id}`);
    setEditForm({ nom: machine.nom, type: machine.type || "", poste: machine.poste, disponible: machine.disponible });
  };

  const confirmEdit = (ilotId, groupeId, machineId) => {
    setConfig((prev) =>
      prev.map((ilot) => {
        if (ilot.id !== ilotId) return ilot;
        return {
          ...ilot,
          groupes: ilot.groupes.map((g) => {
            if (g.id !== groupeId) return g;
            return {
              ...g,
              machines: g.machines.map((m) =>
                m.id === machineId ? { ...m, ...editForm } : m
              ),
            };
          }),
        };
      })
    );
    setEditingKey(null);
  };

  // ── Supprimer machine ─────────────────────────────────────────
  const removeMachine = (ilotId, groupeId, machineId, machineName) => {
    if (!window.confirm(`Supprimer "${machineName}" ?`)) return;
    setConfig((prev) =>
      prev.map((ilot) => {
        if (ilot.id !== ilotId) return ilot;
        return {
          ...ilot,
          groupes: ilot.groupes.map((g) => {
            if (g.id !== groupeId) return g;
            return { ...g, machines: g.machines.filter((m) => m.id !== machineId) };
          }),
        };
      })
    );
  };

  // ── Ajouter machine ───────────────────────────────────────────
  const addMachine = (ilotId, groupeId) => {
    if (!addForm.nom.trim() || !addForm.poste.trim()) return;
    const newId = `m_${Date.now()}`;
    setConfig((prev) =>
      prev.map((ilot) => {
        if (ilot.id !== ilotId) return ilot;
        return {
          ...ilot,
          groupes: ilot.groupes.map((g) => {
            if (g.id !== groupeId) return g;
            return {
              ...g,
              machines: [
                ...g.machines,
                {
                  id: newId,
                  nom: addForm.nom.trim(),
                  type: addForm.type.trim() || addForm.nom.trim(),
                  poste: addForm.poste.trim().toUpperCase(),
                  disponible: true,
                },
              ],
            };
          }),
        };
      })
    );
    setAddForm({ nom: "", type: "", poste: "" });
    setAddTarget(null);
  };

  // ── Kelio ─────────────────────────────────────────────────────
  const openKelioPicker = async (ilotId) => {
    setKelioPickerIlot(ilotId);
    setKelioSearch("");
    if (kelioSalaries !== null) return; // déjà chargé
    setKelioLoading(true);
    setKelioError(null);
    try {
      const [salRes, absRes] = await Promise.all([
        fetch(`${API_BASE}/encours/kelio/salaries`),
        fetch(`${API_BASE}/encours/kelio/absences`),
      ]);
      if (!salRes.ok) throw new Error(`Salariés: ${salRes.status}`);
      const salJson = await salRes.json();
      const absJson = absRes.ok ? await absRes.json() : { data: [] };
      setKelioSalaries(salJson.data || []);
      setKelioAbsences(absJson.data || []);
    } catch (e) {
      setKelioError(e.message);
      setKelioSalaries([]);
    } finally {
      setKelioLoading(false);
    }
  };

  // Construit un Set d'employee_id absents sur la semaine courante
  const absentsIds = new Set((kelioAbsences || []).map((a) => String(a.employeeId)));

  const addKelioOp = (ilotId, sal) => {
    const nom = sal.nomComplet || `${sal.prenom} ${sal.nom}`.trim();
    setConfig((prev) =>
      prev.map((ilot) => {
        if (ilot.id !== ilotId) return ilot;
        const ops = ilot.operateurs || [];
        if (ops.includes(nom)) return ilot;
        return { ...ilot, operateurs: [...ops, nom] };
      })
    );
  };

  // ── Créer / supprimer îlot ────────────────────────────────────
  const createIlot = () => {
    if (!newIlotForm?.nom?.trim()) return;
    const id = `ilot_${Date.now()}`;
    const newIlot = {
      id,
      nom: newIlotForm.nom.trim(),
      couleur: newIlotForm.couleur,
      operateurs: [],
      equipes: [],
      postesDeCharge: newIlotForm.postes,
      groupes: [{ id: `g_${id}`, nom: "Groupe 1", machines: [] }],
    };
    setConfig((prev) => [...prev, newIlot]);
    setExpandedIlots((p) => ({ ...p, [id]: true }));
    setNewIlotForm(null);
  };

  const removeIlot = (ilotId, ilotNom) => {
    if (!window.confirm(`Supprimer l'îlot "${ilotNom}" et toutes ses machines ?`)) return;
    setConfig((prev) => prev.filter((i) => i.id !== ilotId));
  };

  // ── Opérateurs ────────────────────────────────────────────────
  const toggleIlotEquipe = (ilotId, equipeId) => {
    setConfig((prev) =>
      prev.map((ilot) => {
        if (ilot.id !== ilotId) return ilot;
        const current = ilot.equipes || (ilot.equipe ? [ilot.equipe] : []);
        const next = current.includes(equipeId)
          ? current.filter((e) => e !== equipeId)
          : [...current, equipeId];
        return { ...ilot, equipes: next, equipe: undefined };
      })
    );
  };

  const addOp = (ilotId) => {
    const nom = (newOpInputs[ilotId] || "").trim();
    if (!nom) return;
    setConfig((prev) =>
      prev.map((ilot) => {
        if (ilot.id !== ilotId) return ilot;
        const ops = ilot.operateurs || [];
        if (ops.includes(nom)) return ilot;
        return { ...ilot, operateurs: [...ops, nom] };
      })
    );
    setNewOpInputs((p) => ({ ...p, [ilotId]: "" }));
  };

  const removeOp = (ilotId, nom) => {
    setConfig((prev) =>
      prev.map((ilot) => {
        if (ilot.id !== ilotId) return ilot;
        return { ...ilot, operateurs: (ilot.operateurs || []).filter((o) => o !== nom) };
      })
    );
  };

  // ── Sauvegarde ────────────────────────────────────────────────
  const save = async () => {
    setSaving(true);
    try {
      await fetch(`${API_BASE}/encours/config`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ key: "ILOTS_CONFIG", value: config }),
      });
      onConfigSave(config);
      setSavedOk(true);
      setTimeout(() => setSavedOk(false), 3000);
    } catch (e) {
      alert("Erreur lors de la sauvegarde : " + e.message);
    }
    setSaving(false);
  };

  const inputStyle = {
    border: "1px solid #e2e8f0", borderRadius: 5,
    padding: "4px 7px", fontSize: 11, outline: "none",
  };

  return (
    <div style={{ maxWidth: 940 }}>

      {/* ── Header ── */}
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 20 }}>
        <div>
          <h2 style={{ margin: 0, fontSize: 16, fontWeight: 800, color: "#1e293b" }}>
            Paramétrage des îlots
          </h2>
          <p style={{ margin: "4px 0 0", fontSize: 12, color: "#64748b" }}>
            Modifiez les machines, postes de charge et opérateurs · Les changements n'affectent pas les affectations existantes
          </p>
        </div>
        <div style={{ display: "flex", gap: 8 }}>
          <button
            onClick={() => setNewIlotForm({ nom: "", couleur: "#6366f1", postes: [] })}
            style={{
              padding: "9px 16px", borderRadius: 8, border: "1.5px dashed #6366f1",
              background: "transparent", color: "#6366f1",
              fontWeight: 700, fontSize: 12, cursor: "pointer",
            }}
          >
            ＋ Nouvel îlot
          </button>
          <button
            onClick={save}
            disabled={saving}
            style={{
              padding: "9px 20px", borderRadius: 8, border: "none",
              background: savedOk ? "#22c55e" : "#0ea5e9", color: "#fff",
              fontWeight: 700, fontSize: 12, cursor: "pointer", transition: "background 0.3s",
            }}
          >
            {saving ? "Sauvegarde..." : savedOk ? "✓ Sauvegardé" : "💾 Sauvegarder"}
          </button>
        </div>
      </div>

      {/* ── Formulaire nouvel îlot ── */}
      {newIlotForm && (
        <div style={{
          background: "#f8faff", border: "1.5px dashed #6366f1", borderRadius: 12,
          padding: "16px 20px", marginBottom: 16,
          display: "flex", gap: 16, alignItems: "flex-start", flexWrap: "wrap",
        }}>
          <div>
            <div style={{ fontSize: 10, fontWeight: 700, color: "#475569", marginBottom: 4, textTransform: "uppercase" }}>Nom *</div>
            <input
              autoFocus
              value={newIlotForm.nom}
              onChange={(e) => setNewIlotForm((f) => ({ ...f, nom: e.target.value }))}
              placeholder="ex: Îlot Soudure"
              style={{ ...inputStyle, width: 180 }}
            />
          </div>
          <div>
            <div style={{ fontSize: 10, fontWeight: 700, color: "#475569", marginBottom: 4, textTransform: "uppercase" }}>Couleur</div>
            <input
              type="color"
              value={newIlotForm.couleur}
              onChange={(e) => setNewIlotForm((f) => ({ ...f, couleur: e.target.value }))}
              style={{ width: 48, height: 32, border: "1px solid #e2e8f0", borderRadius: 6, cursor: "pointer", padding: 2 }}
            />
          </div>
          <div style={{ flex: 1, minWidth: 260 }}>
            <div style={{ fontSize: 10, fontWeight: 700, color: "#475569", marginBottom: 6, textTransform: "uppercase" }}>
              Postes de charge
              {newIlotForm.postes.length > 0 && (
                <span style={{ marginLeft: 6, fontSize: 10, color: "#6366f1", fontWeight: 700 }}>
                  {newIlotForm.postes.length} sélectionné{newIlotForm.postes.length > 1 ? "s" : ""}
                </span>
              )}
            </div>
            {allPostes.length === 0 ? (
              <div style={{ fontSize: 11, color: "#94a3b8", fontStyle: "italic" }}>Chargez des données pour voir les postes disponibles</div>
            ) : (
              <div style={{ display: "flex", flexWrap: "wrap", gap: 4, maxHeight: 120, overflowY: "auto" }}>
                {allPostes.map((p) => {
                  const sel = newIlotForm.postes.includes(p);
                  return (
                    <button
                      key={p}
                      onClick={() => setNewIlotForm((f) => ({
                        ...f,
                        postes: sel ? f.postes.filter((x) => x !== p) : [...f.postes, p],
                      }))}
                      style={{
                        padding: "2px 9px", borderRadius: 5, cursor: "pointer",
                        fontSize: 10, fontWeight: 700, fontFamily: "monospace",
                        border: `1.5px solid ${sel ? "#6366f1" : "#e2e8f0"}`,
                        background: sel ? "#ede9fe" : "#f8fafc",
                        color: sel ? "#6366f1" : "#64748b",
                      }}
                    >
                      {p}
                    </button>
                  );
                })}
              </div>
            )}
          </div>
          <div style={{ display: "flex", gap: 6 }}>
            <button
              onClick={createIlot}
              disabled={!newIlotForm.nom.trim()}
              style={{
                background: "#6366f1", color: "#fff", border: "none",
                borderRadius: 7, padding: "7px 16px", cursor: "pointer",
                fontSize: 12, fontWeight: 700,
                opacity: !newIlotForm.nom.trim() ? 0.5 : 1,
              }}
            >Créer</button>
            <button
              onClick={() => setNewIlotForm(null)}
              style={{
                background: "none", border: "1px solid #e2e8f0", borderRadius: 7,
                padding: "7px 14px", cursor: "pointer", fontSize: 12, color: "#64748b",
              }}
            >Annuler</button>
          </div>
        </div>
      )}

      <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
        {config.map((ilot) => {
          const isOpen = !!expandedIlots[ilot.id];
          const totalMachines = (ilot.groupes || []).reduce((s, g) => s + g.machines.length, 0);
          const dispoMachines = (ilot.groupes || []).reduce(
            (s, g) => s + g.machines.filter((m) => m.disponible).length, 0
          );

          return (
            <div key={ilot.id} style={{
              background: "#fff", borderRadius: 12,
              border: `1.5px solid ${ilot.couleur}30`,
              overflow: "hidden",
            }}>
              {/* Ilot header */}
              <div
                onClick={() => toggleIlot(ilot.id)}
                style={{
                  padding: "12px 16px",
                  background: `${ilot.couleur}08`,
                  display: "flex", justifyContent: "space-between", alignItems: "center",
                  cursor: "pointer", userSelect: "none",
                  borderBottom: isOpen ? `1px solid ${ilot.couleur}20` : "none",
                }}
              >
                <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                  <span style={{
                    width: 12, height: 12, borderRadius: "50%",
                    background: ilot.couleur, display: "inline-block", flexShrink: 0,
                  }} />
                  <span style={{ fontWeight: 700, fontSize: 13, color: "#1e293b" }}>{ilot.nom}</span>
                  <span style={{ fontSize: 10, color: "#64748b" }}>
                    {totalMachines} machines · {dispoMachines} dispo
                  </span>
                  {(() => {
                    const sel = ilot.equipes || (ilot.equipe ? [ilot.equipe] : []);
                    const semOpts = sel.map((id) => EQUIPE_OPTIONS.find((o) => o.id === id)).filter((o) => o && !o.isWeekend);
                    const weOpts  = sel.map((id) => EQUIPE_OPTIONS.find((o) => o.id === id)).filter((o) => o && o.isWeekend);
                    const semH = semOpts.reduce((s, o) => s + o.heuresJour, 0);
                    const weH  = weOpts.reduce((s, o) => s + o.heuresJour, 0);
                    return sel.length > 0 ? (
                      <span style={{
                        fontSize: 10, background: "#e0f2fe", color: "#0369a1",
                        padding: "1px 7px", borderRadius: 5, fontWeight: 700, display: "flex", alignItems: "center", gap: 5,
                      }}>
                        {semH > 0 && <span>⏰ {semOpts.map((o) => o.label).join("+")} · {semH}h/j sem</span>}
                        {weH  > 0 && <span>🗓️ {weOpts.map((o) => o.label).join("+")} · {weH}h/j w/e</span>}
                      </span>
                    ) : null;
                  })()}
                  <span style={{ fontSize: 10, color: "#94a3b8" }}>
                    {(ilot.postesDeCharge || []).join(", ")}
                  </span>
                </div>
                <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                  <button
                    onClick={(e) => { e.stopPropagation(); removeIlot(ilot.id, ilot.nom); }}
                    title="Supprimer cet îlot"
                    style={{
                      background: "none", border: "1px solid #fca5a5", borderRadius: 6,
                      padding: "3px 9px", cursor: "pointer", color: "#ef4444",
                      fontSize: 11, fontWeight: 700,
                    }}
                  >🗑️ Supprimer</button>
                  <span style={{
                    fontSize: 12, color: ilot.couleur,
                    transform: isOpen ? "rotate(0deg)" : "rotate(-90deg)",
                    transition: "transform 0.2s", lineHeight: 1,
                  }}>▼</span>
                </div>
              </div>

              {isOpen && (
                <div style={{ padding: 16 }}>

                  {/* Régime horaire — multi-select */}
                  <div style={{ marginBottom: 18 }}>
                    <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 8 }}>
                      <div style={{
                        fontSize: 10, fontWeight: 700, color: "#475569",
                        textTransform: "uppercase", letterSpacing: 0.5,
                      }}>
                        ⏰ Régime d'ouverture
                      </div>
                      {(() => {
                        const sel = ilot.equipes || (ilot.equipe ? [ilot.equipe] : []);
                        const semH = sel.reduce((s, id) => { const o = EQUIPE_OPTIONS.find((x) => x.id === id); return o && !o.isWeekend ? s + o.heuresJour : s; }, 0);
                        const weH  = sel.reduce((s, id) => { const o = EQUIPE_OPTIONS.find((x) => x.id === id); return o && o.isWeekend  ? s + o.heuresJour : s; }, 0);
                        return (
                          <span style={{ fontSize: 10, color: "#64748b", display: "flex", gap: 8 }}>
                            {semH > 0 && <span style={{ color: "#0369a1", fontWeight: 700 }}>{semH}h/j · L–V</span>}
                            {weH  > 0 && <span style={{ color: "#7c3aed", fontWeight: 700 }}>{weH}h/j · Sam–Dim</span>}
                          </span>
                        );
                      })()}
                    </div>
                    <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                      {EQUIPE_OPTIONS.map((opt) => {
                        const activeList = ilot.equipes || (ilot.equipe ? [ilot.equipe] : []);
                        const selected = activeList.includes(opt.id);
                        return (
                          <button
                            key={opt.id}
                            onClick={() => toggleIlotEquipe(ilot.id, opt.id)}
                            style={{
                              padding: "6px 12px", borderRadius: 7, cursor: "pointer",
                              fontSize: 11, fontWeight: 600, fontFamily: "inherit",
                              border: `1.5px solid ${selected ? ilot.couleur : "#e5e7eb"}`,
                              background: selected ? `${ilot.couleur}15` : "#f8fafc",
                              color: selected ? ilot.couleur : "#64748b",
                              display: "flex", flexDirection: "column", alignItems: "center", gap: 1,
                              position: "relative",
                            }}
                          >
                            {selected && (
                              <span style={{
                                position: "absolute", top: -5, right: -5,
                                width: 14, height: 14, borderRadius: "50%",
                                background: ilot.couleur, color: "#fff",
                                fontSize: 9, fontWeight: 800, lineHeight: "14px", textAlign: "center",
                              }}>✓</span>
                            )}
                            <span>{opt.label}</span>
                            <span style={{ fontSize: 9, fontWeight: 400, color: selected ? ilot.couleur : "#94a3b8" }}>
                              {opt.detail}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Opérateurs */}
                  <div style={{ marginBottom: 18 }}>
                    <div style={{
                      fontSize: 10, fontWeight: 700, color: "#475569",
                      textTransform: "uppercase", letterSpacing: 0.5, marginBottom: 8,
                      display: "flex", alignItems: "center", gap: 8,
                    }}>
                      👥 Opérateurs
                      <button
                        onClick={() => openKelioPicker(ilot.id)}
                        style={{
                          background: "#ede9fe", color: "#7c3aed", border: "1px solid #c4b5fd",
                          borderRadius: 5, padding: "2px 9px", cursor: "pointer",
                          fontSize: 10, fontWeight: 700, textTransform: "none", letterSpacing: 0,
                        }}
                      >📥 Depuis Kelio</button>
                    </div>

                    {/* Picker Kelio */}
                    {kelioPickerIlot === ilot.id && (
                      <div style={{
                        border: "1.5px solid #c4b5fd", borderRadius: 10,
                        background: "#faf5ff", padding: "12px 14px", marginBottom: 10,
                      }}>
                        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 8 }}>
                          <span style={{ fontSize: 11, fontWeight: 700, color: "#7c3aed" }}>
                            Sélectionner depuis Kelio
                          </span>
                          <button
                            onClick={() => setKelioPickerIlot(null)}
                            style={{ background: "none", border: "none", cursor: "pointer", color: "#94a3b8", fontSize: 16 }}
                          >×</button>
                        </div>

                        {kelioLoading && (
                          <div style={{ fontSize: 11, color: "#7c3aed", padding: "8px 0" }}>Chargement Kelio…</div>
                        )}
                        {kelioError && (
                          <div style={{ fontSize: 11, color: "#ef4444", padding: "4px 0" }}>⚠️ {kelioError}</div>
                        )}
                        {!kelioLoading && !kelioError && kelioSalaries !== null && (
                          <>
                            <input
                              placeholder="Rechercher un nom…"
                              value={kelioSearch}
                              onChange={(e) => setKelioSearch(e.target.value)}
                              style={{ ...inputStyle, width: "100%", marginBottom: 8, boxSizing: "border-box" }}
                            />
                            <div style={{ maxHeight: 200, overflowY: "auto", display: "flex", flexDirection: "column", gap: 3 }}>
                              {kelioSalaries
                                .filter((s) => {
                                  const q = kelioSearch.toLowerCase();
                                  return !q || (s.nomComplet || "").toLowerCase().includes(q) || (s.section || "").toLowerCase().includes(q);
                                })
                                .map((sal) => {
                                  const alreadyAdded = (ilot.operateurs || []).includes(sal.nomComplet || `${sal.prenom} ${sal.nom}`.trim());
                                  const isAbsent = absentsIds.has(String(sal.id));
                                  return (
                                    <div
                                      key={sal.id}
                                      style={{
                                        display: "flex", alignItems: "center", justifyContent: "space-between",
                                        padding: "5px 8px", borderRadius: 6,
                                        background: alreadyAdded ? "#f0fdf4" : "#fff",
                                        border: `1px solid ${alreadyAdded ? "#bbf7d0" : "#e5e7eb"}`,
                                        opacity: isAbsent ? 0.6 : 1,
                                      }}
                                    >
                                      <div>
                                        <span style={{ fontSize: 11, fontWeight: 600, color: "#1e293b" }}>
                                          {sal.nomComplet || `${sal.prenom} ${sal.nom}`}
                                        </span>
                                        {sal.section && (
                                          <span style={{ fontSize: 10, color: "#94a3b8", marginLeft: 6 }}>{sal.section}</span>
                                        )}
                                        {isAbsent && (
                                          <span style={{
                                            fontSize: 9, background: "#fee2e2", color: "#dc2626",
                                            padding: "0px 5px", borderRadius: 3, marginLeft: 6, fontWeight: 700,
                                          }}>Absent</span>
                                        )}
                                      </div>
                                      <button
                                        onClick={() => addKelioOp(ilot.id, sal)}
                                        disabled={alreadyAdded}
                                        style={{
                                          background: alreadyAdded ? "#dcfce7" : "#7c3aed",
                                          color: alreadyAdded ? "#16a34a" : "#fff",
                                          border: "none", borderRadius: 5,
                                          padding: "2px 9px", cursor: alreadyAdded ? "default" : "pointer",
                                          fontSize: 10, fontWeight: 700, flexShrink: 0,
                                        }}
                                      >
                                        {alreadyAdded ? "✓ Ajouté" : "+ Ajouter"}
                                      </button>
                                    </div>
                                  );
                                })}
                            </div>
                          </>
                        )}
                      </div>
                    )}

                    <div style={{ display: "flex", flexWrap: "wrap", gap: 6, alignItems: "center" }}>
                      {(ilot.operateurs || []).map((op) => (
                        <span key={op} style={{
                          display: "flex", alignItems: "center", gap: 4,
                          background: "#f1f5f9", borderRadius: 6, padding: "3px 8px",
                          fontSize: 11, fontWeight: 600,
                        }}>
                          {op}
                          <button
                            onClick={() => removeOp(ilot.id, op)}
                            style={{
                              background: "none", border: "none", cursor: "pointer",
                              color: "#94a3b8", fontSize: 13, lineHeight: 1, padding: 0,
                            }}
                          >×</button>
                        </span>
                      ))}
                      <div style={{ display: "flex", gap: 4 }}>
                        <input
                          placeholder="Saisie manuelle…"
                          value={newOpInputs[ilot.id] || ""}
                          onChange={(e) => setNewOpInputs((p) => ({ ...p, [ilot.id]: e.target.value }))}
                          onKeyDown={(e) => e.key === "Enter" && addOp(ilot.id)}
                          style={{ ...inputStyle, width: 130 }}
                        />
                        <button
                          onClick={() => addOp(ilot.id)}
                          style={{
                            background: "#0ea5e9", color: "#fff", border: "none",
                            borderRadius: 6, padding: "3px 10px", cursor: "pointer",
                            fontSize: 11, fontWeight: 700,
                          }}
                        >+</button>
                      </div>
                    </div>
                  </div>

                  {/* Groupes & machines */}
                  {(ilot.groupes || []).map((groupe) => (
                    <div key={groupe.id} style={{ marginBottom: 16 }}>
                      <div style={{
                        fontSize: 11, fontWeight: 700, color: ilot.couleur,
                        textTransform: "uppercase", letterSpacing: 0.5,
                        marginBottom: 8, paddingBottom: 4,
                        borderBottom: `2px solid ${ilot.couleur}25`,
                        display: "flex", alignItems: "center", gap: 6,
                      }}>
                        <span style={{
                          background: `${ilot.couleur}15`, border: `1px solid ${ilot.couleur}30`,
                          borderRadius: 4, padding: "1px 7px", fontFamily: "monospace",
                        }}>
                          {groupe.nom}
                        </span>
                        <span style={{ fontSize: 10, color: "#94a3b8", fontWeight: 400, textTransform: "none" }}>
                          {groupe.machines.filter((m) => m.disponible).length}/{groupe.machines.length} dispo
                        </span>
                      </div>

                      <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 12 }}>
                        <thead>
                          <tr style={{ background: "#f8fafc" }}>
                            {["Nom", "Type", "Poste", "Disponible", ""].map((h) => (
                              <th key={h} style={{
                                padding: "6px 10px", textAlign: "left",
                                fontWeight: 700, fontSize: 10, color: "#64748b",
                                borderBottom: "1px solid #e5e7eb",
                              }}>{h}</th>
                            ))}
                          </tr>
                        </thead>
                        <tbody>
                          {groupe.machines.map((machine) => {
                            const key = `${ilot.id}|${groupe.id}|${machine.id}`;
                            const isEditing = editingKey === key;

                            return (
                              <tr key={machine.id} style={{
                                borderBottom: "1px solid #f1f5f9",
                                background: machine.disponible ? "#fff" : "#fafafa",
                              }}>
                                {isEditing ? (
                                  <>
                                    <td style={{ padding: "5px 8px" }}>
                                      <input
                                        value={editForm.nom}
                                        onChange={(e) => setEditForm((f) => ({ ...f, nom: e.target.value }))}
                                        style={{ ...inputStyle, width: "100%" }}
                                      />
                                    </td>
                                    <td style={{ padding: "5px 8px" }}>
                                      <input
                                        value={editForm.type}
                                        onChange={(e) => setEditForm((f) => ({ ...f, type: e.target.value }))}
                                        style={{ ...inputStyle, width: "100%" }}
                                      />
                                    </td>
                                    <td style={{ padding: "5px 8px" }}>
                                      <input
                                        value={editForm.poste}
                                        onChange={(e) => setEditForm((f) => ({ ...f, poste: e.target.value.toUpperCase() }))}
                                        style={{ ...inputStyle, width: 90 }}
                                      />
                                    </td>
                                    <td style={{ padding: "5px 8px" }}>
                                      <input
                                        type="checkbox"
                                        checked={editForm.disponible}
                                        onChange={(e) => setEditForm((f) => ({ ...f, disponible: e.target.checked }))}
                                      />
                                    </td>
                                    <td style={{ padding: "5px 8px", whiteSpace: "nowrap" }}>
                                      <button
                                        onClick={() => confirmEdit(ilot.id, groupe.id, machine.id)}
                                        style={{
                                          background: "#22c55e", color: "#fff", border: "none",
                                          borderRadius: 5, padding: "3px 9px", cursor: "pointer",
                                          fontSize: 11, fontWeight: 700, marginRight: 4,
                                        }}
                                      >✓</button>
                                      <button
                                        onClick={() => setEditingKey(null)}
                                        style={{
                                          background: "none", border: "1px solid #e2e8f0",
                                          borderRadius: 5, padding: "3px 9px", cursor: "pointer",
                                          fontSize: 11, color: "#64748b",
                                        }}
                                      >✕</button>
                                    </td>
                                  </>
                                ) : (
                                  <>
                                    <td style={{ padding: "7px 10px", fontWeight: 600, color: machine.disponible ? "#1e293b" : "#94a3b8" }}>
                                      {machine.nom}
                                    </td>
                                    <td style={{ padding: "7px 10px", color: "#64748b", fontSize: 11 }}>
                                      {machine.type}
                                    </td>
                                    <td style={{ padding: "7px 10px" }}>
                                      <span style={{
                                        background: "#f1f5f9", borderRadius: 4,
                                        padding: "1px 6px", fontSize: 10,
                                        fontFamily: "monospace", fontWeight: 700,
                                      }}>
                                        {machine.poste}
                                      </span>
                                    </td>
                                    <td style={{ padding: "7px 10px" }}>
                                      <button
                                        onClick={() => toggleDispo(ilot.id, groupe.id, machine.id)}
                                        style={{
                                          background: machine.disponible ? "#dcfce7" : "#fee2e2",
                                          color: machine.disponible ? "#16a34a" : "#dc2626",
                                          border: "none", borderRadius: 5,
                                          padding: "3px 9px", cursor: "pointer",
                                          fontSize: 10, fontWeight: 700,
                                        }}
                                      >
                                        {machine.disponible ? "✓ Dispo" : "✗ Indispo"}
                                      </button>
                                    </td>
                                    <td style={{ padding: "7px 10px", whiteSpace: "nowrap" }}>
                                      <button
                                        onClick={() => startEdit(ilot.id, groupe.id, machine)}
                                        style={{
                                          background: "#f1f5f9", border: "none", borderRadius: 5,
                                          padding: "3px 9px", cursor: "pointer", fontSize: 11,
                                          color: "#475569", marginRight: 4,
                                        }}
                                      >✏️</button>
                                      <button
                                        onClick={() => removeMachine(ilot.id, groupe.id, machine.id, machine.nom)}
                                        style={{
                                          background: "none", border: "none",
                                          cursor: "pointer", color: "#ef4444", fontSize: 14,
                                        }}
                                      >🗑️</button>
                                    </td>
                                  </>
                                )}
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>

                      {/* Ajouter machine */}
                      {addTarget?.ilotId === ilot.id && addTarget?.groupeId === groupe.id ? (
                        <div style={{
                          marginTop: 8, background: "#f8fafc", borderRadius: 8,
                          padding: "10px 12px", border: "1px dashed #e2e8f0",
                          display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap",
                        }}>
                          <input
                            autoFocus
                            placeholder="Nom *"
                            value={addForm.nom}
                            onChange={(e) => setAddForm((f) => ({ ...f, nom: e.target.value }))}
                            style={{ ...inputStyle, width: 130 }}
                          />
                          <input
                            placeholder="Type"
                            value={addForm.type}
                            onChange={(e) => setAddForm((f) => ({ ...f, type: e.target.value }))}
                            style={{ ...inputStyle, width: 110 }}
                          />
                          <input
                            placeholder="Poste *"
                            value={addForm.poste}
                            onChange={(e) => setAddForm((f) => ({ ...f, poste: e.target.value.toUpperCase() }))}
                            onKeyDown={(e) => e.key === "Enter" && addMachine(ilot.id, groupe.id)}
                            style={{ ...inputStyle, width: 90 }}
                          />
                          <button
                            onClick={() => addMachine(ilot.id, groupe.id)}
                            disabled={!addForm.nom.trim() || !addForm.poste.trim()}
                            style={{
                              background: "#0ea5e9", color: "#fff", border: "none",
                              borderRadius: 5, padding: "5px 12px", cursor: "pointer",
                              fontSize: 11, fontWeight: 700,
                              opacity: (!addForm.nom.trim() || !addForm.poste.trim()) ? 0.5 : 1,
                            }}
                          >Ajouter</button>
                          <button
                            onClick={() => setAddTarget(null)}
                            style={{
                              background: "none", border: "1px solid #e2e8f0",
                              borderRadius: 5, padding: "5px 12px", cursor: "pointer",
                              fontSize: 11, color: "#64748b",
                            }}
                          >Annuler</button>
                        </div>
                      ) : (
                        <button
                          onClick={() => {
                            setAddTarget({ ilotId: ilot.id, groupeId: groupe.id });
                            setAddForm({ nom: "", type: "", poste: "" });
                          }}
                          style={{
                            marginTop: 8, background: "none",
                            border: `1px dashed ${ilot.couleur}50`, borderRadius: 7,
                            padding: "5px 12px", cursor: "pointer",
                            fontSize: 11, color: ilot.couleur, fontWeight: 600,
                          }}
                        >+ Ajouter une machine</button>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Sauvegarder en bas aussi */}
      <div style={{ marginTop: 20, textAlign: "right" }}>
        <button
          onClick={save}
          disabled={saving}
          style={{
            padding: "10px 24px", borderRadius: 8, border: "none",
            background: savedOk ? "#22c55e" : "#0ea5e9", color: "#fff",
            fontWeight: 700, fontSize: 12, cursor: "pointer",
          }}
        >
          {saving ? "Sauvegarde..." : savedOk ? "✓ Sauvegardé" : "💾 Sauvegarder la configuration"}
        </button>
      </div>
    </div>
  );
}

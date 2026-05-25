import React, { useState, useEffect } from "react";
import Badge from "./Badge";
import { fmtMin, fmtDate } from "../utils";
import { API_BASE } from "../config";

export default function AssignmentModal({
  lancement: l,
  machine: machineProp,
  ilot,
  equipeConfig,
  editData,
  personnel = [],
  postesFiltres = [],
  onConfirm,
  onClose,
  onOpenPlans,
}) {
  // Liste de toutes les machines disponibles dans l'îlot (pour le sélecteur)
  const machinesDispos = (ilot?.groupes || []).flatMap((g) =>
    g.machines
      .filter((m) => m.disponible)
      .map((m) => ({ ...m, groupeNom: g.nom }))
  );

  const [selectedMachine, setSelectedMachine] = useState(machineProp || null);
  const machine = selectedMachine; // alias de lisibilité

  // Suggestions mémoire pour cet article
  const [memSuggestions, setMemSuggestions] = useState([]); // [{ machineId, machineNom, count }]
  useEffect(() => {
    if (!l.codeArticle) return;
    fetch(`${API_BASE}/encours/memory/suggest?codeArticle=${encodeURIComponent(l.codeArticle)}`)
      .then((r) => r.json())
      .then((d) => { if (d.allMachines) setMemSuggestions(d.allMachines); })
      .catch(() => {});
  }, [l.codeArticle]);
  const memMap = Object.fromEntries(memSuggestions.map((m) => [m.machineId, m.count]));

  const [operateurs,  setOperateurs]  = useState(editData?.operateurs || []);
  const [dateDebut,   setDateDebut]   = useState(
    editData?.dateDebut || new Date().toISOString().split("T")[0]
  );
  const [notes,       setNotes]       = useState(editData?.notes || l.remarque || "");
  const [qtyOverride, setQtyOverride] = useState(editData?.qty || l.qte || 0);

  // Durée recalculée en fonction de la qté override
  const dureeMin =
    l.tpsUnitaire > 0
      ? Math.round(l.tpsUnitaire * qtyOverride * 60)
      : l.tempsPrevu;

  // Fusion opérateurs config ilot + personnel JSON
  // p.poste = label du POSTES_FILTRES (ex "Fraisage CNC") ou "" = tous postes
  const personnelPoste = personnel.filter((p) => {
    if (!p.poste) return true; // pas de poste = disponible partout
    // Trouver les postes SQL correspondant au label choisi
    const groupe = postesFiltres.find((f) => f.label === p.poste);
    const postesLabel = groupe ? groupe.postes : [p.poste];
    // Vérifier si l'îlot a au moins un poste en commun
    return ilot.postesDeCharge?.some((pc) => postesLabel.includes(pc));
  }).map((p) => p.nom);

  const tousOperateurs = [
    ...new Set([...(ilot.operateurs || []), ...personnelPoste])
  ];

  const toggleOp = (op) =>
    setOperateurs((prev) =>
      prev.includes(op) ? prev.filter((o) => o !== op) : [...prev, op]
    );

  const S = {
    label: { fontSize: 11, fontWeight: 700, color: "#374151", display: "block", marginBottom: 4, textTransform: "uppercase", letterSpacing: 0.4 },
    input: { width: "100%", border: "1.5px solid #e5e7eb", borderRadius: 8, padding: "8px 12px", fontSize: 13, outline: "none", boxSizing: "border-box", fontFamily: "inherit" },
    section: { marginBottom: 16 },
  };

  return (
    <div
      style={{
        position: "fixed", inset: 0, background: "rgba(0,0,0,0.55)",
        zIndex: 1000, display: "flex", alignItems: "center", justifyContent: "center", padding: 20,
      }}
      onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}
    >
      <div
        style={{
          background: "#fff", borderRadius: 18, padding: 28,
          width: 520, maxHeight: "92vh", overflowY: "auto",
          boxShadow: "0 24px 64px rgba(0,0,0,0.22)",
        }}
      >
        {/* ── Header ── */}
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 20 }}>
          <div>
            <h3 style={{ margin: 0, fontSize: 16, fontWeight: 800, color: "#1e293b" }}>
              {editData ? "Modifier l'affectation" : machine ? `Affecter → ${machine.nom}` : `Affecter dans ${ilot.nom}`}
            </h3>
            <div style={{ fontSize: 12, color: "#64748b", marginTop: 2 }}>
              {ilot.nom}{machine ? ` · ` : ""}<span style={{ fontFamily: "monospace" }}>{machine?.poste || ""}</span>
            </div>
          </div>
          <div style={{ display: "flex", gap: 8 }}>
            {onOpenPlans && l.codeArticle && (
              <button
                onClick={() => onOpenPlans(l.codeArticle, l.designation)}
                style={{ background: "#eff6ff", border: "1px solid #bfdbfe", borderRadius: 8, padding: "6px 12px", cursor: "pointer", fontSize: 13, color: "#3b82f6", fontWeight: 700 }}
                title="Voir les plans de fabrication"
              >
                📄 Plans
              </button>
            )}
            <button
              onClick={onClose}
              style={{ background: "#f1f5f9", border: "none", borderRadius: 8, padding: "6px 12px", cursor: "pointer", fontSize: 14 }}
            >
              ✕
            </button>
          </div>
        </div>

        {/* ── Sélecteur machine (quand drop sur l'îlot, pas sur une machine) ── */}
        {!machineProp && !editData && (
          <div style={{ ...S.section, background: `${ilot.couleur}08`, borderRadius: 10, padding: 12, border: `1.5px solid ${ilot.couleur}30` }}>
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 8 }}>
              <label style={{ ...S.label, marginBottom: 0 }}>Machine</label>
              {memSuggestions.length > 0 && (
                <span style={{ fontSize: 10, color: "#f59e0b", fontWeight: 700 }}>
                  ⭐ {memSuggestions.length} machine{memSuggestions.length > 1 ? "s" : ""} déjà utilisée{memSuggestions.length > 1 ? "s" : ""}
                </span>
              )}
            </div>
            <div style={{ display: "flex", flexWrap: "wrap", gap: 7 }}>
              {machinesDispos
                .slice()
                .sort((a, b) => (memMap[b.id] || 0) - (memMap[a.id] || 0))
                .map((m) => {
                  const count   = memMap[m.id] || 0;
                  const isSelected = selectedMachine?.id === m.id;
                  return (
                    <button
                      key={m.id}
                      onClick={() => setSelectedMachine(isSelected ? null : m)}
                      style={{
                        position: "relative",
                        padding: "7px 12px",
                        borderRadius: 9,
                        border: isSelected
                          ? `2px solid ${ilot.couleur}`
                          : count > 0 ? "2px solid #fbbf24" : "1.5px solid #e5e7eb",
                        background: isSelected ? `${ilot.couleur}18` : count > 0 ? "#fffbeb" : "#f8fafc",
                        cursor: "pointer",
                        textAlign: "left",
                        transition: "all 0.12s",
                      }}
                    >
                      {count > 0 && (
                        <span style={{
                          position: "absolute", top: -7, right: -7,
                          background: "#f59e0b", color: "#fff",
                          borderRadius: 10, fontSize: 9, fontWeight: 800,
                          padding: "1px 5px", lineHeight: 1.4,
                        }}>
                          ×{count}
                        </span>
                      )}
                      <div style={{ fontSize: 12, fontWeight: 700, color: isSelected ? ilot.couleur : "#1e293b" }}>
                        {m.nom}
                      </div>
                      <div style={{ fontSize: 10, color: "#64748b", marginTop: 1 }}>
                        {m.poste} · {m.groupeNom}
                      </div>
                    </button>
                  );
                })}
            </div>
            {!selectedMachine && (
              <div style={{ fontSize: 10, color: "#ef4444", marginTop: 6 }}>
                Sélectionnez une machine pour continuer
              </div>
            )}
          </div>
        )}

        {/* ── Fiche lancement ── */}
        <div
          style={{
            background: "#f8fafc", borderRadius: 10, padding: 14, marginBottom: 18,
            border: `1.5px solid ${ilot.couleur}40`,
          }}
        >
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
            <div>
              <div style={{ fontSize: 9, color: "#94a3b8", fontWeight: 700, textTransform: "uppercase" }}>Lancement</div>
              <div style={{ fontWeight: 800, fontFamily: "monospace", fontSize: 13 }}>{l.id}</div>
            </div>
            <div>
              <div style={{ fontSize: 9, color: "#94a3b8", fontWeight: 700, textTransform: "uppercase" }}>Article</div>
              <div style={{ fontWeight: 600 }}>{l.designation}</div>
            </div>
            <div>
              <div style={{ fontSize: 9, color: "#94a3b8", fontWeight: 700, textTransform: "uppercase" }}>Phase / Poste ERP</div>
              <div style={{ fontFamily: "monospace" }}>Ph.{l.phase} / {l.poste}</div>
            </div>
            <div>
              <div style={{ fontSize: 9, color: "#94a3b8", fontWeight: 700, textTransform: "uppercase" }}>Statut ERP</div>
              <div style={{ marginTop: 2 }}>
                {l.statut === "encours"
                  ? <Badge color="#f59e0b">⚙️ En cours</Badge>
                  : <Badge color="#6366f1">📦 Étagère</Badge>}
              </div>
            </div>
            <div>
              <div style={{ fontSize: 9, color: "#94a3b8", fontWeight: 700, textTransform: "uppercase" }}>Temps prévu (total)</div>
              <div style={{ color: "#6366f1", fontWeight: 700 }}>{fmtMin(l.tempsPrevu)}</div>
            </div>
            <div>
              <div style={{ fontSize: 9, color: "#94a3b8", fontWeight: 700, textTransform: "uppercase" }}>Cadence (exéc. seule)</div>
              <div style={{ color: "#0ea5e9", fontWeight: 700 }}>
                {l.pph ? `⚡ ${l.pph} pc/h` : "Non disponible"}
              </div>
            </div>
          </div>

          {l.dispoDepuis && (
            <div style={{ marginTop: 8, fontSize: 10, color: "#64748b" }}>
              {l.sourceDate === "POINTAGE" ? "🏁 Fin phase précédente" : "📤 Sortie magasin"} :&nbsp;
              {fmtDate(l.dispoDepuis)}
            </div>
          )}
          {l.isRafale && (
            <div style={{ marginTop: 6, fontSize: 10, color: "#ef4444", fontWeight: 700 }}>
              ⚡ RAFALE — Gamme : {l.rafalePostes}
            </div>
          )}
        </div>

        {/* ── Quantité ── */}
        {l.qte > 0 && (
          <div style={S.section}>
            <label style={S.label}>
              Quantité à planifier
              <span style={{ fontWeight: 400, color: "#94a3b8", textTransform: "none" }}>
                {" "}(total OF : {l.qte.toLocaleString("fr-FR")} pcs)
              </span>
            </label>
            <input
              type="number"
              value={qtyOverride}
              min={1}
              max={l.qte}
              onChange={(e) => setQtyOverride(Math.max(1, Math.min(l.qte, Number(e.target.value))))}
              style={S.input}
            />
            <div style={{ marginTop: 5, fontSize: 11, color: "#6366f1" }}>
              ⏱ Durée estimée :&nbsp;<strong>{fmtMin(dureeMin)}</strong>
              {l.pph && (
                <span style={{ color: "#0ea5e9", marginLeft: 10 }}>
                  ⚡ {l.pph} pc/h (réglage exclu)
                </span>
              )}
            </div>
          </div>
        )}

        {/* ── Date de début ── */}
        <div style={S.section}>
          <label style={S.label}>Date de début planifiée</label>
          <input
            type="date"
            value={dateDebut}
            onChange={(e) => setDateDebut(e.target.value)}
            style={S.input}
          />
        </div>

        {/* ── Configuration équipe ── */}
        <div style={{ ...S.section, background: "#f8fafc", borderRadius: 10, padding: 12 }}>
          <div style={{ fontSize: 10, fontWeight: 700, color: "#94a3b8", textTransform: "uppercase", marginBottom: 4 }}>
            Configuration équipe
          </div>
          <div style={{ fontWeight: 700, fontSize: 13, color: "#1e293b" }}>{equipeConfig.label}</div>
          <div style={{ display: "flex", gap: 6, marginTop: 6, flexWrap: "wrap" }}>
            {equipeConfig.shifts.map((s) => (
              <span
                key={s.name}
                style={{
                  fontSize: 10, background: "#e0f2fe", color: "#0369a1",
                  padding: "2px 8px", borderRadius: 4, fontWeight: 600,
                }}
              >
                {s.name} {s.start}h – {s.end < s.start ? "06" : s.end}h
              </span>
            ))}
            <span style={{ fontSize: 10, color: "#64748b" }}>
              · {equipeConfig.heuresJour}h/jour
            </span>
          </div>
        </div>

        {/* ── Opérateurs ── */}
        <div style={S.section}>
          <label style={S.label}>Opérateurs affectés</label>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 7 }}>
            {tousOperateurs.map((op) => {
              const sel = operateurs.includes(op);
              return (
                <button
                  key={op}
                  onClick={() => toggleOp(op)}
                  style={{
                    padding: "6px 12px", borderRadius: 7, fontSize: 12, cursor: "pointer",
                    fontWeight: 600, transition: "all 0.1s", fontFamily: "inherit",
                    background: sel ? ilot.couleur : "#f1f5f9",
                    color: sel ? "#fff" : "#475569",
                    border: `1.5px solid ${sel ? ilot.couleur : "#e5e7eb"}`,
                  }}
                >
                  {sel ? "✓ " : ""}{op}
                </button>
              );
            })}
          </div>
          {operateurs.length === 0 && (
            <div style={{ fontSize: 10, color: "#f59e0b", marginTop: 4 }}>
              ⚠️ Aucun opérateur sélectionné
            </div>
          )}
        </div>

        {/* ── Notes ── */}
        <div style={S.section}>
          <label style={S.label}>Notes / Consignes</label>
          <textarea
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            rows={2}
            placeholder="Instructions particulières, outillage spécifique, remarques..."
            style={{ ...S.input, resize: "vertical" }}
          />
        </div>

        {/* ── Boutons ── */}
        <div style={{ display: "flex", gap: 10, marginTop: 4 }}>
          <button
            onClick={onClose}
            style={{
              flex: 1, padding: "11px", borderRadius: 9, border: "1.5px solid #e5e7eb",
              background: "#fff", cursor: "pointer", fontSize: 13, fontWeight: 600, fontFamily: "inherit",
            }}
          >
            Annuler
          </button>
          <button
            onClick={() => {
              if (!machine) return;
              onConfirm({ operateurs, dateDebut, notes, qty: qtyOverride, pph: l.pph, dureeMin, selectedMachine: machine });
            }}
            disabled={!machine}
            style={{
              flex: 2, padding: "11px", borderRadius: 9, border: "none",
              background: machine ? ilot.couleur : "#cbd5e1", color: "#fff",
              cursor: machine ? "pointer" : "not-allowed",
              fontSize: 13, fontWeight: 700, fontFamily: "inherit",
            }}
          >
            ✅ {editData ? "Enregistrer la modification" : "Valider l'affectation"}
          </button>
        </div>
      </div>
    </div>
  );
}
import React, { useState } from "react";
import { getAllMachines } from "../config";
import ProgressBar from "../components/ProgressBar";
import { fmtMin } from "../utils";

export default function RecapView({
  assignments, ilots, equipeConfig,
  filterPoste, postesFiltres,
  personnel, onPersonnelChange, apiBase,
}) {
  const [newNom,    setNewNom]    = useState("");
  const [newPoste,  setNewPoste]  = useState("");
  const [showPerso, setShowPerso] = useState(true);

  const minsDisposSemaine = equipeConfig.heuresJour * 60 * 5;

  // ── Filtre îlots selon poste sélectionné ─────────────────────────────────
  const filteredIlots = (() => {
    if (!filterPoste || filterPoste === "tous") return ilots;
    const groupe = postesFiltres?.find((f) => f.label === filterPoste);
    const postesActifs = new Set(groupe ? groupe.postes : [filterPoste]);
    return ilots
      .map((ilot) => {
        const groupesFiltres = (ilot.groupes || [])
          .map((g) => ({
            ...g,
            machines: (g.machines || []).filter((m) =>
              (m.postes || [m.poste]).some((p) => postesActifs.has(p))
            ),
          }))
          .filter((g) => g.machines.length > 0);
        if (groupesFiltres.length === 0) return null;
        return { ...ilot, groupes: groupesFiltres };
      })
      .filter(Boolean);
  })();

  // ── KPIs (sur les îlots filtrés) ─────────────────────────────────────────
  const filteredMachineIds = new Set(
    filteredIlots.flatMap((il) => getAllMachines(il).map((m) => m.id))
  );
  const filteredAssign = assignments.filter((a) => filteredMachineIds.has(a.machineId));
  const totalMin  = filteredAssign.reduce((s, a) => s + (a.dureeMin || 0), 0);
  const nbMachines = new Set(filteredAssign.map((a) => a.machineId)).size;

  // ── Gestion personnel ─────────────────────────────────────────────────────
  const addPersonne = () => {
    if (!newNom.trim()) return;
    const updated = [...personnel, { id: Date.now(), nom: newNom.trim(), poste: newPoste.trim() }];
    onPersonnelChange(updated);
    setNewNom(""); setNewPoste("");
  };

  const removePersonne = (id) => onPersonnelChange(personnel.filter((p) => p.id !== id));

  // Personnel filtré selon poste sélectionné
  const personnelFiltre = (() => {
    if (!filterPoste || filterPoste === "tous") return personnel;
    const groupe = postesFiltres?.find((f) => f.label === filterPoste);
    const postesActifs = new Set(groupe ? groupe.postes : [filterPoste]);
    return personnel.filter((p) => !p.poste || postesActifs.has(p.poste) || p.poste === filterPoste);
  })();

  return (
    <div>
      {/* ── KPIs ── */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: 12, marginBottom: 20 }}>
        {[
          { label: "Lancements planifiés", value: filteredAssign.length, color: "#0ea5e9" },
          { label: "Machines utilisées",   value: nbMachines,             color: "#8b5cf6" },
          { label: "Charge totale",        value: fmtMin(totalMin),        color: "#10b981" },
          { label: "Personnel affecté",    value: personnelFiltre.length,  color: "#f59e0b" },
        ].map((k) => (
          <div key={k.label} style={{
            background: "#fff", borderRadius: 12, padding: "16px 18px",
            border: `1.5px solid ${k.color}20`,
          }}>
            <div style={{ fontSize: 26, fontWeight: 800, color: k.color }}>{k.value}</div>
            <div style={{ fontSize: 11, color: "#64748b", marginTop: 4 }}>{k.label}</div>
          </div>
        ))}
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "1fr 320px", gap: 16, alignItems: "start" }}>

        {/* ── Charge par îlot / machine ── */}
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(300px, 1fr))", gap: 14 }}>
          {filteredIlots.length === 0 && (
            <div style={{ gridColumn: "1/-1", textAlign: "center", padding: 40, color: "#94a3b8", background: "#fff", borderRadius: 14 }}>
              Aucune machine pour ce filtre
            </div>
          )}
          {filteredIlots.map((ilot) => {
            const machines = getAllMachines(ilot);
            const ilotA   = filteredAssign.filter((a) => a.ilotId === ilot.id);
            const ilotMin = ilotA.reduce((s, a) => s + (a.dureeMin || 0), 0);
            const chargePct = machines.length > 0
              ? Math.min(100, Math.round((ilotMin / (minsDisposSemaine * machines.length)) * 100))
              : 0;

            return (
              <div key={ilot.id} style={{
                background: "#fff", borderRadius: 14,
                border: `1.5px solid ${ilot.couleur}30`, overflow: "hidden",
              }}>
                <div style={{
                  padding: "12px 16px", background: `${ilot.couleur}10`,
                  borderBottom: `1px solid ${ilot.couleur}20`,
                  display: "flex", justifyContent: "space-between", alignItems: "flex-start",
                }}>
                  <div>
                    <div style={{ fontWeight: 800, color: "#1e293b" }}>{ilot.nom}</div>
                    <div style={{ fontSize: 11, color: "#64748b", marginTop: 2 }}>
                      {ilotA.length} affectation(s) · {fmtMin(ilotMin)}
                    </div>
                  </div>
                  <div style={{ textAlign: "right" }}>
                    <div style={{ fontSize: 16, fontWeight: 800, color: ilot.couleur }}>{chargePct}%</div>
                    <div style={{ fontSize: 9, color: "#94a3b8" }}>charge/sem.</div>
                  </div>
                </div>

                <div style={{ padding: "12px 16px" }}>
                  {machines.map((m) => {
                    const mA   = filteredAssign.filter((a) => a.machineId === m.id);
                    const mMin = mA.reduce((s, a) => s + (a.dureeMin || 0), 0);
                    const mPct = Math.min(100, Math.round((mMin / minsDisposSemaine) * 100));
                    return (
                      <div key={m.id} style={{ marginBottom: 12 }}>
                        <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 3 }}>
                          <div>
                            <span style={{ fontSize: 12, fontWeight: 700, color: "#374151" }}>{m.nom}</span>
                            <span style={{ fontSize: 10, color: "#94a3b8", marginLeft: 6, fontFamily: "monospace" }}>
                              {(m.postes || [m.poste]).join("/")}
                            </span>
                          </div>
                          <span style={{ fontSize: 11, color: "#64748b" }}>{mMin > 0 ? fmtMin(mMin) : "–"}</span>
                        </div>
                        <ProgressBar pct={mPct} color={mPct > 90 ? "#ef4444" : mPct > 70 ? "#f59e0b" : ilot.couleur} />
                        <div style={{ display: "flex", justifyContent: "space-between", marginTop: 2 }}>
                          <div style={{ fontSize: 10, color: "#94a3b8" }}>
                            {mA.length > 0 ? mA.map((a) => a.lancementId).join(", ") : "Libre"}
                          </div>
                          <div style={{ fontSize: 10, color: "#94a3b8" }}>{mPct}%</div>
                        </div>
                        {mA.map((a) => (
                          <div key={a.id} style={{
                            marginTop: 4, fontSize: 10, background: "#f8fafc",
                            borderRadius: 5, padding: "3px 7px",
                            border: `1px solid ${ilot.couleur}30`,
                          }}>
                            <span style={{ fontFamily: "monospace", fontWeight: 700, color: "#1e293b" }}>{a.lancementId}</span>
                            {a.operateurs?.length > 0 && <span style={{ color: "#64748b" }}> · 👥 {a.operateurs.join(", ")}</span>}
                            {a.dateDebut && <span style={{ color: "#94a3b8" }}> · 📅 {a.dateDebut}</span>}
                            {a.notes && <span style={{ color: "#64748b" }}> · 💬 {a.notes}</span>}
                          </div>
                        ))}
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>

        {/* ── Panel personnel ── */}
        <div style={{ background: "#fff", borderRadius: 14, border: "1.5px solid #e5e7eb", overflow: "hidden" }}>
          <div
            onClick={() => setShowPerso(!showPerso)}
            style={{
              padding: "12px 16px", background: "#f8fafc",
              borderBottom: "1px solid #e5e7eb",
              display: "flex", justifyContent: "space-between", alignItems: "center",
              cursor: "pointer", userSelect: "none",
            }}
          >
            <div style={{ fontWeight: 800, fontSize: 13, color: "#1e293b" }}>
              👥 Personnel {filterPoste !== "tous" ? `– ${filterPoste}` : ""}
            </div>
            <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
              <span style={{
                fontSize: 11, fontWeight: 700, background: "#0ea5e9",
                color: "#fff", padding: "2px 8px", borderRadius: 10,
              }}>{personnelFiltre.length}</span>
              <span style={{ color: "#94a3b8", fontSize: 12 }}>{showPerso ? "▲" : "▼"}</span>
            </div>
          </div>

          {showPerso && (
            <div style={{ padding: 14 }}>
              {/* Ajout */}
              <div style={{ marginBottom: 12 }}>
                <input
                  value={newNom}
                  onChange={(e) => setNewNom(e.target.value)}
                  onKeyDown={(e) => e.key === "Enter" && addPersonne()}
                  placeholder="Nom prénom"
                  style={{
                    width: "100%", boxSizing: "border-box",
                    border: "1.5px solid #e5e7eb", borderRadius: 7,
                    padding: "7px 10px", fontSize: 12, outline: "none", marginBottom: 6,
                  }}
                />
                <div style={{ display: "flex", gap: 6 }}>
                  <select
                    value={newPoste}
                    onChange={(e) => setNewPoste(e.target.value)}
                    style={{
                      flex: 1, border: "1.5px solid #e5e7eb", borderRadius: 7,
                      padding: "7px 6px", fontSize: 11, outline: "none",
                    }}
                  >
                    <option value="">Tous postes</option>
                    {postesFiltres?.map((f) => (
                      <option key={f.label} value={f.label}>{f.label}</option>
                    ))}
                  </select>
                  <button
                    onClick={addPersonne}
                    style={{
                      background: "#0ea5e9", color: "#fff", border: "none",
                      borderRadius: 7, padding: "7px 14px", fontSize: 12,
                      fontWeight: 700, cursor: "pointer",
                    }}
                  >
                    + Ajouter
                  </button>
                </div>
              </div>

              {/* Liste */}
              <div style={{ display: "flex", flexDirection: "column", gap: 5 }}>
                {personnelFiltre.length === 0 && (
                  <div style={{ fontSize: 11, color: "#94a3b8", textAlign: "center", padding: "12px 0" }}>
                    Aucun personnel enregistré
                  </div>
                )}
                {personnelFiltre.map((p) => (
                  <div key={p.id} style={{
                    display: "flex", justifyContent: "space-between", alignItems: "center",
                    background: "#f8fafc", borderRadius: 7, padding: "7px 10px",
                    border: "1px solid #e5e7eb",
                  }}>
                    <div>
                      <div style={{ fontSize: 12, fontWeight: 700, color: "#1e293b" }}>{p.nom}</div>
                      {p.poste && (
                        <div style={{ fontSize: 10, color: "#0ea5e9", fontFamily: "monospace" }}>{p.poste}</div>
                      )}
                    </div>
                    <button
                      onClick={() => removePersonne(p.id)}
                      style={{
                        background: "none", border: "none", cursor: "pointer",
                        color: "#ef4444", fontSize: 16, lineHeight: 1, padding: "0 4px",
                      }}
                    >
                      ✕
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* ── Tableau récap ── */}
      {filteredAssign.length > 0 && (
        <div style={{ marginTop: 20, background: "#fff", borderRadius: 14, border: "1px solid #e5e7eb", overflow: "hidden" }}>
          <div style={{ padding: "12px 16px", borderBottom: "1px solid #f1f5f9", fontWeight: 800, fontSize: 13, color: "#1e293b" }}>
            Toutes les affectations {filterPoste !== "tous" ? `– ${filterPoste}` : ""}
          </div>
          <div style={{ overflowX: "auto" }}>
            <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 12 }}>
              <thead>
                <tr style={{ background: "#f8fafc" }}>
                  {["Lancement", "Machine", "Îlot", "Qté", "Durée", "pc/h", "Début", "Opérateurs", "Notes"].map((h) => (
                    <th key={h} style={{
                      padding: "8px 12px", textAlign: "left", fontSize: 10,
                      fontWeight: 700, color: "#64748b", textTransform: "uppercase",
                      letterSpacing: 0.5, whiteSpace: "nowrap",
                    }}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {filteredAssign.map((a, i) => {
                  const ilot = ilots.find((il) => il.id === a.ilotId);
                  return (
                    <tr key={a.id} style={{ borderTop: "1px solid #f1f5f9", background: i % 2 === 0 ? "#fff" : "#fafafa" }}>
                      <td style={{ padding: "8px 12px", fontFamily: "monospace", fontWeight: 700, color: "#1e293b" }}>{a.lancementId}</td>
                      <td style={{ padding: "8px 12px", color: "#374151" }}>{a.machine?.nom}</td>
                      <td style={{ padding: "8px 12px" }}>
                        <span style={{ fontSize: 10, fontWeight: 700, color: ilot?.couleur || "#64748b" }}>
                          {ilot?.nom?.replace("Îlot ", "") || "–"}
                        </span>
                      </td>
                      <td style={{ padding: "8px 12px", color: "#64748b" }}>{a.qty?.toLocaleString("fr-FR") || "–"}</td>
                      <td style={{ padding: "8px 12px", color: "#6366f1", fontWeight: 600 }}>{fmtMin(a.dureeMin)}</td>
                      <td style={{ padding: "8px 12px", color: "#0ea5e9", fontWeight: 700 }}>{a.pph || "–"}</td>
                      <td style={{ padding: "8px 12px", color: "#64748b" }}>{a.dateDebut || "–"}</td>
                      <td style={{ padding: "8px 12px", color: "#64748b" }}>{a.operateurs?.join(", ") || "–"}</td>
                      <td style={{ padding: "8px 12px", color: "#64748b", maxWidth: 160, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{a.notes || "–"}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
import React, { useState } from "react";
import MachineDropZone from "../components/MachineDropZone";
import MachinePicker from "../components/MachinePicker";
import { fmtMin } from "../utils";

export default function IlotsView({
  ilots,
  pool,
  assignedIds,
  assignments,
  onDrop,
  onDropOnIlot,
  onRemove,
  onEdit,
  onNoteChange,
  onAutoplan,
  onClearIlot,
  onDragStart,
  encoursNonPlaces = [],
  memory = {},
  onAssignMachine,
}) {
  const [collapsed,   setCollapsed]   = useState({});
  const [dragOverIlot, setDragOverIlot] = useState(null);
  const [picker,      setPicker]      = useState(null); // { lancement, ilot }

  const toggle = (ilotId) =>
    setCollapsed((prev) => ({ ...prev, [ilotId]: !prev[ilotId] }));

  const allCollapsed = ilots.every((i) => !!collapsed[i.id]);

  const handleConfirm = (selectedMachines) => {
    if (!picker) return;
    const { lancement, ilot } = picker;
    selectedMachines.forEach((machine) => {
      onAssignMachine && onAssignMachine(lancement, machine, ilot);
    });
    setPicker(null);
  };

  return (
    <div>
      <div style={{ marginBottom: 16, display: "flex", justifyContent: "space-between", alignItems: "center" }}>
        <div>
          <h2 style={{ margin: 0, fontSize: 16, fontWeight: 800, color: "#1e293b" }}>
            Carte des îlots de production
          </h2>
          <p style={{ margin: "4px 0 0", fontSize: 12, color: "#64748b" }}>
            Glissez un lancement depuis la liste de gauche ou cliquez sur un lancement "Démarrés à placer"
          </p>
        </div>
        <button
          onClick={() => {
            const next = {};
            ilots.forEach((i) => { next[i.id] = !allCollapsed; });
            setCollapsed(next);
          }}
          style={{
            padding: "5px 12px", borderRadius: 7, border: "1px solid #e2e8f0",
            background: "#f8fafc", color: "#64748b", fontSize: 11,
            fontWeight: 600, cursor: "pointer",
          }}
        >
          {allCollapsed ? "↕ Tout ouvrir" : "↕ Tout réduire"}
        </button>
      </div>

      <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
        {ilots.map((ilot) => {
          const postesChargesVisibles = ilot.postesDeCharge || [];
          const aPlacerIlot = encoursNonPlaces.filter((l) =>
            postesChargesVisibles.includes(l.poste)
          );
          const isCollapsed   = !!collapsed[ilot.id];
          const assignCount   = assignments.filter((a) => a.ilotId === ilot.id).length;
          const totalMachines = (ilot.groupes || []).reduce((s, g) => s + g.machines.length, 0);
          const dispoMachines = (ilot.groupes || []).reduce(
            (s, g) => s + g.machines.filter((m) => m.disponible).length, 0
          );
          const nbPlanifiable = pool.filter(
            (l) => postesChargesVisibles.includes(l.poste) && !assignedIds.has(l.id)
          ).length;

          return (
            <div
              key={ilot.id}
              style={{
                background: "#fff", borderRadius: 16,
                border: `2px solid ${ilot.couleur}25`,
                overflow: "hidden",
                boxShadow: "0 2px 10px rgba(0,0,0,0.05)",
              }}
            >
              {/* Header */}
              <div
                onClick={() => toggle(ilot.id)}
                onDragOver={(e) => { e.preventDefault(); setDragOverIlot(ilot.id); }}
                onDragLeave={(e) => {
                  if (!e.relatedTarget || !e.currentTarget.contains(e.relatedTarget))
                    setDragOverIlot(null);
                }}
                onDrop={(e) => { setDragOverIlot(null); onDropOnIlot && onDropOnIlot(e, ilot); }}
                style={{
                  background: dragOverIlot === ilot.id
                    ? `${ilot.couleur}28`
                    : `linear-gradient(135deg, ${ilot.couleur}14, ${ilot.couleur}05)`,
                  padding: "14px 20px",
                  borderBottom: isCollapsed ? "none" : `1px solid ${ilot.couleur}20`,
                  display: "flex", justifyContent: "space-between",
                  alignItems: "flex-start", flexWrap: "wrap", gap: 10,
                  cursor: "pointer", userSelect: "none", transition: "background 0.15s",
                  outline: dragOverIlot === ilot.id ? `2px dashed ${ilot.couleur}` : "none",
                  outlineOffset: -2,
                }}
              >
                <div style={{ flex: 1 }}>
                  <div style={{ fontWeight: 800, fontSize: 15, color: "#1e293b", display: "flex", alignItems: "center", gap: 8 }}>
                    <span style={{ width: 10, height: 10, borderRadius: "50%", background: ilot.couleur, display: "inline-block", flexShrink: 0 }} />
                    {ilot.nom}
                    {isCollapsed && assignCount > 0 && (
                      <span style={{ fontSize: 10, background: `${ilot.couleur}18`, color: ilot.couleur, padding: "1px 7px", borderRadius: 8, fontWeight: 700 }}>
                        {assignCount} planifié{assignCount > 1 ? "s" : ""}
                      </span>
                    )}
                    {isCollapsed && aPlacerIlot.length > 0 && (
                      <span style={{ fontSize: 10, background: "#fef9c3", color: "#ca8a04", padding: "1px 7px", borderRadius: 8, fontWeight: 700, border: "1px solid #fde047" }}>
                        ⚙️ {aPlacerIlot.length} à placer
                      </span>
                    )}
                    {dragOverIlot === ilot.id && (
                      <span style={{ fontSize: 10, background: ilot.couleur, color: "#fff", padding: "2px 10px", borderRadius: 8, fontWeight: 700 }}>
                        ↙ Déposer ici
                      </span>
                    )}
                  </div>
                  {!isCollapsed && (
                    <>
                      <div style={{ fontSize: 11, color: "#64748b", marginTop: 3 }}>
                        👥 {(ilot.operateurs || []).join(" · ") || "–"}
                      </div>
                      <div style={{ display: "flex", gap: 5, marginTop: 8, flexWrap: "wrap" }}>
                        {postesChargesVisibles.map((p) => {
                          const cnt = pool.filter((l) => l.poste === p && !assignedIds.has(l.id)).length;
                          return (
                            <span
                              key={p}
                              onClick={(e) => e.stopPropagation()}
                              style={{
                                fontSize: 10, padding: "2px 8px", borderRadius: 4,
                                fontWeight: 700, fontFamily: "monospace",
                                background: cnt > 0 ? `${ilot.couleur}18` : "#f1f5f9",
                                color: cnt > 0 ? ilot.couleur : "#94a3b8",
                                border: `1px solid ${cnt > 0 ? ilot.couleur + "40" : "#e5e7eb"}`,
                              }}
                            >
                              {p} {cnt > 0 ? `(${cnt})` : "–"}
                            </span>
                          );
                        })}
                        {aPlacerIlot.length > 0 && (
                          <span style={{ fontSize: 10, padding: "2px 8px", borderRadius: 4, fontWeight: 700, background: "#fef9c3", color: "#ca8a04", border: "1px solid #fde047" }}>
                            ⚙️ {aPlacerIlot.length} démarré(s) à placer
                          </span>
                        )}
                      </div>
                    </>
                  )}
                </div>
                <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                  {assignCount > 0 && onClearIlot && (
                    <button
                      onClick={(e) => { e.stopPropagation(); onClearIlot(ilot.id, ilot.nom); }}
                      style={{ background: "transparent", color: "#ef4444", border: "1.5px solid #fca5a5", borderRadius: 7, padding: "5px 11px", cursor: "pointer", fontSize: 11, fontWeight: 700, display: "flex", alignItems: "center", gap: 5, flexShrink: 0 }}
                    >
                      🗑️ Vider
                      <span style={{ background: "#fee2e2", borderRadius: 5, padding: "0px 5px", fontSize: 10, color: "#ef4444" }}>{assignCount}</span>
                    </button>
                  )}
                  {nbPlanifiable > 0 && onAutoplan && (
                    <button
                      onClick={(e) => { e.stopPropagation(); onAutoplan(ilot); }}
                      style={{ background: "#f59e0b", color: "#fff", border: "none", borderRadius: 7, padding: "5px 11px", cursor: "pointer", fontSize: 11, fontWeight: 700, display: "flex", alignItems: "center", gap: 5, flexShrink: 0, boxShadow: "0 1px 4px rgba(245,158,11,0.3)" }}
                    >
                      ⚡ Auto
                      <span style={{ background: "rgba(0,0,0,0.18)", borderRadius: 5, padding: "0px 5px", fontSize: 10 }}>{nbPlanifiable}</span>
                    </button>
                  )}
                  <div style={{ textAlign: "right", flexShrink: 0 }}>
                    <div style={{ fontSize: 12, color: "#64748b" }}>{totalMachines} machine{totalMachines > 1 ? "s" : ""}</div>
                    <div style={{ fontSize: 11, color: "#22c55e", fontWeight: 700 }}>{dispoMachines} disponibles</div>
                  </div>
                  <div style={{ fontSize: 14, color: ilot.couleur, transform: isCollapsed ? "rotate(-90deg)" : "rotate(0deg)", transition: "transform 0.2s", lineHeight: 1 }}>▼</div>
                </div>
              </div>

              {/* Corps */}
              {!isCollapsed && (
                <div style={{ display: "grid", gridTemplateColumns: aPlacerIlot.length > 0 ? "1fr 220px" : "1fr", gap: 0 }}>
                  {/* Machines */}
                  <div style={{ padding: "16px 20px", display: "flex", flexDirection: "column", gap: 16, borderRight: aPlacerIlot.length > 0 ? `1px solid ${ilot.couleur}15` : "none" }}>
                    {(ilot.groupes || []).map((groupe) => (
                      <div key={groupe.id}>
                        <div style={{ fontSize: 11, fontWeight: 700, color: ilot.couleur, textTransform: "uppercase", letterSpacing: 0.6, marginBottom: 8, paddingBottom: 5, borderBottom: `2px solid ${ilot.couleur}30`, display: "flex", alignItems: "center", gap: 6 }}>
                          <span style={{ background: `${ilot.couleur}18`, border: `1px solid ${ilot.couleur}40`, borderRadius: 4, padding: "1px 8px", fontFamily: "monospace" }}>{groupe.nom}</span>
                          <span style={{ fontSize: 10, color: "#94a3b8", fontWeight: 400, textTransform: "none" }}>
                            {groupe.machines.filter((m) => m.disponible).length}/{groupe.machines.length} dispo
                          </span>
                        </div>
                        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(250px, 1fr))", gap: 10 }}>
                          {groupe.machines.map((machine) => (
                            <MachineDropZone
                              key={machine.id}
                              machine={machine}
                              ilot={ilot}
                              assignments={assignments}
                              onDrop={onDrop}
                              onRemove={onRemove}
                              onEdit={onEdit}
                              onNoteChange={onNoteChange}
                            />
                          ))}
                        </div>
                      </div>
                    ))}
                  </div>

                  {/* Démarrés à placer */}
                  {aPlacerIlot.length > 0 && (
                    <div style={{ padding: "16px 14px", background: "#fffbeb" }}>
                      <div style={{ fontSize: 10, fontWeight: 700, color: "#92400e", textTransform: "uppercase", letterSpacing: 0.6, marginBottom: 10, display: "flex", alignItems: "center", gap: 6 }}>
                        <span style={{ width: 7, height: 7, borderRadius: "50%", background: "#f59e0b", display: "inline-block" }} />
                        Démarrés à placer
                      </div>
                      <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                        {aPlacerIlot.map((l) => {
                          const artKey  = l.codeArticle || l.id;
                          const memArt  = memory[artKey] || {};
                          const allMac  = (ilot.groupes || []).flatMap((g) => g.machines);
                          const hasMac  = allMac.some((m) => m.poste === l.poste);

                          return (
                            <div
                              key={`${l.id}-${l.phase}`}
                              draggable
                              onDragStart={(e) => onDragStart(e, l)}
                              onClick={() => hasMac && setPicker({ lancement: l, ilot })}
                              title={hasMac ? "Cliquer pour affecter à une machine" : "Glisser sur une machine"}
                              style={{
                                background: "#fff",
                                border: "1.5px solid #fcd34d",
                                borderLeft: "4px solid #f59e0b",
                                borderRadius: 8,
                                padding: "8px 10px",
                                cursor: hasMac ? "pointer" : "grab",
                                transition: "box-shadow 0.12s",
                              }}
                              onMouseEnter={(e) => { if (hasMac) e.currentTarget.style.boxShadow = "0 3px 10px rgba(245,158,11,0.25)"; }}
                              onMouseLeave={(e) => { e.currentTarget.style.boxShadow = ""; }}
                            >
                              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 3 }}>
                                <span style={{ fontFamily: "monospace", fontWeight: 800, fontSize: 11, color: "#1e293b" }}>{l.id}</span>
                                <span style={{ fontSize: 8, fontWeight: 700, background: "#dcfce7", color: "#16a34a", padding: "1px 5px", borderRadius: 3 }}>⚙️ ERP</span>
                              </div>
                              <div style={{ fontSize: 10, color: "#64748b", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                                {l.designation}
                              </div>
                              <div style={{ fontSize: 10, color: "#94a3b8", marginTop: 2 }}>
                                Ph.{l.phase} · {l.poste}
                                {l.tempsPrevu > 0 ? ` · ⏱ ${fmtMin(l.tempsPrevu)}` : ""}
                              </div>
                              {l.operateur && (
                                <div style={{ fontSize: 10, color: "#0ea5e9", marginTop: 1 }}>👤 {l.operateur}</div>
                              )}
                              {/* Résumé mémoire */}
                              {(() => {
                                const knownMachines = Object.values(memArt).sort((a, b) => b.count - a.count).slice(0, 2);
                                if (!knownMachines.length) return null;
                                return (
                                  <div style={{ display: "flex", gap: 4, marginTop: 5, flexWrap: "wrap" }}>
                                    {knownMachines.map((m) => (
                                      <span key={m.machineId} style={{ fontSize: 9, background: "#fef3c7", color: "#92400e", borderRadius: 4, padding: "1px 5px", fontWeight: 600, border: "1px solid #fde68a" }}>
                                        {m.machineNom} ×{m.count}
                                      </span>
                                    ))}
                                  </div>
                                );
                              })()}
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>

      {picker && (
        <MachinePicker
          lancement={picker.lancement}
          machines={(picker.ilot.groupes || []).flatMap((g) =>
            g.machines.map((m) => ({
              ...m,
              ilotId:     picker.ilot.id,
              ilotNom:    picker.ilot.nom,
              accessoires: g.accessoires || [],
            }))
          )}
          memory={memory}
          onConfirm={handleConfirm}
          onClose={() => setPicker(null)}
        />
      )}
    </div>
  );
}

import React, { useState } from "react";
import { fmtMin } from "../utils";

// machines: [{ id, nom, poste, ilotId, ilotNom, accessoires?: [{id, nom}] }]
// onConfirm reçoit un tableau de { id, nom, poste, ilotId, ilotNom } (accessoire intégré dans nom/id si sélectionné)
export default function MachinePicker({ lancement, machines, memory, onConfirm, onClose }) {
  const artKey = lancement.codeArticle || lancement.id;
  const memArt = memory[artKey] || {};

  const sorted = [...machines].sort(
    (a, b) => (memArt[b.id]?.count || 0) - (memArt[a.id]?.count || 0)
  );
  const topId = sorted[0] && memArt[sorted[0].id] ? sorted[0].id : null;

  // sel : Set<machineId>
  const [sel, setSel] = useState(() => new Set(topId ? [topId] : []));
  // accSel : { [machineId]: accessoireId }
  const [accSel, setAccSel] = useState({});

  const toggleMachine = (id) => {
    setSel((prev) => {
      const next = new Set(prev);
      next.has(id) ? next.delete(id) : next.add(id);
      return next;
    });
  };

  const toggleAcc = (machineId, accId) => {
    setAccSel((prev) => ({
      ...prev,
      [machineId]: prev[machineId] === accId ? null : accId,
    }));
  };

  // Une machine avec accessoires ne peut être confirmée que si un accessoire est choisi
  const isReady = (m) => {
    if (!sel.has(m.id)) return false;
    if (m.accessoires?.length) return !!accSel[m.id];
    return true;
  };

  const readyCount = sorted.filter(isReady).length;

  const handleConfirm = () => {
    const result = sorted
      .filter(isReady)
      .map((m) => {
        const acc = m.accessoires?.find((a) => a.id === accSel[m.id]);
        if (acc) {
          return {
            ...m,
            id:  `${m.id}__${acc.id}`,
            nom: `${m.nom} · ${acc.nom}`,
          };
        }
        return m;
      });
    onConfirm(result);
  };

  return (
    <div
      style={{
        position: "fixed", inset: 0,
        background: "rgba(0,0,0,0.45)",
        zIndex: 1200,
        display: "flex", alignItems: "center", justifyContent: "center",
      }}
      onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}
    >
      <div style={{
        background: "#fff", borderRadius: 16,
        width: 360, maxHeight: "85vh",
        boxShadow: "0 20px 60px rgba(0,0,0,0.2)",
        display: "flex", flexDirection: "column",
        overflow: "hidden",
      }}>
        {/* Header */}
        <div style={{
          background: "#fffbeb", borderBottom: "1px solid #fde68a",
          padding: "12px 16px", flexShrink: 0,
          display: "flex", justifyContent: "space-between", alignItems: "flex-start",
        }}>
          <div>
            <div style={{ fontWeight: 800, fontSize: 13, color: "#1e293b", fontFamily: "monospace" }}>
              {lancement.id}
            </div>
            <div style={{ fontSize: 11, color: "#64748b", marginTop: 2 }}>{lancement.designation}</div>
            <div style={{ fontSize: 10, color: "#94a3b8", marginTop: 1 }}>
              Ph.{lancement.phase} · {lancement.poste}
              {lancement.tempsPrevu > 0 ? ` · ⏱ ${fmtMin(lancement.tempsPrevu)}` : ""}
            </div>
          </div>
          <button onClick={onClose} style={{ background: "none", border: "none", cursor: "pointer", color: "#94a3b8", fontSize: 16, padding: 2 }}>✕</button>
        </div>

        {/* Body */}
        <div style={{ flex: 1, overflowY: "auto", padding: "14px 16px" }}>
          <div style={{ fontSize: 11, fontWeight: 700, color: "#475569", marginBottom: 10 }}>
            Sur quelle machine ?
          </div>

          {sorted.length === 0 ? (
            <div style={{ fontSize: 12, color: "#94a3b8", textAlign: "center", padding: "16px 0" }}>
              Aucune machine configurée pour cet îlot
            </div>
          ) : (
            <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
              {sorted.map((m) => {
                const cnt        = memArt[m.id]?.count || 0;
                const isSelected = sel.has(m.id);
                const isTop      = m.id === topId;
                const hasAcc     = m.accessoires?.length > 0;
                const ready      = isReady(m);

                return (
                  <div key={m.id}>
                    {/* Bouton machine */}
                    <button
                      onClick={() => toggleMachine(m.id)}
                      style={{
                        width: "100%",
                        display: "flex", alignItems: "center", justifyContent: "space-between",
                        padding: "9px 12px", borderRadius: isSelected && hasAcc ? "9px 9px 0 0" : 9,
                        border: `2px solid ${ready ? "#0ea5e9" : isSelected ? "#f59e0b" : isTop ? "#f59e0b" : "#e5e7eb"}`,
                        background: ready ? "#e0f2fe" : isSelected ? "#fffbeb" : isTop ? "#fffbeb" : "#f8fafc",
                        cursor: "pointer", textAlign: "left", transition: "all 0.1s",
                      }}
                    >
                      <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                        <div style={{
                          width: 18, height: 18, borderRadius: "50%",
                          border: `2px solid ${ready ? "#0ea5e9" : isSelected ? "#f59e0b" : "#cbd5e1"}`,
                          background: ready ? "#0ea5e9" : "#fff",
                          display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0,
                        }}>
                          {ready && <span style={{ color: "#fff", fontSize: 10, fontWeight: 900 }}>✓</span>}
                          {isSelected && !ready && <span style={{ color: "#f59e0b", fontSize: 10, fontWeight: 900 }}>…</span>}
                        </div>
                        <div>
                          <div style={{ fontSize: 12, fontWeight: 700, color: "#1e293b" }}>{m.nom}</div>
                          <div style={{ fontSize: 10, color: "#64748b" }}>
                            {m.poste}{m.ilotNom ? ` · ${m.ilotNom}` : ""}
                            {hasAcc && isSelected && !accSel[m.id] && (
                              <span style={{ color: "#f59e0b", marginLeft: 6, fontWeight: 600 }}>→ choisir accessoire</span>
                            )}
                          </div>
                        </div>
                      </div>
                      <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                        {cnt > 0 && (
                          <span style={{ background: ready ? "#0ea5e9" : "#f59e0b", color: "#fff", borderRadius: 5, padding: "1px 6px", fontSize: 10, fontWeight: 700 }}>×{cnt}</span>
                        )}
                        {isTop && !isSelected && (
                          <span style={{ fontSize: 9, color: "#92400e", fontWeight: 700 }}>habituel</span>
                        )}
                      </div>
                    </button>

                    {/* Accessoires (visibles seulement si la machine est sélectionnée) */}
                    {isSelected && hasAcc && (
                      <div style={{
                        border: "2px solid #f59e0b", borderTop: "1px solid #fde68a",
                        borderRadius: "0 0 9px 9px",
                        background: "#fffdf0", padding: "8px 10px",
                      }}>
                        <div style={{ fontSize: 10, fontWeight: 600, color: "#92400e", marginBottom: 6 }}>
                          Accessoire / montage :
                        </div>
                        <div style={{ display: "flex", flexWrap: "wrap", gap: 5 }}>
                          {m.accessoires.map((acc) => {
                            const isAccSel = accSel[m.id] === acc.id;
                            return (
                              <button
                                key={acc.id}
                                onClick={(e) => { e.stopPropagation(); toggleAcc(m.id, acc.id); }}
                                style={{
                                  padding: "4px 10px", borderRadius: 6, fontSize: 11,
                                  border: `1.5px solid ${isAccSel ? "#0ea5e9" : "#e5e7eb"}`,
                                  background: isAccSel ? "#e0f2fe" : "#fff",
                                  color: isAccSel ? "#0369a1" : "#475569",
                                  fontWeight: isAccSel ? 700 : 400,
                                  cursor: "pointer",
                                }}
                              >
                                {isAccSel && "✓ "}{acc.nom}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Footer */}
        <div style={{ padding: "10px 16px", borderTop: "1px solid #f1f5f9", display: "flex", gap: 8, flexShrink: 0 }}>
          <button
            onClick={onClose}
            style={{ flex: 1, padding: "8px 0", borderRadius: 8, border: "1px solid #e5e7eb", background: "#f8fafc", color: "#64748b", fontSize: 12, fontWeight: 600, cursor: "pointer" }}
          >
            Annuler
          </button>
          <button
            onClick={handleConfirm}
            disabled={readyCount === 0}
            style={{
              flex: 2, padding: "8px 0", borderRadius: 8, border: "none",
              background: readyCount > 0 ? "#0ea5e9" : "#e5e7eb",
              color: readyCount > 0 ? "#fff" : "#94a3b8",
              fontSize: 12, fontWeight: 700,
              cursor: readyCount > 0 ? "pointer" : "not-allowed",
            }}
          >
            {readyCount === 0
              ? "Choisir une machine"
              : `Affecter à ${readyCount} machine${readyCount > 1 ? "s" : ""}`}
          </button>
        </div>
      </div>
    </div>
  );
}

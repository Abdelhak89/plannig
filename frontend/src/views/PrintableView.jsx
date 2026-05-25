import React from "react";
import { fmtMin, fmtDateCourt } from "../utils";

export default function PrintableView({ assignments, ilotsConfig, equipeConfig }) {
  const today = new Date().toLocaleDateString("fr-FR", {
    weekday: "long", day: "2-digit", month: "long", year: "numeric",
  });

  return (
    <div style={{ fontFamily: "Arial, sans-serif", fontSize: 10, color: "#1e293b", padding: "0 4px" }}>

      {/* ── En-tête de page ── */}
      <div style={{
        display: "flex", justifyContent: "space-between", alignItems: "flex-end",
        borderBottom: "2px solid #1e293b", paddingBottom: 8, marginBottom: 12,
      }}>
        <div>
          <div style={{ fontSize: 15, fontWeight: 800, letterSpacing: -0.3 }}>
            KEP METAL – Planning de production
          </div>
          <div style={{ fontSize: 9, color: "#64748b", marginTop: 2 }}>Imprimé le {today}</div>
        </div>
        <div style={{ textAlign: "right", fontSize: 9, color: "#64748b" }}>
          <div style={{ fontWeight: 700, fontSize: 10, color: "#1e293b" }}>{equipeConfig.label}</div>
          <div>{equipeConfig.heuresJour}h / jour</div>
          <div style={{ display: "flex", gap: 4, justifyContent: "flex-end", marginTop: 2, flexWrap: "wrap" }}>
            {equipeConfig.shifts.map((s) => (
              <span key={s.name} style={{ background: "#e0f2fe", color: "#0369a1", padding: "1px 5px", borderRadius: 3, fontWeight: 600 }}>
                {s.name} {s.start}h–{s.end < s.start ? "06" : s.end}h
              </span>
            ))}
          </div>
        </div>
      </div>

      {/* ── Ilots ── */}
      <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
        {ilotsConfig.map((ilot) => {
          const ilotAssigns = assignments.filter((a) => a.ilotId === ilot.id);
          const allMachines = (ilot.groupes || []).flatMap((g) =>
            g.machines.map((m) => ({ ...m, groupeNom: g.nom }))
          );

          if (allMachines.length === 0) return null;

          return (
            <div key={ilot.id} style={{
              border: `1.5px solid ${ilot.couleur}50`,
              borderRadius: 8, overflow: "hidden",
              pageBreakInside: "avoid",
            }}>
              {/* Header îlot */}
              <div style={{
                background: `${ilot.couleur}18`,
                borderBottom: `1px solid ${ilot.couleur}30`,
                padding: "5px 10px",
                display: "flex", justifyContent: "space-between", alignItems: "center",
              }}>
                <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                  <span style={{
                    width: 8, height: 8, borderRadius: "50%",
                    background: ilot.couleur, display: "inline-block", flexShrink: 0,
                  }} />
                  <span style={{ fontWeight: 800, fontSize: 11 }}>{ilot.nom}</span>
                  {(ilot.operateurs || []).length > 0 && (
                    <span style={{ fontSize: 9, color: "#64748b" }}>
                      · 👥 {ilot.operateurs.join(", ")}
                    </span>
                  )}
                </div>
                <div style={{ fontSize: 9, color: "#64748b", display: "flex", gap: 10 }}>
                  <span>{allMachines.length} machine{allMachines.length > 1 ? "s" : ""}</span>
                  {ilotAssigns.length > 0
                    ? <span style={{ fontWeight: 700, color: ilot.couleur }}>{ilotAssigns.length} affectation{ilotAssigns.length > 1 ? "s" : ""}</span>
                    : <span style={{ color: "#94a3b8" }}>Aucune affectation</span>
                  }
                  {ilotAssigns.length > 0 && (
                    <span style={{ fontWeight: 600, color: "#6366f1" }}>
                      ⏱ Total : {fmtMin(ilotAssigns.reduce((s, a) => s + (a.dureeMin || 0), 0))}
                    </span>
                  )}
                </div>
              </div>

              {/* Tableau machines × affectations */}
              <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 9 }}>
                <thead>
                  <tr style={{ background: "#f8fafc" }}>
                    {["Machine", "Poste", "Lancement", "Désignation", "Date début", "Durée", "Opérateurs", "Notes"].map((h) => (
                      <th key={h} style={{
                        padding: "3px 7px", textAlign: "left",
                        fontWeight: 700, color: "#475569",
                        borderBottom: "1px solid #e5e7eb", whiteSpace: "nowrap",
                      }}>{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {allMachines.map((machine, mi) => {
                    const machineAssigns = ilotAssigns.filter((a) => a.machineId === machine.id);

                    if (machineAssigns.length === 0) {
                      return (
                        <tr key={machine.id} style={{
                          borderBottom: "1px solid #f1f5f9",
                          background: mi % 2 === 0 ? "#fff" : "#fafafa",
                        }}>
                          <td style={{ padding: "3px 7px", fontWeight: 600, color: "#94a3b8" }}>{machine.nom}</td>
                          <td style={{ padding: "3px 7px", fontFamily: "monospace", color: "#94a3b8", fontSize: 8 }}>{machine.poste}</td>
                          <td colSpan={6} style={{ padding: "3px 7px", color: "#cbd5e1", fontStyle: "italic" }}>—</td>
                        </tr>
                      );
                    }

                    return machineAssigns.map((a, ai) => (
                      <tr key={a.id} style={{
                        borderBottom: "1px solid #f1f5f9",
                        background: mi % 2 === 0 ? "#fff" : "#fafafa",
                      }}>
                        {ai === 0 && (
                          <td rowSpan={machineAssigns.length} style={{
                            padding: "3px 7px", fontWeight: 700,
                            borderRight: `2px solid ${ilot.couleur}30`,
                            verticalAlign: "middle",
                          }}>{machine.nom}</td>
                        )}
                        {ai === 0 && (
                          <td rowSpan={machineAssigns.length} style={{
                            padding: "3px 7px", fontFamily: "monospace",
                            fontSize: 8, color: "#475569",
                            borderRight: `2px solid ${ilot.couleur}30`,
                            verticalAlign: "middle",
                          }}>{machine.poste}</td>
                        )}
                        <td style={{ padding: "3px 7px", fontFamily: "monospace", fontWeight: 700, color: ilot.couleur, whiteSpace: "nowrap" }}>
                          {a.lancementId}
                        </td>
                        <td style={{ padding: "3px 7px", maxWidth: 160, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                          {a.designation}
                        </td>
                        <td style={{ padding: "3px 7px", whiteSpace: "nowrap" }}>
                          {a.dateDebut ? fmtDateCourt(new Date(a.dateDebut)) : "—"}
                        </td>
                        <td style={{ padding: "3px 7px", whiteSpace: "nowrap", color: "#6366f1", fontWeight: 600 }}>
                          {a.dureeMin ? fmtMin(a.dureeMin) : "—"}
                        </td>
                        <td style={{ padding: "3px 7px", color: "#475569" }}>
                          {(a.operateurs || []).join(", ") || "—"}
                        </td>
                        <td style={{ padding: "3px 7px", color: "#64748b", fontStyle: a.notes ? "normal" : "italic", maxWidth: 120, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                          {a.notes || "—"}
                        </td>
                      </tr>
                    ));
                  })}
                </tbody>
              </table>
            </div>
          );
        })}
      </div>

      {/* ── Pied de page ── */}
      <div style={{ marginTop: 16, borderTop: "1px solid #e5e7eb", paddingTop: 6, fontSize: 8, color: "#94a3b8", display: "flex", justifyContent: "space-between" }}>
        <span>KEP METAL – Planification production</span>
        <span>Document généré par KEP Planning · {today}</span>
      </div>
    </div>
  );
}

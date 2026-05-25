import React, { useState, useEffect } from "react";
import { API_BASE } from "../config";

function fmtDate(iso) {
  if (!iso) return "—";
  return new Date(iso).toLocaleString("fr-FR", {
    day: "2-digit", month: "2-digit", year: "numeric",
    hour: "2-digit", minute: "2-digit",
  });
}

function DiffBadge({ n, label, color }) {
  if (!n) return null;
  return (
    <span style={{
      background: color + "20", color, padding: "2px 8px",
      borderRadius: 8, fontSize: 10, fontWeight: 700, marginRight: 6,
    }}>
      {n} {label}
    </span>
  );
}

function compareSnapshots(a, b) {
  const aMap = Object.fromEntries((a || []).map(x => [x.id, x]));
  const bMap = Object.fromEntries((b || []).map(x => [x.id, x]));
  const allIds = new Set([...Object.keys(aMap), ...Object.keys(bMap)]);

  const added    = [];
  const removed  = [];
  const modified = [];

  allIds.forEach(id => {
    const inA = aMap[id];
    const inB = bMap[id];
    if (inA && !inB) removed.push(inA);
    else if (!inA && inB) added.push(inB);
    else {
      const changed = [];
      if (inA.dateDebut !== inB.dateDebut) changed.push(`date: ${inA.dateDebut} → ${inB.dateDebut}`);
      if (inA.machineId !== inB.machineId) changed.push(`machine: ${inA.machineId} → ${inB.machineId}`);
      if ((inA.operateurs || []).join() !== (inB.operateurs || []).join())
        changed.push(`opérateurs: ${inA.operateurs?.join(",")} → ${inB.operateurs?.join(",")}`);
      if (changed.length) modified.push({ ...inB, changes: changed });
    }
  });

  return { added, removed, modified };
}

export default function SnapshotsView({ currentAssignments, apiBase }) {
  const base = apiBase || API_BASE;
  const [snapshots, setSnapshots]   = useState([]);
  const [loading, setLoading]       = useState(true);
  const [saving, setSaving]         = useState(false);
  const [nomModal, setNomModal]     = useState(false);
  const [nom, setNom]               = useState("");
  const [compare, setCompare]       = useState({ a: null, b: null });
  const [diffResult, setDiffResult] = useState(null);
  const [diffLoading, setDiffLoading] = useState(false);

  const load = () => {
    setLoading(true);
    fetch(`${base}/encours/snapshots`)
      .then(r => r.json())
      .then(d => { setSnapshots(Array.isArray(d) ? d : []); setLoading(false); })
      .catch(() => setLoading(false));
  };

  useEffect(load, []);

  const saveNow = async () => {
    if (!nom.trim()) return;
    setSaving(true);
    await fetch(`${base}/encours/snapshots`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ nom: nom.trim() }),
    });
    setSaving(false);
    setNomModal(false);
    setNom("");
    load();
  };

  const del = async (id) => {
    if (!window.confirm("Supprimer ce snapshot ?")) return;
    await fetch(`${base}/encours/snapshots/${id}`, { method: "DELETE" });
    load();
  };

  const loadForCompare = async (id, slot) => {
    setDiffLoading(true);
    const r = await fetch(`${base}/encours/snapshots/${id}`);
    const d = await r.json();
    setCompare(prev => {
      const next = { ...prev, [slot]: d };
      if (next.a && next.b) setDiffResult(compareSnapshots(next.a.assignments, next.b.assignments));
      setDiffLoading(false);
      return next;
    });
  };

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>

      {/* ── Header ── */}
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
        <div style={{ fontWeight: 800, fontSize: 15, color: "#1e293b" }}>
          📸 Historique des plannings
        </div>
        <button
          onClick={() => setNomModal(true)}
          style={{
            padding: "8px 16px", background: "#0ea5e9", color: "#fff",
            border: "none", borderRadius: 8, fontWeight: 700, cursor: "pointer", fontSize: 12,
          }}
        >
          💾 Sauvegarder le planning actuel
        </button>
      </div>

      {/* ── Modal nom ── */}
      {nomModal && (
        <div style={{
          position: "fixed", inset: 0, background: "rgba(0,0,0,0.4)",
          zIndex: 1000, display: "flex", alignItems: "center", justifyContent: "center",
        }}>
          <div style={{
            background: "#fff", borderRadius: 14, padding: 28, width: 380,
            boxShadow: "0 20px 60px rgba(0,0,0,0.2)",
          }}>
            <div style={{ fontWeight: 800, fontSize: 14, color: "#1e293b", marginBottom: 16 }}>
              💾 Nom du snapshot
            </div>
            <input
              autoFocus
              value={nom}
              onChange={e => setNom(e.target.value)}
              onKeyDown={e => e.key === "Enter" && saveNow()}
              placeholder="ex: Semaine 20 — Fraisage prioritaire"
              style={{
                width: "100%", border: "1.5px solid #e5e7eb", borderRadius: 8,
                padding: "9px 12px", fontSize: 13, outline: "none", boxSizing: "border-box",
              }}
            />
            <div style={{ display: "flex", gap: 10, marginTop: 16 }}>
              <button onClick={() => setNomModal(false)} style={{
                flex: 1, padding: 10, border: "1px solid #e5e7eb", borderRadius: 8,
                background: "#fff", cursor: "pointer", fontSize: 12,
              }}>Annuler</button>
              <button onClick={saveNow} disabled={saving || !nom.trim()} style={{
                flex: 2, padding: 10, background: "#0ea5e9", color: "#fff",
                border: "none", borderRadius: 8, fontWeight: 700, cursor: "pointer", fontSize: 12,
              }}>
                {saving ? "Sauvegarde..." : "✅ Sauvegarder"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ── Liste snapshots ── */}
      {loading ? (
        <div style={{ textAlign: "center", padding: 40, color: "#94a3b8" }}>Chargement...</div>
      ) : snapshots.length === 0 ? (
        <div style={{ textAlign: "center", padding: 40, color: "#94a3b8" }}>
          Aucun snapshot — sauvegardez le planning actuel pour commencer.
        </div>
      ) : (
        <div style={{ background: "#fff", borderRadius: 12, border: "1px solid #e5e7eb", overflow: "hidden" }}>
          <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 12 }}>
            <thead>
              <tr style={{ background: "#f8fafc" }}>
                {["Nom", "Type", "Date", "Comparer (A)", "Comparer (B)", ""].map(h => (
                  <th key={h} style={{
                    padding: "8px 14px", textAlign: "left", fontWeight: 700,
                    color: "#475569", fontSize: 10, borderBottom: "1px solid #e5e7eb",
                  }}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {snapshots.map((s, i) => (
                <tr key={s.id} style={{ background: i % 2 === 0 ? "#fff" : "#fafafa", borderBottom: "1px solid #f1f5f9" }}>
                  <td style={{ padding: "9px 14px", fontWeight: 600, color: "#1e293b" }}>{s.nom}</td>
                  <td style={{ padding: "9px 14px" }}>
                    <span style={{
                      background: s.type === "auto" ? "#e0f2fe" : "#d1fae5",
                      color: s.type === "auto" ? "#0369a1" : "#059669",
                      padding: "2px 8px", borderRadius: 8, fontSize: 10, fontWeight: 700,
                    }}>
                      {s.type === "auto" ? "Auto" : "Manuel"}
                    </span>
                  </td>
                  <td style={{ padding: "9px 14px", color: "#64748b", whiteSpace: "nowrap" }}>
                    {fmtDate(s.createdAt)}
                  </td>
                  <td style={{ padding: "9px 14px" }}>
                    <button
                      onClick={() => loadForCompare(s.id, "a")}
                      style={{
                        padding: "4px 10px", border: "1px solid",
                        borderColor: compare.a?.id === s.id ? "#0ea5e9" : "#e5e7eb",
                        background: compare.a?.id === s.id ? "#0ea5e9" : "#fff",
                        color: compare.a?.id === s.id ? "#fff" : "#475569",
                        borderRadius: 6, cursor: "pointer", fontSize: 11, fontWeight: 600,
                      }}
                    >
                      {compare.a?.id === s.id ? "✓ A" : "Sélect. A"}
                    </button>
                  </td>
                  <td style={{ padding: "9px 14px" }}>
                    <button
                      onClick={() => loadForCompare(s.id, "b")}
                      style={{
                        padding: "4px 10px", border: "1px solid",
                        borderColor: compare.b?.id === s.id ? "#8b5cf6" : "#e5e7eb",
                        background: compare.b?.id === s.id ? "#8b5cf6" : "#fff",
                        color: compare.b?.id === s.id ? "#fff" : "#475569",
                        borderRadius: 6, cursor: "pointer", fontSize: 11, fontWeight: 600,
                      }}
                    >
                      {compare.b?.id === s.id ? "✓ B" : "Sélect. B"}
                    </button>
                  </td>
                  <td style={{ padding: "9px 14px" }}>
                    <button onClick={() => del(s.id)} style={{
                      background: "none", border: "none", cursor: "pointer",
                      color: "#ef4444", fontSize: 14,
                    }}>🗑️</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* ── Résultat comparaison ── */}
      {diffLoading && (
        <div style={{ textAlign: "center", padding: 20, color: "#94a3b8" }}>Comparaison...</div>
      )}
      {diffResult && compare.a && compare.b && (
        <div style={{ background: "#fff", borderRadius: 12, border: "1px solid #e5e7eb", padding: 20 }}>
          <div style={{ fontWeight: 700, fontSize: 13, color: "#1e293b", marginBottom: 12 }}>
            Comparaison :&nbsp;
            <span style={{ color: "#0ea5e9" }}>{compare.a.nom}</span>
            &nbsp;→&nbsp;
            <span style={{ color: "#8b5cf6" }}>{compare.b.nom}</span>
          </div>

          <div style={{ display: "flex", gap: 10, marginBottom: 16, flexWrap: "wrap" }}>
            <DiffBadge n={diffResult.added.length}    label="ajouté(s)"    color="#059669" />
            <DiffBadge n={diffResult.removed.length}  label="retiré(s)"    color="#dc2626" />
            <DiffBadge n={diffResult.modified.length} label="modifié(s)"   color="#d97706" />
            {!diffResult.added.length && !diffResult.removed.length && !diffResult.modified.length && (
              <span style={{ color: "#64748b", fontSize: 12 }}>Aucune différence</span>
            )}
          </div>

          {[
            { list: diffResult.added,    label: "➕ Ajoutés",   color: "#059669", bg: "#d1fae5" },
            { list: diffResult.removed,  label: "➖ Retirés",   color: "#dc2626", bg: "#fee2e2" },
            { list: diffResult.modified, label: "✏️ Modifiés",  color: "#d97706", bg: "#fef3c7" },
          ].filter(s => s.list.length > 0).map(section => (
            <div key={section.label} style={{ marginBottom: 12 }}>
              <div style={{ fontWeight: 700, fontSize: 11, color: section.color, marginBottom: 6 }}>
                {section.label}
              </div>
              {section.list.map(item => (
                <div key={item.id} style={{
                  background: section.bg, borderRadius: 7, padding: "6px 10px",
                  marginBottom: 4, fontSize: 11,
                }}>
                  <span style={{ fontWeight: 700, fontFamily: "monospace" }}>{item.lancementId}</span>
                  &nbsp;—&nbsp;{item.designation}
                  &nbsp;·&nbsp;{item.machine?.nom || item.machineId}
                  {item.changes && (
                    <div style={{ color: "#92400e", marginTop: 2, fontSize: 10 }}>
                      {item.changes.join(" · ")}
                    </div>
                  )}
                </div>
              ))}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

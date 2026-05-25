import React, { useState, useEffect } from "react";
import { API_BASE } from "../config";

const STATUS_CFG = {
  a_lheure:          { label: "À l'heure",      color: "#059669", bg: "#d1fae5", icon: "✅" },
  a_venir:           { label: "À venir",         color: "#0369a1", bg: "#e0f2fe", icon: "🔵" },
  leger_retard:      { label: "Léger retard",    color: "#d97706", bg: "#fef3c7", icon: "⚠️" },
  en_retard:         { label: "En retard",       color: "#dc2626", bg: "#fee2e2", icon: "🔴" },
  non_demarre:       { label: "Non démarré",     color: "#dc2626", bg: "#fee2e2", icon: "⏰" },
  demarre_sans_plan: { label: "Démarré (sans planif.)", color: "#7c3aed", bg: "#ede9fe", icon: "❓" },
  non_planifie:      { label: "Non planifié",    color: "#64748b", bg: "#f1f5f9", icon: "—" },
};

function StatusBadge({ statut, retardJours }) {
  const cfg = STATUS_CFG[statut] || STATUS_CFG.non_planifie;
  return (
    <span style={{
      background: cfg.bg, color: cfg.color,
      padding: "2px 8px", borderRadius: 10, fontSize: 10, fontWeight: 700,
      display: "inline-flex", alignItems: "center", gap: 4, whiteSpace: "nowrap",
    }}>
      {cfg.icon} {cfg.label}
      {retardJours !== null && retardJours > 1 && (
        <span style={{ opacity: 0.8 }}>+{retardJours}j</span>
      )}
    </span>
  );
}

function fmtDate(iso) {
  if (!iso) return "—";
  return new Date(iso).toLocaleDateString("fr-FR");
}

export default function AdherenceView() {
  const [data, setData]       = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError]     = useState(null);
  const [collapsed, setCollapsed] = useState({});

  const load = () => {
    setLoading(true);
    setError(null);
    fetch(`${API_BASE}/encours/adherence`)
      .then((r) => r.json())
      .then((d) => { setData(Array.isArray(d) ? d : []); setLoading(false); })
      .catch((e) => { setError(e.message); setLoading(false); });
  };

  useEffect(load, []);

  if (loading) return (
    <div style={{ textAlign: "center", padding: 80, color: "#94a3b8", fontSize: 13 }}>
      Chargement de l'adhérence...
    </div>
  );

  if (error) return (
    <div style={{ textAlign: "center", padding: 80, color: "#ef4444" }}>
      <div style={{ fontSize: 32, marginBottom: 8 }}>⚠️</div>
      <div style={{ fontWeight: 700 }}>Erreur : {error}</div>
    </div>
  );

  if (!data.length) return (
    <div style={{ textAlign: "center", padding: 80, color: "#94a3b8" }}>
      <div style={{ fontSize: 44, marginBottom: 12 }}>📊</div>
      <div style={{ fontWeight: 600, fontSize: 14 }}>Aucune affectation planifiée</div>
      <div style={{ fontSize: 12, marginTop: 6 }}>Affectez des lancements aux machines depuis la vue Îlots</div>
    </div>
  );

  // ── KPIs ──────────────────────────────────────────────────────────────────
  const total        = data.length;
  const demarres     = data.filter(d => ["a_lheure", "leger_retard", "en_retard", "demarre_sans_plan"].includes(d.statut));
  const aLheure      = data.filter(d => d.statut === "a_lheure").length;
  const enRetard     = data.filter(d => ["leger_retard", "en_retard"].includes(d.statut)).length;
  const nonDemarre   = data.filter(d => d.statut === "non_demarre").length;
  const aVenir       = data.filter(d => d.statut === "a_venir").length;
  const base         = demarres.length; // lancements effectivement démarrés (hors "à venir")
  const pctAlheure   = base > 0 ? Math.round((aLheure / base) * 100) : null;

  // ── Grouper par îlot ──────────────────────────────────────────────────────
  const byIlot = {};
  data.forEach((item) => {
    const key = item.ilotId || "__sans_ilot__";
    if (!byIlot[key]) {
      byIlot[key] = {
        ilotId:      key,
        ilotNom:     item.ilotNom || "Sans îlot",
        ilotCouleur: item.ilotCouleur || "#64748b",
        items:       [],
      };
    }
    byIlot[key].items.push(item);
  });

  const toggle = (key) => setCollapsed(prev => ({ ...prev, [key]: !prev[key] }));

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>

      {/* ── KPI bar ───────────────────────────────────────────────────────── */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(5, 1fr)", gap: 10 }}>
        {[
          { label: "Total planifiés",  value: total,           color: "#0f172a", bg: "#f1f5f9" },
          { label: "Démarrés à l'heure", value: aLheure,      color: "#059669", bg: "#d1fae5" },
          { label: "En retard",        value: enRetard,        color: "#dc2626", bg: "#fee2e2" },
          { label: "Non démarrés",     value: nonDemarre,      color: "#d97706", bg: "#fef3c7" },
          {
            label: "% ponctualité",
            value: pctAlheure !== null ? `${pctAlheure}%` : "—",
            color: pctAlheure >= 80 ? "#059669" : pctAlheure >= 50 ? "#d97706" : "#dc2626",
            bg: "#e0f2fe",
          },
        ].map((kpi) => (
          <div key={kpi.label} style={{
            background: kpi.bg, borderRadius: 12, padding: "14px 18px",
            border: "1px solid rgba(0,0,0,0.05)",
          }}>
            <div style={{ fontSize: 26, fontWeight: 800, color: kpi.color, lineHeight: 1 }}>{kpi.value}</div>
            <div style={{ fontSize: 10, color: "#475569", fontWeight: 600, marginTop: 4 }}>{kpi.label}</div>
          </div>
        ))}
      </div>

      {/* ── Légende statuts ───────────────────────────────────────────────── */}
      <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
        <span style={{ fontSize: 10, color: "#64748b", fontWeight: 600 }}>Statuts :</span>
        {Object.entries(STATUS_CFG).map(([key, cfg]) => (
          <span key={key} style={{
            background: cfg.bg, color: cfg.color,
            padding: "2px 8px", borderRadius: 8, fontSize: 9, fontWeight: 700,
          }}>
            {cfg.icon} {cfg.label}
          </span>
        ))}
      </div>

      {/* ── Groupes par îlot ──────────────────────────────────────────────── */}
      {Object.values(byIlot).map(({ ilotId, ilotNom, ilotCouleur, items }) => {
        const isOpen       = !collapsed[ilotId];
        const nb_ok        = items.filter(i => i.statut === "a_lheure").length;
        const nb_retard    = items.filter(i => ["leger_retard", "en_retard"].includes(i.statut)).length;
        const nb_overdue   = items.filter(i => i.statut === "non_demarre").length;
        const nb_avenir    = items.filter(i => i.statut === "a_venir").length;

        return (
          <div key={ilotId} style={{
            background: "#fff", borderRadius: 12,
            border: "1px solid #e5e7eb", overflow: "hidden",
          }}>
            {/* En-tête îlot */}
            <div
              onClick={() => toggle(ilotId)}
              style={{
                padding: "11px 16px", display: "flex", alignItems: "center", gap: 10,
                cursor: "pointer", background: "#fafafa",
                borderBottom: isOpen ? "1px solid #e5e7eb" : "none",
                userSelect: "none",
              }}
            >
              <span style={{ width: 10, height: 10, borderRadius: "50%", background: ilotCouleur, flexShrink: 0 }} />
              <span style={{ fontWeight: 700, fontSize: 13, color: "#1e293b", flex: 1 }}>{ilotNom}</span>
              <span style={{ fontSize: 11, color: "#94a3b8" }}>{items.length} lancement{items.length > 1 ? "s" : ""}</span>
              {nb_ok      > 0 && <span style={{ fontSize: 11, color: "#059669", fontWeight: 700 }}>✅ {nb_ok}</span>}
              {nb_retard  > 0 && <span style={{ fontSize: 11, color: "#dc2626", fontWeight: 700 }}>🔴 {nb_retard}</span>}
              {nb_overdue > 0 && <span style={{ fontSize: 11, color: "#d97706", fontWeight: 700 }}>⏰ {nb_overdue}</span>}
              {nb_avenir  > 0 && <span style={{ fontSize: 11, color: "#0369a1", fontWeight: 700 }}>🔵 {nb_avenir}</span>}
              <span style={{ color: "#94a3b8", fontSize: 11 }}>{isOpen ? "▲" : "▼"}</span>
            </div>

            {/* Tableau */}
            {isOpen && (
              <div style={{ overflowX: "auto" }}>
                <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 12 }}>
                  <thead>
                    <tr style={{ background: "#f8fafc" }}>
                      {["Lancement", "Désignation", "Machine", "Poste", "Date planifiée", "1er pointage", "Écart", "Statut"].map((h) => (
                        <th key={h} style={{
                          padding: "7px 12px", textAlign: "left", fontWeight: 700,
                          color: "#475569", fontSize: 10, borderBottom: "1px solid #e5e7eb",
                          whiteSpace: "nowrap",
                        }}>
                          {h}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {items.map((item, idx) => {
                      const rowBg = item.statut === "non_demarre"
                        ? "#fffbeb"
                        : item.statut === "en_retard"
                        ? "#fff5f5"
                        : idx % 2 === 0 ? "#fff" : "#fafafa";

                      return (
                        <tr key={item.id} style={{ background: rowBg, borderBottom: "1px solid #f1f5f9" }}>
                          <td style={{ padding: "8px 12px", fontWeight: 700, color: "#1e293b", fontFamily: "monospace", fontSize: 11 }}>
                            {item.lancementId}
                          </td>
                          <td style={{ padding: "8px 12px", color: "#475569", maxWidth: 180, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                            {item.designation}
                          </td>
                          <td style={{ padding: "8px 12px", color: "#1e293b" }}>
                            {item.machineNom || item.machineId || "—"}
                          </td>
                          <td style={{ padding: "8px 12px", color: "#0ea5e9", fontFamily: "monospace", fontSize: 10, fontWeight: 700 }}>
                            {item.poste || "—"}
                          </td>
                          <td style={{ padding: "8px 12px", color: "#64748b", fontFamily: "monospace", whiteSpace: "nowrap" }}>
                            {fmtDate(item.datePrevu)}
                          </td>
                          <td style={{ padding: "8px 12px", color: "#64748b", fontFamily: "monospace", whiteSpace: "nowrap" }}>
                            {fmtDate(item.dateReel)}
                          </td>
                          <td style={{ padding: "8px 12px", fontWeight: 700, textAlign: "center" }}>
                            {item.retardJours === null ? (
                              <span style={{ color: "#94a3b8" }}>—</span>
                            ) : item.retardJours > 0 ? (
                              <span style={{ color: "#ef4444" }}>+{item.retardJours}j</span>
                            ) : item.retardJours < 0 ? (
                              <span style={{ color: "#10b981" }}>{item.retardJours}j</span>
                            ) : (
                              <span style={{ color: "#10b981" }}>0j</span>
                            )}
                          </td>
                          <td style={{ padding: "8px 12px" }}>
                            <StatusBadge statut={item.statut} retardJours={item.retardJours} />
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        );
      })}

      {/* Actualiser */}
      <div style={{ display: "flex", justifyContent: "flex-end", paddingBottom: 8 }}>
        <button
          onClick={load}
          style={{
            padding: "7px 16px", borderRadius: 7, border: "none",
            background: "#0ea5e9", color: "#fff", fontWeight: 700, fontSize: 12,
            cursor: "pointer",
          }}
        >
          🔄 Actualiser
        </button>
      </div>
    </div>
  );
}

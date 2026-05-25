import React from "react";
import Badge from "./Badge";
import ProgressBar from "./ProgressBar";
import { fmtMin, fmtDate, avancement } from "../utils";

export default function LancementCard({ lancement: l, onDragStart, onOpenPlans, onAssign, compact = false }) {
  const statutColor = l.statut === "encours" ? "#f59e0b" : "#6366f1";
  const pct = avancement(l);

  // Animation clignotement rafale
  if (l.isRafale && !document.getElementById("rafale-keyframes")) {
    const style = document.createElement("style");
    style.id = "rafale-keyframes";
    style.textContent = `
      @keyframes rafale-pulse {
        0%, 100% { box-shadow: 0 0 0 0 rgba(234,179,8,0); background: #fefce8; }
        50%       { box-shadow: 0 0 0 5px rgba(234,179,8,0.35); background: #fef08a; }
      }
    `;
    document.head.appendChild(style);
  }

  const borderColor = l.isRafale ? "#ef4444" : l.statut === "encours" ? "#fcd34d" : "#e5e7eb";

  return (
    <div
      draggable
      onDragStart={(e) => onDragStart(e, l)}
      onClick={() => onAssign && onAssign(l)}
      style={{
        background: l.isRafale ? "#fefce8" : l.statut === "encours" ? "#f0fdf4" : "#fff",
        animation: l.isRafale ? "rafale-pulse 2s ease-in-out infinite" : "none",
        border: `1.5px solid ${borderColor}`,
        borderLeft: `4px solid ${statutColor}`,
        borderRadius: 8,
        padding: compact ? "7px 9px" : "10px 12px",
        cursor: onAssign ? "pointer" : "grab",
        userSelect: "none",
        transition: "box-shadow 0.15s, transform 0.1s",
        boxShadow: "0 1px 3px rgba(0,0,0,0.06)",
      }}
      onMouseEnter={(e) => {
        e.currentTarget.style.boxShadow = "0 4px 14px rgba(0,0,0,0.12)";
        e.currentTarget.style.transform = "translateY(-1px)";
      }}
      onMouseLeave={(e) => {
        e.currentTarget.style.boxShadow = "0 1px 3px rgba(0,0,0,0.06)";
        e.currentTarget.style.transform = "";
      }}
    >
      {/* Ligne 1 — ID + badges + plans */}
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 6 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 6, flexShrink: 0 }}>
          <div style={{ fontWeight: 700, fontSize: 12, color: "#1e293b", fontFamily: "'IBM Plex Mono', monospace" }}>
            {l.id}
          </div>
          {onOpenPlans && l.codeArticle && (
            <button
              onClick={(e) => { e.stopPropagation(); e.preventDefault(); onOpenPlans(l.codeArticle, l.designation); }}
              title="Voir les plans"
              style={{ background: "#eff6ff", border: "1px solid #bfdbfe", borderRadius: 5, padding: "1px 6px", fontSize: 11, cursor: "pointer", color: "#3b82f6", fontWeight: 700, lineHeight: 1.4 }}
            >
              📄
            </button>
          )}
        </div>
        <div style={{ display: "flex", gap: 4, flexWrap: "wrap", justifyContent: "flex-end" }}>
          {l.statut === "encours" ? (
            <Badge color="#f59e0b">⚙️ En cours</Badge>
          ) : (
            <Badge color="#6366f1">📦 Étagère</Badge>
          )}
          {l.isRafale && <Badge color="#ef4444">⚡ RAFALE</Badge>}
        </div>
      </div>

      {/* Ligne 2 — Article + phase/poste */}
      <div style={{ display: "flex", justifyContent: "space-between", marginTop: 3 }}>
        <div style={{ fontSize: 11, color: "#475569", fontWeight: 600 }}>{l.designation}</div>
        <div style={{ fontSize: 10, color: "#94a3b8", whiteSpace: "nowrap" }}>
          Ph.{l.phase} · {l.poste}
        </div>
      </div>

      {!compact && (
        <>
          {/* Métriques */}
          <div style={{ display: "flex", gap: 10, marginTop: 5, flexWrap: "wrap" }}>
            {l.qte > 0 && (
              <span style={{ fontSize: 10, color: "#64748b" }}>
                📦 {l.qte.toLocaleString("fr-FR")} pcs
              </span>
            )}
            {l.tempsPrevu > 0 && (
              <span style={{ fontSize: 10, color: "#64748b" }}>⏱ {fmtMin(l.tempsPrevu)}</span>
            )}
            {l.pph && (
              <span style={{ fontSize: 10, color: "#0ea5e9", fontWeight: 700 }}>
                ⚡ {l.pph} pc/h
              </span>
            )}
            {l.operateur && (
              <span style={{ fontSize: 10, color: "#64748b" }}>👤 {l.operateur}</span>
            )}
          </div>

          {/* Barre avancement (en cours uniquement) */}
          {l.statut === "encours" && l.tempsPrevu > 0 && (
            <div style={{ marginTop: 5 }}>
              <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 1 }}>
                <span style={{ fontSize: 9, color: "#94a3b8" }}>Avancement ERP</span>
                <span style={{ fontSize: 9, fontWeight: 700, color: pct >= 100 ? "#ef4444" : "#64748b" }}>
                  {pct}%{l.enDepassement ? " ⚠️ Dépassement" : ""}
                </span>
              </div>
              <ProgressBar pct={pct} color={l.enDepassement ? "#ef4444" : "#f59e0b"} />
            </div>
          )}

          {/* Dispo depuis */}
          {l.dispoDepuis && (
            <div style={{ marginTop: 4, fontSize: 10, color: "#94a3b8" }}>
              {l.sourceDate === "POINTAGE" ? "🏁" : "📤"} Dispo depuis {fmtDate(l.dispoDepuis)}
            </div>
          )}

          {/* Rafale postes */}
          {l.isRafale && l.rafalePostes && (
            <div style={{ marginTop: 3, fontSize: 10, color: "#ef4444", fontWeight: 600 }}>
              Gamme : {l.rafalePostes}
            </div>
          )}

          {/* Remarque */}
          {l.remarque && (
            <div
              style={{
                marginTop: 4, fontSize: 10, color: "#64748b",
                background: "#fffbeb", borderRadius: 4,
                padding: "2px 6px", border: "1px solid #fde68a",
              }}
            >
              💬 {l.remarque}
            </div>
          )}
        </>
      )}

      {compact && (
        <div style={{ fontSize: 10, color: "#94a3b8", marginTop: 2 }}>
          Ph.{l.phase} · {l.poste}
          {l.pph ? ` · ⚡${l.pph} pc/h` : ""}
          {l.tempsPrevu > 0 ? ` · ${fmtMin(l.tempsPrevu)}` : ""}
        </div>
      )}
    </div>
  );
}
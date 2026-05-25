import React from "react";
import { EQUIPE_CONFIGS } from "../config";

export default function ConfigEquipe({ onSelect }) {
  return (
    <div
      style={{
        minHeight: "100vh",
        background: "linear-gradient(135deg, #0f172a 0%, #1e293b 55%, #0f172a 100%)",
        display: "flex", alignItems: "center", justifyContent: "center",
        padding: 20, fontFamily: "'Sora', sans-serif",
      }}
    >
      <div
        style={{
          background: "rgba(255,255,255,0.03)",
          border: "1px solid rgba(255,255,255,0.08)",
          borderRadius: 24, padding: "48px 44px",
          maxWidth: 500, width: "100%",
          backdropFilter: "blur(20px)",
        }}
      >
        {/* Logo */}
        <div style={{ textAlign: "center", marginBottom: 36 }}>
          <div style={{ fontSize: 54, marginBottom: 10 }}>🏭</div>
          <h1 style={{ margin: 0, fontSize: 26, fontWeight: 800, color: "#f1f5f9", letterSpacing: -0.5 }}>
            KEP METAL
          </h1>
          <p style={{ margin: "8px 0 0", color: "#475569", fontSize: 13 }}>
            Planification de Production
          </p>
        </div>

        {/* Titre section */}
        <div
          style={{
            fontSize: 10, fontWeight: 700, color: "#475569",
            letterSpacing: 1.2, textTransform: "uppercase", marginBottom: 14,
          }}
        >
          Choisir la configuration des équipes
        </div>

        {/* Boutons équipe */}
        <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
          {Object.entries(EQUIPE_CONFIGS).map(([key, cfg]) => (
            <button
              key={key}
              onClick={() => onSelect(key)}
              style={{
                padding: "15px 20px", borderRadius: 12,
                border: "1.5px solid rgba(255,255,255,0.06)",
                background: "rgba(255,255,255,0.03)",
                color: "#e2e8f0", cursor: "pointer",
                textAlign: "left", transition: "all 0.15s",
                fontFamily: "inherit", outline: "none",
              }}
              onMouseEnter={(e) => {
                e.currentTarget.style.background = "rgba(14,165,233,0.12)";
                e.currentTarget.style.borderColor = "#0ea5e9";
                e.currentTarget.style.transform = "translateX(4px)";
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.background = "rgba(255,255,255,0.03)";
                e.currentTarget.style.borderColor = "rgba(255,255,255,0.06)";
                e.currentTarget.style.transform = "";
              }}
            >
              <div style={{ fontWeight: 700, fontSize: 14, marginBottom: 4 }}>{cfg.label}</div>
              <div style={{ fontSize: 11, color: "#64748b" }}>
                {cfg.shifts.map(
                  (s) => `${s.name}: ${s.start}h–${s.end < s.start ? "06h" : `${s.end}h`}`
                ).join("  ·  ")}
                <span style={{ marginLeft: 8, color: "#475569" }}>({cfg.heuresJour}h/jour)</span>
              </div>
            </button>
          ))}
        </div>

        <div style={{ marginTop: 24, fontSize: 10, color: "#334155", textAlign: "center" }}>
          Modifiable depuis l'icône ⚙️ dans la barre du haut
        </div>
      </div>
    </div>
  );
}

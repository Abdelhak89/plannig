import React from "react";
import LancementCard from "./LancementCard";
import { POSTES_FILTRES } from "../config";

export default function Sidebar({
  pool,
  loading,
  error,
  refetch,
  apiBase,
  search,
  setSearch,
  filterStatut,
  setFilterStatut,
  filterPoste,
  setFilterPoste,
  allPostes,
  sidebarItems,
  affectes = [], // Sécurité si undefined
  onDragStart,
  onOpenPlans,
  onAssign,
}) {
  const etagereItems = sidebarItems.filter((l) => l.statut === "etagere");
  const encoursItems = sidebarItems.filter((l) => l.statut === "encours");

  const nbEtagere = etagereItems.length;
  const nbEncours = encoursItems.length;
  const nbRafale = sidebarItems.filter((l) => l.isRafale).length;

  // ── FILTRE DE SÉCURITÉ POUR LES PLANIFIÉS ──
  // On ne garde que les planifiés qui correspondent au filtre de poste actuel
  const planifiesFiltres = affectes.filter((l) => {
    const matchPoste = filterPoste === "tous" || l.poste === filterPoste;
    // On peut aussi ajouter un match sur la recherche textuelle ici si besoin
    const matchSearch =
      !search ||
      l.id?.toLowerCase().includes(search.toLowerCase()) ||
      l.designation?.toLowerCase().includes(search.toLowerCase());

    return matchPoste && matchSearch;
  });

  return (
    <div
      style={{
        width: 295,
        flexShrink: 0,
        background: "#fff",
        borderRight: "1px solid #e5e7eb",
        display: "flex",
        flexDirection: "column",
        overflow: "hidden",
      }}
    >
      {/* ── En-tête (Inchangé) ── */}
      <div
        style={{
          padding: "12px 13px",
          borderBottom: "1px solid #f1f5f9",
          background: "#fafafa",
        }}
      >
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            marginBottom: 8,
          }}
        >
          <div style={{ fontWeight: 800, fontSize: 13, color: "#1e293b" }}>
            Lancements
            <span
              style={{
                marginLeft: 6,
                background: "#f1f5f9",
                borderRadius: 10,
                padding: "1px 7px",
                fontSize: 11,
                fontWeight: 700,
                color: "#6366f1",
              }}
            >
              {sidebarItems.length}
            </span>
          </div>
          {error && (
            <span style={{ fontSize: 10, color: "#ef4444", fontWeight: 600 }}>
              ⚠️ API KO
            </span>
          )}
        </div>

        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="🔍 N° lancement, article, poste..."
          style={{
            width: "100%",
            border: "1.5px solid #e5e7eb",
            borderRadius: 8,
            padding: "7px 10px",
            fontSize: 12,
            outline: "none",
            boxSizing: "border-box",
            marginBottom: 7,
            fontFamily: "inherit",
          }}
        />

        <div style={{ display: "flex", gap: 5 }}>
          <select
            value={filterStatut}
            onChange={(e) => setFilterStatut(e.target.value)}
            style={{
              flex: 1,
              border: "1px solid #e5e7eb",
              borderRadius: 6,
              padding: "5px 5px",
              fontSize: 11,
              outline: "none",
            }}
          >
            <option value="tous">Tous statuts</option>
            <option value="etagere">📦 Étagère</option>
            <option value="encours">⚙️ En cours</option>
          </select>
          <select
            value={filterPoste}
            onChange={(e) => setFilterPoste(e.target.value)}
            style={{
              flex: 1,
              border: "1px solid #e5e7eb",
              borderRadius: 6,
              padding: "5px 5px",
              fontSize: 11,
              outline: "none",
            }}
          >
            <option value="tous">Tous postes</option>
            {POSTES_FILTRES.map((f) => (
              <option key={f.label} value={f.label}>
                {f.label}
              </option>
            ))}
          </select>
        </div>

        <div style={{ display: "flex", gap: 6, marginTop: 8 }}>
          {[
            {
              val: nbEtagere,
              label: "Étagère",
              color: "#6366f1",
              bg: "#f0f9ff",
            },
            {
              val: nbEncours,
              label: "En cours",
              color: "#f59e0b",
              bg: "#fffbeb",
            },
            { val: nbRafale, label: "Rafale", color: "#ef4444", bg: "#fefef2" },
          ].map((s) => (
            <div
              key={s.label}
              style={{
                flex: 1,
                background: s.bg,
                borderRadius: 7,
                padding: "5px 6px",
                textAlign: "center",
              }}
            >
              <div style={{ fontSize: 15, fontWeight: 800, color: s.color }}>
                {s.val}
              </div>
              <div style={{ fontSize: 9, color: "#64748b" }}>{s.label}</div>
            </div>
          ))}
        </div>
      </div>

      {/* ── Corps (Inchangé) ── */}
      <div style={{ flex: 1, overflowY: "auto", padding: "10px 11px" }}>
        {loading && pool.length === 0 && (
          <div style={{ textAlign: "center", padding: 30, color: "#94a3b8" }}>
            <div style={{ fontSize: 28, marginBottom: 8 }}>⏳</div>
            <div style={{ fontSize: 12 }}>Chargement depuis l'ERP...</div>
          </div>
        )}

        {encoursItems.length > 0 && (
          <>
            <div
              style={{
                fontSize: 10,
                fontWeight: 700,
                color: "#f59e0b",
                textTransform: "uppercase",
                letterSpacing: 0.8,
                marginBottom: 7,
                marginTop: 2,
              }}
            >
              ⚙️ En cours ERP — {encoursItems.length}
            </div>
            <div
              style={{
                display: "flex",
                flexDirection: "column",
                gap: 7,
                marginBottom: 14,
              }}
            >
              {encoursItems.map((l) => (
                <LancementCard
                  key={`${l.id}-${l.phase}-${l.poste || ""}`}
                  lancement={l}
                  onDragStart={onDragStart}
                  onOpenPlans={onOpenPlans}
                  onAssign={onAssign}
                />
              ))}
            </div>
          </>
        )}

        {etagereItems.length > 0 && (
          <>
            <div
              style={{
                fontSize: 10,
                fontWeight: 700,
                color: "#6366f1",
                textTransform: "uppercase",
                letterSpacing: 0.8,
                marginBottom: 7,
              }}
            >
              📦 Étagère — {etagereItems.length}
            </div>
            <div
              style={{
                display: "flex",
                flexDirection: "column",
                gap: 7,
                marginBottom: 14,
              }}
            >
              {etagereItems.map((l) => (
                <LancementCard
                  key={`${l.id}-${l.phase}-${l.poste || ""}`}
                  lancement={l}
                  onDragStart={onDragStart}
                  onOpenPlans={onOpenPlans}
                  onAssign={onAssign}
                />
              ))}
            </div>
          </>
        )}
      </div>

      {/* ── Planifiés (CORRIGÉ) ── */}
      {planifiesFiltres.length > 0 && (
        <div
          style={{
            borderTop: "2px solid #e5e7eb",
            padding: "8px 11px",
            background: "#f8fafc",
            maxHeight: 210,
            overflowY: "auto",
          }}
        >
          <div
            style={{
              fontSize: 10,
              fontWeight: 700,
              color: "#22c55e",
              textTransform: "uppercase",
              letterSpacing: 0.8,
              marginBottom: 6,
            }}
          >
            ✅ Planifiés — {planifiesFiltres.length}
          </div>
          <div style={{ display: "flex", flexDirection: "column", gap: 5 }}>
            {planifiesFiltres.map((l) => (
              <LancementCard
                key={`${l.id}-${l.phase}-${l.poste || ""}`}
                lancement={l}
                onDragStart={onDragStart}
                onOpenPlans={onOpenPlans}
                compact
              />
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

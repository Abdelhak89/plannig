import React, { useState, useEffect } from "react";
import { API_BASE } from "../config";
import MachinePicker from "../components/MachinePicker";

export default function AffiliationsView({ pool = [], ilotsConfig = [] }) {
  const [memory,   setMemory]   = useState({});
  const [loading,  setLoading]  = useState(true);
  const [search,   setSearch]   = useState("");
  const [tab,      setTab]      = useState("table"); // "table" | "ajouter"
  const [picker,   setPicker]   = useState(null);    // { lancement, ilot } ou { editEntry }
  const [editEntry, setEditEntry] = useState(null);  // { codeArticle, machineId } en cours d'édition
  const [collapsedClients, setCollapsedClients] = useState({});
  const toggleClient = (prefix) => setCollapsedClients((p) => ({ ...p, [prefix]: !p[prefix] }));

  const load = () => {
    setLoading(true);
    fetch(`${API_BASE}/encours/memory`)
      .then((r) => r.json())
      .then((d) => { setMemory(d || {}); setLoading(false); })
      .catch(() => setLoading(false));
  };

  useEffect(() => { load(); }, []);

  // ── Machines plates avec accessoires du groupe ──────────────────
  const allMachines = ilotsConfig.flatMap((ilot) =>
    (ilot.groupes || []).flatMap((g) =>
      g.machines.map((m) => ({
        ...m,
        ilotId:      ilot.id,
        ilotNom:     ilot.nom,
        accessoires: g.accessoires || [],
      }))
    )
  );

  // ── Liste plate de toutes les affiliations ──────────────────────
  const rows = [];
  for (const [codeArticle, machines] of Object.entries(memory)) {
    for (const m of Object.values(machines)) {
      rows.push({ codeArticle, ...m });
    }
  }
  rows.sort((a, b) => a.codeArticle.localeCompare(b.codeArticle));

  const filtered = rows.filter((r) => {
    if (!search) return true;
    const q = search.toLowerCase();
    return (
      r.codeArticle.toLowerCase().includes(q) ||
      (r.machineNom || "").toLowerCase().includes(q) ||
      (r.ilotNom    || "").toLowerCase().includes(q)
    );
  });

  // ── Pool pour la vue "Ajouter" ──────────────────────────────────
  const [poolSearch,     setPoolSearch]     = useState("");
  const [collapsedIlots, setCollapsedIlots] = useState({});
  const toggleIlot = (id) => setCollapsedIlots((p) => ({ ...p, [id]: !p[id] }));

  const poolFiltered = pool.filter((l) => {
    const artKey = l.codeArticle || l.id;
    if (memory[artKey] && Object.keys(memory[artKey]).length > 0) return false;
    if (!poolSearch) return true;
    const q = poolSearch.toLowerCase();
    return (
      artKey?.toLowerCase().includes(q) ||
      l.designation?.toLowerCase().includes(q) ||
      l.poste?.toLowerCase().includes(q)
    );
  });
  const byIlot = ilotsConfig.map((ilot) => {
    const postes = new Set(ilot.postesDeCharge || []);
    const items  = poolFiltered.filter((l) => postes.has(l.poste));
    return { ilot, items };
  }).filter(({ items }) => items.length > 0);

  // ── Handlers ────────────────────────────────────────────────────
  const unlearn = (codeArticle, machineId) =>
    fetch(`${API_BASE}/encours/memory/unlearn`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ codeArticle, machineId }),
    }).then(load);

  const handlePickerConfirm = (machines) => {
    if (!picker) return;
    const artKey = picker.lancement.codeArticle || picker.lancement.id;

    // Si édition : supprimer l'ancienne entrée d'abord
    const doLearn = () =>
      Promise.all(
        machines.map((m) =>
          fetch(`${API_BASE}/encours/memory/learn`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              codeArticle: artKey,
              machineId:   m.id,
              machineNom:  m.nom,
              poste:       m.poste,
              ilotId:      m.ilotId,
              ilotNom:     m.ilotNom,
            }),
          })
        )
      ).then(() => { load(); setPicker(null); setEditEntry(null); });

    if (editEntry) {
      unlearn(editEntry.codeArticle, editEntry.machineId).then(doLearn);
    } else {
      doLearn();
    }
  };

  // Ouvrir l'édition d'une ligne existante
  const handleEdit = (row) => {
    // Crée un faux lancement pour le picker
    const faux = {
      id:          row.codeArticle,
      codeArticle: row.codeArticle,
      designation: "",
      phase:       "–",
      poste:       row.poste || "",
      tempsPrevu:  0,
    };
    setEditEntry({ codeArticle: row.codeArticle, machineId: row.machineId });
    setPicker({ lancement: faux, ilot: null });
  };

  const totalArticles = Object.keys(memory).length;
  const totalLinks    = rows.length;

  return (
    <div style={{ maxWidth: 1000, margin: "0 auto" }}>

      {/* ── Header ── */}
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 16 }}>
        <div>
          <h2 style={{ margin: 0, fontSize: 18, fontWeight: 800, color: "#1e293b" }}>🔗 Affiliations</h2>
          <p style={{ margin: "3px 0 0", fontSize: 12, color: "#64748b" }}>
            Mémoire article → machine utilisée en production
          </p>
        </div>
        <div style={{ display: "flex", gap: 16 }}>
          <div style={{ textAlign: "center" }}>
            <div style={{ fontSize: 20, fontWeight: 800, color: "#0ea5e9" }}>{totalArticles}</div>
            <div style={{ fontSize: 10, color: "#94a3b8" }}>articles</div>
          </div>
          <div style={{ textAlign: "center" }}>
            <div style={{ fontSize: 20, fontWeight: 800, color: "#8b5cf6" }}>{totalLinks}</div>
            <div style={{ fontSize: 10, color: "#94a3b8" }}>liaisons</div>
          </div>
        </div>
      </div>

      {/* ── Tabs ── */}
      <div style={{ display: "flex", gap: 0, borderBottom: "2px solid #e5e7eb", marginBottom: 18 }}>
        {[["table", "📋 Toutes les affiliations"], ["ajouter", "➕ Ajouter / modifier"]].map(([key, label]) => (
          <button
            key={key}
            onClick={() => setTab(key)}
            style={{
              padding: "8px 20px", border: "none", background: "none",
              cursor: "pointer", fontSize: 13, fontWeight: tab === key ? 700 : 500,
              color: tab === key ? "#0ea5e9" : "#64748b",
              borderBottom: tab === key ? "2px solid #0ea5e9" : "2px solid transparent",
              marginBottom: -2,
            }}
          >
            {label}
          </button>
        ))}
      </div>

      {/* ══════════════════════════════════════════
          TAB : TABLE COMPLÈTE
      ══════════════════════════════════════════ */}
      {tab === "table" && (
        <div>
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="🔍 Rechercher article, machine, îlot…"
            style={{
              width: "100%", boxSizing: "border-box",
              border: "1.5px solid #e5e7eb", borderRadius: 10,
              padding: "9px 14px", fontSize: 13, outline: "none", marginBottom: 14,
            }}
          />

          {loading && <div style={{ textAlign: "center", padding: 40, color: "#94a3b8" }}>Chargement…</div>}

          {!loading && filtered.length === 0 && (
            <div style={{ textAlign: "center", padding: 60, color: "#94a3b8" }}>
              <div style={{ fontSize: 40, marginBottom: 12 }}>🔗</div>
              <div style={{ fontSize: 14, fontWeight: 600 }}>Aucune affiliation</div>
              <div style={{ fontSize: 12, marginTop: 6 }}>
                Utilisez l'onglet "Ajouter / modifier" pour commencer.
              </div>
            </div>
          )}

          {!loading && filtered.length > 0 && (() => {
            // Grouper par préfixe client (3 premiers caractères)
            const byClient = {};
            for (const r of filtered) {
              const prefix = r.codeArticle.slice(0, 3).toUpperCase();
              if (!byClient[prefix]) byClient[prefix] = [];
              byClient[prefix].push(r);
            }
            const clientKeys = Object.keys(byClient).sort();

            const COL = "2fr 2.5fr 80px 1.5fr 60px 120px 80px";

            return (
              <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                {clientKeys.map((prefix) => {
                  const clientRows = byClient[prefix];
                  const isOpen = !collapsedClients[prefix];
                  return (
                    <div key={prefix} style={{ background: "#fff", borderRadius: 12, border: "1px solid #e5e7eb", overflow: "hidden", boxShadow: "0 1px 6px rgba(0,0,0,0.05)" }}>
                      {/* En-tête client */}
                      <button
                        onClick={() => toggleClient(prefix)}
                        style={{
                          width: "100%", display: "flex", alignItems: "center", justifyContent: "space-between",
                          padding: "9px 14px", border: "none", background: "#f8fafc",
                          borderBottom: isOpen ? "1px solid #e5e7eb" : "none",
                          cursor: "pointer",
                        }}
                      >
                        <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                          <span style={{ fontSize: 13, fontWeight: 800, color: "#1e293b", fontFamily: "monospace" }}>
                            Client {prefix}
                          </span>
                          <span style={{ fontSize: 11, background: "#e0f2fe", color: "#0369a1", borderRadius: 5, padding: "1px 7px", fontWeight: 700 }}>
                            {clientRows.length} liaison{clientRows.length > 1 ? "s" : ""}
                          </span>
                        </div>
                        <span style={{ fontSize: 11, color: "#94a3b8" }}>{isOpen ? "▲" : "▼"}</span>
                      </button>

                      {isOpen && (
                        <>
                          {/* En-tête colonnes */}
                          <div style={{
                            display: "grid", gridTemplateColumns: COL,
                            padding: "6px 14px", background: "#fafafa",
                            borderBottom: "1px solid #f1f5f9",
                            fontSize: 10, fontWeight: 700, color: "#94a3b8", textTransform: "uppercase", letterSpacing: 0.5,
                          }}>
                            <div>Article</div>
                            <div>Machine · Accessoire</div>
                            <div>Poste</div>
                            <div>Îlot</div>
                            <div style={{ textAlign: "center" }}>×N</div>
                            <div>Dernière fois</div>
                            <div />
                          </div>

                          {clientRows.map((r, i) => (
                            <div
                              key={`${r.codeArticle}__${r.machineId}`}
                              style={{
                                display: "grid", gridTemplateColumns: COL,
                                padding: "9px 14px", alignItems: "center",
                                borderBottom: i < clientRows.length - 1 ? "1px solid #f1f5f9" : "none",
                                background: i % 2 === 0 ? "#fff" : "#fafafa",
                              }}
                            >
                              <div style={{ fontFamily: "monospace", fontWeight: 700, fontSize: 12, color: "#1e293b" }}>
                                {r.codeArticle}
                              </div>
                              <div style={{ fontSize: 12, color: "#1e293b", fontWeight: 500 }}>
                                {r.machineNom || r.machineId}
                              </div>
                              <div style={{ fontSize: 11, color: "#64748b", fontFamily: "monospace" }}>
                                {r.poste || "–"}
                              </div>
                              <div style={{ fontSize: 11, color: "#64748b" }}>
                                {r.ilotNom || "–"}
                              </div>
                              <div style={{ textAlign: "center" }}>
                                <span style={{
                                  background: r.count >= 5 ? "#fef3c7" : "#f1f5f9",
                                  color: r.count >= 5 ? "#92400e" : "#64748b",
                                  borderRadius: 5, padding: "1px 7px",
                                  fontSize: 11, fontWeight: 700,
                                }}>
                                  ×{r.count}
                                </span>
                              </div>
                              <div style={{ fontSize: 10, color: "#94a3b8" }}>
                                {r.lastSeen ? new Date(r.lastSeen).toLocaleDateString("fr-FR") : "–"}
                              </div>
                              <div style={{ display: "flex", gap: 5, justifyContent: "flex-end" }}>
                                <button
                                  onClick={() => handleEdit(r)}
                                  title="Modifier"
                                  style={{ background: "#eff6ff", border: "1px solid #bfdbfe", borderRadius: 5, padding: "3px 8px", fontSize: 11, color: "#3b82f6", cursor: "pointer", fontWeight: 600 }}
                                >✏️</button>
                                <button
                                  onClick={() => { if (window.confirm(`Supprimer ${r.codeArticle} → ${r.machineNom} ?`)) unlearn(r.codeArticle, r.machineId); }}
                                  title="Supprimer"
                                  style={{ background: "#fef2f2", border: "1px solid #fecaca", borderRadius: 5, padding: "3px 8px", fontSize: 11, color: "#ef4444", cursor: "pointer", fontWeight: 600 }}
                                >✕</button>
                              </div>
                            </div>
                          ))}
                        </>
                      )}
                    </div>
                  );
                })}
                <div style={{ padding: "6px 2px", fontSize: 11, color: "#94a3b8" }}>
                  {filtered.length} liaison{filtered.length > 1 ? "s" : ""} · {clientKeys.length} client{clientKeys.length > 1 ? "s" : ""}{search ? ` (filtrées sur "${search}")` : ""}
                </div>
              </div>
            );
          })()}
        </div>
      )}

      {/* ══════════════════════════════════════════
          TAB : AJOUTER / MODIFIER
      ══════════════════════════════════════════ */}
      {tab === "ajouter" && (
        <div>
          <input
            value={poolSearch}
            onChange={(e) => setPoolSearch(e.target.value)}
            placeholder="🔍 N° lancement, article, poste…"
            style={{
              width: "100%", boxSizing: "border-box",
              border: "1.5px solid #e5e7eb", borderRadius: 10,
              padding: "9px 14px", fontSize: 13, outline: "none", marginBottom: 14,
            }}
          />

          {byIlot.length === 0 && (
            <div style={{ textAlign: "center", padding: 40, color: "#94a3b8" }}>Aucun lancement trouvé</div>
          )}

          <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
            {byIlot.map(({ ilot, items }) => {
              const isOpen  = !collapsedIlots[ilot.id];
              const encours = items.filter((l) => l.statut === "encours");
              const etagere = items.filter((l) => l.statut === "etagere");
              return (
                <div key={ilot.id} style={{ background: "#fff", borderRadius: 12, border: `2px solid ${ilot.couleur}25`, overflow: "hidden", boxShadow: "0 1px 6px rgba(0,0,0,0.04)" }}>
                  <button
                    onClick={() => toggleIlot(ilot.id)}
                    style={{ width: "100%", display: "flex", justifyContent: "space-between", alignItems: "center", padding: "10px 16px", border: "none", cursor: "pointer", background: `linear-gradient(135deg, ${ilot.couleur}14, ${ilot.couleur}05)`, borderBottom: isOpen ? `1px solid ${ilot.couleur}20` : "none" }}
                  >
                    <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                      <span style={{ width: 10, height: 10, borderRadius: "50%", background: ilot.couleur, display: "inline-block" }} />
                      <span style={{ fontSize: 14, fontWeight: 800, color: "#1e293b" }}>{ilot.nom}</span>
                      <span style={{ fontSize: 11, color: "#94a3b8" }}>{items.length} lancement{items.length > 1 ? "s" : ""}</span>
                    </div>
                    <span style={{ fontSize: 12, color: "#94a3b8" }}>{isOpen ? "▲" : "▼"}</span>
                  </button>

                  {isOpen && (
                    <div style={{ padding: "12px 16px", display: "flex", flexDirection: "column", gap: 10 }}>
                      {encours.length > 0 && (
                        <div>
                          <div style={{ fontSize: 10, fontWeight: 700, color: "#f59e0b", textTransform: "uppercase", letterSpacing: 0.6, marginBottom: 6 }}>⚙️ En cours — {encours.length}</div>
                          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(380px, 1fr))", gap: 6 }}>
                            {encours.map((l) => <LancementCard key={`${l.id}-${l.phase}`} l={l} memory={memory} onOpen={() => setPicker({ lancement: l, ilot })} onUnlearn={unlearn} />)}
                          </div>
                        </div>
                      )}
                      {etagere.length > 0 && (
                        <div>
                          <div style={{ fontSize: 10, fontWeight: 700, color: "#6366f1", textTransform: "uppercase", letterSpacing: 0.6, marginBottom: 6, marginTop: encours.length > 0 ? 6 : 0 }}>📦 Étagère — {etagere.length}</div>
                          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(380px, 1fr))", gap: 6 }}>
                            {etagere.map((l) => <LancementCard key={`${l.id}-${l.phase}`} l={l} memory={memory} onOpen={() => setPicker({ lancement: l, ilot })} onUnlearn={unlearn} />)}
                          </div>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* ── MachinePicker (commun aux deux tabs) ── */}
      {picker && (
        <MachinePicker
          lancement={picker.lancement}
          machines={
            picker.ilot
              ? (picker.ilot.groupes || []).flatMap((g) =>
                  g.machines.map((m) => ({ ...m, ilotId: picker.ilot.id, ilotNom: picker.ilot.nom, accessoires: g.accessoires || [] }))
                )
              : allMachines
          }
          memory={memory}
          onConfirm={handlePickerConfirm}
          onClose={() => { setPicker(null); setEditEntry(null); }}
        />
      )}
    </div>
  );
}

function LancementCard({ l, memory, onOpen, onUnlearn }) {
  const artKey = l.codeArticle || l.id;
  const memArt = memory[artKey] || {};
  const known  = Object.values(memArt).sort((a, b) => b.count - a.count);

  return (
    <div style={{ border: "1px solid #e5e7eb", borderRadius: 10, background: "#fafafa", overflow: "hidden" }}>
      <div
        onClick={onOpen}
        style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "9px 12px", cursor: "pointer", gap: 10 }}
        onMouseEnter={(e) => e.currentTarget.style.background = "#f1f5f9"}
        onMouseLeave={(e) => e.currentTarget.style.background = ""}
      >
        <div style={{ minWidth: 0 }}>
          <div style={{ fontFamily: "monospace", fontWeight: 700, fontSize: 12, color: "#1e293b" }}>{l.id}</div>
          <div style={{ fontSize: 11, color: "#475569", marginTop: 1 }}>
            {l.codeArticle && l.codeArticle !== l.id && <span style={{ fontFamily: "monospace", color: "#0ea5e9", marginRight: 6 }}>{l.codeArticle}</span>}
            {l.designation}
          </div>
          <div style={{ fontSize: 10, color: "#94a3b8", marginTop: 1 }}>{l.poste} · Ph.{l.phase}</div>
        </div>
        <div style={{ flexShrink: 0 }}>
          {known.length === 0
            ? <span style={{ fontSize: 10, color: "#cbd5e1", fontStyle: "italic" }}>non affilié</span>
            : <span style={{ fontSize: 10, background: "#fef3c7", color: "#92400e", borderRadius: 5, padding: "2px 7px", fontWeight: 700, border: "1px solid #fde68a" }}>
                {known[0].machineNom} ×{known[0].count}{known.length > 1 ? ` +${known.length - 1}` : ""}
              </span>
          }
        </div>
      </div>

      {known.length > 0 && (
        <div style={{ display: "flex", flexWrap: "wrap", gap: 5, padding: "6px 12px 8px", borderTop: "1px solid #f1f5f9", background: "#fff" }}>
          {known.map((m) => (
            <div key={m.machineId} style={{ display: "flex", alignItems: "center", gap: 5, background: "#f8fafc", border: "1px solid #e5e7eb", borderRadius: 6, padding: "3px 8px" }}>
              <span style={{ fontSize: 11, fontWeight: 600, color: "#1e293b" }}>{m.machineNom}</span>
              <span style={{ fontSize: 10, color: "#f59e0b", fontWeight: 700 }}>×{m.count}</span>
              {m.ilotNom && <span style={{ fontSize: 9, color: "#94a3b8" }}>· {m.ilotNom}</span>}
              <button
                onClick={(e) => { e.stopPropagation(); onUnlearn(artKey, m.machineId); }}
                style={{ background: "none", border: "none", cursor: "pointer", color: "#cbd5e1", fontSize: 12, padding: 0, lineHeight: 1, marginLeft: 2 }}
                onMouseEnter={(e) => e.currentTarget.style.color = "#ef4444"}
                onMouseLeave={(e) => e.currentTarget.style.color = "#cbd5e1"}
              >✕</button>
            </div>
          ))}
          <button
            onClick={onOpen}
            style={{ background: "none", border: "1px dashed #cbd5e1", borderRadius: 6, padding: "3px 8px", fontSize: 10, color: "#94a3b8", cursor: "pointer", fontWeight: 600 }}
            onMouseEnter={(e) => { e.currentTarget.style.borderColor = "#0ea5e9"; e.currentTarget.style.color = "#0ea5e9"; }}
            onMouseLeave={(e) => { e.currentTarget.style.borderColor = "#cbd5e1"; e.currentTarget.style.color = "#94a3b8"; }}
          >+ machine</button>
        </div>
      )}
    </div>
  );
}

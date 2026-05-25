import React, { useState, useEffect, useRef } from "react";
import { fmtMin } from "../utils";

// ── Helpers ──────────────────────────────────────────────────────────────────

function buildMachineTimelines(assignments, weekDays, heuresJour) {
  const minsPerDay  = heuresJour * 60;
  const periodStart = new Date(weekDays[0]);
  periodStart.setHours(0, 0, 0, 0);

  const byMachine = {};
  assignments.forEach((a) => {
    if (!byMachine[a.machineId]) byMachine[a.machineId] = [];
    byMachine[a.machineId].push(a);
  });

  const segments = {};
  Object.entries(byMachine).forEach(([, list]) => {
    const sorted = [...list].sort((a, b) => {
      const da = a.dateDebut ? new Date(a.dateDebut) : new Date(9999, 0);
      const db = b.dateDebut ? new Date(b.dateDebut) : new Date(9999, 0);
      return da - db;
    });
    let cursor = 0;
    sorted.forEach((a) => {
      if (a.dateDebut) {
        const d = new Date(a.dateDebut);
        d.setHours(0, 0, 0, 0);
        const diffDays = Math.round((d - periodStart) / 86400000);
        const s = diffDays * minsPerDay;
        if (s > cursor) cursor = s;
      }
      segments[a.id] = { startMin: cursor, endMin: cursor + (a.dureeMin || 0) };
      cursor += (a.dureeMin || 0);
    });
  });
  return segments;
}

function getBarInDay(startMin, endMin, dayIndex, minsPerDay, colW) {
  const dayStart = dayIndex * minsPerDay;
  const dayEnd   = dayStart + minsPerDay;
  const visStart = Math.max(startMin, dayStart);
  const visEnd   = Math.min(endMin,   dayEnd);
  if (visEnd <= visStart) return null;
  return {
    left:  ((visStart - dayStart) / minsPerDay) * colW,
    width: ((visEnd   - visStart) / minsPerDay) * colW,
    isStart: startMin >= dayStart && startMin < dayEnd,
    isEnd:   endMin   >  dayStart && endMin  <= dayEnd,
  };
}

function fmtTs(ts) {
  if (!ts) return "–";
  const d = new Date(ts);
  return d.toLocaleDateString("fr-FR") + " " +
    d.toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" });
}

const TYPE_CFG = {
  AFFECTATION: { label: "Affectation",  bg: "#dcfce7", color: "#16a34a", icon: "✅" },
  MODIF:       { label: "Modification", bg: "#fef9c3", color: "#ca8a04", icon: "✏️" },
  SUPPRESSION: { label: "Suppression",  bg: "#fee2e2", color: "#dc2626", icon: "🗑️" },
};

// ── Composant principal ───────────────────────────────────────────────────────

export default function HistoryView({
  assignments, weekDays, equipeConfig, ilots, apiBase,
}) {
  const [history,  setHistory]  = useState([]);
  const [hLoading, setHLoading] = useState(true);
  const [hFilter,  setHFilter]  = useState("tous");
  const [hSearch,  setHSearch]  = useState("");
  const [confirm,  setConfirm]  = useState(false);
  const [tab,      setTab]      = useState("planning"); // "planning" | "journal"
  const nowRef = useRef(new Date());
  const now    = nowRef.current;

  const colW       = 110;
  const minsPerDay = equipeConfig.heuresJour * 60;
  const segments   = buildMachineTimelines(assignments, weekDays, equipeConfig.heuresJour);

  // Heure actuelle en minutes depuis début de période
  const periodStart = new Date(weekDays[0]);
  periodStart.setHours(0, 0, 0, 0);
  const nowMin = Math.round((now - periodStart) / 60000);
  const nowDayIdx = Math.floor(nowMin / minsPerDay);
  const nowPctInDay = (nowMin % minsPerDay) / minsPerDay;

  // Grouper par machine
  const machineMap = {};
  assignments.forEach((a) => {
    if (!machineMap[a.machineId]) {
      const ilot = ilots.find((il) => il.id === a.ilotId);
      machineMap[a.machineId] = { machine: a.machine, ilot, list: [] };
    }
    machineMap[a.machineId].list.push(a);
  });

  // ── Alertes dépassement ────────────────────────────────────────────────────
  const alertes = [];
  Object.values(machineMap).forEach(({ machine, ilot, list }) => {
    list.forEach((a) => {
      const seg = segments[a.id];
      if (!seg) return;
      if (seg.endMin <= nowMin) {
        // Terminé (ou devrait l'être) — retard
        const retardMin = nowMin - seg.endMin;
        if (retardMin > 0) {
          alertes.push({
            type: "RETARD",
            lancementId: a.lancementId,
            designation: a.designation,
            machine: machine?.nom,
            ilot: ilot?.nom,
            couleur: ilot?.couleur || "#ef4444",
            retardMin,
            finPrevue: seg.endMin,
          });
        }
      } else if (seg.startMin <= nowMin && seg.endMin > nowMin) {
        // En cours — avancement
        const avancementPct = Math.round(((nowMin - seg.startMin) / (seg.endMin - seg.startMin)) * 100);
        const resteMin = seg.endMin - nowMin;
        alertes.push({
          type: "EN_COURS",
          lancementId: a.lancementId,
          designation: a.designation,
          machine: machine?.nom,
          ilot: ilot?.nom,
          couleur: ilot?.couleur || "#0ea5e9",
          avancementPct,
          resteMin,
          finPrevue: seg.endMin,
        });
      }
    });
  });

  // Retard total accumulé
  const retardTotal = alertes
    .filter((a) => a.type === "RETARD")
    .reduce((s, a) => s + a.retardMin, 0);

  // ── Charger journal ────────────────────────────────────────────────────────
  const loadHistory = () => {
    setHLoading(true);
    fetch(`${apiBase}/encours/history?limit=200`)
      .then((r) => r.json())
      .then((d) => { setHistory(Array.isArray(d) ? d : []); setHLoading(false); })
      .catch(() => setHLoading(false));
  };

  useEffect(() => { loadHistory(); }, []);

  const clearHistory = () => {
    fetch(`${apiBase}/encours/history`, { method: "DELETE" })
      .then(() => { setHistory([]); setConfirm(false); });
  };

  const filteredHistory = history.filter((h) => {
    if (hFilter !== "tous" && h.type !== hFilter) return false;
    if (hSearch) {
      const s = hSearch.toLowerCase();
      return h.lancementId?.toLowerCase().includes(s) ||
             h.machine?.toLowerCase().includes(s) ||
             h.designation?.toLowerCase().includes(s);
    }
    return true;
  });

  // ── Rendu ──────────────────────────────────────────────────────────────────
  return (
    <div>
      {/* ── Tabs ── */}
      <div style={{ display: "flex", gap: 8, marginBottom: 16 }}>
        {[["planning", "📅 Calendrier & Alertes"], ["journal", "📋 Journal des événements"]].map(([t, l]) => (
          <button key={t} onClick={() => setTab(t)} style={{
            padding: "8px 18px", borderRadius: 8, border: "none",
            cursor: "pointer", fontWeight: 700, fontSize: 12, fontFamily: "inherit",
            background: tab === t ? "#0f172a" : "#fff",
            color: tab === t ? "#fff" : "#64748b",
            boxShadow: tab === t ? "none" : "0 1px 4px rgba(0,0,0,0.06)",
          }}>{l}</button>
        ))}
      </div>

      {/* ══════════════════════════════════════════════════════════════════════
          TAB : CALENDRIER
      ══════════════════════════════════════════════════════════════════════ */}
      {tab === "planning" && (
        <div>
          {/* ── KPI alertes ── */}
          <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 12, marginBottom: 16 }}>
            {[
              {
                label: "En retard",
                value: alertes.filter((a) => a.type === "RETARD").length,
                color: "#ef4444",
                icon: "🔴",
              },
              {
                label: "En cours maintenant",
                value: alertes.filter((a) => a.type === "EN_COURS").length,
                color: "#0ea5e9",
                icon: "⚙️",
              },
              {
                label: "Retard accumulé total",
                value: fmtMin(retardTotal),
                color: "#8b5cf6",
                icon: "⏱️",
              },
            ].map((k) => (
              <div key={k.label} style={{
                background: "#fff", borderRadius: 12, padding: "14px 18px",
                border: `2px solid ${k.color}20`,
              }}>
                <div style={{ fontSize: 24, fontWeight: 800, color: k.color }}>
                  {k.icon} {k.value}
                </div>
                <div style={{ fontSize: 11, color: "#64748b", marginTop: 4 }}>{k.label}</div>
              </div>
            ))}
          </div>

          {/* ── Alertes détail ── */}
          {alertes.length > 0 && (
            <div style={{ marginBottom: 16, display: "flex", flexDirection: "column", gap: 8 }}>
              {alertes.filter((a) => a.type === "RETARD").map((a, i) => {
                const finPrevueDayIdx = Math.floor(a.finPrevue / minsPerDay);
                const finPrevueMin    = a.finPrevue % minsPerDay;
                const h = Math.floor(finPrevueMin / 60);
                const m = finPrevueMin % 60;
                return (
                  <div key={i} style={{
                    background: "#fff", borderRadius: 10, padding: "12px 16px",
                    border: "2px solid #ef444430",
                    display: "flex", alignItems: "center", gap: 12,
                  }}>
                    <div style={{
                      width: 40, height: 40, borderRadius: 10, background: "#fee2e2",
                      display: "flex", alignItems: "center", justifyContent: "center",
                      fontSize: 20, flexShrink: 0,
                    }}>🔴</div>
                    <div style={{ flex: 1 }}>
                      <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                        <span style={{ fontFamily: "monospace", fontWeight: 800, color: "#1e293b", fontSize: 13 }}>
                          {a.lancementId}
                        </span>
                        <span style={{
                          fontSize: 9, fontWeight: 700, background: "#fee2e2",
                          color: "#dc2626", padding: "2px 6px", borderRadius: 4,
                        }}>RETARD</span>
                        <span style={{ fontSize: 11, color: "#64748b" }}>{a.designation}</span>
                      </div>
                      <div style={{ fontSize: 11, color: "#64748b", marginTop: 2 }}>
                        🏭 {a.machine} ·
                        Fin prévue : {weekDays[finPrevueDayIdx]
                          ? weekDays[finPrevueDayIdx].toLocaleDateString("fr-FR")
                          : "–"} à {String(h).padStart(2, "0")}h{String(m).padStart(2, "0")}
                      </div>
                    </div>
                    <div style={{ textAlign: "right", flexShrink: 0 }}>
                      <div style={{ fontSize: 22, fontWeight: 800, color: "#ef4444" }}>
                        +{fmtMin(a.retardMin)}
                      </div>
                      <div style={{ fontSize: 10, color: "#94a3b8" }}>dépassement</div>
                    </div>
                  </div>
                );
              })}
              {alertes.filter((a) => a.type === "EN_COURS").map((a, i) => (
                <div key={i} style={{
                  background: "#fff", borderRadius: 10, padding: "12px 16px",
                  border: `2px solid ${a.couleur}30`,
                  display: "flex", alignItems: "center", gap: 12,
                }}>
                  <div style={{
                    width: 40, height: 40, borderRadius: 10, background: `${a.couleur}15`,
                    display: "flex", alignItems: "center", justifyContent: "center",
                    fontSize: 20, flexShrink: 0,
                  }}>⚙️</div>
                  <div style={{ flex: 1 }}>
                    <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                      <span style={{ fontFamily: "monospace", fontWeight: 800, color: "#1e293b", fontSize: 13 }}>
                        {a.lancementId}
                      </span>
                      <span style={{
                        fontSize: 9, fontWeight: 700, background: `${a.couleur}20`,
                        color: a.couleur, padding: "2px 6px", borderRadius: 4,
                      }}>EN COURS</span>
                    </div>
                    <div style={{ fontSize: 11, color: "#64748b", marginTop: 2 }}>
                      🏭 {a.machine} · Reste : {fmtMin(a.resteMin)}
                    </div>
                    {/* Barre progression */}
                    <div style={{ marginTop: 6, background: "#f1f5f9", borderRadius: 4, height: 6, overflow: "hidden" }}>
                      <div style={{
                        width: `${a.avancementPct}%`, height: "100%",
                        background: a.couleur, borderRadius: 4,
                        transition: "width 0.3s",
                      }} />
                    </div>
                    <div style={{ fontSize: 9, color: "#94a3b8", marginTop: 2 }}>{a.avancementPct}% écoulé</div>
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* ── Calendrier Gantt avec ligne NOW + barres rouges si retard ── */}
          <div style={{ background: "#fff", borderRadius: 14, overflow: "hidden", border: "1px solid #e5e7eb" }}>
            <div style={{ overflowX: "auto" }}>
              <div style={{ minWidth: weekDays.length * colW + 240 }}>

                {/* En-tête */}
                <div style={{
                  display: "grid",
                  gridTemplateColumns: `240px repeat(${weekDays.length}, ${colW}px)`,
                  background: "#0f172a", position: "sticky", top: 0, zIndex: 10,
                }}>
                  <div style={{ padding: "10px 14px", color: "#475569", fontSize: 11, fontWeight: 700 }}>
                    MACHINE
                  </div>
                  {weekDays.map((d, i) => {
                    const isToday   = new Date().toDateString() === d.toDateString();
                    const isWeekend = d.getDay() === 0 || d.getDay() === 6;
                    return (
                      <div key={i} style={{
                        padding: "10px 4px", textAlign: "center",
                        borderLeft: "1px solid #1e293b",
                        background: isToday ? "#7c3aed" : isWeekend ? "#192232" : "transparent",
                      }}>
                        <div style={{ color: isToday ? "#e9d5ff" : isWeekend ? "#3f5068" : "#64748b", fontSize: 9, fontWeight: 700 }}>
                          {d.toLocaleDateString("fr-FR", { weekday: "short" }).toUpperCase()}
                        </div>
                        <div style={{ color: isToday ? "#fff" : isWeekend ? "#3f5068" : "#e2e8f0", fontSize: 12, fontWeight: 700 }}>
                          {d.getDate()}/{d.getMonth() + 1}
                        </div>
                        {isToday && (
                          <div style={{ fontSize: 8, color: "#c4b5fd", marginTop: 1 }}>AUJOURD'HUI</div>
                        )}
                      </div>
                    );
                  })}
                </div>

                {/* Lignes machines */}
                {Object.entries(machineMap).map(([machineId, { machine, ilot, list }], rowIdx) => {
                  const couleur = ilot?.couleur || "#6366f1";
                  const totalMin = list.reduce((s, a) => s + (a.dureeMin || 0), 0);
                  const endGlobalMin = Math.max(...list.map((a) => segments[a.id]?.endMin || 0));

                  return (
                    <div key={machineId} style={{
                      display: "grid",
                      gridTemplateColumns: `240px repeat(${weekDays.length}, ${colW}px)`,
                      borderTop: "1px solid #f1f5f9",
                    }}>
                      {/* Info machine */}
                      <div style={{
                        padding: "10px 14px",
                        background: rowIdx % 2 === 0 ? "#fafafa" : "#fff",
                        borderRight: "1px solid #f1f5f9",
                      }}>
                        <div style={{ fontWeight: 700, fontSize: 12, color: "#1e293b" }}>{machine?.nom}</div>
                        <div style={{ fontSize: 10, color: couleur, fontWeight: 600 }}>{ilot?.nom}</div>
                        <div style={{ fontSize: 10, color: "#64748b" }}>
                          {list.length} · ⏱ {fmtMin(totalMin)}
                        </div>
                      </div>

                      {/* Cellules jours */}
                      {weekDays.map((d, di) => {
                        const isWeekend = d.getDay() === 0 || d.getDay() === 6;
                        const isToday   = new Date().toDateString() === d.toDateString();

                        const barsThisDay = list.map((a) => {
                          const seg = segments[a.id];
                          if (!seg) return null;
                          const bar = getBarInDay(seg.startMin, seg.endMin, di, minsPerDay, colW);
                          if (!bar) return null;
                          // Retard = la barre aurait dû finir mais now est après
                          const isLate = seg.endMin < nowMin;
                          const isNowInside = seg.startMin <= nowMin && seg.endMin > nowMin;
                          return { ...bar, assignment: a, isLate, isNowInside, seg };
                        }).filter(Boolean);

                        const hasWork = barsThisDay.length > 0;

                        // Ligne "maintenant" dans ce jour
                        const nowLineInDay = di === nowDayIdx;
                        const nowLineLeft  = nowPctInDay * colW;

                        return (
                          <div key={di} style={{
                            borderLeft: "1px solid #f1f5f9",
                            background: isToday ? "#faf5ff"
                              : isWeekend ? "#f5f7fa"
                              : hasWork ? `${couleur}08`
                              : rowIdx % 2 === 0 ? "#fafafa" : "#fff",
                            minHeight: 56,
                            position: "relative",
                            overflow: "hidden",
                          }}>

                            {/* Barres */}
                            {barsThisDay.map(({ left, width, isStart, isEnd, isLate, isNowInside, assignment }, bi) => {
                              const barColor = isLate ? "#ef4444" : isNowInside ? couleur : `${couleur}99`;
                              return (
                                <div key={bi}
                                  title={`${assignment.lancementId}${isLate ? " — EN RETARD" : ""}`}
                                  style={{
                                    position: "absolute",
                                    top: "50%", transform: "translateY(-50%)",
                                    left: left + 1, width: Math.max(width - 2, 2),
                                    height: isLate ? 16 : 14,
                                    background: barColor,
                                    borderRadius: isStart && isEnd ? 7
                                      : isStart ? "7px 0 0 7px"
                                      : isEnd   ? "0 7px 7px 0" : 0,
                                    opacity: 0.9,
                                    cursor: "default",
                                    display: "flex", alignItems: "center",
                                    paddingLeft: isStart ? 4 : 0,
                                    boxShadow: isLate ? "0 0 0 1px #ef4444" : "none",
                                  }}
                                >
                                  {isStart && width > 30 && (
                                    <span style={{ fontSize: 7, color: "#fff", fontWeight: 700, fontFamily: "monospace", whiteSpace: "nowrap", overflow: "hidden" }}>
                                      {assignment.lancementId}
                                    </span>
                                  )}
                                </div>
                              );
                            })}

                            {/* Ligne NOW verticale (rouge pointillée) */}
                            {nowLineInDay && (
                              <div style={{
                                position: "absolute",
                                top: 0, bottom: 0,
                                left: nowLineLeft,
                                width: 2,
                                background: "#7c3aed",
                                zIndex: 5,
                                boxShadow: "0 0 6px #7c3aed88",
                              }}>
                                <div style={{
                                  position: "absolute", top: 2, left: 3,
                                  fontSize: 7, color: "#7c3aed", fontWeight: 800,
                                  whiteSpace: "nowrap", background: "#fff",
                                  padding: "0 2px", borderRadius: 2,
                                }}>
                                  {now.toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" })}
                                </div>
                              </div>
                            )}

                            {/* Label retard */}
                            {barsThisDay.some((b) => b.isLate) && di === nowDayIdx && (
                              <div style={{
                                position: "absolute", bottom: 2, right: 3,
                                fontSize: 7, color: "#ef4444", fontWeight: 800,
                              }}>RETARD</div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Légende */}
            <div style={{
              padding: "10px 16px", borderTop: "1px solid #f1f5f9",
              background: "#fafafa", display: "flex", gap: 16, flexWrap: "wrap", alignItems: "center",
            }}>
              <div style={{ display: "flex", alignItems: "center", gap: 5 }}>
                <div style={{ width: 14, height: 4, background: "#7c3aed", borderRadius: 2 }} />
                <span style={{ fontSize: 10, color: "#64748b" }}>Heure actuelle</span>
              </div>
              <div style={{ display: "flex", alignItems: "center", gap: 5 }}>
                <div style={{ width: 14, height: 4, background: "#ef4444", borderRadius: 2 }} />
                <span style={{ fontSize: 10, color: "#64748b" }}>En retard</span>
              </div>
              <div style={{ display: "flex", alignItems: "center", gap: 5 }}>
                <div style={{ width: 14, height: 4, background: "#0ea5e9", borderRadius: 2 }} />
                <span style={{ fontSize: 10, color: "#64748b" }}>En cours</span>
              </div>
              <span style={{ fontSize: 10, color: "#64748b", marginLeft: "auto" }}>
                {equipeConfig.label} · {equipeConfig.heuresJour}h/jour
              </span>
            </div>
          </div>
        </div>
      )}

      {/* ══════════════════════════════════════════════════════════════════════
          TAB : JOURNAL
      ══════════════════════════════════════════════════════════════════════ */}
      {tab === "journal" && (
        <div>
          {/* Filtres */}
          <div style={{ display: "flex", gap: 8, marginBottom: 14, flexWrap: "wrap" }}>
            <input
              value={hSearch}
              onChange={(e) => setHSearch(e.target.value)}
              placeholder="🔍 Lancement, machine..."
              style={{
                flex: 1, minWidth: 180, border: "1.5px solid #e5e7eb", borderRadius: 8,
                padding: "7px 12px", fontSize: 12, outline: "none",
              }}
            />
            <select value={hFilter} onChange={(e) => setHFilter(e.target.value)} style={{
              border: "1.5px solid #e5e7eb", borderRadius: 8,
              padding: "7px 10px", fontSize: 12, outline: "none",
            }}>
              <option value="tous">Tous types</option>
              <option value="AFFECTATION">✅ Affectations</option>
              <option value="MODIF">✏️ Modifications</option>
              <option value="SUPPRESSION">🗑️ Suppressions</option>
            </select>
            <button onClick={loadHistory} style={{
              background: "#0ea5e9", color: "#fff", border: "none",
              borderRadius: 8, padding: "7px 14px", fontSize: 12, fontWeight: 700, cursor: "pointer",
            }}>↻ Rafraîchir</button>
            {!confirm ? (
              <button onClick={() => setConfirm(true)} style={{
                background: "#fee2e2", color: "#dc2626", border: "none",
                borderRadius: 8, padding: "7px 14px", fontSize: 12, fontWeight: 700, cursor: "pointer",
              }}>🗑️ Vider</button>
            ) : (
              <>
                <button onClick={clearHistory} style={{
                  background: "#ef4444", color: "#fff", border: "none",
                  borderRadius: 8, padding: "7px 14px", fontSize: 12, fontWeight: 700, cursor: "pointer",
                }}>Confirmer</button>
                <button onClick={() => setConfirm(false)} style={{
                  background: "#f1f5f9", color: "#64748b", border: "none",
                  borderRadius: 8, padding: "7px 14px", fontSize: 12, cursor: "pointer",
                }}>Annuler</button>
              </>
            )}
          </div>

          {/* Journal */}
          {hLoading ? (
            <div style={{ textAlign: "center", padding: 40, color: "#94a3b8" }}>Chargement…</div>
          ) : filteredHistory.length === 0 ? (
            <div style={{ textAlign: "center", padding: 40, color: "#94a3b8", background: "#fff", borderRadius: 14 }}>
              <div style={{ fontSize: 32, marginBottom: 8 }}>📋</div>
              Aucun événement enregistré
            </div>
          ) : (
            <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
              {filteredHistory.map((h, i) => {
                const cfg = TYPE_CFG[h.type] || { label: h.type, bg: "#f1f5f9", color: "#64748b", icon: "•" };
                return (
                  <div key={i} style={{
                    background: "#fff", borderRadius: 10,
                    border: "1px solid #f1f5f9",
                    padding: "10px 14px",
                    display: "flex", gap: 12, alignItems: "flex-start",
                  }}>
                    {/* Badge type */}
                    <div style={{
                      flexShrink: 0, marginTop: 2,
                      width: 28, height: 28, borderRadius: 8,
                      background: cfg.bg, display: "flex",
                      alignItems: "center", justifyContent: "center",
                      fontSize: 14,
                    }}>{cfg.icon}</div>

                    {/* Contenu */}
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                        <span style={{ fontFamily: "monospace", fontWeight: 800, color: "#1e293b" }}>
                          {h.lancementId}
                        </span>
                        <span style={{
                          fontSize: 9, fontWeight: 700, padding: "2px 6px", borderRadius: 4,
                          background: cfg.bg, color: cfg.color,
                        }}>{cfg.label}</span>
                        <span style={{ fontSize: 11, color: "#64748b" }}>{h.designation}</span>
                      </div>
                      <div style={{ fontSize: 11, color: "#64748b", marginTop: 3 }}>
                        🏭 {h.machine} · {h.ilot}
                        {h.operateurs?.length > 0 && ` · 👥 ${h.operateurs.join(", ")}`}
                        {h.dateDebut && ` · 📅 ${h.dateDebut}`}
                        {h.dureeMin  && ` · ⏱ ${fmtMin(h.dureeMin)}`}
                      </div>
                      {/* Diff pour modifications */}
                      {h.type === "MODIF" && h.avant && h.apres && (
                        <div style={{
                          marginTop: 5, fontSize: 10, background: "#fffbeb",
                          border: "1px solid #fde68a", borderRadius: 6,
                          padding: "4px 8px", display: "flex", gap: 12,
                        }}>
                          <span style={{ color: "#b45309" }}>
                            Avant : {h.avant.operateurs?.join(", ") || "–"} · {h.avant.dateDebut || "–"} · {h.avant.qty || "–"} pcs
                          </span>
                          <span style={{ color: "#64748b" }}>→</span>
                          <span style={{ color: "#15803d" }}>
                            Après : {h.apres.operateurs?.join(", ") || "–"} · {h.apres.dateDebut || "–"} · {h.apres.qty || "–"} pcs
                          </span>
                        </div>
                      )}
                      {h.raison && (
                        <div style={{ marginTop: 3, fontSize: 10, color: "#94a3b8" }}>💬 {h.raison}</div>
                      )}
                    </div>

                    {/* Timestamp */}
                    <div style={{ flexShrink: 0, fontSize: 10, color: "#94a3b8", textAlign: "right", marginTop: 2 }}>
                      {fmtTs(h.ts)}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
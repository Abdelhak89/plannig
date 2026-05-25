import React from "react";
import { fmtMin, fmtDateCourt } from "../utils";

/**
 * Calcule pour chaque machine la timeline continue :
 * les affectations s'enchaînent, la 2e commence où la 1ère finit.
 * Retourne une liste de segments { assignmentId, startMin, endMin }
 * exprimés en minutes depuis le début de la période (weekDays[0])
 */
function buildMachineTimelines(assignments, weekDays, heuresJour) {
  const minsPerDay = heuresJour * 60;
  const periodStart = new Date(weekDays[0]);
  periodStart.setHours(0, 0, 0, 0);

  // Grouper par machine
  const byMachine = {};
  assignments.forEach((a) => {
    if (!byMachine[a.machineId]) byMachine[a.machineId] = [];
    byMachine[a.machineId].push(a);
  });

  // Pour chaque machine, calculer les segments minute-précis
  const segments = {}; // assignmentId → { startMin, endMin }

  Object.entries(byMachine).forEach(([machineId, list]) => {
    // Trier par date de début
    const sorted = [...list].sort((a, b) => {
      const da = a.dateDebut ? new Date(a.dateDebut) : new Date(9999, 0);
      const db = b.dateDebut ? new Date(b.dateDebut) : new Date(9999, 0);
      return da - db;
    });

    let cursor = 0; // minutes depuis periodStart

    sorted.forEach((a) => {
      // Si une date de début est définie, on ne commence pas avant
      if (a.dateDebut) {
        const d = new Date(a.dateDebut);
        d.setHours(0, 0, 0, 0);
        const diffDays = Math.round((d - periodStart) / 86400000);
        const startFromDate = diffDays * minsPerDay;
        if (startFromDate > cursor) cursor = startFromDate;
      }

      const duree = a.dureeMin || 0;
      segments[a.id] = { startMin: cursor, endMin: cursor + duree };
      cursor += duree;
    });
  });

  return segments;
}

/**
 * Pour une cellule jour donnée (dayIndex), calcule le segment visible
 * en pixels (0..colW) pour un segment [startMin, endMin]
 */
function getBarInDay(startMin, endMin, dayIndex, minsPerDay, colW) {
  const dayStart = dayIndex * minsPerDay;
  const dayEnd   = dayStart + minsPerDay;

  const visStart = Math.max(startMin, dayStart);
  const visEnd   = Math.min(endMin,   dayEnd);

  if (visEnd <= visStart) return null;

  const pctStart = (visStart - dayStart) / minsPerDay;
  const pctEnd   = (visEnd   - dayStart) / minsPerDay;

  return {
    left:  pctStart * colW,
    width: (pctEnd - pctStart) * colW,
    isSegmentStart: startMin >= dayStart && startMin < dayEnd,
    isSegmentEnd:   endMin   >  dayStart && endMin  <= dayEnd,
  };
}

export default function PlanningView({ assignments, weekDays, equipeConfig, ilots, onEdit }) {
  if (assignments.length === 0) {
    return (
      <div style={{ background: "#fff", borderRadius: 14, padding: 60, textAlign: "center", color: "#94a3b8" }}>
        <div style={{ fontSize: 44, marginBottom: 12 }}>📅</div>
        <div style={{ fontSize: 14, fontWeight: 600 }}>Aucune affectation planifiée</div>
        <div style={{ fontSize: 12, marginTop: 6 }}>
          Glissez des lancements sur les machines depuis la vue Îlots
        </div>
      </div>
    );
  }

  const colW       = 110;
  const minsPerDay = equipeConfig.heuresJour * 60;
  const segments   = buildMachineTimelines(assignments, weekDays, equipeConfig.heuresJour);

  // Grouper les affectations par machine pour l'affichage (une ligne par machine)
  const machineMap = {};
  assignments.forEach((a) => {
    if (!machineMap[a.machineId]) {
      machineMap[a.machineId] = { machine: a.machine, ilot: a.ilot, list: [] };
    }
    machineMap[a.machineId].list.push(a);
  });

  // Fin totale en jours depuis début période (pour afficher le marqueur "fin")
  const periodStart = new Date(weekDays[0]);
  periodStart.setHours(0, 0, 0, 0);

  return (
    <div style={{ background: "#fff", borderRadius: 14, overflow: "hidden", border: "1px solid #e5e7eb" }}>
      <div style={{ overflowX: "auto" }}>
        <div style={{ minWidth: weekDays.length * colW + 240 }}>

          {/* ── En-tête colonnes ── */}
          <div style={{
            display: "grid",
            gridTemplateColumns: `240px repeat(${weekDays.length}, ${colW}px)`,
            background: "#0f172a",
            position: "sticky", top: 0, zIndex: 10,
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
                  background: isToday ? "#0ea5e9" : isWeekend ? "#192232" : "transparent",
                }}>
                  <div style={{ color: isToday ? "#fff" : isWeekend ? "#3f5068" : "#64748b", fontSize: 9, fontWeight: 700 }}>
                    {d.toLocaleDateString("fr-FR", { weekday: "short" }).toUpperCase()}
                  </div>
                  <div style={{ color: isToday ? "#fff" : isWeekend ? "#3f5068" : "#e2e8f0", fontSize: 12, fontWeight: 700 }}>
                    {d.getDate()}/{d.getMonth() + 1}
                  </div>
                </div>
              );
            })}
          </div>

          {/* ── Une ligne par machine ── */}
          {Object.entries(machineMap).map(([machineId, { machine, ilot, list }], rowIdx) => {
            const couleur = ilot?.couleur || "#6366f1";

            // Durée totale sur cette machine
            const totalMin = list.reduce((s, a) => s + (a.dureeMin || 0), 0);

            // Fin globale de la machine en minutes depuis periodStart
            const endGlobalMin = Math.max(...list.map((a) => segments[a.id]?.endMin || 0));
            const endDayIndex  = Math.floor(endGlobalMin / minsPerDay);
            const endDayDate   = weekDays[endDayIndex];

            return (
              <div key={machineId} style={{
                display: "grid",
                gridTemplateColumns: `240px repeat(${weekDays.length}, ${colW}px)`,
                borderTop: "1px solid #f1f5f9",
              }}>
                {/* Colonne info machine */}
                <div style={{
                  padding: "10px 14px",
                  background: rowIdx % 2 === 0 ? "#fafafa" : "#fff",
                  borderRight: "1px solid #f1f5f9",
                }}>
                  <div style={{ fontWeight: 700, fontSize: 12, color: "#1e293b" }}>
                    {machine?.nom || machineId}
                  </div>
                  <div style={{ fontSize: 10, color: couleur, fontWeight: 600 }}>
                    {ilot?.nom}
                  </div>
                  <div style={{ fontSize: 10, color: "#64748b", marginTop: 2 }}>
                    {list.length} lancement{list.length > 1 ? "s" : ""} · ⏱ {fmtMin(totalMin)}
                  </div>
                  {endDayDate && endDayIndex < weekDays.length && (
                    <div style={{ fontSize: 9, color: "#f59e0b", fontWeight: 700, marginTop: 2 }}>
                      🏁 Fin : {fmtDateCourt(endDayDate)}
                    </div>
                  )}
                  {endDayIndex >= weekDays.length && (
                    <div style={{ fontSize: 9, color: "#ef4444", fontWeight: 700, marginTop: 2 }}>
                      ⚠️ Dépasse la période affichée
                    </div>
                  )}
                </div>

                {/* Cellules jours */}
                {weekDays.map((d, di) => {
                  const isWeekend = d.getDay() === 0 || d.getDay() === 6;
                  const isToday   = new Date().toDateString() === d.toDateString();

                  // Calculer tous les segments visibles dans ce jour pour cette machine
                  const barsThisDay = list
                    .map((a) => {
                      const seg = segments[a.id];
                      if (!seg) return null;
                      const bar = getBarInDay(seg.startMin, seg.endMin, di, minsPerDay, colW);
                      if (!bar) return null;
                      return { ...bar, assignment: a };
                    })
                    .filter(Boolean);

                  // Y a-t-il du travail dans ce jour ?
                  const hasWork = barsThisDay.length > 0;

                  return (
                    <div key={di} style={{
                      borderLeft: "1px solid #f1f5f9",
                      background: isToday
                        ? "#f0f9ff"
                        : isWeekend
                        ? "#f5f7fa"
                        : hasWork
                        ? `${couleur}10`
                        : rowIdx % 2 === 0 ? "#fafafa" : "#fff",
                      minHeight: 56,
                      position: "relative",
                      overflow: "hidden",
                    }}>
                      {/* Barre de fond de la journée si du travail */}
                      {hasWork && (
                        <div style={{
                          position: "absolute",
                          top: "50%", transform: "translateY(-50%)",
                          left: 0, right: 0,
                          height: 14,
                          background: `${couleur}20`,
                        }} />
                      )}

                      {/* Barres précises par lancement */}
                      {barsThisDay.map(({ left, width, isSegmentStart, isSegmentEnd, assignment }, bi) => (
                        <div
                          key={bi}
                          title={`${assignment.lancementId} · ${fmtMin(assignment.dureeMin)} — clic pour modifier`}
                          onClick={() => onEdit && onEdit(assignment)}
                          style={{
                            position: "absolute",
                            top: "50%", transform: "translateY(-50%)",
                            left:  left + 1,
                            width: Math.max(width - 2, 2),
                            height: 14,
                            background: assignment.isCloture ? "#94a3b8" : couleur,
                            borderRadius: isSegmentStart && isSegmentEnd ? 7
                              : isSegmentStart ? "7px 0 0 7px"
                              : isSegmentEnd   ? "0 7px 7px 0"
                              : 0,
                            opacity: assignment.isCloture ? 0.5 : 0.88,
                            cursor: onEdit ? "pointer" : "default",
                            overflow: "hidden",
                            display: "flex",
                            alignItems: "center",
                            paddingLeft: isSegmentStart ? 4 : 0,
                          }}
                        >
                          {/* Label ID si assez de place */}
                          {isSegmentStart && width > 30 && (
                            <span style={{ fontSize: 7, color: "#fff", fontWeight: 700, fontFamily: "monospace", whiteSpace: "nowrap", overflow: "hidden" }}>
                              {assignment.lancementId}
                            </span>
                          )}
                        </div>
                      ))}

                      {/* Marqueur de fin (🏁) si la machine finit dans ce jour */}
                      {(() => {
                        const finishesHere = list.some((a) => {
                          const seg = segments[a.id];
                          if (!seg) return false;
                          const dayStart = di * minsPerDay;
                          const dayEnd   = dayStart + minsPerDay;
                          // C'est le dernier segment de la machine ET il finit dans ce jour
                          const isLast = seg.endMin === endGlobalMin;
                          return isLast && seg.endMin > dayStart && seg.endMin <= dayEnd;
                        });
                        if (!finishesHere) return null;
                        const lastSeg = list.map((a) => segments[a.id]).find((s) => s?.endMin === endGlobalMin);
                        if (!lastSeg) return null;
                        const pct = ((lastSeg.endMin % minsPerDay) / minsPerDay) * colW;
                        return (
                          <div style={{
                            position: "absolute",
                            top: 2,
                            left: Math.max(0, pct - 8),
                            fontSize: 10,
                            lineHeight: 1,
                          }}>
                            🏁
                          </div>
                        );
                      })()}

                      {/* Tooltip lancements du jour */}
                      {hasWork && (
                        <div style={{
                          position: "absolute",
                          bottom: 2, left: 2, right: 2,
                          fontSize: 7,
                          color: couleur,
                          fontWeight: 700,
                          overflow: "hidden",
                          whiteSpace: "nowrap",
                          textOverflow: "ellipsis",
                          lineHeight: 1,
                        }}>
                          {barsThisDay.map((b) => b.assignment.lancementId).join(" + ")}
                        </div>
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
        <span style={{ fontSize: 10, color: "#64748b", fontWeight: 600 }}>
          {equipeConfig.label} · {equipeConfig.heuresJour}h/jour
        </span>
        {equipeConfig.shifts.map((s) => (
          <span key={s.name} style={{
            fontSize: 10, background: "#e0f2fe", color: "#0369a1",
            padding: "1px 8px", borderRadius: 4, fontWeight: 600,
          }}>
            {s.name} {s.start}h–{s.end < s.start ? "06" : s.end}h
          </span>
        ))}
        <span style={{ fontSize: 10, color: "#64748b" }}>🏁 = fin des affectations sur la machine</span>
        <span style={{ fontSize: 10, color: "#ef4444" }}>⚠️ = dépasse la période affichée → agrandis la fenêtre de jours</span>
      </div>
    </div>
  );
}
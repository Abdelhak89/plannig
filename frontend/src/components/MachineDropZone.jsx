import React, { useState } from "react";
import { fmtMin, fmtDateCourt } from "../utils";

export default function MachineDropZone({ machine, ilot, assignments, onDrop, onRemove, onEdit, onNoteChange }) {
  const [over, setOver] = useState(false);
  const [editingNoteId, setEditingNoteId] = useState(null);
  const [noteValue, setNoteValue] = useState("");
  const myAssign = assignments.filter((a) => a.machineId === machine.id);

  const startNote = (a) => {
    setEditingNoteId(a.id);
    setNoteValue(a.notes || "");
  };

  const saveNote = (assignmentId) => {
    onNoteChange && onNoteChange(assignmentId, noteValue.trim());
    setEditingNoteId(null);
  };

  return (
    <div
      onDragOver={(e) => {
        e.preventDefault();
        if (machine.disponible) setOver(true);
      }}
      onDragLeave={() => setOver(false)}
      onDrop={(e) => {
        setOver(false);
        if (machine.disponible) onDrop(e, machine, ilot);
      }}
      style={{
        background: over ? `${ilot.couleur}15` : machine.disponible ? "#f8fafc" : "#f1f5f9",
        border: `2px dashed ${over ? ilot.couleur : machine.disponible ? "#e2e8f0" : "#cbd5e1"}`,
        borderRadius: 8,
        padding: "8px 10px",
        minHeight: 72,
        transition: "all 0.15s",
        opacity: machine.disponible ? 1 : 0.55,
        cursor: machine.disponible ? "default" : "not-allowed",
      }}
    >
      {/* En-tête machine */}
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 6 }}>
        <div>
          <div style={{ fontWeight: 700, fontSize: 12, color: "#1e293b" }}>{machine.nom}</div>
          <div style={{ fontSize: 10, color: "#64748b" }}>
            {machine.type} · <span style={{ fontFamily: "monospace" }}>{machine.poste}</span>
          </div>
        </div>
        <span
          style={{
            fontSize: 9, fontWeight: 700, padding: "2px 7px", borderRadius: 4,
            background: machine.disponible ? "#dcfce7" : "#fee2e2",
            color: machine.disponible ? "#16a34a" : "#dc2626",
          }}
        >
          {machine.disponible ? "DISPO" : "INDISPO"}
        </span>
      </div>

      {/* Placeholder vide */}
      {myAssign.length === 0 && (
        <div style={{ fontSize: 10, color: "#94a3b8", textAlign: "center", padding: "6px 0" }}>
          {machine.disponible ? "↙ Glisser un lancement ici" : "Machine non disponible"}
        </div>
      )}

      {/* Affectations */}
      {myAssign.map((a) => (
        <div
          key={a.id}
          style={{
            background: "#fff",
            border: `1.5px solid ${ilot.couleur}50`,
            borderRadius: 6,
            padding: "6px 9px",
            marginTop: 5,
            display: "flex",
            justifyContent: "space-between",
            alignItems: "flex-start",
            gap: 6,
          }}
        >
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ fontWeight: 700, fontSize: 11, fontFamily: "monospace", color: "#1e293b" }}>
              {a.lancementId}
            </div>
            <div style={{ fontSize: 10, color: "#64748b", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
              {a.designation}
            </div>
            <div style={{ fontSize: 10, color: "#0ea5e9", marginTop: 1 }}>
              {a.pph ? `⚡ ${a.pph} pc/h · ` : ""}⏱ {fmtMin(a.dureeMin)}
            </div>
            {a.operateurs?.length > 0 && (
              <div style={{ fontSize: 10, color: "#64748b" }}>👥 {a.operateurs.join(", ")}</div>
            )}
            {a.dateDebut && (
              <div style={{ fontSize: 9, color: "#94a3b8" }}>
                📅 Début : {fmtDateCourt(a.dateDebut)}
              </div>
            )}
            {/* Note inline éditable */}
            {editingNoteId === a.id ? (
              <textarea
                autoFocus
                value={noteValue}
                onChange={(e) => setNoteValue(e.target.value)}
                onBlur={() => saveNote(a.id)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); saveNote(a.id); }
                  if (e.key === "Escape") setEditingNoteId(null);
                }}
                onClick={(e) => e.stopPropagation()}
                rows={2}
                placeholder="Saisir une note (Entrée pour valider)…"
                style={{
                  width: "100%", border: "1px solid #fbbf24", borderRadius: 4,
                  padding: "3px 6px", fontSize: 9, outline: "none",
                  resize: "none", fontFamily: "inherit",
                  background: "#fffbeb", boxSizing: "border-box",
                  marginTop: 4,
                }}
              />
            ) : (
              <div
                onClick={(e) => { e.stopPropagation(); startNote(a); }}
                title="Cliquer pour ajouter / modifier la note"
                style={{
                  fontSize: 9, marginTop: 4,
                  color: a.notes ? "#92400e" : "#d97706",
                  background: "#fffbeb", borderRadius: 4,
                  padding: "2px 6px", border: "1px solid #fde68a",
                  cursor: "text", minHeight: 16,
                  fontStyle: a.notes ? "normal" : "italic",
                }}
              >
                💬 {a.notes || "Ajouter une note…"}
              </div>
            )}
          </div>
          <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
            <button
              onClick={() => onEdit(a)}
              style={{
                background: ilot.couleur, color: "#fff", border: "none",
                borderRadius: 4, padding: "3px 8px", fontSize: 10, cursor: "pointer",
              }}
            >
              ✏️
            </button>
            <button
              onClick={() => onRemove(a.id)}
              style={{
                background: "#ef4444", color: "#fff", border: "none",
                borderRadius: 4, padding: "3px 8px", fontSize: 10, cursor: "pointer",
              }}
            >
              ✕
            </button>
          </div>
        </div>
      ))}
    </div>
  );
}

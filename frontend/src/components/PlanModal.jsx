import React, { useState, useEffect, useCallback } from "react";
import { API_BASE } from "../config";

export default function PlanModal({ codeArticle, designation, onClose }) {
  const [files,   setFiles]   = useState([]);
  const [current, setCurrent] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error,   setError]   = useState(null);

  useEffect(() => {
    setLoading(true);
    setError(null);
    setFiles([]);
    setCurrent(0);
    fetch(`${API_BASE}/encours/plans/${encodeURIComponent(codeArticle)}`)
      .then((r) => r.json())
      .then((d) => {
        if (d.error) throw new Error(d.path ? `${d.error}\n${d.path}` : d.error);
        setFiles(d.files || []);
        setLoading(false);
      })
      .catch((e) => { setError(e.message); setLoading(false); });
  }, [codeArticle]);

  const prev = useCallback(() => setCurrent((i) => Math.max(0, i - 1)), []);
  const next  = useCallback(() => setCurrent((i) => Math.min(files.length - 1, i + 1)), [files.length]);

  useEffect(() => {
    const onKey = (e) => {
      if (e.key === "ArrowLeft")  prev();
      if (e.key === "ArrowRight") next();
      if (e.key === "Escape")     onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [prev, next, onClose]);

  const cur    = files[current];
  const pdfUrl = cur
    ? `${API_BASE}/encours/plans/${encodeURIComponent(codeArticle)}/file?p=${encodeURIComponent(cur.relPath)}`
    : null;

  // Grouper les fichiers par dossier client pour les onglets
  const byClient = files.reduce((acc, f, i) => {
    if (!acc[f.clientDir]) acc[f.clientDir] = [];
    acc[f.clientDir].push({ ...f, index: i });
    return acc;
  }, {});
  const multiClient = Object.keys(byClient).length > 1;

  return (
    <div
      style={{
        position: "fixed", inset: 0, background: "rgba(0,0,0,0.75)",
        zIndex: 2000, display: "flex", alignItems: "center", justifyContent: "center",
      }}
      onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}
    >
      <div style={{
        background: "#0f172a", borderRadius: 16,
        width: "94vw", height: "94vh",
        display: "flex", flexDirection: "column",
        overflow: "hidden",
        boxShadow: "0 32px 80px rgba(0,0,0,0.6)",
        border: "1px solid #1e293b",
      }}>

        {/* ── Header ── */}
        <div style={{
          display: "flex", alignItems: "center", gap: 12,
          padding: "10px 16px", borderBottom: "1px solid #1e293b", flexShrink: 0,
        }}>
          <span style={{ fontSize: 20 }}>📄</span>
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ fontWeight: 800, color: "#f1f5f9", fontSize: 14, fontFamily: "monospace" }}>
              {codeArticle}
            </div>
            {designation && designation !== codeArticle && (
              <div style={{ fontSize: 11, color: "#64748b", marginTop: 1, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                {designation}
              </div>
            )}
          </div>

          {/* Fichier courant */}
          {cur && (
            <div style={{ fontSize: 11, color: "#0ea5e9", fontFamily: "monospace", maxWidth: 280, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}
              title={cur.relPath}>
              {cur.filename}
            </div>
          )}

          {/* Navigation */}
          {files.length > 1 && (
            <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
              <button onClick={prev} disabled={current === 0}
                style={{ background: "#1e293b", border: "none", borderRadius: 6, color: "#fff", padding: "4px 12px", cursor: "pointer", fontSize: 16, opacity: current === 0 ? 0.3 : 1 }}>
                ‹
              </button>
              <span style={{ color: "#64748b", fontSize: 12, minWidth: 48, textAlign: "center" }}>
                {current + 1} / {files.length}
              </span>
              <button onClick={next} disabled={current === files.length - 1}
                style={{ background: "#1e293b", border: "none", borderRadius: 6, color: "#fff", padding: "4px 12px", cursor: "pointer", fontSize: 16, opacity: current === files.length - 1 ? 0.3 : 1 }}>
                ›
              </button>
            </div>
          )}

          <button onClick={onClose}
            style={{ background: "#1e293b", border: "none", borderRadius: 8, color: "#94a3b8", padding: "6px 13px", cursor: "pointer", fontSize: 15, fontWeight: 700 }}>
            ✕
          </button>
        </div>

        {/* ── Onglets — max 2 lignes visibles, reste scrollable ── */}
        {files.length > 1 && (
          <div style={{
            flexShrink: 0,
            maxHeight: 72,
            overflowY: "auto",
            overflowX: "hidden",
            borderBottom: "1px solid #1e293b",
            padding: "4px 14px",
          }}>
            {multiClient
              ? Object.entries(byClient).map(([client, items]) => (
                  <div key={client} style={{ display: "flex", flexWrap: "wrap", alignItems: "center", marginBottom: 2 }}>
                    <span style={{ fontSize: 10, color: "#475569", fontWeight: 700, marginRight: 6, whiteSpace: "nowrap" }}>
                      📁 {client}
                    </span>
                    {items.map((f) => (
                      <button key={f.relPath} onClick={() => setCurrent(f.index)}
                        style={{
                          padding: "3px 10px", border: "none", fontSize: 11, cursor: "pointer",
                          fontWeight: f.index === current ? 700 : 400,
                          background: f.index === current ? "rgba(14,165,233,0.15)" : "transparent",
                          color: f.index === current ? "#0ea5e9" : "#64748b",
                          borderRadius: 5,
                          whiteSpace: "nowrap",
                        }}
                        title={f.relPath}>
                        {f.filename}
                      </button>
                    ))}
                  </div>
                ))
              : (
                <div style={{ display: "flex", flexWrap: "wrap", gap: 2 }}>
                  {files.map((f, i) => (
                    <button key={f.relPath} onClick={() => setCurrent(i)}
                      style={{
                        padding: "3px 10px", border: "none", fontSize: 11, cursor: "pointer",
                        fontWeight: i === current ? 700 : 400,
                        background: i === current ? "rgba(14,165,233,0.15)" : "transparent",
                        color: i === current ? "#0ea5e9" : "#64748b",
                        borderRadius: 5,
                        whiteSpace: "nowrap",
                      }}
                      title={f.relPath}>
                      {f.filename}
                    </button>
                  ))}
                </div>
              )
            }
          </div>
        )}

        {/* ── Contenu ── */}
        <div style={{ flex: 1, overflow: "hidden", background: "#1e293b", position: "relative" }}>
          {loading && (
            <div style={{ display: "flex", alignItems: "center", justifyContent: "center", height: "100%", color: "#64748b", fontSize: 14 }}>
              Recherche des plans…
            </div>
          )}
          {!loading && error && (
            <div style={{ display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", height: "100%", gap: 14 }}>
              <div style={{ fontSize: 48 }}>📂</div>
              <div style={{ color: "#ef4444", fontWeight: 700, fontSize: 15 }}>Plans introuvables</div>
              <div style={{ color: "#64748b", fontSize: 12, maxWidth: 480, textAlign: "center", whiteSpace: "pre-line" }}>{error}</div>
            </div>
          )}
          {!loading && !error && files.length === 0 && (
            <div style={{ display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", height: "100%", gap: 14 }}>
              <div style={{ fontSize: 48 }}>📭</div>
              <div style={{ color: "#64748b", fontSize: 14 }}>Aucun PDF trouvé pour cet article</div>
            </div>
          )}
          {pdfUrl && (
            <iframe key={pdfUrl} src={pdfUrl}
              style={{ width: "100%", height: "100%", border: "none" }}
              title={cur?.filename} />
          )}
        </div>
      </div>
    </div>
  );
}

import React from "react";

export default function ProgressBar({ pct, color }) {
  return (
    <div
      style={{
        height: 5,
        background: "#e5e7eb",
        borderRadius: 3,
        overflow: "hidden",
        marginTop: 3,
      }}
    >
      <div
        style={{
          height: "100%",
          width: `${Math.min(100, pct)}%`,
          background: pct >= 100 ? "#ef4444" : color || "#0ea5e9",
          borderRadius: 3,
          transition: "width 0.4s ease",
        }}
      />
    </div>
  );
}

import React from "react";

export default function Badge({ children, color, bg }) {
  return (
    <span
      style={{
        background: bg || `${color}18`,
        color,
        border: `1px solid ${color}40`,
        borderRadius: 4,
        padding: "1px 7px",
        fontSize: 10,
        fontWeight: 700,
        letterSpacing: 0.3,
        whiteSpace: "nowrap",
      }}
    >
      {children}
    </span>
  );
}

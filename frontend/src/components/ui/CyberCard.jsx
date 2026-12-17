import React from "react";

export default function CyberCard({
  children,
  glow = false,
  hover = false,
  className = "",
  padding = "p-6",
}) {
  return (
    <div
      className={`${
        glow ? "cyber-card-glow" : "cyber-card"
      } rounded-2xl transition-all duration-200 ${
        hover ? "hover:border-cyan-400/45 hover:-translate-y-0.5" : ""
      } ${padding} ${className}`}
    >
      {children}
    </div>
  );
}

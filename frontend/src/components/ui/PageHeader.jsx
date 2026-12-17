import React from "react";

export default function PageHeader({
  eyebrow,
  icon: Icon,
  title,
  description,
  actions,
}) {
  return (
    <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-2">
      <div>
        {eyebrow && (
          <div className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-widest text-cyan-300">
            {Icon && <Icon className="w-3.5 h-3.5" />}
            {eyebrow}
          </div>
        )}
        <h1 className="text-2xl font-bold tracking-tight text-white mt-1">{title}</h1>
        {description && (
          <p className="text-xs sm:text-sm text-slate-400 mt-1 max-w-2xl leading-relaxed">
            {description}
          </p>
        )}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2.5 shrink-0">{actions}</div>}
    </div>
  );
}

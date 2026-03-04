"use client";

import { useState, useEffect } from "react";

const BROKER = "http://localhost:3100";

const STATUS_STYLES = {
  pending: { bg: "bg-slate-800", border: "border-slate-700", text: "text-slate-400", icon: "○" },
  "in-progress": { bg: "bg-indigo-900/30", border: "border-indigo-500/30", text: "text-indigo-400", icon: "◑" },
  complete: { bg: "bg-emerald-900/30", border: "border-emerald-500/30", text: "text-emerald-400", icon: "●" },
};

export default function MilestonesPage() {
  const [data, setData] = useState({ milestones: [], allComplete: false });

  useEffect(() => {
    const fetchMilestones = async () => {
      try {
        const res = await fetch(`${BROKER}/milestones`);
        if (res.ok) setData(await res.json());
      } catch {}
    };
    fetchMilestones();
    const interval = setInterval(fetchMilestones, 3000);
    return () => clearInterval(interval);
  }, []);

  const completed = data.milestones.filter((m) => m.status === "complete").length;
  const total = data.milestones.length;
  const pct = total > 0 ? Math.round((completed / total) * 100) : 0;

  return (
    <div className="max-w-3xl mx-auto">
      <h1 className="text-xl font-bold text-amber-400 mb-4">Milestones</h1>

      {/* Progress bar */}
      <div className="mb-6">
        <div className="flex justify-between text-sm mb-1">
          <span className="text-slate-400">
            Progress: {completed}/{total} milestones
          </span>
          <span className="text-slate-400">{pct}%</span>
        </div>
        <div className="h-3 bg-slate-800 rounded-full overflow-hidden">
          <div
            className="h-full bg-gradient-to-r from-amber-500 to-emerald-500 rounded-full transition-all duration-500"
            style={{ width: `${pct}%` }}
          />
        </div>
      </div>

      {data.allComplete && (
        <div className="bg-emerald-900/30 border border-emerald-500/30 rounded-lg p-4 mb-6 text-center">
          <span className="text-2xl">🎉</span>
          <p className="text-emerald-400 font-bold mt-1">All milestones complete! Project is done.</p>
        </div>
      )}

      {data.milestones.length === 0 && (
        <div className="text-slate-600 text-center mt-12">
          No milestones registered yet. The Architect agent will define them.
        </div>
      )}

      <div className="space-y-3">
        {data.milestones.map((m) => {
          const style = STATUS_STYLES[m.status] || STATUS_STYLES.pending;
          return (
            <div
              key={m.id}
              className={`${style.bg} border ${style.border} rounded-lg p-4 flex items-center gap-4`}
            >
              <span className={`text-2xl ${style.text}`}>{style.icon}</span>
              <div className="flex-1">
                <h3 className={`font-bold ${style.text}`}>{m.name}</h3>
                {m.completedBy && (
                  <p className="text-xs text-slate-500 mt-0.5">
                    Completed by {m.completedBy} at{" "}
                    {new Date(m.completedAt).toLocaleString()}
                  </p>
                )}
              </div>
              <span
                className={`text-xs px-2 py-1 rounded ${style.bg} ${style.text} border ${style.border}`}
              >
                {m.status}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

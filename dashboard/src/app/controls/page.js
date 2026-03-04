"use client";

import { useState, useEffect } from "react";

const BROKER = "http://localhost:3100";

export default function ControlsPage() {
  const [controlState, setControlState] = useState({ state: "unknown", payload: "", complete: false });
  const [redirect, setRedirect] = useState("");
  const [feedback, setFeedback] = useState(null);

  useEffect(() => {
    const fetchControl = async () => {
      try {
        const res = await fetch(`${BROKER}/control`);
        if (res.ok) setControlState(await res.json());
      } catch {}
    };
    fetchControl();
    const interval = setInterval(fetchControl, 2000);
    return () => clearInterval(interval);
  }, []);

  const sendCommand = async (command, payload = "") => {
    try {
      const res = await fetch(`${BROKER}/control`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ command, payload }),
      });
      if (res.ok) {
        setControlState(await res.json());
        setFeedback({ type: "success", text: `Command "${command}" executed` });
      }
    } catch {
      setFeedback({ type: "error", text: "Cannot connect to broker" });
    }
    setTimeout(() => setFeedback(null), 3000);
  };

  const stateColors = {
    running: "text-emerald-400 bg-emerald-500/10 border-emerald-500/30",
    paused: "text-yellow-400 bg-yellow-500/10 border-yellow-500/30",
    stopped: "text-red-400 bg-red-500/10 border-red-500/30",
    unknown: "text-slate-400 bg-slate-500/10 border-slate-500/30",
  };

  return (
    <div className="max-w-2xl mx-auto">
      <h1 className="text-xl font-bold text-amber-400 mb-4">System Controls</h1>

      {/* Current State */}
      <div
        className={`border rounded-lg p-6 mb-6 text-center ${stateColors[controlState.state] || stateColors.unknown}`}
      >
        <div className="text-xs uppercase tracking-wider mb-1 opacity-70">
          System State
        </div>
        <div className="text-3xl font-bold uppercase">{controlState.state}</div>
        {controlState.complete && (
          <div className="text-emerald-400 mt-2 text-sm font-bold">
            All milestones complete — project is done!
          </div>
        )}
        {controlState.payload && (
          <div className="text-sm mt-2 opacity-70">
            Last payload: {controlState.payload}
          </div>
        )}
      </div>

      {/* Control Buttons */}
      <div className="grid grid-cols-3 gap-4 mb-6">
        <button
          onClick={() => sendCommand("pause")}
          disabled={controlState.state === "paused"}
          className="bg-yellow-500/20 border border-yellow-500/30 hover:bg-yellow-500/30 disabled:opacity-30 text-yellow-400 rounded-lg py-4 font-bold transition-colors"
        >
          ⏸ Pause
        </button>
        <button
          onClick={() => sendCommand("resume")}
          disabled={controlState.state === "running"}
          className="bg-emerald-500/20 border border-emerald-500/30 hover:bg-emerald-500/30 disabled:opacity-30 text-emerald-400 rounded-lg py-4 font-bold transition-colors"
        >
          ▶ Resume
        </button>
        <button
          onClick={() => sendCommand("stop")}
          disabled={controlState.state === "stopped"}
          className="bg-red-500/20 border border-red-500/30 hover:bg-red-500/30 disabled:opacity-30 text-red-400 rounded-lg py-4 font-bold transition-colors"
        >
          ⏹ Stop
        </button>
      </div>

      {/* Redirect */}
      <div className="bg-[#0d0d1a] border border-slate-800 rounded-lg p-6">
        <h2 className="text-sm text-slate-500 uppercase tracking-wider mb-3">
          Redirect Architect
        </h2>
        <p className="text-xs text-slate-600 mb-3">
          Send a new high-level directive to the Architect agent.
        </p>
        <textarea
          value={redirect}
          onChange={(e) => setRedirect(e.target.value)}
          placeholder="e.g., Prioritize the authentication feature first..."
          rows={3}
          className="w-full bg-slate-900 border border-slate-700 rounded-lg px-4 py-3 text-sm text-slate-200 placeholder-slate-600 focus:outline-none focus:border-purple-500/50 resize-none font-mono mb-3"
        />
        <button
          onClick={() => {
            if (redirect.trim()) {
              sendCommand("redirect", redirect.trim());
              setRedirect("");
            }
          }}
          disabled={!redirect.trim()}
          className="bg-purple-500 hover:bg-purple-600 disabled:bg-slate-700 disabled:text-slate-500 text-white px-6 py-2 rounded-lg text-sm font-bold transition-colors"
        >
          Send Redirect
        </button>
      </div>

      {feedback && (
        <div
          className={`mt-4 text-sm px-3 py-2 rounded ${
            feedback.type === "success"
              ? "bg-emerald-900/30 text-emerald-400"
              : "bg-red-900/30 text-red-400"
          }`}
        >
          {feedback.text}
        </div>
      )}
    </div>
  );
}

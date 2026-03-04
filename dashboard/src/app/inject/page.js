"use client";

import { useState } from "react";

const BROKER = "http://localhost:3100";

const RECIPIENTS = ["all", "architect", "frontend", "backend", "qa", "devops"];
const MSG_TYPES = ["chat", "task", "bug", "question", "decision", "milestone"];

export default function InjectPage() {
  const [recipient, setRecipient] = useState("all");
  const [type, setType] = useState("chat");
  const [content, setContent] = useState("");
  const [status, setStatus] = useState(null);
  const [history, setHistory] = useState([]);

  const send = async () => {
    if (!content.trim()) return;

    try {
      const res = await fetch(`${BROKER}/messages`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          from: "human",
          to: recipient,
          content: content.trim(),
          type,
        }),
      });

      if (res.ok) {
        const msg = await res.json();
        setHistory((prev) => [msg, ...prev]);
        setContent("");
        setStatus({ type: "success", text: `Message #${msg.id} sent to ${recipient}` });
      } else {
        setStatus({ type: "error", text: "Failed to send message" });
      }
    } catch {
      setStatus({ type: "error", text: "Cannot connect to broker" });
    }

    setTimeout(() => setStatus(null), 3000);
  };

  return (
    <div className="max-w-2xl mx-auto">
      <h1 className="text-xl font-bold text-amber-400 mb-4">Inject Message</h1>
      <p className="text-sm text-slate-500 mb-6">
        Send messages directly to agents as the human operator.
      </p>

      <div className="bg-[#0d0d1a] border border-slate-800 rounded-lg p-6 space-y-4">
        {/* Recipient */}
        <div>
          <label className="block text-xs text-slate-500 uppercase tracking-wider mb-1">
            Recipient
          </label>
          <div className="flex gap-2 flex-wrap">
            {RECIPIENTS.map((r) => (
              <button
                key={r}
                onClick={() => setRecipient(r)}
                className={`px-3 py-1.5 rounded text-sm font-mono ${
                  recipient === r
                    ? "bg-red-500/20 border border-red-500/50 text-red-400"
                    : "bg-slate-800 border border-slate-700 text-slate-400 hover:border-slate-600"
                }`}
              >
                {r}
              </button>
            ))}
          </div>
        </div>

        {/* Message type */}
        <div>
          <label className="block text-xs text-slate-500 uppercase tracking-wider mb-1">
            Message Type
          </label>
          <div className="flex gap-2 flex-wrap">
            {MSG_TYPES.map((t) => (
              <button
                key={t}
                onClick={() => setType(t)}
                className={`px-3 py-1.5 rounded text-sm font-mono ${
                  type === t
                    ? "bg-red-500/20 border border-red-500/50 text-red-400"
                    : "bg-slate-800 border border-slate-700 text-slate-400 hover:border-slate-600"
                }`}
              >
                {t}
              </button>
            ))}
          </div>
        </div>

        {/* Content */}
        <div>
          <label className="block text-xs text-slate-500 uppercase tracking-wider mb-1">
            Message
          </label>
          <textarea
            value={content}
            onChange={(e) => setContent(e.target.value)}
            placeholder="Type your message to the agents..."
            rows={4}
            className="w-full bg-slate-900 border border-slate-700 rounded-lg px-4 py-3 text-sm text-slate-200 placeholder-slate-600 focus:outline-none focus:border-red-500/50 resize-none font-mono"
            onKeyDown={(e) => {
              if (e.key === "Enter" && e.metaKey) send();
            }}
          />
        </div>

        {/* Send */}
        <div className="flex items-center justify-between">
          <span className="text-xs text-slate-600">Cmd+Enter to send</span>
          <button
            onClick={send}
            disabled={!content.trim()}
            className="bg-red-500 hover:bg-red-600 disabled:bg-slate-700 disabled:text-slate-500 text-white px-6 py-2 rounded-lg text-sm font-bold transition-colors"
          >
            Send as Human
          </button>
        </div>

        {status && (
          <div
            className={`text-sm px-3 py-2 rounded ${
              status.type === "success"
                ? "bg-emerald-900/30 text-emerald-400"
                : "bg-red-900/30 text-red-400"
            }`}
          >
            {status.text}
          </div>
        )}
      </div>

      {/* Send history */}
      {history.length > 0 && (
        <div className="mt-6">
          <h2 className="text-sm text-slate-500 uppercase tracking-wider mb-2">
            Sent Messages
          </h2>
          <div className="space-y-2">
            {history.map((msg) => (
              <div
                key={msg.id}
                className="bg-red-500/5 border border-red-500/20 rounded px-3 py-2 text-sm"
              >
                <span className="text-red-400 font-bold text-xs">
                  #{msg.id} → {msg.to}
                </span>
                <span className="text-slate-600 text-xs ml-2">({msg.type})</span>
                <div className="text-slate-400 mt-0.5">{msg.content}</div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

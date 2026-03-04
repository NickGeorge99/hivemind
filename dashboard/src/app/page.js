"use client";

import { useState, useEffect, useRef } from "react";

const BROKER = "http://localhost:3100";
const AGENT_NAMES = ["architect", "frontend", "backend", "qa", "devops"];

const AGENT_COLORS = {
  architect: { bg: "bg-purple-500/10", border: "border-purple-500/30", text: "text-purple-400", dot: "bg-purple-500", headerBg: "bg-purple-500/20" },
  frontend: { bg: "bg-blue-500/10", border: "border-blue-500/30", text: "text-blue-400", dot: "bg-blue-500", headerBg: "bg-blue-500/20" },
  backend: { bg: "bg-green-500/10", border: "border-green-500/30", text: "text-green-400", dot: "bg-green-500", headerBg: "bg-green-500/20" },
  qa: { bg: "bg-orange-500/10", border: "border-orange-500/30", text: "text-orange-400", dot: "bg-orange-500", headerBg: "bg-orange-500/20" },
  devops: { bg: "bg-gray-500/10", border: "border-gray-500/30", text: "text-gray-400", dot: "bg-gray-500", headerBg: "bg-gray-500/20" },
  human: { bg: "bg-red-500/10", border: "border-red-500/30", text: "text-red-400", dot: "bg-red-500", headerBg: "bg-red-500/20" },
};

const TYPE_BADGES = {
  chat: "bg-slate-700 text-slate-300",
  task: "bg-indigo-900 text-indigo-300",
  bug: "bg-red-900 text-red-300",
  question: "bg-yellow-900 text-yellow-300",
  decision: "bg-purple-900 text-purple-300",
  milestone: "bg-emerald-900 text-emerald-300",
};

const STATUS_DOTS = {
  running: "bg-green-500 animate-pulse",
  stopped: "bg-slate-600",
  exited: "bg-yellow-500",
  error: "bg-red-500",
};

function formatTime(ts) {
  return new Date(ts).toLocaleTimeString("en-US", { hour12: false });
}

// --- Terminal Panel ---
function TerminalPanel({ name, output, status, expanded, onToggleExpand }) {
  const colors = AGENT_COLORS[name];
  const scrollRef = useRef(null);
  const [userScrolled, setUserScrolled] = useState(false);

  useEffect(() => {
    if (!userScrolled && scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [output, userScrolled]);

  const handleScroll = () => {
    if (!scrollRef.current) return;
    const { scrollTop, scrollHeight, clientHeight } = scrollRef.current;
    setUserScrolled(scrollHeight - scrollTop - clientHeight > 50);
  };

  const renderLine = (entry) => {
    const c = entry.content;

    switch (entry.type) {
      case "status":
        return <span className="text-yellow-400 font-bold">{c}</span>;
      case "error":
        return <span className="text-red-400 font-bold">{c}</span>;
      case "assistant":
        return <span className="text-slate-200">{c}</span>;
      case "tool_use":
        return (
          <span className="text-cyan-400 font-mono">
            <span className="text-cyan-600">{">"} </span>{c}
          </span>
        );
      case "result":
        return <span className="text-emerald-400">{c}</span>;
      case "system":
        return <span className="text-slate-600 italic">{c}</span>;
      case "stderr":
        return <span className="text-amber-400/70 text-[10px]">{c}</span>;
      case "event":
        return <span className="text-slate-600 text-[10px]">{c}</span>;
      default:
        // "text" or unknown — content-aware coloring
        if (c.match(/^(Read|Write|Edit|Glob|Grep|Bash)\b/)) {
          return <span className="text-cyan-400">{c}</span>;
        }
        if (c.match(/^(Error|error|ERR|FAIL|✗|✘)/i)) {
          return <span className="text-red-400">{c}</span>;
        }
        if (c.match(/^(✓|✔|Done|Success|PASS)/)) {
          return <span className="text-emerald-400">{c}</span>;
        }
        return <span className="text-slate-300">{c}</span>;
    }
  };

  return (
    <div className={`flex flex-col ${colors.border} border rounded-lg overflow-hidden ${expanded ? "fixed inset-4 z-50 shadow-2xl" : "h-full"}`}>
      <div className={`${colors.headerBg} ${colors.border} border-b px-3 py-1.5 flex items-center justify-between shrink-0`}>
        <div className="flex items-center gap-2">
          <span className={`w-2 h-2 rounded-full ${STATUS_DOTS[status] || STATUS_DOTS.stopped}`} />
          <span className={`font-bold ${colors.text} uppercase text-xs tracking-wider`}>{name}</span>
          <span className="text-slate-600 text-xs">{status}</span>
        </div>
        <button onClick={onToggleExpand} className="text-slate-500 hover:text-slate-300 text-xs px-1">
          {expanded ? "x" : "^"}
        </button>
      </div>
      <div ref={scrollRef} onScroll={handleScroll} className="flex-1 overflow-y-auto bg-[#08080f] p-2 text-xs leading-relaxed space-y-0.5 min-h-0">
        {output.length === 0 && <div className="text-slate-700 text-center py-4">Waiting for output...</div>}
        {output.map((entry) => (
          <div key={entry.id} className="whitespace-pre-wrap break-words">{renderLine(entry)}</div>
        ))}
      </div>
    </div>
  );
}

// --- Landing Page ---
function LandingPage({ brokerConnected, hasState, stateInfo, workspace, onNewProject, onResume, error }) {
  const [projectText, setProjectText] = useState("");
  const [showForm, setShowForm] = useState(false);

  const handleCreate = async () => {
    if (!projectText.trim()) return;
    await onNewProject(projectText.trim());
  };

  return (
    <div className="flex items-center justify-center h-[calc(100vh-52px)]">
      <div className="bg-[#0d0d1a] border border-slate-800 rounded-2xl p-10 max-w-xl w-full">
        <div className="text-center mb-8">
          <div className="text-6xl mb-4">🐝</div>
          <h1 className="text-2xl font-bold text-amber-400 mb-1">Hivemind</h1>
          <p className="text-slate-500 text-sm">Multi-Agent Development Environment</p>
        </div>

        {!brokerConnected && (
          <div className="bg-red-900/20 border border-red-500/30 rounded-lg p-4 text-sm text-red-400 text-center">
            Waiting for broker at localhost:3100...
          </div>
        )}

        {error && (
          <div className="bg-red-900/20 border border-red-500/30 rounded-lg p-3 mb-4 text-sm text-red-400">
            {error}
          </div>
        )}

        {brokerConnected && !showForm && (
          <div className="space-y-3">
            {/* Resume option */}
            {hasState && (
              <button
                onClick={onResume}
                className="w-full bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-500/30 text-emerald-400 rounded-xl p-5 text-left transition-colors"
              >
                <div className="font-bold text-lg mb-1">Resume Project</div>
                <div className="text-xs text-emerald-400/70">
                  {stateInfo.messageCount} messages, {stateInfo.completedMilestones}/{stateInfo.milestoneCount} milestones complete
                </div>
                <div className="text-xs text-slate-600 mt-1 break-all">{workspace}</div>
              </button>
            )}

            {/* New project */}
            <button
              onClick={() => setShowForm(true)}
              className="w-full bg-amber-500/20 hover:bg-amber-500/30 border border-amber-500/30 text-amber-400 rounded-xl p-5 text-left transition-colors"
            >
              <div className="font-bold text-lg mb-1">New Project</div>
              <div className="text-xs text-amber-400/70">
                Describe what you want built and the agents will take it from there
              </div>
            </button>
          </div>
        )}

        {brokerConnected && showForm && (
          <div>
            <div className="flex items-center justify-between mb-3">
              <h2 className="text-sm font-bold text-amber-400">Describe Your Project</h2>
              <button onClick={() => setShowForm(false)} className="text-slate-500 hover:text-slate-300 text-sm">
                Back
              </button>
            </div>

            <textarea
              value={projectText}
              onChange={(e) => setProjectText(e.target.value)}
              placeholder={"What should the agents build?\n\nExample:\nA task management app where users can create projects, add tasks with due dates and priorities, assign tasks to team members, and track progress with a kanban board. Should have user auth and a clean, modern UI."}
              rows={10}
              className="w-full bg-slate-900 border border-slate-700 rounded-lg px-4 py-3 text-sm text-slate-200 placeholder-slate-600 focus:outline-none focus:border-amber-500/50 resize-none font-mono mb-4"
              autoFocus
            />

            <button
              onClick={handleCreate}
              disabled={!projectText.trim()}
              className="w-full bg-amber-500 hover:bg-amber-600 disabled:bg-slate-700 disabled:text-slate-500 text-black font-bold py-3 rounded-lg text-lg transition-colors"
            >
              Launch Hivemind
            </button>
            <p className="text-xs text-slate-600 mt-2 text-center">
              5 Claude Code agents will collaborate to build this
            </p>
          </div>
        )}
      </div>
    </div>
  );
}

// --- Main Page ---
export default function MissionControl() {
  const [agentData, setAgentData] = useState({});
  const [agentInfo, setAgentInfo] = useState({});
  const [messages, setMessages] = useState([]);
  const [workspace, setWorkspace] = useState("");
  const [hasState, setHasState] = useState(false);
  const [stateInfo, setStateInfo] = useState({});
  const [launched, setLaunched] = useState(false);
  const [launching, setLaunching] = useState(false);
  const [error, setError] = useState(null);
  const [expandedAgent, setExpandedAgent] = useState(null);
  const [brokerConnected, setBrokerConnected] = useState(false);
  const [controlState, setControlState] = useState("running");

  const [chatMsg, setChatMsg] = useState("");
  const [chatTo, setChatTo] = useState("all");
  const chatEndRef = useRef(null);

  // Poll
  useEffect(() => {
    const poll = async () => {
      try {
        const [agentsRes, outputRes, msgRes, stateRes, ctrlRes] = await Promise.all([
          fetch(`${BROKER}/agents`),
          fetch(`${BROKER}/agents/output`),
          fetch(`${BROKER}/messages`),
          fetch(`${BROKER}/state`),
          fetch(`${BROKER}/control`),
        ]);

        if (agentsRes.ok) {
          const data = await agentsRes.json();
          setAgentInfo(data.agents || {});
          setWorkspace(data.workspace || "");
          setBrokerConnected(true);
          const anyRunning = Object.values(data.agents || {}).some((a) => a.status === "running");
          if (anyRunning) setLaunched(true);
        }

        if (outputRes.ok) {
          const allOutput = await outputRes.json();
          setAgentData((prev) => {
            const next = { ...prev };
            for (const name of AGENT_NAMES) {
              if (allOutput[name]) {
                const existing = prev[name]?.output || [];
                const newEntries = allOutput[name].output || [];
                const existingIds = new Set(existing.map((e) => e.id));
                const merged = [...existing, ...newEntries.filter((e) => !existingIds.has(e.id))];
                next[name] = { output: merged, status: allOutput[name].status };
              }
            }
            return next;
          });
        }

        if (msgRes.ok) {
          const data = await msgRes.json();
          setMessages(data.messages || []);
        }

        if (stateRes.ok) {
          const data = await stateRes.json();
          setHasState(data.hasState);
          setStateInfo(data);
        }

        if (ctrlRes.ok) {
          const data = await ctrlRes.json();
          setControlState(data.state || "running");
        }

        setError(null);
      } catch {
        setBrokerConnected(false);
      }
    };

    poll();
    const interval = setInterval(poll, 1500);
    return () => clearInterval(interval);
  }, []);

  useEffect(() => {
    if (chatEndRef.current) chatEndRef.current.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  const handleNewProject = async (description) => {
    setLaunching(true);
    setError(null);
    try {
      // Clear old state
      await fetch(`${BROKER}/state/clear`, { method: "POST" });

      // Write PROJECT.md
      const projectContent = `# Project\n\n## Description\n${description}\n\n## MVP Features (Milestones)\nAnalyze the description above and break it into milestones.\n\n## Technical Constraints\nNone specified — use your best judgment.\n`;
      await fetch(`${BROKER}/project`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ content: projectContent }),
      });

      // Launch agents (fresh)
      const res = await fetch(`${BROKER}/agents/launch`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ resume: false }),
      });
      if (res.ok) {
        setLaunched(true);
      } else {
        const data = await res.json();
        setError(data.error || "Failed to launch");
      }
    } catch {
      setError("Failed to connect to broker");
    }
    setLaunching(false);
  };

  const handleResume = async () => {
    setLaunching(true);
    setError(null);
    try {
      const res = await fetch(`${BROKER}/agents/launch`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ resume: true }),
      });
      if (res.ok) {
        setLaunched(true);
      } else {
        const data = await res.json();
        setError(data.error || "Failed to resume");
      }
    } catch {
      setError("Failed to connect to broker");
    }
    setLaunching(false);
  };

  const handleStop = async () => {
    try {
      await fetch(`${BROKER}/agents/stop`, { method: "POST" });
      await fetch(`${BROKER}/control`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ command: "stop" }),
      });
      setControlState("stopped");
      // After a short delay, go back to landing so they can resume later
      setTimeout(() => setLaunched(false), 2000);
    } catch {}
  };

  const handlePause = async () => {
    try {
      await fetch(`${BROKER}/control`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ command: "pause" }),
      });
    } catch {}
  };

  const handleResumeControl = async () => {
    try {
      await fetch(`${BROKER}/control`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ command: "resume" }),
      });
    } catch {}
  };

  const sendChat = async () => {
    if (!chatMsg.trim()) return;
    try {
      await fetch(`${BROKER}/messages`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ from: "human", to: chatTo, content: chatMsg.trim(), type: "chat" }),
      });
      setChatMsg("");
    } catch {}
  };

  // Landing page
  if (!launched && !launching) {
    return (
      <LandingPage
        brokerConnected={brokerConnected}
        hasState={hasState}
        stateInfo={stateInfo}
        workspace={workspace}
        onNewProject={handleNewProject}
        onResume={handleResume}
        error={error}
      />
    );
  }

  // Launching
  if (launching && !launched) {
    return (
      <div className="flex items-center justify-center h-[calc(100vh-52px)]">
        <div className="text-center">
          <div className="text-6xl mb-4 animate-bounce">🐝</div>
          <p className="text-amber-400 text-lg">Launching agents...</p>
          <p className="text-slate-500 text-sm mt-2">Staggering launches 3 seconds apart</p>
        </div>
      </div>
    );
  }

  // Mission Control
  return (
    <div className="h-[calc(100vh-52px)] flex flex-col">
      {/* Control Bar */}
      <div className="bg-[#0d0d1a] border-b border-slate-800 px-4 py-2 flex items-center gap-3 shrink-0">
        <div className="flex items-center gap-2">
          {AGENT_NAMES.map((name) => {
            const info = agentInfo[name] || {};
            const colors = AGENT_COLORS[name];
            return (
              <div key={name} className="flex items-center gap-1 px-2 py-0.5 rounded bg-slate-800/50">
                <span className={`w-1.5 h-1.5 rounded-full ${STATUS_DOTS[info.status] || STATUS_DOTS.stopped}`} />
                <span className={`text-xs ${colors.text} uppercase`}>{name}</span>
              </div>
            );
          })}
        </div>
        <div className="ml-auto flex items-center gap-3">
          <span className="text-xs text-slate-600">{messages.length} msgs</span>
          <span className={`text-xs px-2 py-0.5 rounded-full font-bold ${
            controlState === "running" ? "bg-emerald-500/20 text-emerald-400" :
            controlState === "paused" ? "bg-yellow-500/20 text-yellow-400 animate-pulse" :
            "bg-red-500/20 text-red-400"
          }`}>
            {controlState.toUpperCase()}
          </span>
          {controlState === "running" ? (
            <button onClick={handlePause} className="text-xs bg-yellow-500/20 text-yellow-400 px-3 py-1.5 rounded hover:bg-yellow-500/30 border border-yellow-500/30 font-bold">Pause</button>
          ) : controlState === "paused" ? (
            <button onClick={handleResumeControl} className="text-xs bg-emerald-500/20 text-emerald-400 px-3 py-1.5 rounded hover:bg-emerald-500/30 border border-emerald-500/30 font-bold">Resume</button>
          ) : null}
          <button onClick={handleStop} className="text-xs bg-red-500/20 text-red-400 px-3 py-1.5 rounded hover:bg-red-500/30 border border-red-500/30 font-bold">Stop All</button>
        </div>
      </div>

      {/* Main Content */}
      <div className="flex-1 flex min-h-0">
        {/* Terminal Grid */}
        <div className="flex-[3] p-2 flex flex-col min-w-0 min-h-0">
          <div className="flex-1 flex gap-2 min-h-0">
            {["architect", "frontend", "backend"].map((name) => (
              <div key={name} className="flex-1 min-w-0 min-h-0">
                <TerminalPanel
                  name={name}
                  output={agentData[name]?.output || []}
                  status={agentData[name]?.status || agentInfo[name]?.status || "stopped"}
                  expanded={expandedAgent === name}
                  onToggleExpand={() => setExpandedAgent(expandedAgent === name ? null : name)}
                />
              </div>
            ))}
          </div>
          <div className="flex-1 flex gap-2 mt-2 min-h-0">
            {["qa", "devops"].map((name) => (
              <div key={name} className="flex-1 min-w-0 min-h-0">
                <TerminalPanel
                  name={name}
                  output={agentData[name]?.output || []}
                  status={agentData[name]?.status || agentInfo[name]?.status || "stopped"}
                  expanded={expandedAgent === name}
                  onToggleExpand={() => setExpandedAgent(expandedAgent === name ? null : name)}
                />
              </div>
            ))}
          </div>
        </div>

        {/* Chat Feed */}
        <div className="flex-[1.2] min-w-[300px] max-w-[420px] border-l border-slate-800 flex flex-col min-h-0">
          <div className="px-3 py-2 border-b border-slate-800 shrink-0">
            <h2 className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
              Agent Comms <span className="text-slate-700">({messages.length})</span>
            </h2>
          </div>

          <div className="flex-1 overflow-y-auto p-2 space-y-1 min-h-0">
            {messages.length === 0 && <div className="text-slate-700 text-xs text-center mt-8">No messages yet</div>}
            {messages.map((msg) => {
              const colors = AGENT_COLORS[msg.from] || AGENT_COLORS.human;
              const badge = TYPE_BADGES[msg.type] || TYPE_BADGES.chat;
              return (
                <div key={msg.id} className={`${colors.bg} border ${colors.border} rounded px-2 py-1.5`}>
                  <div className="flex items-center gap-1.5 mb-0.5">
                    <span className={`w-1.5 h-1.5 rounded-full ${colors.dot}`} />
                    <span className={`font-bold ${colors.text} uppercase text-[10px]`}>{msg.from}</span>
                    <span className="text-slate-600 text-[10px]">→ {msg.to}</span>
                    <span className={`${badge} text-[10px] px-1 py-0 rounded`}>{msg.type}</span>
                    <span className="text-slate-700 text-[10px] ml-auto">{formatTime(msg.timestamp)}</span>
                  </div>
                  <div className="text-slate-300 text-xs whitespace-pre-wrap break-words pl-3">{msg.content}</div>
                </div>
              );
            })}
            <div ref={chatEndRef} />
          </div>

          {/* Chat Input */}
          <div className="border-t border-slate-800 p-2 shrink-0">
            <div className="flex gap-1 mb-1.5 flex-wrap">
              {["all", ...AGENT_NAMES].map((r) => (
                <button
                  key={r}
                  onClick={() => setChatTo(r)}
                  className={`px-2 py-0.5 rounded text-[10px] ${
                    chatTo === r
                      ? "bg-red-500/30 border border-red-500/50 text-red-400"
                      : "bg-slate-800 border border-slate-700/50 text-slate-500 hover:text-slate-400"
                  }`}
                >
                  {r}
                </button>
              ))}
            </div>
            <div className="flex gap-1.5">
              <input
                value={chatMsg}
                onChange={(e) => setChatMsg(e.target.value)}
                placeholder={`Message ${chatTo}...`}
                className="flex-1 bg-slate-900 border border-slate-700 rounded px-2 py-1.5 text-xs text-slate-200 placeholder-slate-600 focus:outline-none focus:border-red-500/50"
                onKeyDown={(e) => { if (e.key === "Enter") sendChat(); }}
              />
              <button
                onClick={sendChat}
                disabled={!chatMsg.trim()}
                className="bg-red-500 hover:bg-red-600 disabled:bg-slate-700 disabled:text-slate-500 text-white px-3 py-1.5 rounded text-xs font-bold transition-colors shrink-0"
              >
                Send
              </button>
            </div>
          </div>
        </div>
      </div>

      {expandedAgent && (
        <div className="fixed inset-0 bg-black/60 z-40" onClick={() => setExpandedAgent(null)} />
      )}
    </div>
  );
}

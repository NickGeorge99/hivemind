const express = require("express");
const cors = require("cors");
const fs = require("fs");
const path = require("path");
const { spawn } = require("child_process");

const app = express();
app.use(cors());
app.use(express.json({ limit: "50mb" }));

// --- Configuration ---
const WORKSPACE_DIR = process.env.WORKSPACE_DIR || path.join(__dirname, "..", "workspace");
const AGENTS_DIR = process.env.AGENTS_DIR || path.join(__dirname, "..", "agents");
const STATE_FILE = path.join(__dirname, "..", "state.json");

// Ensure workspace exists
if (!fs.existsSync(WORKSPACE_DIR)) fs.mkdirSync(WORKSPACE_DIR, { recursive: true });

// --- In-memory state ---
let messages = [];
let messageIdCounter = 0;
let agentStatuses = {};
let screenshots = [];
let controlState = { state: "running", payload: "", complete: false };
let milestones = [];

// --- State Persistence ---
function saveState() {
  const state = {
    messages,
    messageIdCounter,
    agentStatuses,
    screenshots,
    controlState,
    milestones,
    workspace: WORKSPACE_DIR,
    savedAt: new Date().toISOString(),
  };
  try {
    fs.writeFileSync(STATE_FILE, JSON.stringify(state, null, 2));
  } catch (err) {
    console.error("[PERSIST] Failed to save state:", err.message);
  }
}

function loadState() {
  if (!fs.existsSync(STATE_FILE)) return false;
  try {
    const raw = fs.readFileSync(STATE_FILE, "utf-8");
    const state = JSON.parse(raw);
    messages = state.messages || [];
    messageIdCounter = state.messageIdCounter || 0;
    agentStatuses = state.agentStatuses || {};
    screenshots = state.screenshots || [];
    controlState = state.controlState || { state: "running", payload: "", complete: false };
    milestones = state.milestones || [];
    // Reset control state for fresh session — keep milestones/messages
    controlState.state = "running";
    controlState.complete = milestones.length > 0 && milestones.every((m) => m.status === "complete");
    console.log(`[PERSIST] Restored state: ${messages.length} messages, ${milestones.length} milestones`);
    return true;
  } catch (err) {
    console.error("[PERSIST] Failed to load state:", err.message);
    return false;
  }
}

function clearState() {
  messages = [];
  messageIdCounter = 0;
  agentStatuses = {};
  screenshots = [];
  controlState = { state: "running", payload: "", complete: false };
  milestones = [];
  for (const name of AGENT_NAMES) {
    agentProcesses[name].output = [];
    agentProcesses[name].status = "stopped";
  }
  try { fs.unlinkSync(STATE_FILE); } catch {}
}

// Auto-save every 5 seconds
let saveDirty = false;
function markDirty() { saveDirty = true; }
setInterval(() => {
  if (saveDirty) {
    saveState();
    saveDirty = false;
  }
}, 5000);

// Load existing state on startup
const hasExistingState = loadState();

// --- Agent Process Management ---
const AGENT_NAMES = ["architect", "frontend", "backend", "qa", "devops"];

const agentProcesses = {};
for (const name of AGENT_NAMES) {
  agentProcesses[name] = {
    process: null,
    output: [],
    status: "stopped",
    pid: null,
  };
}

function addOutput(name, type, content) {
  if (!content) return;
  const entry = {
    id: agentProcesses[name].output.length,
    type,
    content,
    timestamp: new Date().toISOString(),
  };
  agentProcesses[name].output.push(entry);
  if (agentProcesses[name].output.length > 10000) {
    agentProcesses[name].output = agentProcesses[name].output.slice(-8000);
  }
}

// Strip ANSI escape codes but keep the text
function stripAnsi(str) {
  return str
    .replace(/\x1B\[[0-9;]*[a-zA-Z]/g, "")
    .replace(/\x1B\][^\x07]*\x07/g, "")
    .replace(/\x1B\[[\?]?[0-9;]*[a-zA-Z]/g, "")
    .replace(/\r/g, "");
}

function buildResumeContext(name) {
  // Build a summary of what happened before for resumed sessions
  const completedMilestones = milestones.filter((m) => m.status === "complete").map((m) => m.name);
  const pendingMilestones = milestones.filter((m) => m.status !== "complete").map((m) => m.name);
  const recentMessages = messages.slice(-30).map((m) => `[${m.from} → ${m.to}] (${m.type}): ${m.content}`).join("\n");

  let context = `\n\n--- RESUME CONTEXT ---\nThis is a RESUMED session. The agents were previously working on this project and were stopped. Pick up where things left off.\n`;

  if (milestones.length > 0) {
    context += `\nMilestones defined: ${milestones.map((m) => `${m.name} (${m.status})`).join(", ")}`;
    if (completedMilestones.length > 0) context += `\nAlready completed: ${completedMilestones.join(", ")}`;
    if (pendingMilestones.length > 0) context += `\nStill pending: ${pendingMilestones.join(", ")}`;
  }

  if (recentMessages) {
    context += `\n\nRecent messages from previous session:\n${recentMessages}`;
  }

  context += `\n\nIMPORTANT: Check what files already exist in the workspace before creating new ones. Review the current state of the codebase. Do NOT redo work that's already done. Continue from where things left off.\n--- END RESUME CONTEXT ---`;

  return context;
}

function getAgentPrompt(name, isResume) {
  const basePrompts = {
    architect: "You are now active as the Architect agent. Read PROJECT.md in the current directory and begin planning the project. Start your agent communication loop immediately.",
    frontend: "You are now active as the Frontend agent. Introduce yourself to the team via the message broker and wait for task assignments from the Architect. Start your agent communication loop immediately.",
    backend: "You are now active as the Backend agent. Introduce yourself to the team via the message broker and wait for task assignments from the Architect. Start your agent communication loop immediately.",
    qa: "You are now active as the QA agent. Introduce yourself to the team via the message broker and wait for features to test. Start your agent communication loop immediately.",
    devops: "You are now active as the DevOps agent. Introduce yourself to the team via the message broker and wait for the Architect's stack decision to begin scaffolding. Start your agent communication loop immediately.",
  };

  let prompt = basePrompts[name];
  if (isResume) {
    prompt += buildResumeContext(name);
  }
  return prompt;
}

// Process stream-json events from Claude CLI
function processStreamEvent(name, evt) {
  switch (evt.type) {
    case "assistant":
      // Assistant turn — contains message blocks
      if (evt.message && evt.message.content) {
        for (const block of evt.message.content) {
          if (block.type === "text" && block.text) {
            addOutput(name, "assistant", block.text);
          } else if (block.type === "tool_use") {
            const inputStr = typeof block.input === "string"
              ? block.input
              : JSON.stringify(block.input, null, 2);
            addOutput(name, "tool_use", `${block.name}: ${inputStr.substring(0, 500)}`);
          }
        }
      }
      break;

    case "content_block_start":
      if (evt.content_block?.type === "tool_use") {
        addOutput(name, "tool_use", `▶ ${evt.content_block.name}`);
      }
      break;

    case "content_block_delta":
      // Streaming text delta
      if (evt.delta?.type === "text_delta" && evt.delta.text) {
        addOutput(name, "text", evt.delta.text);
      }
      break;

    case "result":
      // Final result
      if (evt.result) {
        const text = typeof evt.result === "string" ? evt.result : JSON.stringify(evt.result);
        addOutput(name, "result", text.substring(0, 2000));
      }
      break;

    case "system":
      // System messages (session info, etc.)
      if (evt.message) {
        addOutput(name, "system", evt.message);
      } else if (evt.subtype === "init" && evt.session_id) {
        addOutput(name, "system", `Session started: ${evt.session_id}`);
      }
      break;

    default:
      // Log any other event types we're not explicitly handling
      if (evt.type) {
        const summary = JSON.stringify(evt).substring(0, 200);
        addOutput(name, "event", `[${evt.type}] ${summary}`);
      }
      break;
  }
}

function launchAgent(name, isResume = false) {
  if (agentProcesses[name].process) return;

  const promptFile = path.join(AGENTS_DIR, `${name}.md`);
  if (!fs.existsSync(promptFile)) {
    addOutput(name, "error", `System prompt not found: ${promptFile}`);
    return;
  }

  const systemPrompt = fs.readFileSync(promptFile, "utf-8");
  const userPrompt = getAgentPrompt(name, isResume);

  addOutput(name, "status", `Launching ${name} agent${isResume ? " (resuming)" : ""}...`);

  const claudePath = process.env.CLAUDE_PATH || "/Users/nickgeorgalos/.local/bin/claude";
  const proc = spawn(claudePath, [
    "-p", userPrompt,
    "--system-prompt", systemPrompt,
    "--verbose",
    "--output-format", "stream-json",
    "--dangerously-skip-permissions",
  ], {
    cwd: WORKSPACE_DIR,
    env: { ...process.env },
    stdio: ["ignore", "pipe", "pipe"],
  });

  agentProcesses[name].process = proc;
  agentProcesses[name].status = "running";
  agentProcesses[name].pid = proc.pid;

  console.log(`[AGENT] ${name} launched (PID ${proc.pid})${isResume ? " [RESUME]" : ""}`);

  // Parse stream-json events from stdout
  let stdoutBuf = "";
  let currentAssistantText = "";
  proc.stdout.on("data", (chunk) => {
    stdoutBuf += chunk.toString();
    const lines = stdoutBuf.split("\n");
    stdoutBuf = lines.pop(); // keep incomplete line

    for (const line of lines) {
      const trimmed = line.trim();
      if (!trimmed) continue;

      try {
        const evt = JSON.parse(trimmed);
        processStreamEvent(name, evt);
      } catch {
        // Non-JSON output — display as raw text
        addOutput(name, "text", trimmed);
      }
    }
  });

  // Capture stderr for errors and verbose info
  let stderrBuf = "";
  proc.stderr.on("data", (chunk) => {
    stderrBuf += chunk.toString();
    const lines = stderrBuf.split("\n");
    stderrBuf = lines.pop();

    for (const line of lines) {
      const cleaned = stripAnsi(line).trim();
      if (!cleaned) continue;
      // Skip noisy verbose lines that aren't useful
      if (cleaned.startsWith("Resolved") || cleaned.startsWith("Session:")) continue;
      addOutput(name, "stderr", cleaned);
    }
  });

  proc.on("exit", (code, signal) => {
    // Flush buffers
    if (stdoutBuf.trim()) {
      try {
        processStreamEvent(name, JSON.parse(stdoutBuf.trim()));
      } catch {
        addOutput(name, "text", stdoutBuf.trim());
      }
    }
    if (stderrBuf.trim()) {
      const cleaned = stripAnsi(stderrBuf).trim();
      if (cleaned) addOutput(name, "stderr", cleaned);
    }
    addOutput(name, "status", `Process exited (code=${code}${signal ? `, signal=${signal}` : ""})`);
    agentProcesses[name].status = "exited";
    agentProcesses[name].process = null;
    agentProcesses[name].pid = null;
    console.log(`[AGENT] ${name} exited (code=${code})`);
  });

  proc.on("error", (err) => {
    addOutput(name, "error", `Failed to launch: ${err.message}`);
    agentProcesses[name].status = "error";
    agentProcesses[name].process = null;
    console.error(`[AGENT] ${name} error: ${err.message}`);
  });
}

function stopAgent(name) {
  const proc = agentProcesses[name].process;
  if (!proc) return;
  addOutput(name, "status", "Stopping agent...");
  try {
    proc.kill("SIGTERM");
  } catch {}
  setTimeout(() => {
    if (agentProcesses[name].process) {
      try { proc.kill("SIGKILL"); } catch {}
    }
  }, 5000);
}

// --- Agent API Routes ---

app.get("/agents", (req, res) => {
  const result = {};
  for (const name of AGENT_NAMES) {
    result[name] = {
      status: agentProcesses[name].status,
      pid: agentProcesses[name].pid,
      outputCount: agentProcesses[name].output.length,
    };
  }
  res.json({ agents: result, workspace: WORKSPACE_DIR, hasState: hasExistingState });
});

app.post("/agents/launch", (req, res) => {
  const isResume = req.body.resume === true;

  // Ensure workspace exists
  if (!fs.existsSync(WORKSPACE_DIR)) {
    fs.mkdirSync(WORKSPACE_DIR, { recursive: true });
  }

  const launchOrder = ["architect", "devops", "frontend", "backend", "qa"];
  let delay = 0;
  for (const name of launchOrder) {
    if (!agentProcesses[name].process) {
      setTimeout(() => launchAgent(name, isResume), delay);
      delay += 3000;
    }
  }

  res.json({ launched: true, workspace: WORKSPACE_DIR, resume: isResume });
});

app.post("/agents/launch/:name", (req, res) => {
  const { name } = req.params;
  if (!AGENT_NAMES.includes(name)) {
    return res.status(400).json({ error: `Unknown agent: ${name}` });
  }
  const isResume = req.body.resume === true;
  launchAgent(name, isResume);
  res.json({ launched: name });
});

app.post("/agents/stop", (req, res) => {
  for (const name of AGENT_NAMES) stopAgent(name);
  saveState(); // Save state when stopping so we can resume
  res.json({ stopped: true });
});

app.post("/agents/stop/:name", (req, res) => {
  const { name } = req.params;
  if (!AGENT_NAMES.includes(name)) {
    return res.status(400).json({ error: `Unknown agent: ${name}` });
  }
  stopAgent(name);
  res.json({ stopped: name });
});

app.get("/agents/output", (req, res) => {
  const { name, since } = req.query;
  const sinceId = parseInt(since) || 0;

  if (name) {
    if (!agentProcesses[name]) {
      return res.status(400).json({ error: `Unknown agent: ${name}` });
    }
    return res.json({
      output: agentProcesses[name].output.filter((e) => e.id >= sinceId),
      status: agentProcesses[name].status,
    });
  }

  const result = {};
  for (const n of AGENT_NAMES) {
    result[n] = {
      output: agentProcesses[n].output.filter((e) => e.id >= sinceId),
      status: agentProcesses[n].status,
    };
  }
  res.json(result);
});

// --- Project Setup ---
app.post("/project", (req, res) => {
  const { content } = req.body;
  if (!content) {
    return res.status(400).json({ error: "Missing project content" });
  }

  if (!fs.existsSync(WORKSPACE_DIR)) {
    fs.mkdirSync(WORKSPACE_DIR, { recursive: true });
  }

  fs.writeFileSync(path.join(WORKSPACE_DIR, "PROJECT.md"), content);
  console.log("[PROJECT] PROJECT.md written to workspace");
  res.json({ saved: true, path: path.join(WORKSPACE_DIR, "PROJECT.md") });
});

app.get("/project", (req, res) => {
  const projectPath = path.join(WORKSPACE_DIR, "PROJECT.md");
  if (fs.existsSync(projectPath)) {
    res.json({ exists: true, content: fs.readFileSync(projectPath, "utf-8") });
  } else {
    res.json({ exists: false, content: null });
  }
});

// --- State Management ---
app.post("/state/clear", (req, res) => {
  clearState();
  console.log("[STATE] Cleared all state");
  res.json({ cleared: true });
});

app.get("/state", (req, res) => {
  res.json({
    hasState: messages.length > 0 || milestones.length > 0,
    messageCount: messages.length,
    milestoneCount: milestones.length,
    completedMilestones: milestones.filter((m) => m.status === "complete").length,
  });
});

// --- Messages ---
app.post("/messages", (req, res) => {
  const { from, to, content, type } = req.body;
  if (!from || !to || !content || !type) {
    return res.status(400).json({ error: "Missing required fields: from, to, content, type" });
  }
  const msg = {
    id: ++messageIdCounter,
    from,
    to,
    content,
    type,
    timestamp: new Date().toISOString(),
  };
  messages.push(msg);
  markDirty();
  console.log(`[MSG #${msg.id}] ${msg.from} → ${msg.to} (${msg.type}): ${msg.content.substring(0, 120)}`);
  res.json(msg);
});

app.get("/messages", (req, res) => {
  const { for: forAgent, since } = req.query;
  const sinceId = parseInt(since) || 0;

  let filtered = messages.filter((m) => m.id > sinceId);

  if (forAgent) {
    filtered = filtered.filter(
      (m) => m.to === "all" || m.to === forAgent || m.from === forAgent
    );
  }

  res.json({
    messages: filtered,
    paused: controlState.state === "paused",
    stopped: controlState.state === "stopped",
    complete: controlState.complete,
  });
});

// --- Status ---
app.post("/status", (req, res) => {
  const { agent, status, currentTask } = req.body;
  if (!agent || !status) {
    return res.status(400).json({ error: "Missing required fields: agent, status" });
  }
  agentStatuses[agent] = {
    agent,
    status,
    currentTask: currentTask || "",
    lastActive: new Date().toISOString(),
  };
  markDirty();
  res.json(agentStatuses[agent]);
});

app.get("/status", (req, res) => {
  res.json(agentStatuses);
});

// --- Screenshots ---
app.post("/screenshots", (req, res) => {
  const { name, data, notes } = req.body;
  if (!name || !data) {
    return res.status(400).json({ error: "Missing required fields: name, data" });
  }

  const screenshotDir = path.join(__dirname, "..", "screenshots");
  if (!fs.existsSync(screenshotDir)) fs.mkdirSync(screenshotDir, { recursive: true });

  const filename = `${Date.now()}-${name.replace(/[^a-zA-Z0-9-_]/g, "_")}.png`;
  const filepath = path.join(screenshotDir, filename);

  try {
    fs.writeFileSync(filepath, Buffer.from(data, "base64"));
  } catch (err) {
    console.error("Failed to save screenshot:", err.message);
  }

  const entry = {
    id: screenshots.length + 1,
    name,
    filename,
    notes: notes || "",
    timestamp: new Date().toISOString(),
  };
  screenshots.push(entry);
  markDirty();
  console.log(`[SCREENSHOT] ${name} saved as ${filename}`);
  res.json(entry);
});

app.get("/screenshots", (req, res) => {
  res.json(screenshots);
});

app.get("/screenshots/:filename", (req, res) => {
  const filepath = path.join(__dirname, "..", "screenshots", req.params.filename);
  if (fs.existsSync(filepath)) {
    res.sendFile(filepath);
  } else {
    res.status(404).json({ error: "Screenshot not found" });
  }
});

// --- Control ---
app.post("/control", (req, res) => {
  const { command, payload } = req.body;
  if (!command) {
    return res.status(400).json({ error: "Missing required field: command" });
  }

  switch (command) {
    case "pause":
      controlState.state = "paused";
      controlState.payload = payload || "";
      console.log("[CONTROL] System PAUSED");
      break;
    case "resume":
      controlState.state = "running";
      controlState.payload = payload || "";
      console.log("[CONTROL] System RESUMED");
      break;
    case "stop":
      controlState.state = "stopped";
      controlState.payload = payload || "";
      for (const name of AGENT_NAMES) stopAgent(name);
      saveState();
      console.log("[CONTROL] System STOPPED");
      break;
    case "redirect":
      controlState.payload = payload || "";
      const msg = {
        id: ++messageIdCounter,
        from: "human",
        to: "architect",
        content: `[REDIRECT] ${payload}`,
        type: "task",
        timestamp: new Date().toISOString(),
      };
      messages.push(msg);
      markDirty();
      console.log(`[CONTROL] REDIRECT: ${payload}`);
      break;
    default:
      return res.status(400).json({ error: `Unknown command: ${command}` });
  }

  markDirty();
  res.json(controlState);
});

app.get("/control", (req, res) => {
  res.json(controlState);
});

// --- Log ---
app.get("/log", (req, res) => {
  const transcript = messages
    .map((m) => `[${m.timestamp}] [#${m.id}] ${m.from} → ${m.to} (${m.type}): ${m.content}`)
    .join("\n");
  res.type("text/plain").send(transcript);
});

// --- Milestones ---
app.post("/milestones", (req, res) => {
  const { name, completedBy } = req.body;
  if (!name) {
    return res.status(400).json({ error: "Missing required field: name" });
  }

  const existing = milestones.find((m) => m.name === name);
  if (existing) {
    if (completedBy) {
      existing.status = "complete";
      existing.completedBy = completedBy;
      existing.completedAt = new Date().toISOString();
      console.log(`[MILESTONE] "${name}" marked COMPLETE by ${completedBy}`);

      const allComplete = milestones.every((m) => m.status === "complete");
      if (allComplete && milestones.length > 0) {
        controlState.complete = true;
        console.log("[MILESTONE] ALL MILESTONES COMPLETE — project is done!");
      }
    }
    markDirty();
    return res.json(existing);
  }

  const milestone = {
    id: milestones.length + 1,
    name,
    status: completedBy ? "complete" : "pending",
    completedBy: completedBy || null,
    completedAt: completedBy ? new Date().toISOString() : null,
    createdAt: new Date().toISOString(),
  };
  milestones.push(milestone);
  markDirty();
  console.log(`[MILESTONE] "${name}" registered`);
  res.json(milestone);
});

app.get("/milestones", (req, res) => {
  res.json({
    milestones,
    allComplete: milestones.length > 0 && milestones.every((m) => m.status === "complete"),
  });
});

// --- Health ---
app.get("/health", (req, res) => {
  res.json({ status: "ok", uptime: process.uptime(), workspace: WORKSPACE_DIR });
});

// Save on exit
process.on("SIGINT", () => { saveState(); process.exit(0); });
process.on("SIGTERM", () => { saveState(); process.exit(0); });

// --- Start ---
const PORT = 3100;
app.listen(PORT, () => {
  console.log(`\n🐝 Hivemind Broker running on http://localhost:${PORT}`);
  console.log(`   Workspace: ${WORKSPACE_DIR}`);
  console.log(`   Agents:    ${AGENTS_DIR}`);
  if (hasExistingState) {
    console.log(`   State:     RESTORED (${messages.length} messages, ${milestones.length} milestones)`);
  }
  console.log("");
});

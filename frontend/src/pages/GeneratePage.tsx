import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { api } from "../services/api";
import { useStore } from "../store/useStore";

type InputMode = "raw" | "jira" | "manual";
type Provider = "groq" | "ollama" | "huggingface" | "demo";

const DEMO_STORY = `As a registered user, I want to log in with my email and password so that I can securely access my personal dashboard.

Acceptance Criteria:
- Valid credentials redirect the user to the dashboard
- Invalid credentials display an inline error message
- Empty fields trigger client-side validation errors
- Account is locked after 5 consecutive failed attempts
- Password field is always masked; a show/hide toggle is available`;

const DEMO_JIRA_KEY = "AUTH-101";

export function GeneratePage() {
  const navigate = useNavigate();
  const { addSession, addAgentSession, setGenerating, isGenerating, setError, error, clearAll } = useStore();

  const [mode, setMode] = useState<InputMode>("raw");
  const [provider, setProvider] = useState<Provider>("groq");
  const [rawText, setRawText] = useState("");
  const [jiraKey, setJiraKey] = useState("");
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [ac, setAc] = useState("");
  const [fetchingJira, setFetchingJira] = useState(false);
  const [agenticMode, setAgenticMode] = useState(false);

  const loadDemo = () => {
    clearAll();
    setMode("raw");
    setProvider("demo");
    setRawText(DEMO_STORY);
    setJiraKey(DEMO_JIRA_KEY);
    setError(null);
    setAgenticMode(false);
  };

  const handleFetchJira = async () => {
    if (!jiraKey.trim()) return;
    setFetchingJira(true);
    setError(null);
    try {
      const res = await api.getJiraIssue(jiraKey.trim());
      setTitle(res.parsed.title || "");
      setDescription(res.parsed.description || "");
      setAc(res.parsed.acceptanceCriteria || "");
      setMode("manual");
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : "Failed to fetch Jira issue");
    } finally {
      setFetchingJira(false);
    }
  };

  const buildRequest = () => {
    if (mode === "raw")
      return { rawText: rawText.trim(), jiraIssueKey: jiraKey.trim() || undefined, provider };
    if (mode === "jira")
      return { jiraIssueKey: jiraKey.trim(), provider };
    return {
      title: title.trim(),
      description: description.trim(),
      acceptanceCriteria: ac.trim(),
      jiraIssueKey: jiraKey.trim() || undefined,
      provider,
    };
  };

  const handleGenerate = async () => {
    setError(null);
    setGenerating(true);
    try {
      const req = buildRequest();
      if (agenticMode && provider !== "demo") {
        const res = await api.runAgent(req);
        addAgentSession(res);
      } else {
        const res = await api.generateTestCases(req);
        addSession(res);
      }
      navigate("/viewer");
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : "Generation failed");
    } finally {
      setGenerating(false);
    }
  };

  const canGenerate =
    (mode === "raw" && rawText.trim().length > 10) ||
    (mode === "jira" && jiraKey.trim().length > 2) ||
    (mode === "manual" && title.trim().length > 2);

  return (
    <div className="max-w-3xl mx-auto py-10 px-4">
      {/* Header */}
      <div className="flex items-start justify-between mb-8">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Generate Test Cases</h1>
          <p className="mt-1 text-sm text-gray-500">
            Paste a user story, enter a Jira key, or fill in the fields manually.
          </p>
        </div>
        <button
          onClick={loadDemo}
          className="flex items-center gap-2 px-4 py-2 rounded-lg border-2 border-dashed border-indigo-300 bg-indigo-50 text-indigo-700 text-sm font-semibold hover:bg-indigo-100 transition-all"
        >
          ▶ Try Demo
        </button>
      </div>

      {/* Demo banner */}
      {provider === "demo" && (
        <div className="mb-5 flex items-center gap-3 bg-amber-50 border border-amber-200 rounded-lg px-4 py-3 text-sm text-amber-800">
          <span className="text-lg">🎬</span>
          <span>
            <strong>Demo mode</strong> — instant pre-built test cases, no API call.
            Switch provider to Groq/Ollama for live generation.
          </span>
        </div>
      )}

      {/* Mode tabs */}
      <div className="flex gap-1 p-1 bg-gray-100 rounded-lg mb-6 w-fit">
        {(["raw", "jira", "manual"] as InputMode[]).map((m) => (
          <button
            key={m}
            onClick={() => setMode(m)}
            className={`px-4 py-1.5 rounded-md text-sm font-medium transition-all ${
              mode === m ? "bg-white shadow text-indigo-700" : "text-gray-600 hover:text-gray-900"
            }`}
          >
            {m === "raw" ? "Paste Story" : m === "jira" ? "Jira Key" : "Manual"}
          </button>
        ))}
      </div>

      <div className="space-y-5">
        {mode === "raw" && (
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              User Story + Acceptance Criteria
            </label>
            <textarea
              className="w-full border border-gray-300 rounded-lg p-3 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-400 min-h-[220px] font-mono"
              placeholder={`As a user, I want to log in...\n\nAcceptance Criteria:\n- Valid credentials redirect to dashboard`}
              value={rawText}
              onChange={(e) => setRawText(e.target.value)}
            />
          </div>
        )}

        {mode === "jira" && (
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Jira Issue Key</label>
            <div className="flex gap-2">
              <input
                className="flex-1 border border-gray-300 rounded-lg p-3 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-400 font-mono"
                placeholder="e.g. PROJ-123"
                value={jiraKey}
                onChange={(e) => setJiraKey(e.target.value.toUpperCase())}
                onKeyDown={(e) => e.key === "Enter" && handleFetchJira()}
              />
              <button
                onClick={handleFetchJira}
                disabled={fetchingJira || !jiraKey.trim()}
                className="px-4 py-2 bg-gray-800 text-white text-sm rounded-lg hover:bg-gray-700 disabled:opacity-50"
              >
                {fetchingJira ? "Fetching..." : "Fetch"}
              </button>
            </div>
          </div>
        )}

        {mode === "manual" && (
          <>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Jira Key (optional)</label>
                <input
                  className="w-full border border-gray-300 rounded-lg p-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-400 font-mono"
                  placeholder="PROJ-123"
                  value={jiraKey}
                  onChange={(e) => setJiraKey(e.target.value.toUpperCase())}
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Title *</label>
                <input
                  className="w-full border border-gray-300 rounded-lg p-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-400"
                  placeholder="As a user, I want to..."
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                />
              </div>
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Description</label>
              <textarea
                className="w-full border border-gray-300 rounded-lg p-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-400 min-h-[90px]"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Acceptance Criteria</label>
              <textarea
                className="w-full border border-gray-300 rounded-lg p-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-400 min-h-[110px]"
                placeholder="- Given... When... Then..."
                value={ac}
                onChange={(e) => setAc(e.target.value)}
              />
            </div>
          </>
        )}

        {/* Provider + Agentic mode row */}
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">LLM Provider</label>
            <div className="flex gap-4 flex-wrap">
              {([
                { id: "groq", label: "Groq (cloud)" },
                { id: "ollama", label: "Ollama (local)" },
                { id: "huggingface", label: "HuggingFace" },
                { id: "demo", label: "Demo (instant)" },
              ] as { id: Provider; label: string }[]).map((p) => (
                <label key={p.id} className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="radio"
                    name="provider"
                    value={p.id}
                    checked={provider === p.id}
                    onChange={() => {
                      setProvider(p.id);
                      if (p.id === "demo") setAgenticMode(false);
                    }}
                    className="text-indigo-600"
                  />
                  <span className={`text-sm ${p.id === "demo" ? "text-amber-700 font-medium" : "text-gray-700"}`}>
                    {p.label}
                  </span>
                </label>
              ))}
            </div>
          </div>

          {/* Agentic toggle */}
          <div className={`flex items-center gap-3 px-4 py-3 rounded-xl border-2 transition-all ${
            agenticMode
              ? "border-violet-400 bg-violet-50"
              : "border-gray-200 bg-gray-50"
          } ${provider === "demo" ? "opacity-40 pointer-events-none" : ""}`}>
            <div>
              <p className={`text-sm font-semibold ${agenticMode ? "text-violet-800" : "text-gray-700"}`}>
                🤖 Agentic Mode
              </p>
              <p className="text-xs text-gray-500 mt-0.5">
                Fetch → Check coverage → Generate → Critique → Refine
              </p>
            </div>
            <button
              role="switch"
              aria-checked={agenticMode}
              onClick={() => setAgenticMode(!agenticMode)}
              disabled={provider === "demo"}
              className={`relative w-11 h-6 rounded-full transition-colors focus:outline-none ${
                agenticMode ? "bg-violet-600" : "bg-gray-300"
              }`}
            >
              <span className={`absolute top-0.5 left-0.5 w-5 h-5 bg-white rounded-full shadow transition-transform ${
                agenticMode ? "translate-x-5" : "translate-x-0"
              }`} />
            </button>
          </div>
        </div>

        {/* Agentic mode info */}
        {agenticMode && (
          <div className="bg-violet-50 border border-violet-200 rounded-lg px-4 py-3 text-xs text-violet-800 space-y-1">
            <p className="font-semibold text-sm">What the agent will do:</p>
            <ol className="list-decimal list-inside space-y-0.5 text-violet-700">
              <li>Fetch story from Jira (if key provided)</li>
              <li>Check Zephyr for existing test cases to avoid duplicates</li>
              <li>Generate test cases with the LLM</li>
              <li>Self-critique: score coverage 1–10, identify gaps</li>
              <li>Refine by filling gaps (up to 2 iterations)</li>
            </ol>
            <p className="text-violet-500 mt-1">Takes ~20–40 s — uses 2–3 LLM calls.</p>
          </div>
        )}

        {error && (
          <div className="bg-red-50 border border-red-200 rounded-lg p-3 text-sm text-red-700">
            {error}
          </div>
        )}

        <button
          onClick={handleGenerate}
          disabled={isGenerating || !canGenerate}
          className={`w-full py-3 px-4 text-white font-semibold rounded-lg disabled:opacity-50 transition-colors flex items-center justify-center gap-2 text-sm ${
            agenticMode
              ? "bg-violet-600 hover:bg-violet-700"
              : "bg-indigo-600 hover:bg-indigo-700"
          }`}
        >
          {isGenerating ? (
            <>
              <span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
              {agenticMode ? "Agent running…" : provider === "demo" ? "Loading demo…" : "Generating…"}
            </>
          ) : agenticMode ? "Run Agent" : "Generate Test Cases"}
        </button>
      </div>
    </div>
  );
}

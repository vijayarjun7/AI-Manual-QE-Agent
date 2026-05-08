import { useState } from "react";
import { useStore } from "../store/useStore";
import { TestCaseCard } from "../components/TestCaseCard";
import { AgentLogPanel } from "../components/AgentLogPanel";
import { PostToJiraButton } from "../components/PostToJiraButton";
import type { Priority, StorySession } from "../types";

const PRIORITY_ORDER: Priority[] = ["High", "Medium", "Low"];

function fmt(iso: string) {
  return new Date(iso).toLocaleString(undefined, {
    month: "short", day: "numeric",
    hour: "2-digit", minute: "2-digit",
  });
}

function SessionBadge({ session, active, onClick }: {
  session: StorySession;
  active: boolean;
  onClick: () => void;
}) {
  return (
    <button
      onClick={onClick}
      className={`text-left w-full px-3 py-2.5 rounded-lg border text-xs transition-all ${
        active
          ? "border-indigo-400 bg-indigo-50 text-indigo-800"
          : "border-gray-200 bg-white text-gray-600 hover:border-gray-300 hover:bg-gray-50"
      }`}
    >
      <div className="flex items-center justify-between gap-2">
        <span className="font-semibold truncate">{session.jiraStoryKey}</span>
        <span className={`shrink-0 px-1.5 py-0.5 rounded text-xs font-mono ${
          active ? "bg-indigo-200 text-indigo-700" : "bg-gray-100 text-gray-500"
        }`}>
          {session.provider}
        </span>
      </div>
      <div className="mt-0.5 text-gray-400">{fmt(session.generatedAt)}</div>
      <div className="mt-0.5 font-medium">{session.testCases.length} test cases</div>
    </button>
  );
}

export function ViewerPage() {
  const {
    sessions, activeSession, activeTestCases, setActiveSession,
    selectedIds, selectAll, clearSelected, clearAll, deleteSession,
  } = useStore();

  const current = activeSession();
  const testCases = activeTestCases();
  const [filterPriority, setFilterPriority] = useState<Priority | "All">("All");
  const [filterLabel, setFilterLabel] = useState("All");
  const [search, setSearch] = useState("");
  const [showHistory, setShowHistory] = useState(true);

  if (sessions.length === 0) {
    return (
      <div className="max-w-3xl mx-auto py-20 px-4 text-center">
        <div className="w-16 h-16 bg-gray-100 rounded-full flex items-center justify-center mx-auto mb-4">
          <span className="text-2xl">📋</span>
        </div>
        <h2 className="text-lg font-semibold text-gray-900">No test cases yet</h2>
        <p className="text-sm text-gray-500 mt-1">Go to Generate to create your first session.</p>
      </div>
    );
  }

  const allLabels = Array.from(new Set(testCases.flatMap((tc) => tc.labels)));

  const filtered = testCases.filter((tc) => {
    const matchPriority = filterPriority === "All" || tc.priority === filterPriority;
    const matchLabel = filterLabel === "All" || tc.labels.includes(filterLabel);
    const matchSearch =
      !search.trim() ||
      tc.testCaseName.toLowerCase().includes(search.toLowerCase()) ||
      tc.jiraStoryKey.toLowerCase().includes(search.toLowerCase());
    return matchPriority && matchLabel && matchSearch;
  });

  const stats = {
    high: testCases.filter((tc) => tc.priority === "High").length,
    medium: testCases.filter((tc) => tc.priority === "Medium").length,
    low: testCases.filter((tc) => tc.priority === "Low").length,
  };

  // Group sessions by story key for sidebar
  const allKeys = Array.from(new Set(sessions.map((s) => s.jiraStoryKey)));

  return (
    <div className="flex h-[calc(100vh-53px)]">
      {/* Sidebar — session history */}
      <aside className={`shrink-0 border-r border-gray-200 bg-gray-50 flex flex-col transition-all ${showHistory ? "w-56" : "w-10"}`}>
        <button
          onClick={() => setShowHistory(!showHistory)}
          className="flex items-center gap-2 px-3 py-3 text-xs font-semibold text-gray-500 hover:text-gray-800 border-b border-gray-200"
        >
          <span>{showHistory ? "◀" : "▶"}</span>
          {showHistory && <span>Session History</span>}
        </button>

        {showHistory && (
          <div className="flex-1 overflow-y-auto p-2 space-y-4">
            {allKeys.map((key) => {
              const keySessions = sessions.filter((s) => s.jiraStoryKey === key);
              return (
                <div key={key}>
                  <p className="text-xs font-bold text-gray-400 uppercase tracking-wider px-1 mb-1.5">
                    {key}
                  </p>
                  <div className="space-y-1.5">
                    {keySessions.map((sess, idx) => (
                      <div key={sess.sessionId} className="relative">
                        {idx === 0 && (
                          <span className="absolute -top-0.5 -right-0.5 text-[9px] bg-indigo-500 text-white px-1 rounded-bl rounded-tr font-bold z-10">
                            LATEST
                          </span>
                        )}
                        <SessionBadge
                          session={sess}
                          active={current?.sessionId === sess.sessionId}
                          onClick={() => setActiveSession(sess.sessionId)}
                        />
                      </div>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {showHistory && sessions.length > 0 && (
          <div className="p-2 border-t border-gray-200">
            <button
              onClick={clearAll}
              className="w-full text-xs px-2 py-1.5 text-red-500 hover:bg-red-50 rounded border border-red-200"
            >
              Clear all sessions
            </button>
          </div>
        )}
      </aside>

      {/* Main content */}
      <main className="flex-1 overflow-y-auto">
        <div className="max-w-4xl mx-auto py-6 px-5">
          {/* Session header */}
          {current && (
            <div className="flex items-center justify-between mb-5">
              <div>
                <div className="flex items-center gap-2">
                  <h2 className="text-lg font-bold text-gray-900">{current.jiraStoryKey}</h2>
                  <span className="text-xs bg-indigo-100 text-indigo-700 px-2 py-0.5 rounded font-medium">
                    {current.provider}
                  </span>
                  {sessions.filter((s) => s.jiraStoryKey === current.jiraStoryKey)[0]?.sessionId === current.sessionId && (
                    <span className="text-xs bg-green-100 text-green-700 px-2 py-0.5 rounded font-medium">
                      Latest
                    </span>
                  )}
                </div>
                <p className="text-xs text-gray-400 mt-0.5">
                  Generated {fmt(current.generatedAt)} · {testCases.length} test cases
                </p>
              </div>
              <div className="flex items-center gap-2">
                <PostToJiraButton session={current} />
                <button
                  onClick={() => deleteSession(current.sessionId)}
                  className="text-xs px-3 py-1.5 text-red-500 border border-red-200 rounded-lg hover:bg-red-50"
                >
                  Delete session
                </button>
              </div>
            </div>
          )}

          {/* Agent log — only shown for agentic sessions */}
          {current && <AgentLogPanel session={current} />}

          {/* Stats */}
          <div className="grid grid-cols-3 gap-3 mb-5">
            {[
              { label: "High", value: stats.high, color: "bg-red-50 text-red-700" },
              { label: "Medium", value: stats.medium, color: "bg-yellow-50 text-yellow-700" },
              { label: "Low", value: stats.low, color: "bg-green-50 text-green-700" },
            ].map((s) => (
              <div key={s.label} className={`rounded-lg p-3 ${s.color}`}>
                <p className="text-xs font-medium uppercase tracking-wide opacity-70">{s.label}</p>
                <p className="text-2xl font-bold">{s.value}</p>
              </div>
            ))}
          </div>

          {/* Toolbar */}
          <div className="flex flex-wrap items-center gap-2 mb-4">
            <input
              type="text"
              placeholder="Search..."
              className="border border-gray-300 rounded-lg px-3 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-400 w-44"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
            <select
              className="border border-gray-300 rounded-lg px-2 py-1.5 text-sm focus:outline-none"
              value={filterPriority}
              onChange={(e) => setFilterPriority(e.target.value as Priority | "All")}
            >
              <option value="All">All Priorities</option>
              {PRIORITY_ORDER.map((p) => <option key={p} value={p}>{p}</option>)}
            </select>
            <select
              className="border border-gray-300 rounded-lg px-2 py-1.5 text-sm focus:outline-none"
              value={filterLabel}
              onChange={(e) => setFilterLabel(e.target.value)}
            >
              <option value="All">All Labels</option>
              {allLabels.map((l) => <option key={l} value={l}>{l}</option>)}
            </select>
            <div className="flex gap-1.5 ml-auto">
              <button onClick={selectAll} className="text-xs px-3 py-1.5 border border-gray-300 rounded-lg hover:bg-gray-50">
                Select All
              </button>
              <button onClick={clearSelected} className="text-xs px-3 py-1.5 border border-gray-300 rounded-lg hover:bg-gray-50">
                Clear
              </button>
            </div>
          </div>

          {selectedIds.size > 0 && (
            <div className="mb-3 text-xs text-indigo-700 bg-indigo-50 border border-indigo-200 rounded px-3 py-2">
              {selectedIds.size} selected — go to Export & Sync
            </div>
          )}

          {/* Previous session notice */}
          {current && sessions.filter((s) => s.jiraStoryKey === current.jiraStoryKey)[0]?.sessionId !== current.sessionId && (
            <div className="mb-4 flex items-center gap-3 bg-amber-50 border border-amber-200 rounded-lg px-4 py-2.5 text-sm text-amber-800">
              <span>⚠️</span>
              <span>You're viewing a <strong>previous session</strong> for {current.jiraStoryKey}.{" "}
                <button
                  className="underline font-medium"
                  onClick={() => setActiveSession(sessions.filter((s) => s.jiraStoryKey === current.jiraStoryKey)[0].sessionId)}
                >
                  Switch to latest
                </button>
              </span>
            </div>
          )}

          {/* Test case list */}
          <div className="space-y-3">
            {filtered.length === 0 ? (
              <p className="text-sm text-gray-500 text-center py-8">No test cases match the filter.</p>
            ) : (
              filtered.map((tc) => (
                <TestCaseCard
                  key={tc.id}
                  testCase={tc}
                  sessionId={current!.sessionId}
                  isSelected={selectedIds.has(tc.id)}
                />
              ))
            )}
          </div>
        </div>
      </main>
    </div>
  );
}

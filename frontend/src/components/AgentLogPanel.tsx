import { useState } from "react";
import type { StorySession } from "../types";

export function AgentLogPanel({ session }: { session: StorySession }) {
  const [open, setOpen] = useState(true);

  if (!session.isAgentic || !session.agentLog?.length) return null;

  const score = session.critiqueScore ?? 0;
  const scoreColor =
    score >= 8 ? "text-green-600" : score >= 6 ? "text-yellow-600" : "text-red-500";

  return (
    <div className="mb-5 border border-violet-200 rounded-xl bg-violet-50 overflow-hidden">
      <button
        onClick={() => setOpen(!open)}
        className="w-full flex items-center justify-between px-4 py-3 text-sm font-semibold text-violet-800 hover:bg-violet-100 transition-colors"
      >
        <div className="flex items-center gap-2">
          <span>🤖</span>
          <span>Agent Execution Log</span>
          <span className="text-xs bg-violet-200 text-violet-700 px-2 py-0.5 rounded font-mono">
            {session.agentLog.length} steps
          </span>
          {session.iterations !== undefined && (
            <span className="text-xs bg-violet-200 text-violet-700 px-2 py-0.5 rounded">
              {session.iterations} refinement{session.iterations !== 1 ? "s" : ""}
            </span>
          )}
        </div>
        <div className="flex items-center gap-3">
          {score > 0 && (
            <span className={`text-sm font-bold ${scoreColor}`}>
              Quality {score}/10
            </span>
          )}
          <span className="text-violet-400">{open ? "▲" : "▼"}</span>
        </div>
      </button>

      {open && (
        <div className="px-4 pb-4">
          {/* Log steps */}
          <ol className="space-y-1.5 mb-3">
            {session.agentLog.map((entry, i) => (
              <li key={i} className="flex items-start gap-2.5 text-xs">
                <span className="shrink-0 w-5 h-5 rounded-full bg-violet-200 text-violet-700 flex items-center justify-center font-bold text-[10px]">
                  {i + 1}
                </span>
                <span className="text-violet-900 font-mono pt-0.5">{entry}</span>
              </li>
            ))}
          </ol>

          {/* Gaps */}
          {(session.critiqueGaps?.length ?? 0) > 0 && (
            <div className="mt-3 bg-white border border-violet-200 rounded-lg p-3">
              <p className="text-xs font-semibold text-violet-700 mb-1.5">
                Coverage gaps identified &amp; filled:
              </p>
              <ul className="space-y-1">
                {session.critiqueGaps!.map((gap, i) => (
                  <li key={i} className="text-xs text-gray-600 flex items-start gap-1.5">
                    <span className="text-violet-400 mt-0.5">✓</span>
                    {gap}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

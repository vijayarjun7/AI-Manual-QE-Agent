import { useState } from "react";
import type { TestCase } from "../types";
import { PriorityBadge } from "./PriorityBadge";
import { LabelBadge } from "./LabelBadge";
import { useStore } from "../store/useStore";

interface Props {
  testCase: TestCase;
  sessionId: string;
  isSelected: boolean;
}

export function TestCaseCard({ testCase: tc, sessionId, isSelected }: Props) {
  const [expanded, setExpanded] = useState(false);
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState<TestCase>(tc);
  const { toggleSelected, updateTestCase, deleteTestCase } = useStore();

  const handleSave = () => {
    updateTestCase(sessionId, tc.id, draft);
    setEditing(false);
  };

  return (
    <div
      className={`border rounded-lg bg-white shadow-sm transition-all ${
        isSelected ? "border-indigo-500 ring-2 ring-indigo-200" : "border-gray-200"
      }`}
    >
      {/* Header */}
      <div className="flex items-start gap-3 p-4">
        <input
          type="checkbox"
          checked={isSelected}
          onChange={() => toggleSelected(tc.id)}
          className="mt-1 h-4 w-4 rounded border-gray-300 text-indigo-600 focus:ring-indigo-500"
        />
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="text-xs font-mono bg-gray-100 text-gray-600 px-2 py-0.5 rounded">
              {tc.jiraStoryKey}
            </span>
            <PriorityBadge priority={tc.priority} />
            {tc.labels.map((l) => <LabelBadge key={l} label={l} />)}
            {tc.component && (
              <span className="text-xs text-gray-500 bg-gray-50 border border-gray-200 px-2 py-0.5 rounded">
                {tc.component}
              </span>
            )}
          </div>
          {editing ? (
            <input
              className="mt-1 w-full text-sm font-semibold text-gray-900 border-b border-indigo-300 focus:outline-none bg-transparent"
              value={draft.testCaseName}
              onChange={(e) => setDraft({ ...draft, testCaseName: e.target.value })}
            />
          ) : (
            <h3 className="mt-1 text-sm font-semibold text-gray-900 truncate">{tc.testCaseName}</h3>
          )}
          <p className="mt-0.5 text-xs text-gray-500 line-clamp-2">{tc.objective}</p>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          {editing ? (
            <>
              <button
                onClick={handleSave}
                className="text-xs px-2 py-1 bg-indigo-600 text-white rounded hover:bg-indigo-700"
              >
                Save
              </button>
              <button
                onClick={() => { setDraft(tc); setEditing(false); }}
                className="text-xs px-2 py-1 bg-gray-100 text-gray-700 rounded hover:bg-gray-200"
              >
                Cancel
              </button>
            </>
          ) : (
            <button
              onClick={() => setEditing(true)}
              className="text-xs px-2 py-1 bg-gray-100 text-gray-700 rounded hover:bg-gray-200"
            >
              Edit
            </button>
          )}
          <button
            onClick={() => deleteTestCase(sessionId, tc.id)}
            className="text-xs px-2 py-1 bg-red-50 text-red-600 rounded hover:bg-red-100"
          >
            Delete
          </button>
          <button
            onClick={() => setExpanded(!expanded)}
            className="text-xs px-2 py-1 bg-gray-50 text-gray-600 rounded hover:bg-gray-100"
          >
            {expanded ? "▲ Hide" : "▼ Steps"}
          </button>
        </div>
      </div>

      {/* Expanded */}
      {expanded && (
        <div className="border-t border-gray-100 px-4 pb-4">
          <div className="mt-3 grid grid-cols-2 gap-4 text-xs">
            <div>
              <p className="font-semibold text-gray-600 uppercase tracking-wide mb-1">Objective</p>
              {editing ? (
                <textarea
                  className="w-full border rounded p-1 text-gray-800 focus:outline-none focus:ring-1 focus:ring-indigo-400"
                  rows={2}
                  value={draft.objective}
                  onChange={(e) => setDraft({ ...draft, objective: e.target.value })}
                />
              ) : (
                <p className="text-gray-800">{tc.objective}</p>
              )}
            </div>
            <div>
              <p className="font-semibold text-gray-600 uppercase tracking-wide mb-1">Preconditions</p>
              {editing ? (
                <textarea
                  className="w-full border rounded p-1 text-gray-800 focus:outline-none focus:ring-1 focus:ring-indigo-400"
                  rows={2}
                  value={draft.preconditions}
                  onChange={(e) => setDraft({ ...draft, preconditions: e.target.value })}
                />
              ) : (
                <p className="text-gray-800">{tc.preconditions}</p>
              )}
            </div>
          </div>

          <div className="mt-4 overflow-x-auto">
            <table className="w-full text-xs border-collapse">
              <thead>
                <tr className="bg-gray-50">
                  <th className="border border-gray-200 px-2 py-1.5 text-left font-semibold text-gray-600 w-8">#</th>
                  <th className="border border-gray-200 px-2 py-1.5 text-left font-semibold text-gray-600">Step Description</th>
                  <th className="border border-gray-200 px-2 py-1.5 text-left font-semibold text-gray-600 w-36">Test Data</th>
                  <th className="border border-gray-200 px-2 py-1.5 text-left font-semibold text-gray-600">Expected Result</th>
                </tr>
              </thead>
              <tbody>
                {(editing ? draft.steps : tc.steps).map((step, idx) => (
                  <tr key={step.stepNumber} className={idx % 2 === 0 ? "bg-white" : "bg-gray-50"}>
                    <td className="border border-gray-200 px-2 py-1.5 text-center font-mono text-gray-500">
                      {step.stepNumber}
                    </td>
                    <td className="border border-gray-200 px-2 py-1.5">
                      {editing ? (
                        <input
                          className="w-full focus:outline-none bg-transparent"
                          value={step.description}
                          onChange={(e) => {
                            const steps = [...draft.steps];
                            steps[idx] = { ...steps[idx], description: e.target.value };
                            setDraft({ ...draft, steps });
                          }}
                        />
                      ) : step.description}
                    </td>
                    <td className="border border-gray-200 px-2 py-1.5 text-gray-500 font-mono">
                      {editing ? (
                        <input
                          className="w-full focus:outline-none bg-transparent"
                          value={step.testData}
                          onChange={(e) => {
                            const steps = [...draft.steps];
                            steps[idx] = { ...steps[idx], testData: e.target.value };
                            setDraft({ ...draft, steps });
                          }}
                        />
                      ) : (step.testData || "—")}
                    </td>
                    <td className="border border-gray-200 px-2 py-1.5 text-gray-700">
                      {editing ? (
                        <input
                          className="w-full focus:outline-none bg-transparent"
                          value={step.expectedResult}
                          onChange={(e) => {
                            const steps = [...draft.steps];
                            steps[idx] = { ...steps[idx], expectedResult: e.target.value };
                            setDraft({ ...draft, steps });
                          }}
                        />
                      ) : step.expectedResult}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}

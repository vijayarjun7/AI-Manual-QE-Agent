import { useState } from "react";
import { useStore } from "../store/useStore";
import { api } from "../services/api";
import type { ExportFormat } from "../types";

export function ExportPage() {
  const {
    sessions, activeSession, activeTestCases,
    selectedIds, isSyncing, isExporting,
    setSyncing, setExporting, setError, error,
  } = useStore();

  const current = activeSession();
  const allTestCases = activeTestCases();

  const [format, setFormat] = useState<ExportFormat>("excel");
  const [zephyrProjectKey, setZephyrProjectKey] = useState("");
  const [syncResult, setSyncResult] = useState<{ synced: number; failed: number } | null>(null);
  const [exportScope, setExportScope] = useState<"all" | "selected">("all");

  const targetCases =
    exportScope === "selected" && selectedIds.size > 0
      ? allTestCases.filter((tc) => selectedIds.has(tc.id))
      : allTestCases;

  const handleExport = async () => {
    if (!targetCases.length) return;
    setExporting(true);
    setError(null);
    try {
      await api.exportFile(targetCases, format);
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : "Export failed");
    } finally {
      setExporting(false);
    }
  };

  const handleSync = async () => {
    if (!targetCases.length || !zephyrProjectKey.trim()) return;
    setSyncing(true);
    setError(null);
    setSyncResult(null);
    try {
      const res = await api.syncToZephyr({ testCases: targetCases, projectKey: zephyrProjectKey.trim() });
      setSyncResult({ synced: res.synced.length, failed: res.failed.length });
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : "Zephyr sync failed");
    } finally {
      setSyncing(false);
    }
  };

  if (sessions.length === 0) {
    return (
      <div className="max-w-3xl mx-auto py-20 px-4 text-center text-sm text-gray-400">
        No test cases available. Generate some first.
      </div>
    );
  }

  return (
    <div className="max-w-3xl mx-auto py-10 px-4">
      <div className="mb-8">
        <h1 className="text-2xl font-bold text-gray-900">Export & Sync</h1>
        <p className="mt-1 text-sm text-gray-500">
          Download or push to Zephyr Scale. Operating on{" "}
          <span className="font-semibold text-gray-700">
            {current?.jiraStoryKey} · {allTestCases.length} test cases
          </span>
          {" "}(active session). Switch sessions in the Test Cases tab.
        </p>
      </div>

      <div className="space-y-6">
        {/* Scope */}
        <div className="bg-white border border-gray-200 rounded-xl p-5">
          <h2 className="text-sm font-semibold text-gray-800 mb-3">Scope</h2>
          <div className="flex gap-4">
            <label className="flex items-center gap-2 cursor-pointer">
              <input type="radio" checked={exportScope === "all"} onChange={() => setExportScope("all")} className="text-indigo-600" />
              <span className="text-sm text-gray-700">Active session — all ({allTestCases.length})</span>
            </label>
            <label className="flex items-center gap-2 cursor-pointer">
              <input type="radio" checked={exportScope === "selected"} onChange={() => setExportScope("selected")} className="text-indigo-600" disabled={selectedIds.size === 0} />
              <span className={`text-sm ${selectedIds.size === 0 ? "text-gray-400" : "text-gray-700"}`}>
                Selected only ({selectedIds.size})
              </span>
            </label>
          </div>
          <p className="text-xs text-gray-400 mt-2">{targetCases.length} test case{targetCases.length !== 1 ? "s" : ""} will be exported.</p>
        </div>

        {/* Download */}
        <div className="bg-white border border-gray-200 rounded-xl p-5">
          <h2 className="text-sm font-semibold text-gray-800 mb-3">Download File</h2>
          <div className="flex gap-3 mb-4">
            {(["excel", "csv", "json"] as ExportFormat[]).map((f) => (
              <button
                key={f}
                onClick={() => setFormat(f)}
                className={`px-4 py-2 rounded-lg text-sm font-medium border transition-all ${
                  format === f
                    ? "bg-indigo-600 text-white border-indigo-600"
                    : "bg-white text-gray-700 border-gray-300 hover:border-indigo-400"
                }`}
              >
                {f === "excel" ? "Excel (.xlsx)" : f === "csv" ? "CSV" : "JSON"}
              </button>
            ))}
          </div>
          <button
            onClick={handleExport}
            disabled={isExporting || targetCases.length === 0}
            className="px-5 py-2.5 bg-indigo-600 text-white text-sm font-semibold rounded-lg hover:bg-indigo-700 disabled:opacity-50 transition-colors flex items-center gap-2"
          >
            {isExporting ? (
              <><span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />Exporting...</>
            ) : `Download ${format.toUpperCase()}`}
          </button>
        </div>

        {/* Zephyr */}
        <div className="bg-white border border-gray-200 rounded-xl p-5">
          <h2 className="text-sm font-semibold text-gray-800 mb-1">Sync to Zephyr Scale</h2>
          <p className="text-xs text-gray-500 mb-4">Requires ZEPHYR_API_TOKEN configured in backend .env.</p>
          <div className="flex gap-3 mb-4">
            <input
              className="flex-1 border border-gray-300 rounded-lg px-3 py-2 text-sm font-mono focus:outline-none focus:ring-2 focus:ring-indigo-400"
              placeholder="Project Key (e.g. MYPROJ)"
              value={zephyrProjectKey}
              onChange={(e) => setZephyrProjectKey(e.target.value.toUpperCase())}
            />
            <button
              onClick={handleSync}
              disabled={isSyncing || !zephyrProjectKey.trim() || targetCases.length === 0}
              className="px-5 py-2 bg-emerald-600 text-white text-sm font-semibold rounded-lg hover:bg-emerald-700 disabled:opacity-50 transition-colors flex items-center gap-2 whitespace-nowrap"
            >
              {isSyncing ? (
                <><span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />Syncing...</>
              ) : "Sync to Zephyr"}
            </button>
          </div>
          {syncResult && (
            <div className={`rounded-lg p-3 text-sm ${syncResult.failed > 0 ? "bg-yellow-50 text-yellow-800" : "bg-green-50 text-green-800"}`}>
              Synced: {syncResult.synced} · Failed: {syncResult.failed}
            </div>
          )}
        </div>

        {error && (
          <div className="bg-red-50 border border-red-200 rounded-lg p-3 text-sm text-red-700">{error}</div>
        )}
      </div>
    </div>
  );
}

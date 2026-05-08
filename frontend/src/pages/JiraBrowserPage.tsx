import { useState, useEffect, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import { api } from "../services/api";
import { useStore } from "../store/useStore";
import type { JiraProject, JiraIssue, JiraSearchResult } from "../types";

const STATUS_COLORS: Record<string, string> = {
  "To Do": "bg-gray-100 text-gray-600",
  "In Progress": "bg-blue-100 text-blue-700",
  "In Review": "bg-yellow-100 text-yellow-700",
  Done: "bg-green-100 text-green-700",
  Blocked: "bg-red-100 text-red-600",
};

const TYPE_ICONS: Record<string, string> = {
  Story: "📖",
  Bug: "🐛",
  Task: "✅",
  Epic: "⚡",
  "Sub-task": "↳",
};

const PRIORITY_COLORS: Record<string, string> = {
  Highest: "text-red-600",
  High: "text-orange-500",
  Medium: "text-yellow-500",
  Low: "text-blue-500",
  Lowest: "text-gray-400",
};

function IssueCard({ issue, onGenerate }: { issue: JiraIssue; onGenerate: (i: JiraIssue) => void }) {
  const [expanded, setExpanded] = useState(false);

  return (
    <div className="bg-white border border-gray-200 rounded-lg hover:border-indigo-300 hover:shadow-sm transition-all">
      <div className="flex items-start gap-3 p-4">
        <span className="text-lg mt-0.5 shrink-0">
          {TYPE_ICONS[issue.issueType] ?? "📄"}
        </span>
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 flex-wrap mb-1">
            <span className="text-xs font-mono font-semibold text-indigo-600 bg-indigo-50 px-2 py-0.5 rounded">
              {issue.jiraIssueKey}
            </span>
            <span className={`text-xs px-2 py-0.5 rounded font-medium ${STATUS_COLORS[issue.status] ?? "bg-gray-100 text-gray-600"}`}>
              {issue.status}
            </span>
            <span className={`text-xs font-medium ${PRIORITY_COLORS[issue.priority] ?? "text-gray-500"}`}>
              ▲ {issue.priority}
            </span>
            <span className="text-xs text-gray-400 ml-auto">{issue.assignee}</span>
          </div>
          <p className="text-sm font-semibold text-gray-900 truncate">{issue.title}</p>

          {issue.acceptanceCriteria && (
            <button
              onClick={() => setExpanded(!expanded)}
              className="text-xs text-indigo-500 hover:text-indigo-700 mt-1"
            >
              {expanded ? "▲ Hide AC" : "▼ View Acceptance Criteria"}
            </button>
          )}

          {expanded && issue.acceptanceCriteria && (
            <pre className="mt-2 text-xs text-gray-600 bg-gray-50 rounded p-2 whitespace-pre-wrap font-sans border border-gray-100">
              {issue.acceptanceCriteria}
            </pre>
          )}
        </div>
        <button
          onClick={() => onGenerate(issue)}
          className="shrink-0 px-3 py-1.5 bg-indigo-600 text-white text-xs font-semibold rounded-lg hover:bg-indigo-700 transition-colors"
        >
          Generate TCs
        </button>
      </div>
    </div>
  );
}

export function JiraBrowserPage() {
  const navigate = useNavigate();
  const { addSession, setGenerating, isGenerating, setError } = useStore();

  const [notConfigured, setNotConfigured] = useState(false);
  const [projects, setProjects] = useState<JiraProject[]>([]);
  const [selectedProject, setSelectedProject] = useState("");
  const [searchText, setSearchText] = useState("");
  const [issueType, setIssueType] = useState("Story");
  const [status, setStatus] = useState("");
  const [result, setResult] = useState<JiraSearchResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [page, setPage] = useState(0);
  const PAGE_SIZE = 20;

  // Check Jira status on mount
  useEffect(() => {
    api.jiraStatus().then((s) => {
      if (!s.configured) {
        setNotConfigured(true);
        return;
      }
      api.getJiraProjects()
        .then(setProjects)
        .catch(() => setNotConfigured(true));
    });
  }, []);

  const buildJql = useCallback(() => {
    const parts: string[] = [];
    if (selectedProject) parts.push(`project = "${selectedProject}"`);
    if (issueType) parts.push(`issuetype = "${issueType}"`);
    if (status) parts.push(`status = "${status}"`);
    if (searchText.trim()) parts.push(`text ~ "${searchText.trim()}"`);
    parts.push("ORDER BY updated DESC");
    return parts.join(" AND ");
  }, [selectedProject, issueType, status, searchText]);

  const handleSearch = useCallback(async (pageNum = 0) => {
    setLoading(true);
    setError(null);
    try {
      const jql = buildJql();
      const data = await api.searchJiraIssues(jql, PAGE_SIZE, pageNum * PAGE_SIZE);
      setResult(data);
      setPage(pageNum);
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : "Search failed");
    } finally {
      setLoading(false);
    }
  }, [buildJql, setError]);

  // Auto-search when filters change
  useEffect(() => {
    if (notConfigured) return;
    const t = setTimeout(() => handleSearch(0), 400);
    return () => clearTimeout(t);
  }, [selectedProject, issueType, status, notConfigured, handleSearch]);

  const handleGenerate = async (issue: JiraIssue) => {
    setGenerating(true);
    setError(null);
    try {
      const res = await api.generateTestCases({
        jiraIssueKey: issue.jiraIssueKey,
        title: issue.title,
        description: issue.description,
        acceptanceCriteria: issue.acceptanceCriteria,
        provider: "groq",
      });
      addSession(res);
      navigate("/viewer");
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : "Generation failed");
      setGenerating(false);
    }
  };

  // Not configured state
  if (notConfigured) {
    return (
      <div className="max-w-2xl mx-auto py-20 px-4 text-center">
        <div className="w-16 h-16 bg-blue-50 rounded-full flex items-center justify-center mx-auto mb-4 text-3xl">
          🔗
        </div>
        <h2 className="text-xl font-bold text-gray-900 mb-2">Connect your Jira workspace</h2>
        <p className="text-sm text-gray-500 mb-6">
          Add your Jira credentials to <code className="bg-gray-100 px-1.5 py-0.5 rounded">backend/.env</code> to browse and import stories directly.
        </p>
        <div className="text-left bg-gray-900 text-green-400 rounded-xl p-5 text-sm font-mono space-y-1">
          <p className="text-gray-500"># backend/.env</p>
          <p>JIRA_BASE_URL=<span className="text-yellow-300">https://yourcompany.atlassian.net</span></p>
          <p>JIRA_EMAIL=<span className="text-yellow-300">your@email.com</span></p>
          <p>JIRA_API_TOKEN=<span className="text-yellow-300">your_api_token_here</span></p>
          <p>JIRA_PROJECT_KEY=<span className="text-yellow-300">PROJ</span></p>
        </div>
        <a
          href="https://id.atlassian.com/manage-profile/security/api-tokens"
          target="_blank"
          rel="noreferrer"
          className="inline-block mt-4 text-sm text-indigo-600 underline"
        >
          Get your Jira API token →
        </a>
        <p className="text-xs text-gray-400 mt-3">
          The backend hot-reloads — no restart needed after saving .env
        </p>
      </div>
    );
  }

  const totalPages = result ? Math.ceil(result.total / PAGE_SIZE) : 0;

  return (
    <div className="max-w-5xl mx-auto py-8 px-4">
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-gray-900">Jira Browser</h1>
        <p className="mt-1 text-sm text-gray-500">
          Search your Jira stories and generate test cases with one click.
        </p>
      </div>

      {/* Filters */}
      <div className="bg-white border border-gray-200 rounded-xl p-4 mb-5 flex flex-wrap gap-3 items-end">
        {/* Project */}
        <div className="flex-1 min-w-36">
          <label className="block text-xs font-medium text-gray-600 mb-1">Project</label>
          <select
            className="w-full border border-gray-300 rounded-lg px-2.5 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-400"
            value={selectedProject}
            onChange={(e) => setSelectedProject(e.target.value)}
          >
            <option value="">All projects</option>
            {projects.map((p) => (
              <option key={p.key} value={p.key}>{p.key} — {p.name}</option>
            ))}
          </select>
        </div>

        {/* Issue type */}
        <div className="min-w-32">
          <label className="block text-xs font-medium text-gray-600 mb-1">Type</label>
          <select
            className="w-full border border-gray-300 rounded-lg px-2.5 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-400"
            value={issueType}
            onChange={(e) => setIssueType(e.target.value)}
          >
            <option value="">Any</option>
            <option value="Story">Story</option>
            <option value="Bug">Bug</option>
            <option value="Task">Task</option>
            <option value="Epic">Epic</option>
          </select>
        </div>

        {/* Status */}
        <div className="min-w-36">
          <label className="block text-xs font-medium text-gray-600 mb-1">Status</label>
          <select
            className="w-full border border-gray-300 rounded-lg px-2.5 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-400"
            value={status}
            onChange={(e) => setStatus(e.target.value)}
          >
            <option value="">Any</option>
            <option value="To Do">To Do</option>
            <option value="In Progress">In Progress</option>
            <option value="In Review">In Review</option>
          </select>
        </div>

        {/* Text search */}
        <div className="flex-1 min-w-48">
          <label className="block text-xs font-medium text-gray-600 mb-1">Search</label>
          <input
            type="text"
            placeholder='e.g. "shopping cart" or "login"'
            className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-400"
            value={searchText}
            onChange={(e) => setSearchText(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && handleSearch(0)}
          />
        </div>

        <button
          onClick={() => handleSearch(0)}
          disabled={loading}
          className="px-4 py-2 bg-indigo-600 text-white text-sm font-semibold rounded-lg hover:bg-indigo-700 disabled:opacity-50 transition-colors flex items-center gap-2"
        >
          {loading ? (
            <span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
          ) : "Search"}
        </button>
      </div>

      {/* Results */}
      {result && (
        <div>
          <div className="flex items-center justify-between mb-3 text-sm text-gray-500">
            <span>
              {result.total} issue{result.total !== 1 ? "s" : ""} found
              {result.total > PAGE_SIZE && ` · page ${page + 1} of ${totalPages}`}
            </span>
            {isGenerating && (
              <span className="flex items-center gap-2 text-indigo-600 font-medium">
                <span className="w-3.5 h-3.5 border-2 border-indigo-300 border-t-indigo-600 rounded-full animate-spin" />
                Generating test cases…
              </span>
            )}
          </div>

          <div className="space-y-2.5">
            {result.issues.length === 0 ? (
              <div className="text-center py-12 text-gray-400 text-sm bg-white rounded-xl border border-gray-200">
                No issues match your filters.
              </div>
            ) : (
              result.issues.map((issue) => (
                <IssueCard key={issue.jiraIssueKey} issue={issue} onGenerate={handleGenerate} />
              ))
            )}
          </div>

          {/* Pagination */}
          {totalPages > 1 && (
            <div className="flex items-center justify-center gap-2 mt-5">
              <button
                onClick={() => handleSearch(page - 1)}
                disabled={page === 0 || loading}
                className="px-3 py-1.5 text-sm border border-gray-300 rounded-lg disabled:opacity-40 hover:bg-gray-50"
              >
                ← Prev
              </button>
              <span className="text-sm text-gray-500">{page + 1} / {totalPages}</span>
              <button
                onClick={() => handleSearch(page + 1)}
                disabled={page >= totalPages - 1 || loading}
                className="px-3 py-1.5 text-sm border border-gray-300 rounded-lg disabled:opacity-40 hover:bg-gray-50"
              >
                Next →
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

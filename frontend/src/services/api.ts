import type {
  GenerateRequest,
  GenerateResponse,
  TestCase,
  ZephyrSyncRequest,
  ZephyrSyncResponse,
  JiraStatus,
  ZephyrStatus,
  ExportFormat,
  JiraProject,
  JiraSearchResult,
} from "../types";

const BASE_URL = import.meta.env.VITE_API_BASE_URL || "http://localhost:8000/api/v1";

async function request<T>(
  path: string,
  options: RequestInit = {}
): Promise<T> {
  const res = await fetch(`${BASE_URL}${path}`, {
    headers: { "Content-Type": "application/json", ...options.headers },
    ...options,
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({ detail: res.statusText }));
    throw new Error(err.detail || `HTTP ${res.status}`);
  }
  return res.json() as Promise<T>;
}

export interface AgentRunRequest {
  rawText?: string;
  jiraIssueKey?: string;
  title?: string;
  description?: string;
  acceptanceCriteria?: string;
  provider?: string;
}

export interface AgentRunResponse {
  testCases: TestCase[];
  agentLog: string[];
  critique: { passed: boolean; score: number; gaps: string[]; suggestions: string[] };
  provider: string;
  jiraStoryKey: string;
  iterations: number;
  score: number;
}

export const api = {
  generateTestCases: (body: GenerateRequest): Promise<GenerateResponse> =>
    request("/generate-testcases", { method: "POST", body: JSON.stringify(body) }),

  runAgent: (body: AgentRunRequest): Promise<AgentRunResponse> =>
    request("/agent/run", { method: "POST", body: JSON.stringify(body) }),

  getJiraIssue: (issueKey: string) =>
    request<{ parsed: Record<string, string> }>(`/jira/${issueKey}`),

  getJiraProjects: (): Promise<JiraProject[]> => request("/jira/projects"),

  searchJiraIssues: (jql: string, maxResults = 50, startAt = 0): Promise<JiraSearchResult> =>
    request(`/jira/search?jql=${encodeURIComponent(jql)}&maxResults=${maxResults}&startAt=${startAt}`),

  postJiraComment: (body: {
    issueKey: string;
    testCases: TestCase[];
    provider: string;
    isAgentic: boolean;
    critiqueScore?: number;
  }) => request<{ success: boolean; commentId: string; commentUrl: string; testCasesPosted: number }>(
    "/jira/comment",
    { method: "POST", body: JSON.stringify(body) }
  ),

  jiraStatus: (): Promise<JiraStatus> => request("/jira-status"),

  zephyrStatus: (): Promise<ZephyrStatus> => request("/zephyr/status"),

  syncToZephyr: (body: ZephyrSyncRequest): Promise<ZephyrSyncResponse> =>
    request("/zephyr/sync", { method: "POST", body: JSON.stringify(body) }),

  exportFile: async (
    testCases: TestCase[],
    format: ExportFormat
  ): Promise<void> => {
    const endpoint =
      format === "excel"
        ? "/export/excel"
        : format === "csv"
        ? "/export/csv"
        : "/export/json";

    const res = await fetch(`${BASE_URL}${endpoint}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ testCases, format }),
    });

    if (!res.ok) {
      const err = await res.json().catch(() => ({ detail: res.statusText }));
      throw new Error(err.detail || `HTTP ${res.status}`);
    }

    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    const disposition = res.headers.get("Content-Disposition") || "";
    const filenameMatch = disposition.match(/filename="?([^"]+)"?/);
    a.href = url;
    a.download = filenameMatch?.[1] || `test_cases.${format === "excel" ? "xlsx" : format}`;
    a.click();
    URL.revokeObjectURL(url);
  },
};

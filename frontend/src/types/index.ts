export type Priority = "High" | "Medium" | "Low";
export type Label = "smoke" | "regression" | "edge";

export interface Step {
  stepNumber: number;
  description: string;
  testData: string;
  expectedResult: string;
}

export interface TestCase {
  id: string;
  testCaseName: string;
  objective: string;
  preconditions: string;
  priority: Priority;
  steps: Step[];
  labels: string[];
  component: string;
  jiraStoryKey: string;
  zephyrId?: string;
  version: number;
}

export interface StorySession {
  sessionId: string;
  jiraStoryKey: string;
  provider: string;
  generatedAt: string; // ISO timestamp
  testCases: TestCase[];
  // agentic mode extras (undefined for standard generations)
  isAgentic?: boolean;
  agentLog?: string[];
  critiqueScore?: number;
  critiqueGaps?: string[];
  iterations?: number;
}

export interface GenerateRequest {
  rawText?: string;
  jiraIssueKey?: string;
  title?: string;
  description?: string;
  acceptanceCriteria?: string;
  provider?: "groq" | "ollama" | "huggingface" | "demo";
}

export interface GenerateResponse {
  testCases: TestCase[];
  rawLLMOutput?: string;
  provider: string;
  jiraStoryKey: string;
}

export interface ZephyrSyncRequest {
  testCases: TestCase[];
  projectKey: string;
}

export interface ZephyrSyncResponse {
  synced: Array<{ id: string; zephyrKey: string; action: string }>;
  failed: Array<{ id: string; name: string; error: string }>;
  total: number;
}

export interface JiraStatus {
  configured: boolean;
  baseUrl?: string;
  projectKey?: string;
}

export interface ZephyrStatus {
  configured: boolean;
  baseUrl?: string;
  projectKey?: string;
}

export type ExportFormat = "excel" | "csv" | "json";

export interface JiraProject {
  id: string;
  key: string;
  name: string;
  avatarUrl: string;
  projectType: string;
}

export interface JiraIssue {
  jiraIssueKey: string;
  title: string;
  description: string;
  acceptanceCriteria: string;
  issueType: string;
  status: string;
  assignee: string;
  priority: string;
  labels: string[];
  created: string;
  updated: string;
}

export interface JiraSearchResult {
  total: number;
  startAt: number;
  maxResults: number;
  issues: JiraIssue[];
}

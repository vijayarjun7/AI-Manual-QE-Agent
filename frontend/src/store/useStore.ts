import { create } from "zustand";
import { persist } from "zustand/middleware";
import type { TestCase, StorySession, GenerateResponse } from "../types";
import type { AgentRunResponse } from "../services/api";

const newId = () => crypto.randomUUID();

interface QEStore {
  sessions: StorySession[];
  activeSessionId: string | null;

  selectedIds: Set<string>;
  isGenerating: boolean;
  isSyncing: boolean;
  isExporting: boolean;
  error: string | null;

  // Derived helpers
  activeSession: () => StorySession | null;
  activeTestCases: () => TestCase[];

  // Actions
  addSession: (response: GenerateResponse) => void;
  addAgentSession: (response: AgentRunResponse) => void;
  setActiveSession: (sessionId: string) => void;
  updateTestCase: (sessionId: string, id: string, patch: Partial<TestCase>) => void;
  deleteTestCase: (sessionId: string, id: string) => void;
  deleteSession: (sessionId: string) => void;

  toggleSelected: (id: string) => void;
  selectAll: () => void;
  clearSelected: () => void;

  setGenerating: (v: boolean) => void;
  setSyncing: (v: boolean) => void;
  setExporting: (v: boolean) => void;
  setError: (msg: string | null) => void;
  clearAll: () => void;
}

export const useStore = create<QEStore>()(
  persist(
    (set, get) => ({
      sessions: [],
      activeSessionId: null,
      selectedIds: new Set(),
      isGenerating: false,
      isSyncing: false,
      isExporting: false,
      error: null,

      activeSession: () => {
        const { sessions, activeSessionId } = get();
        return sessions.find((s) => s.sessionId === activeSessionId) ?? sessions[0] ?? null;
      },

      activeTestCases: () => get().activeSession()?.testCases ?? [],

      addSession: (response) => {
        const newSession: StorySession = {
          sessionId: newId(),
          jiraStoryKey: response.jiraStoryKey,
          provider: response.provider,
          generatedAt: new Date().toISOString(),
          testCases: response.testCases,
          isAgentic: false,
        };
        set((s) => ({
          sessions: [newSession, ...s.sessions],
          activeSessionId: newSession.sessionId,
          selectedIds: new Set(),
          error: null,
        }));
      },

      addAgentSession: (response) => {
        const newSession: StorySession = {
          sessionId: newId(),
          jiraStoryKey: response.jiraStoryKey,
          provider: response.provider,
          generatedAt: new Date().toISOString(),
          testCases: response.testCases,
          isAgentic: true,
          agentLog: response.agentLog,
          critiqueScore: response.score,
          critiqueGaps: response.critique?.gaps ?? [],
          iterations: response.iterations,
        };
        set((s) => ({
          sessions: [newSession, ...s.sessions],
          activeSessionId: newSession.sessionId,
          selectedIds: new Set(),
          error: null,
        }));
      },

      setActiveSession: (sessionId) =>
        set({ activeSessionId: sessionId, selectedIds: new Set() }),

      updateTestCase: (sessionId, id, patch) =>
        set((s) => ({
          sessions: s.sessions.map((sess) =>
            sess.sessionId !== sessionId
              ? sess
              : {
                  ...sess,
                  testCases: sess.testCases.map((tc) =>
                    tc.id === id ? { ...tc, ...patch } : tc
                  ),
                }
          ),
        })),

      deleteTestCase: (sessionId, id) =>
        set((s) => ({
          sessions: s.sessions.map((sess) =>
            sess.sessionId !== sessionId
              ? sess
              : { ...sess, testCases: sess.testCases.filter((tc) => tc.id !== id) }
          ),
          selectedIds: new Set([...s.selectedIds].filter((i) => i !== id)),
        })),

      deleteSession: (sessionId) =>
        set((s) => {
          const remaining = s.sessions.filter((sess) => sess.sessionId !== sessionId);
          const nextActive =
            s.activeSessionId === sessionId
              ? (remaining[0]?.sessionId ?? null)
              : s.activeSessionId;
          return { sessions: remaining, activeSessionId: nextActive };
        }),

      toggleSelected: (id) =>
        set((s) => {
          const next = new Set(s.selectedIds);
          next.has(id) ? next.delete(id) : next.add(id);
          return { selectedIds: next };
        }),

      selectAll: () =>
        set(() => ({
          selectedIds: new Set(get().activeTestCases().map((tc) => tc.id)),
        })),

      clearSelected: () => set({ selectedIds: new Set() }),

      setGenerating: (v) => set({ isGenerating: v }),
      setSyncing: (v) => set({ isSyncing: v }),
      setExporting: (v) => set({ isExporting: v }),
      setError: (msg) => set({ error: msg }),

      clearAll: () =>
        set({ sessions: [], activeSessionId: null, selectedIds: new Set(), error: null }),
    }),
    {
      name: "ai-qe-store-v2",
      partialize: (s) => ({ sessions: s.sessions, activeSessionId: s.activeSessionId }),
    }
  )
);

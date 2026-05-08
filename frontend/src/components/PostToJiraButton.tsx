import { useState } from "react";
import { api } from "../services/api";
import type { StorySession } from "../types";

interface Props {
  session: StorySession;
}

export function PostToJiraButton({ session }: Props) {
  const [posting, setPosting] = useState(false);
  const [result, setResult] = useState<{ commentUrl: string; count: number } | null>(null);
  const [error, setError] = useState<string | null>(null);

  if (!session.jiraStoryKey || session.jiraStoryKey === "STORY-0") return null;

  const handlePost = async () => {
    setPosting(true);
    setError(null);
    setResult(null);
    try {
      const res = await api.postJiraComment({
        issueKey: session.jiraStoryKey,
        testCases: session.testCases,
        provider: session.provider,
        isAgentic: session.isAgentic ?? false,
        critiqueScore: session.critiqueScore,
      });
      setResult({ commentUrl: res.commentUrl, count: res.testCasesPosted });
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : "Failed to post comment");
    } finally {
      setPosting(false);
    }
  };

  if (result) {
    return (
      <div className="flex items-center gap-2 text-xs text-green-700 bg-green-50 border border-green-200 rounded-lg px-3 py-2">
        <span>✅ Posted {result.count} test cases to Jira</span>
        {result.commentUrl && (
          <a
            href={result.commentUrl}
            target="_blank"
            rel="noreferrer"
            className="underline font-medium hover:text-green-800"
          >
            View comment →
          </a>
        )}
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-1">
      <button
        onClick={handlePost}
        disabled={posting}
        className="flex items-center gap-2 px-3 py-1.5 bg-blue-600 text-white text-xs font-semibold rounded-lg hover:bg-blue-700 disabled:opacity-50 transition-colors"
      >
        {posting ? (
          <>
            <span className="w-3 h-3 border-2 border-white/30 border-t-white rounded-full animate-spin" />
            Posting…
          </>
        ) : (
          <>🔗 Post to Jira</>
        )}
      </button>
      {error && <p className="text-xs text-red-600">{error}</p>}
    </div>
  );
}

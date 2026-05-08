import { useEffect, useState } from "react";
import { api } from "../services/api";
import type { JiraStatus, ZephyrStatus } from "../types";

export function StatusBar() {
  const [jira, setJira] = useState<JiraStatus | null>(null);
  const [zephyr, setZephyr] = useState<ZephyrStatus | null>(null);

  useEffect(() => {
    api.jiraStatus().then(setJira).catch(() => setJira({ configured: false }));
    api.zephyrStatus().then(setZephyr).catch(() => setZephyr({ configured: false }));
  }, []);

  const Dot = ({ ok }: { ok: boolean }) => (
    <span className={`inline-block w-2 h-2 rounded-full mr-1.5 ${ok ? "bg-green-500" : "bg-gray-300"}`} />
  );

  return (
    <div className="flex items-center gap-4 text-xs text-gray-500">
      <span>
        <Dot ok={jira?.configured ?? false} />
        Jira {jira?.configured ? `(${jira.projectKey || "connected"})` : "(not configured)"}
      </span>
      <span>
        <Dot ok={zephyr?.configured ?? false} />
        Zephyr {zephyr?.configured ? `(${zephyr.projectKey || "connected"})` : "(not configured)"}
      </span>
    </div>
  );
}

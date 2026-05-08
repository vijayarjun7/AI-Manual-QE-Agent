import httpx
import base64
from typing import Optional
from app.core.config import settings


class JiraClient:
    def __init__(self):
        if not all([settings.JIRA_BASE_URL, settings.JIRA_EMAIL, settings.JIRA_API_TOKEN]):
            raise ValueError(
                "Jira credentials not configured. Set JIRA_BASE_URL, JIRA_EMAIL, "
                "and JIRA_API_TOKEN in backend/.env"
            )
        self._base_url = settings.JIRA_BASE_URL.rstrip("/")
        credentials = f"{settings.JIRA_EMAIL}:{settings.JIRA_API_TOKEN}"
        self._auth_header = "Basic " + base64.b64encode(credentials.encode()).decode()

    def _headers(self) -> dict:
        return {
            "Authorization": self._auth_header,
            "Content-Type": "application/json",
            "Accept": "application/json",
        }

    # ── Read ──────────────────────────────────────────────────────────────────

    async def get_issue(self, issue_key: str) -> dict:
        url = f"{self._base_url}/rest/api/3/issue/{issue_key}"
        async with httpx.AsyncClient(timeout=30.0) as client:
            resp = await client.get(url, headers=self._headers())
            resp.raise_for_status()
            return resp.json()

    async def get_projects(self) -> list[dict]:
        """Return all projects the token has access to."""
        url = f"{self._base_url}/rest/api/3/project/search"
        params = {"maxResults": 100, "orderBy": "name", "typeKey": "software"}
        async with httpx.AsyncClient(timeout=30.0) as client:
            resp = await client.get(url, headers=self._headers(), params=params)
            resp.raise_for_status()
            data = resp.json()
            return [
                {
                    "id": p["id"],
                    "key": p["key"],
                    "name": p["name"],
                    "avatarUrl": p.get("avatarUrls", {}).get("24x24", ""),
                    "projectType": p.get("projectTypeKey", ""),
                }
                for p in data.get("values", [])
            ]

    async def search_issues(
        self,
        jql: str,
        max_results: int = 50,
        start_at: int = 0,
    ) -> dict:
        """Run a JQL search and return parsed issue list."""
        url = f"{self._base_url}/rest/api/3/search"
        payload = {
            "jql": jql,
            "maxResults": max_results,
            "startAt": start_at,
            "fields": [
                "summary", "description", "status", "priority",
                "issuetype", "assignee", "customfield_10016",
                "labels", "created", "updated",
            ],
        }
        async with httpx.AsyncClient(timeout=30.0) as client:
            resp = await client.post(url, headers=self._headers(), json=payload)
            resp.raise_for_status()
            data = resp.json()
            return {
                "total": data.get("total", 0),
                "startAt": data.get("startAt", 0),
                "maxResults": data.get("maxResults", max_results),
                "issues": [self.parse_issue(i) for i in data.get("issues", [])],
            }

    # ── Write ─────────────────────────────────────────────────────────────────

    async def add_comment(self, issue_key: str, body_adf: dict) -> dict:
        """Post an ADF-formatted comment to a Jira issue."""
        url = f"{self._base_url}/rest/api/3/issue/{issue_key}/comment"
        async with httpx.AsyncClient(timeout=30.0) as client:
            resp = await client.post(
                url,
                headers=self._headers(),
                json={"body": body_adf},
            )
            resp.raise_for_status()
            return resp.json()

    # ── Parsers ───────────────────────────────────────────────────────────────

    def parse_issue(self, issue_data: dict) -> dict:
        fields = issue_data.get("fields", {})

        description_raw = fields.get("description", {})
        description = (
            self._extract_adf_text(description_raw)
            if isinstance(description_raw, dict)
            else (description_raw or "")
        )

        ac_raw = fields.get("customfield_10016") or fields.get("acceptance_criteria", "")
        ac = self._extract_adf_text(ac_raw) if isinstance(ac_raw, dict) else (ac_raw or "")

        return {
            "jiraIssueKey": issue_data.get("key", ""),
            "title": fields.get("summary", ""),
            "description": description,
            "acceptanceCriteria": ac,
            "issueType": fields.get("issuetype", {}).get("name", "Story"),
            "status": fields.get("status", {}).get("name", ""),
            "assignee": (fields.get("assignee") or {}).get("displayName", "Unassigned"),
            "priority": (fields.get("priority") or {}).get("name", "Medium"),
            "labels": fields.get("labels", []),
            "created": fields.get("created", ""),
            "updated": fields.get("updated", ""),
        }

    def _extract_adf_text(self, adf: dict) -> str:
        if not adf:
            return ""
        parts = []
        if adf.get("type") == "text":
            parts.append(adf.get("text", ""))
        for child in adf.get("content", []):
            parts.append(self._extract_adf_text(child))
        return " ".join(p for p in parts if p).strip()

    # ── Comment builder ───────────────────────────────────────────────────────

    @staticmethod
    def build_coverage_comment(test_cases: list, provider: str, is_agentic: bool, score: int | None) -> dict:
        """Build an ADF document summarising generated test cases."""

        def text(t: str) -> dict:
            return {"type": "text", "text": t}

        def bold(t: str) -> dict:
            return {"type": "text", "text": t, "marks": [{"type": "strong"}]}

        def cell(content_text: str, is_header: bool = False) -> dict:
            node_type = "tableHeader" if is_header else "tableCell"
            return {
                "type": node_type,
                "attrs": {},
                "content": [{"type": "paragraph", "content": [text(content_text)]}],
            }

        header_row = {
            "type": "tableRow",
            "content": [
                cell("Test Case Name", True),
                cell("Priority", True),
                cell("Labels", True),
                cell("Steps", True),
                cell("Component", True),
            ],
        }

        body_rows = [
            {
                "type": "tableRow",
                "content": [
                    cell(tc.get("testCaseName", "")),
                    cell(tc.get("priority", "")),
                    cell(", ".join(tc.get("labels", []))),
                    cell(str(len(tc.get("steps", [])))),
                    cell(tc.get("component", "")),
                ],
            }
            for tc in test_cases
        ]

        mode_tag = "🤖 Agentic" if is_agentic else "⚡ Standard"
        score_text = f"  |  Quality score: {score}/10" if score else ""

        return {
            "version": 1,
            "type": "doc",
            "content": [
                {
                    "type": "heading",
                    "attrs": {"level": 3},
                    "content": [text("🧪 AI QE Agent — Test Cases Generated")],
                },
                {
                    "type": "paragraph",
                    "content": [
                        bold(f"{len(test_cases)} test case(s)"),
                        text(f" generated via {provider}  |  Mode: {mode_tag}{score_text}"),
                    ],
                },
                {
                    "type": "table",
                    "attrs": {"isNumberColumnEnabled": False, "layout": "default"},
                    "content": [header_row, *body_rows],
                },
                {
                    "type": "paragraph",
                    "content": [
                        text("Generated by "),
                        {
                            "type": "text",
                            "text": "AI QE Agent",
                            "marks": [{"type": "em"}],
                        },
                    ],
                },
            ],
        }

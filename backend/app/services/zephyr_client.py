import httpx
from typing import Optional
from app.core.config import settings
from app.models.test_case import TestCase


class ZephyrClient:
    def __init__(self):
        if not settings.ZEPHYR_API_TOKEN:
            raise ValueError("ZEPHYR_API_TOKEN is not configured")
        self._base_url = settings.ZEPHYR_BASE_URL.rstrip("/")
        self._token = settings.ZEPHYR_API_TOKEN

    def _headers(self) -> dict:
        return {
            "Authorization": f"Bearer {self._token}",
            "Content-Type": "application/json",
            "Accept": "application/json",
        }

    def _build_payload(self, tc: TestCase, project_key: str) -> dict:
        return {
            "projectKey": project_key,
            "name": tc.testCaseName,
            "objective": tc.objective,
            "precondition": tc.preconditions,
            "priority": {"name": tc.priority.value},
            "labels": tc.labels,
            "component": {"name": tc.component},
            "customFields": {
                "Jira Story Key": tc.jiraStoryKey,
            },
            "testScript": {
                "type": "STEP_BY_STEP",
                "steps": [
                    {
                        "inline": {
                            "description": step.description,
                            "testData": step.testData or "",
                            "expectedResult": step.expectedResult,
                        }
                    }
                    for step in tc.steps
                ],
            },
        }

    async def create_test_case(self, tc: TestCase, project_key: str) -> dict:
        url = f"{self._base_url}/testcases"
        payload = self._build_payload(tc, project_key)
        async with httpx.AsyncClient(timeout=30.0) as client:
            resp = await client.post(url, headers=self._headers(), json=payload)
            resp.raise_for_status()
            return resp.json()

    async def update_test_case(self, zephyr_id: str, tc: TestCase, project_key: str) -> dict:
        url = f"{self._base_url}/testcases/{zephyr_id}"
        payload = self._build_payload(tc, project_key)
        async with httpx.AsyncClient(timeout=30.0) as client:
            resp = await client.put(url, headers=self._headers(), json=payload)
            resp.raise_for_status()
            return resp.json()

    async def link_to_jira_issue(self, zephyr_key: str, jira_issue_key: str) -> dict:
        url = f"{self._base_url}/testcases/{zephyr_key}/links/issues"
        payload = {"issueId": jira_issue_key}
        async with httpx.AsyncClient(timeout=30.0) as client:
            resp = await client.post(url, headers=self._headers(), json=payload)
            resp.raise_for_status()
            return resp.json()

    async def sync_test_cases(self, test_cases: list[TestCase], project_key: str) -> dict:
        synced = []
        failed = []

        for tc in test_cases:
            try:
                if tc.zephyrId:
                    result = await self.update_test_case(tc.zephyrId, tc, project_key)
                    synced.append({"id": tc.id, "zephyrKey": tc.zephyrId, "action": "updated", "result": result})
                else:
                    result = await self.create_test_case(tc, project_key)
                    zephyr_key = result.get("key", "")
                    if zephyr_key and tc.jiraStoryKey:
                        await self.link_to_jira_issue(zephyr_key, tc.jiraStoryKey)
                    synced.append({"id": tc.id, "zephyrKey": zephyr_key, "action": "created", "result": result})
            except Exception as e:
                failed.append({"id": tc.id, "name": tc.testCaseName, "error": str(e)})

        return {"synced": synced, "failed": failed, "total": len(test_cases)}

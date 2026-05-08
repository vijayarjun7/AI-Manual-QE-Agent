from abc import ABC, abstractmethod
from typing import Optional


class LLMProvider(ABC):
    @abstractmethod
    async def generate(self, prompt: str) -> str:
        pass

    @property
    @abstractmethod
    def name(self) -> str:
        pass

    def _build_test_case_prompt(
        self,
        title: str,
        description: str,
        acceptance_criteria: str,
        jira_key: str,
    ) -> str:
        return f"""You are a senior QA engineer. Generate high-quality manual test cases in STRICT JSON format.

Jira Story Key: {jira_key}
Title: {title}
Description: {description}
Acceptance Criteria:
{acceptance_criteria}

Generate comprehensive test cases covering positive, negative, and edge case scenarios.

Each test case must include:
- testCaseName: clear, descriptive name
- objective: one sentence goal
- preconditions: system/data state required
- priority: exactly one of "High", "Medium", or "Low"
- steps: array of {{ stepNumber, description, testData, expectedResult }}
- labels: array containing any of ["smoke", "regression", "edge"]
- component: functional area being tested
- jiraStoryKey: "{jira_key}"

Rules:
- Cover at least 1 positive, 1 negative, 1 edge case
- Steps must be atomic and unambiguous
- testData can be empty string if not applicable
- Output ONLY a valid JSON array — no markdown, no explanation, no code blocks

Example output shape:
[
  {{
    "testCaseName": "...",
    "objective": "...",
    "preconditions": "...",
    "priority": "High",
    "steps": [
      {{
        "stepNumber": 1,
        "description": "...",
        "testData": "...",
        "expectedResult": "..."
      }}
    ],
    "labels": ["smoke"],
    "component": "...",
    "jiraStoryKey": "{jira_key}"
  }}
]"""

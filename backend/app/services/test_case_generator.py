import json
import re
import uuid
from typing import List

from app.llm.base import LLMProvider
from app.models.test_case import TestCase, Step, Priority


class TestCaseGenerator:
    def __init__(self, provider: LLMProvider):
        self._provider = provider

    async def generate(
        self,
        title: str,
        description: str,
        acceptance_criteria: str,
        jira_key: str,
    ) -> tuple[List[TestCase], str]:
        prompt = self._provider._build_test_case_prompt(
            title=title,
            description=description,
            acceptance_criteria=acceptance_criteria,
            jira_key=jira_key,
        )
        raw = await self._provider.generate(prompt)
        test_cases = self._parse_output(raw, jira_key)
        return test_cases, raw

    def _parse_output(self, raw: str, jira_key: str) -> List[TestCase]:
        json_str = self._extract_json(raw)
        try:
            data = json.loads(json_str)
        except json.JSONDecodeError as e:
            raise ValueError(f"LLM returned invalid JSON: {e}\nRaw output:\n{raw[:500]}")

        if not isinstance(data, list):
            data = [data]

        test_cases = []
        for item in data:
            try:
                steps = [
                    Step(
                        stepNumber=s.get("stepNumber", i + 1),
                        description=s.get("description", ""),
                        testData=s.get("testData", ""),
                        expectedResult=s.get("expectedResult", ""),
                    )
                    for i, s in enumerate(item.get("steps", []))
                ]

                priority_raw = item.get("priority", "Medium")
                try:
                    priority = Priority(priority_raw)
                except ValueError:
                    priority = Priority.MEDIUM

                tc = TestCase(
                    id=str(uuid.uuid4()),
                    testCaseName=item.get("testCaseName", "Untitled Test Case"),
                    objective=item.get("objective", ""),
                    preconditions=item.get("preconditions", ""),
                    priority=priority,
                    steps=steps,
                    labels=item.get("labels", []),
                    component=item.get("component", ""),
                    jiraStoryKey=item.get("jiraStoryKey", jira_key),
                )
                test_cases.append(tc)
            except Exception as e:
                # Log bad items but keep processing the rest
                print(f"Warning: skipping malformed test case item: {e}")
                continue

        if not test_cases:
            raise ValueError("No valid test cases could be parsed from the LLM output")

        return test_cases

    def _extract_json(self, text: str) -> str:
        # Strip markdown code fences if present
        text = text.strip()
        fence_match = re.search(r"```(?:json)?\s*([\s\S]+?)```", text)
        if fence_match:
            return fence_match.group(1).strip()

        # Find first [ and last ] (JSON array)
        start = text.find("[")
        end = text.rfind("]")
        if start != -1 and end != -1 and end > start:
            return text[start : end + 1]

        # Try single object
        start = text.find("{")
        end = text.rfind("}")
        if start != -1 and end != -1 and end > start:
            return f"[{text[start:end+1]}]"

        return text

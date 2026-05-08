import pytest
from app.services.test_case_generator import TestCaseGenerator
from app.models.test_case import Priority


class MockProvider:
    @property
    def name(self):
        return "mock"

    def _build_test_case_prompt(self, title, description, acceptance_criteria, jira_key):
        return f"Generate tests for {title}"

    async def generate(self, prompt: str) -> str:
        return '''[
          {
            "testCaseName": "Successful login",
            "objective": "Verify user can log in",
            "preconditions": "User exists",
            "priority": "High",
            "steps": [
              {"stepNumber": 1, "description": "Navigate to login", "testData": "", "expectedResult": "Form shown"},
              {"stepNumber": 2, "description": "Enter credentials", "testData": "user@test.com", "expectedResult": "Fields filled"},
              {"stepNumber": 3, "description": "Click login", "testData": "", "expectedResult": "Dashboard shown"}
            ],
            "labels": ["smoke"],
            "component": "Auth",
            "jiraStoryKey": "TEST-1"
          }
        ]'''


@pytest.mark.asyncio
async def test_generate_returns_test_cases():
    gen = TestCaseGenerator(MockProvider())
    cases, raw = await gen.generate("Login", "Login feature", "Must work", "TEST-1")
    assert len(cases) == 1
    assert cases[0].testCaseName == "Successful login"
    assert cases[0].priority == Priority.HIGH
    assert len(cases[0].steps) == 3


def test_extract_json_strips_markdown():
    gen = TestCaseGenerator(MockProvider())
    raw = '```json\n[{"testCaseName": "TC1"}]\n```'
    result = gen._extract_json(raw)
    assert result.strip().startswith("[")


def test_extract_json_finds_array():
    gen = TestCaseGenerator(MockProvider())
    raw = 'Here is the output:\n[{"key": "val"}]\nDone.'
    result = gen._extract_json(raw)
    assert result == '[{"key": "val"}]'

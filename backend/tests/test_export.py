import pytest
from app.services.export_service import export_csv, export_json, _flatten_to_rows
from app.models.test_case import TestCase, Step, Priority


def make_test_case() -> TestCase:
    return TestCase(
        id="test-001",
        testCaseName="Login test",
        objective="Verify login",
        preconditions="User exists",
        priority=Priority.HIGH,
        steps=[
            Step(stepNumber=1, description="Go to login", testData="", expectedResult="Form shown"),
            Step(stepNumber=2, description="Submit form", testData="user@test.com", expectedResult="Redirected"),
        ],
        labels=["smoke", "regression"],
        component="Auth",
        jiraStoryKey="AUTH-1",
        version=1,
    )


def test_flatten_produces_one_row_per_step():
    tc = make_test_case()
    rows = _flatten_to_rows([tc])
    assert len(rows) == 2
    assert rows[0]["Test Case Name"] == "Login test"
    assert rows[1]["Test Case Name"] == ""  # Only first row has tc name


def test_csv_export_contains_header():
    tc = make_test_case()
    csv_bytes = export_csv([tc])
    text = csv_bytes.decode("utf-8-sig")
    assert "Test Case Name" in text
    assert "Step Description" in text
    assert "Login test" in text


def test_json_export_is_valid():
    import json
    tc = make_test_case()
    j = export_json([tc])
    data = json.loads(j)
    assert len(data) == 1
    assert data[0]["testCaseName"] == "Login test"
    assert len(data[0]["steps"]) == 2

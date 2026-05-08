from fastapi import APIRouter, HTTPException
from pydantic import BaseModel
from typing import Optional, List

from app.models.test_case import TestCase
from app.agent.graph import qe_agent

router = APIRouter()


class AgentRunRequest(BaseModel):
    rawText: Optional[str] = None
    jiraIssueKey: Optional[str] = None
    title: Optional[str] = None
    description: Optional[str] = None
    acceptanceCriteria: Optional[str] = None
    provider: Optional[str] = "groq"


class AgentRunResponse(BaseModel):
    testCases: List[TestCase]
    agentLog: List[str]
    critique: dict
    provider: str
    jiraStoryKey: str
    iterations: int
    score: int


@router.post("/agent/run", response_model=AgentRunResponse)
async def run_agent(request: AgentRunRequest):
    # Resolve story fields
    if request.rawText:
        lines = request.rawText.strip().splitlines()
        title = lines[0] if lines else "Untitled"
        description = "\n".join(lines[1:]) if len(lines) > 1 else request.rawText
        acceptance_criteria = request.acceptanceCriteria or ""
        jira_key = request.jiraIssueKey or "STORY-0"
    elif request.jiraIssueKey:
        title = ""
        description = ""
        acceptance_criteria = request.acceptanceCriteria or ""
        jira_key = request.jiraIssueKey
    elif request.title:
        title = request.title
        description = request.description or ""
        acceptance_criteria = request.acceptanceCriteria or ""
        jira_key = request.jiraIssueKey or "STORY-0"
    else:
        raise HTTPException(
            status_code=400,
            detail="Provide one of: jiraIssueKey, rawText, or title+description",
        )

    initial_state = {
        "jira_key": jira_key,
        "title": title,
        "description": description,
        "acceptance_criteria": acceptance_criteria,
        "provider": request.provider or "groq",
        "existing_tc_names": [],
        "generated_raw": [],
        "critique": {},
        "iteration": 0,
        "final_test_cases": [],
        "agent_log": ["🚀 Agent started"],
    }

    try:
        result = await qe_agent.ainvoke(initial_state)
    except Exception as e:
        raise HTTPException(status_code=502, detail=f"Agent error: {e}")

    raw_tcs = result.get("final_test_cases") or result.get("generated_raw", [])
    if not raw_tcs:
        raise HTTPException(status_code=422, detail="Agent produced no test cases")

    try:
        test_cases = [TestCase(**tc) for tc in raw_tcs]
    except Exception as e:
        raise HTTPException(status_code=422, detail=f"Test case parse error: {e}")

    critique = result.get("critique", {})

    return AgentRunResponse(
        testCases=test_cases,
        agentLog=result.get("agent_log", []),
        critique=critique,
        provider=request.provider or "groq",
        jiraStoryKey=jira_key,
        iterations=result.get("iteration", 0),
        score=critique.get("score", 0),
    )

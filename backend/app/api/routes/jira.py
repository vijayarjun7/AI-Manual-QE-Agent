from fastapi import APIRouter, HTTPException, Query
from pydantic import BaseModel
from typing import List, Optional

from app.services.jira_client import JiraClient
from app.models.test_case import TestCase
from app.core.config import settings

router = APIRouter()


def _get_client() -> JiraClient:
    try:
        return JiraClient()
    except ValueError as e:
        raise HTTPException(status_code=503, detail=str(e))


# ── Status ────────────────────────────────────────────────────────────────────

@router.get("/jira-status")
async def jira_status():
    configured = bool(
        settings.JIRA_BASE_URL and settings.JIRA_EMAIL and settings.JIRA_API_TOKEN
    )
    return {
        "configured": configured,
        "baseUrl": settings.JIRA_BASE_URL if configured else None,
        "projectKey": settings.JIRA_PROJECT_KEY if configured else None,
    }


# ── Projects ──────────────────────────────────────────────────────────────────

@router.get("/jira/projects")
async def list_projects():
    client = _get_client()
    try:
        return await client.get_projects()
    except Exception as e:
        raise HTTPException(status_code=502, detail=f"Jira error: {e}")


# ── Search ────────────────────────────────────────────────────────────────────

@router.get("/jira/search")
async def search_issues(
    jql: str = Query(..., description="JQL query string"),
    maxResults: int = Query(50, ge=1, le=100),
    startAt: int = Query(0, ge=0),
):
    client = _get_client()
    try:
        return await client.search_issues(jql=jql, max_results=maxResults, start_at=startAt)
    except Exception as e:
        raise HTTPException(status_code=502, detail=f"Jira search error: {e}")


# ── Single issue ──────────────────────────────────────────────────────────────

@router.get("/jira/{issue_key}")
async def get_jira_issue(issue_key: str):
    client = _get_client()
    try:
        raw = await client.get_issue(issue_key)
        parsed = client.parse_issue(raw)
        return {"raw": raw, "parsed": parsed}
    except Exception as e:
        raise HTTPException(status_code=502, detail=f"Jira error: {e}")


# ── Post coverage comment ─────────────────────────────────────────────────────

class PostCommentRequest(BaseModel):
    issueKey: str
    testCases: List[TestCase]
    provider: str = "groq"
    isAgentic: bool = False
    critiqueScore: Optional[int] = None


@router.post("/jira/comment")
async def post_coverage_comment(request: PostCommentRequest):
    client = _get_client()

    tc_dicts = [tc.model_dump() for tc in request.testCases]
    adf = JiraClient.build_coverage_comment(
        test_cases=tc_dicts,
        provider=request.provider,
        is_agentic=request.isAgentic,
        score=request.critiqueScore,
    )

    try:
        result = await client.add_comment(request.issueKey, adf)
        comment_id = result.get("id", "")
        comment_url = (
            f"{settings.JIRA_BASE_URL}/browse/{request.issueKey}?focusedCommentId={comment_id}"
            if settings.JIRA_BASE_URL else ""
        )
        return {
            "success": True,
            "commentId": comment_id,
            "commentUrl": comment_url,
            "issueKey": request.issueKey,
            "testCasesPosted": len(request.testCases),
        }
    except Exception as e:
        raise HTTPException(status_code=502, detail=f"Failed to post comment: {e}")

from fastapi import APIRouter, HTTPException
from app.models.test_case import GenerateRequest, GenerateResponse
from app.llm.factory import get_provider
from app.services.test_case_generator import TestCaseGenerator

router = APIRouter()


@router.post("/generate-testcases", response_model=GenerateResponse)
async def generate_test_cases(request: GenerateRequest):
    # Resolve story content
    if request.jiraIssueKey:
        from app.services.jira_client import JiraClient
        try:
            client = JiraClient()
            issue_data = await client.get_issue(request.jiraIssueKey)
            parsed = client.parse_issue(issue_data)
            title = parsed["title"]
            description = parsed["description"]
            acceptance_criteria = parsed["acceptanceCriteria"]
            jira_key = parsed["jiraIssueKey"]
        except ValueError as e:
            raise HTTPException(status_code=503, detail=f"Jira not configured: {e}")
        except Exception as e:
            raise HTTPException(status_code=502, detail=f"Jira API error: {e}")
    elif request.rawText:
        # Parse raw text: treat first line as title, rest as description
        lines = request.rawText.strip().splitlines()
        title = lines[0] if lines else "Untitled Story"
        description = "\n".join(lines[1:]) if len(lines) > 1 else request.rawText
        acceptance_criteria = request.acceptanceCriteria or ""
        jira_key = "STORY-0"
    elif request.title:
        title = request.title
        description = request.description or ""
        acceptance_criteria = request.acceptanceCriteria or ""
        jira_key = request.jiraIssueKey or "STORY-0"
    else:
        raise HTTPException(
            status_code=400,
            detail="Provide one of: jiraIssueKey, rawText, or title+description"
        )

    try:
        provider = get_provider(request.provider)
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))

    generator = TestCaseGenerator(provider)
    try:
        test_cases, raw_output = await generator.generate(
            title=title,
            description=description,
            acceptance_criteria=acceptance_criteria,
            jira_key=jira_key,
        )
    except ValueError as e:
        raise HTTPException(status_code=422, detail=str(e))
    except Exception as e:
        raise HTTPException(status_code=502, detail=f"LLM error: {e}")

    return GenerateResponse(
        testCases=test_cases,
        rawLLMOutput=raw_output,
        provider=provider.name,
        jiraStoryKey=jira_key,
    )

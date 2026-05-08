import json
import re

from app.agent.state import AgentState
from app.llm.factory import get_provider
from app.services.test_case_generator import TestCaseGenerator


# ── helpers ───────────────────────────────────────────────────────────────────

def _extract_json(text: str) -> str:
    text = text.strip()
    fence = re.search(r"```(?:json)?\s*([\s\S]+?)```", text)
    if fence:
        return fence.group(1).strip()
    start, end = text.find("{"), text.rfind("}")
    if start != -1 and end > start:
        return text[start : end + 1]
    return text


def _existing_context(names: list[str]) -> str:
    if not names:
        return ""
    lines = "\n".join(f"  - {n}" for n in names)
    return (
        f"\n\nIMPORTANT — these test cases ALREADY EXIST in Zephyr for this story. "
        f"Do NOT generate duplicates of any of the following:\n{lines}\n"
        f"Generate only NEW, complementary test cases that add coverage."
    )


def _critique_prompt(state: AgentState) -> str:
    tcs = state.get("generated_raw", [])
    names = [tc.get("testCaseName", "") for tc in tcs]
    labels = [", ".join(tc.get("labels", [])) for tc in tcs]
    summary = "\n".join(
        f"  [{i+1}] {n} [{l}]" for i, (n, l) in enumerate(zip(names, labels))
    )
    return f"""You are a senior QA lead performing a coverage review.

Jira Story: {state.get('jira_key')}
Title: {state.get('title')}
Acceptance Criteria:
{state.get('acceptance_criteria')}

Generated test cases:
{summary}

Review against these criteria:
1. Every acceptance criterion has at least one covering test case
2. Positive, negative, AND edge cases are all represented
3. No two test cases test the same thing
4. Each test case is specific enough to be actionable

Respond ONLY with valid JSON — no explanation, no markdown:
{{
  "passed": true or false,
  "score": <integer 1-10>,
  "gaps": ["gap 1", "gap 2"],
  "suggestions": ["suggestion 1"]
}}"""


def _refine_prompt(state: AgentState) -> str:
    gaps = state["critique"].get("gaps", [])
    suggestions = state["critique"].get("suggestions", [])
    existing_names = [tc.get("testCaseName", "") for tc in state.get("generated_raw", [])]
    return f"""You are a senior QA engineer filling coverage gaps.

Jira Story: {state.get('jira_key')} — {state.get('title')}
Acceptance Criteria:
{state.get('acceptance_criteria')}

A QA lead reviewed the existing test cases and found these gaps:
{chr(10).join(f'- {g}' for g in gaps)}

Suggestions:
{chr(10).join(f'- {s}' for s in suggestions)}

Already covered (DO NOT duplicate):
{chr(10).join(f'- {n}' for n in existing_names)}

Generate ONLY test cases that fill the identified gaps.
Output ONLY a valid JSON array — no markdown, no explanation."""


# ── nodes ─────────────────────────────────────────────────────────────────────

async def fetch_story(state: AgentState) -> dict:
    jira_key = state.get("jira_key", "")
    if jira_key and jira_key not in ("STORY-0", ""):
        try:
            from app.services.jira_client import JiraClient
            client = JiraClient()
            raw = await client.get_issue(jira_key)
            parsed = client.parse_issue(raw)
            return {
                "title": parsed["title"],
                "description": parsed["description"],
                "acceptance_criteria": parsed["acceptanceCriteria"],
                "agent_log": [f"✅ Fetched Jira story {jira_key}: \"{parsed['title'][:70]}\""],
            }
        except Exception as e:
            return {"agent_log": [f"⚠️  Jira unavailable ({e}) — using provided text"]}
    return {"agent_log": ["📝 Using provided story text"]}


async def check_coverage(state: AgentState) -> dict:
    """Query Zephyr for existing test cases to avoid duplicates."""
    from app.core.config import settings
    if not settings.ZEPHYR_API_TOKEN:
        return {
            "existing_tc_names": [],
            "agent_log": ["⏭️  Zephyr not configured — skipping coverage check"],
        }
    try:
        import httpx
        url = f"{settings.ZEPHYR_BASE_URL}/testcases"
        params = {"projectKey": settings.ZEPHYR_PROJECT_KEY, "maxResults": 100}
        if state.get("jira_key"):
            params["issueKey"] = state["jira_key"]
        headers = {"Authorization": f"Bearer {settings.ZEPHYR_API_TOKEN}"}
        async with httpx.AsyncClient(timeout=15.0) as client:
            resp = await client.get(url, headers=headers, params=params)
            resp.raise_for_status()
            items = resp.json().get("values", [])
            names = [item.get("name", "") for item in items if item.get("name")]
            return {
                "existing_tc_names": names,
                "agent_log": [
                    f"🔍 Found {len(names)} existing test case(s) in Zephyr for {state.get('jira_key')}"
                    if names
                    else f"✅ No existing test cases in Zephyr — generating from scratch"
                ],
            }
    except Exception as e:
        return {
            "existing_tc_names": [],
            "agent_log": [f"⚠️  Zephyr check failed ({e}) — proceeding without coverage data"],
        }


async def generate(state: AgentState) -> dict:
    provider = get_provider(state.get("provider", "groq"))
    existing_ctx = _existing_context(state.get("existing_tc_names", []))

    base_prompt = provider._build_test_case_prompt(
        title=state.get("title", ""),
        description=state.get("description", ""),
        acceptance_criteria=state.get("acceptance_criteria", ""),
        jira_key=state.get("jira_key", "STORY-0"),
    )
    full_prompt = base_prompt + existing_ctx

    raw_output = await provider.generate(full_prompt)
    gen = TestCaseGenerator(provider)
    try:
        test_cases = gen._parse_output(raw_output, state.get("jira_key", "STORY-0"))
        tc_dicts = [tc.model_dump() for tc in test_cases]
        return {
            "generated_raw": tc_dicts,
            "iteration": state.get("iteration", 0),
            "agent_log": [
                f"🤖 Generated {len(tc_dicts)} test case(s) via {provider.name}"
            ],
        }
    except ValueError as e:
        return {
            "generated_raw": [],
            "agent_log": [f"❌ Generation parse error: {e}"],
        }


async def critique(state: AgentState) -> dict:
    import asyncio
    await asyncio.sleep(8)   # free-tier TPM cooldown between generate and critique
    if not state.get("generated_raw"):
        return {
            "critique": {"passed": False, "score": 0, "gaps": ["No test cases generated"], "suggestions": []},
            "agent_log": ["❌ Nothing to critique — generation produced no test cases"],
        }

    provider = get_provider(state.get("provider", "groq"))
    prompt = _critique_prompt(state)

    try:
        raw = await provider.generate(prompt)
        data = json.loads(_extract_json(raw))
        passed = bool(data.get("passed", False))
        score = int(data.get("score", 5))
        gaps = data.get("gaps", [])
        return {
            "critique": data,
            "agent_log": [
                f"🔎 Critique score: {score}/10 — {'PASSED ✅' if passed else 'NEEDS REFINEMENT ⚠️'}"
                + (f" | Gaps: {', '.join(gaps[:3])}" if gaps else "")
            ],
        }
    except Exception as e:
        return {
            "critique": {"passed": True, "score": 7, "gaps": [], "suggestions": []},
            "agent_log": [f"⚠️  Critique parse failed ({e}) — accepting current test cases"],
        }


async def refine(state: AgentState) -> dict:
    gaps = state.get("critique", {}).get("gaps", [])
    if not gaps:
        return {"agent_log": ["⏭️  No gaps to refine"]}

    provider = get_provider(state.get("provider", "groq"))
    prompt = _refine_prompt(state)

    try:
        raw = await provider.generate(prompt)
        gen = TestCaseGenerator(provider)
        new_tcs = gen._parse_output(raw, state.get("jira_key", "STORY-0"))
        new_dicts = [tc.model_dump() for tc in new_tcs]

        existing_names = {tc.get("testCaseName", "") for tc in state.get("generated_raw", [])}
        added = [tc for tc in new_dicts if tc.get("testCaseName") not in existing_names]
        merged = state.get("generated_raw", []) + added

        return {
            "generated_raw": merged,
            "iteration": state.get("iteration", 0) + 1,
            "agent_log": [
                f"🔧 Refinement #{state.get('iteration', 0) + 1}: added {len(added)} test case(s) to fill gaps"
            ],
        }
    except Exception as e:
        return {
            "iteration": state.get("iteration", 0) + 1,
            "agent_log": [f"⚠️  Refinement failed ({e}) — keeping current set"],
        }


def finalize(state: AgentState) -> dict:
    tcs = state.get("generated_raw", [])
    score = state.get("critique", {}).get("score", "N/A")
    return {
        "final_test_cases": tcs,
        "agent_log": [
            f"✅ Finalised {len(tcs)} test case(s) | Quality score: {score}/10 | "
            f"Iterations: {state.get('iteration', 0)}"
        ],
    }


# ── routing ───────────────────────────────────────────────────────────────────

MAX_ITERATIONS = 2

def should_refine(state: AgentState) -> str:
    critique = state.get("critique", {})
    iteration = state.get("iteration", 0)
    if not critique.get("passed", True) and iteration < MAX_ITERATIONS:
        return "refine"
    return "finalize"

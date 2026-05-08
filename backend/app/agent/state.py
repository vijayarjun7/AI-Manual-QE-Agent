from typing import TypedDict, List, Annotated
from operator import add


class AgentState(TypedDict):
    # ── Input ─────────────────────────────────────────────────────────
    jira_key: str
    title: str
    description: str
    acceptance_criteria: str
    provider: str

    # ── Working memory ────────────────────────────────────────────────
    existing_tc_names: List[str]   # TC names already in Zephyr for this story
    generated_raw: List[dict]      # current set of parsed test cases
    critique: dict                 # {passed, score, gaps, suggestions}
    iteration: int                 # how many refine loops we've done

    # ── Output ────────────────────────────────────────────────────────
    final_test_cases: List[dict]

    # append-only across all nodes — LangGraph merges via operator.add
    agent_log: Annotated[List[str], add]

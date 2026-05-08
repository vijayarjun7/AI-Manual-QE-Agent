from langgraph.graph import StateGraph, END

from app.agent.state import AgentState
from app.agent.nodes import (
    fetch_story,
    check_coverage,
    generate,
    critique,
    refine,
    finalize,
    should_refine,
)


def build_graph() -> StateGraph:
    builder = StateGraph(AgentState)

    builder.add_node("fetch_story", fetch_story)
    builder.add_node("check_coverage", check_coverage)
    builder.add_node("generate", generate)
    builder.add_node("critique", critique)
    builder.add_node("refine", refine)
    builder.add_node("finalize", finalize)

    builder.set_entry_point("fetch_story")
    builder.add_edge("fetch_story", "check_coverage")
    builder.add_edge("check_coverage", "generate")
    builder.add_edge("generate", "critique")
    builder.add_conditional_edges(
        "critique",
        should_refine,
        {"refine": "refine", "finalize": "finalize"},
    )
    builder.add_edge("refine", "critique")
    builder.add_edge("finalize", END)

    return builder.compile()


# Singleton — compiled once at import time
qe_agent = build_graph()

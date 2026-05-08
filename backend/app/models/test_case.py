from pydantic import BaseModel, Field
from typing import List, Optional
from enum import Enum
import uuid


class Priority(str, Enum):
    HIGH = "High"
    MEDIUM = "Medium"
    LOW = "Low"


class Label(str, Enum):
    SMOKE = "smoke"
    REGRESSION = "regression"
    EDGE = "edge"


class Step(BaseModel):
    stepNumber: int
    description: str
    testData: Optional[str] = ""
    expectedResult: str


class TestCase(BaseModel):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    testCaseName: str
    objective: str
    preconditions: str
    priority: Priority
    steps: List[Step]
    labels: List[str] = []
    component: str
    jiraStoryKey: str
    zephyrId: Optional[str] = None
    version: int = 1


class GenerateRequest(BaseModel):
    rawText: Optional[str] = None
    jiraIssueKey: Optional[str] = None
    title: Optional[str] = None
    description: Optional[str] = None
    acceptanceCriteria: Optional[str] = None
    provider: Optional[str] = "groq"


class GenerateResponse(BaseModel):
    testCases: List[TestCase]
    rawLLMOutput: Optional[str] = None
    provider: str
    jiraStoryKey: str


class ZephyrSyncRequest(BaseModel):
    testCases: List[TestCase]
    projectKey: str


class ZephyrSyncResponse(BaseModel):
    synced: List[dict]
    failed: List[dict]
    total: int

from fastapi import APIRouter, HTTPException
from fastapi.responses import StreamingResponse, JSONResponse
from pydantic import BaseModel
from typing import List
import io

from app.models.test_case import TestCase
from app.services.export_service import export_csv, export_excel, export_json

router = APIRouter()


class ExportRequest(BaseModel):
    testCases: List[TestCase]
    format: str = "excel"  # excel | csv | json


@router.post("/export/csv")
async def export_csv_endpoint(request: ExportRequest):
    try:
        content = export_csv(request.testCases)
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

    filename = f"test_cases_{request.testCases[0].jiraStoryKey if request.testCases else 'export'}.csv"
    return StreamingResponse(
        io.BytesIO(content),
        media_type="text/csv",
        headers={"Content-Disposition": f'attachment; filename="{filename}"'},
    )


@router.post("/export/excel")
async def export_excel_endpoint(request: ExportRequest):
    try:
        content = export_excel(request.testCases)
    except RuntimeError as e:
        raise HTTPException(status_code=503, detail=str(e))
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

    filename = f"test_cases_{request.testCases[0].jiraStoryKey if request.testCases else 'export'}.xlsx"
    return StreamingResponse(
        io.BytesIO(content),
        media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        headers={"Content-Disposition": f'attachment; filename="{filename}"'},
    )


@router.post("/export/json")
async def export_json_endpoint(request: ExportRequest):
    try:
        content = export_json(request.testCases)
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

    filename = f"test_cases_{request.testCases[0].jiraStoryKey if request.testCases else 'export'}.json"
    return StreamingResponse(
        io.BytesIO(content),
        media_type="application/json",
        headers={"Content-Disposition": f'attachment; filename="{filename}"'},
    )

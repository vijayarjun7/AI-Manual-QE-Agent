from fastapi import APIRouter, HTTPException
from app.models.test_case import ZephyrSyncRequest, ZephyrSyncResponse
from app.services.zephyr_client import ZephyrClient
from app.core.config import settings

router = APIRouter()


@router.post("/zephyr/sync", response_model=ZephyrSyncResponse)
async def sync_to_zephyr(request: ZephyrSyncRequest):
    try:
        client = ZephyrClient()
    except ValueError as e:
        raise HTTPException(status_code=503, detail=f"Zephyr not configured: {e}")

    result = await client.sync_test_cases(request.testCases, request.projectKey)
    return ZephyrSyncResponse(**result)


@router.get("/zephyr/status")
async def zephyr_status():
    configured = bool(settings.ZEPHYR_API_TOKEN and settings.ZEPHYR_PROJECT_KEY)
    return {
        "configured": configured,
        "baseUrl": settings.ZEPHYR_BASE_URL if configured else None,
        "projectKey": settings.ZEPHYR_PROJECT_KEY if configured else None,
    }

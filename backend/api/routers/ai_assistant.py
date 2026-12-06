import logging

from fastapi import APIRouter, Depends, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from fastapi.routing import APIRoute

from api.dependencies import get_current_admin
from api.schemas import AIChatRequest
from services import ai_assistant, ai_executor


logger = logging.getLogger("nivus.api.ai_assistant")


class PrivateChatRoute(APIRoute):
    def get_route_handler(self):
        handle = super().get_route_handler()

        async def private_response(request: Request):
            try:
                response = await handle(request)
            except RequestValidationError:
                response = JSONResponse(
                    status_code=422,
                    content={"detail": {"code": "invalid_chat_request", "message": "Confira o texto, os anexos e os limites da solicitação."}},
                )
            response.headers["Cache-Control"] = "no-store"
            return response

        return private_response


router = APIRouter(prefix="/api/ai/assistant", tags=["ai-assistant"], route_class=PrivateChatRoute)


@router.get("/providers")
def get_providers(admin: str = Depends(get_current_admin)):
    return ai_assistant.list_ready_providers(admin)


@router.post("/chat")
def chat(payload: AIChatRequest, admin: str = Depends(get_current_admin)):
    try:
        return ai_assistant.chat(payload, admin)
    except (ai_assistant.AssistantError, ai_executor.InferenceRequestError) as error:
        logger.info("Assistant request ended: %s.", error.code)
        return JSONResponse(
            status_code=error.http_status,
            content={"detail": {"code": error.code, "message": error.public_message}},
        )

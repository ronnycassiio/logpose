"""
Endpoint para listar modelos disponíveis do Gemini.
Usa httpx para chamar a API REST diretamente (sem SDK).
"""
from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
import httpx

from api.auth.deps import require_role
from database.models.admin import UserRole

router = APIRouter(prefix="/gemini", tags=["gemini"])

GEMINI_MODELS_URL = "https://generativelanguage.googleapis.com/v1beta/models"


class GeminiModelRequest(BaseModel):
    api_key: str


@router.post("/models")
async def list_gemini_models(
    payload: GeminiModelRequest,
    _=Depends(require_role(UserRole.owner, UserRole.admin)),
):
    """Lista modelos disponíveis para a API Key fornecida."""
    try:
        async with httpx.AsyncClient(timeout=10) as client:
            resp = await client.get(GEMINI_MODELS_URL, headers={"x-goog-api-key": payload.api_key})

        if resp.status_code != 200:
            raise HTTPException(status_code=400, detail="API Key inválida ou erro na API do Google")

        data = resp.json()
        result = []
        for model in data.get("models", []):
            methods = model.get("supportedGenerationMethods", [])
            if "generateContent" in methods:
                name = model.get("name", "")
                result.append({
                    "id": name.replace("models/", ""),
                    "name": model.get("displayName", name),
                    "description": model.get("description", ""),
                })
        return result
    except httpx.HTTPError as exc:
        raise HTTPException(status_code=502, detail="Erro ao conectar com a API do Google") from exc

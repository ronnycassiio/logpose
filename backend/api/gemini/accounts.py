from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from pydantic import BaseModel
from datetime import datetime

from database.core.connection import get_db
from database.models.gemini_account import GeminiAccount
from api.auth.deps import require_role
from database.models.admin import UserRole

router = APIRouter(prefix="/gemini", tags=["gemini"])


class GeminiAccountCreate(BaseModel):
    name: str
    api_key: str
    model: str = "gemini-2.0-flash-lite"


class GeminiAccountUpdate(BaseModel):
    model: str


class GeminiAccountResponse(BaseModel):
    id: int
    name: str
    key_suffix: str
    model: str
    created_at: datetime | None = None

    class Config:
        from_attributes = True


@router.get("/accounts", response_model=list[GeminiAccountResponse])
def list_accounts(
    db: Session = Depends(get_db),
    _=Depends(require_role(UserRole.owner, UserRole.admin)),
):
    return db.query(GeminiAccount).order_by(GeminiAccount.id.desc()).all()


@router.post("/accounts", response_model=GeminiAccountResponse, status_code=201)
def create_account(
    payload: GeminiAccountCreate,
    db: Session = Depends(get_db),
    _=Depends(require_role(UserRole.owner, UserRole.admin)),
):
    account = GeminiAccount(
        name=payload.name,
        api_key=payload.api_key,
        model=payload.model,
    )
    db.add(account)
    db.commit()
    db.refresh(account)
    return account


@router.patch("/accounts/{account_id}", response_model=GeminiAccountResponse)
def update_account_model(
    account_id: int,
    payload: GeminiAccountUpdate,
    db: Session = Depends(get_db),
    _=Depends(require_role(UserRole.owner, UserRole.admin)),
):
    account = db.query(GeminiAccount).filter(GeminiAccount.id == account_id).first()
    if not account:
        raise HTTPException(status_code=404, detail="Conta Gemini não encontrada")
    account.model = payload.model
    db.commit()
    db.refresh(account)
    return account


@router.delete("/accounts/{account_id}", status_code=204)
def delete_account(
    account_id: int,
    db: Session = Depends(get_db),
    _=Depends(require_role(UserRole.owner, UserRole.admin)),
):
    account = db.query(GeminiAccount).filter(GeminiAccount.id == account_id).first()
    if not account:
        raise HTTPException(status_code=404, detail="Conta Gemini não encontrada")
    db.delete(account)
    db.commit()

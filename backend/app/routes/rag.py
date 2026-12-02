from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from sqlalchemy.orm import Session

from app.core.deps import get_current_active_user
from app.database.connection import get_db
from app.models.models import User
from app.rag.chatbot import rag_chatbot

router = APIRouter()


class ChatRequest(BaseModel):
    query: str


class ChatResponse(BaseModel):
    response: str


@router.post("/chat", response_model=ChatResponse)
async def chat_with_assistant(
    request: ChatRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    try:
        reply = await rag_chatbot.chat(request.query, current_user.id, db=db)
        return ChatResponse(response=reply)
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"RAG Engine error: {str(e)}")


@router.post("/recommend")
async def recommend_jobs_via_rag(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    reply = await rag_chatbot.chat(
        "Please recommend 3 jobs that strongly match my profile and explain why.",
        current_user.id,
        db=db,
    )
    return {"recommendation_text": reply}


@router.post("/interview")
async def generate_mock_interview(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    reply = await rag_chatbot.chat(
        "Generate 5 technical interview questions tailored exactly to the weakest points on my resume.",
        current_user.id,
        db=db,
    )
    return {"interview_questions_text": reply}

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from app.config.settings import settings
from app.database.connection import engine, Base, ensure_schema_updates
from app.routes import auth, users, resume, jobs, matching, rag, chat, analytics, realtime
from app.middleware.security import SecurityHeadersMiddleware

# Create DB tables and apply idempotent column updates.
Base.metadata.create_all(bind=engine)
ensure_schema_updates()

app = FastAPI(
    title=settings.PROJECT_NAME,
    version=settings.PROJECT_VERSION,
    description="AI-powered Resume Analyzer & Job Matching Platform Backend",
)

# Set up CORS
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],  # For production, restrict this to specific origins
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)
app.add_middleware(SecurityHeadersMiddleware)

# API Routers
app.include_router(auth.router, prefix="/api/v1/auth", tags=["Authentication"])
app.include_router(users.router, prefix="/api/v1/users", tags=["Users & Profile"])
app.include_router(resume.router, prefix="/api/v1/resume", tags=["Resume"])
app.include_router(jobs.router, prefix="/api/v1/jobs", tags=["Jobs"])
app.include_router(matching.router, prefix="/api/v1/match", tags=["Matching & ATS"])
app.include_router(rag.router, prefix="/api/v1/rag", tags=["RAG Chatbot"])
app.include_router(chat.router, prefix="/api/v1/chat", tags=["Career Copilot"])
app.include_router(analytics.router, prefix="/api/v1/analytics", tags=["Analytics Insights"])
app.include_router(realtime.router, tags=["WebSockets"])


@app.get("/")
def read_root():
    return {"message": "Welcome to IntelliResume API", "docs_url": "/docs"}

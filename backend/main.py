
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.routes.upload import router as upload_router
from app.routes.projects import router as projects_router
from app.routes.analysis import router as analysis_router
from app.routes.analyses import router as analyses_router
from app.routes.bugs import router as bugs_router
from app.routes.dashboard import router as dashboard_router
from app.routes.health import router as health_router
from app.routes.insights import router as insights_router


app = FastAPI(
    title="BugSense AI API",
    description="AI-powered Code Intelligence and Automated Debugging Platform",
    version="1.0.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:5173",
        "http://127.0.0.1:5173",
        "http://localhost:5174",
        "http://127.0.0.1:5174",
    ],
    allow_origin_regex=r"https://.*\.vercel\.app",
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(upload_router)
app.include_router(projects_router)
app.include_router(analysis_router)
app.include_router(analyses_router)
app.include_router(bugs_router)
app.include_router(dashboard_router)
app.include_router(health_router)
app.include_router(insights_router)


@app.get("/")
def root():
    return {
        "message": "Welcome to BugSense AI API",
        "status": "running",
    }


@app.get("/api/health")
def health_check():
    return {
        "status": "healthy",
        "message": "BugSense AI backend is connected",
    }

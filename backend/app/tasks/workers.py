from app.tasks.celery_app import celery_app
from app.services.ats_service import calculate_ats_score
from app.database.connection import SessionLocal
from app.models.models import Resume, Job, Match
import json

@celery_app.task(bind=True, max_retries=3)
def process_resume_parsing(self, resume_id: int):
    # This task simulates heavy parsing and ATS analysis running in background
    pass

@celery_app.task(bind=True)
def generate_recommendations_batch(self):
    # Scheduled task to periodically update matches for top candidates
    pass

@celery_app.task(bind=True)
def async_ats_scoring(self, resume_id: int, job_id: int):
    db = SessionLocal()
    try:
        resume = db.query(Resume).filter(Resume.id == resume_id).first()
        job = db.query(Job).filter(Job.id == job_id).first()
        
        if not resume or not job:
            return "Failed to find entities"
            
        req_skills = json.loads(job.required_skills) if job.required_skills else []
        score_data = calculate_ats_score(resume.raw_text, job.description, req_skills)
        
        # Save or update Match
        match = db.query(Match).filter(Match.resume_id == resume.id, Match.job_id == job.id).first()
        if not match:
            match = Match(resume_id=resume.id, job_id=job.id)
            db.add(match)
            
        match.ats_score = float(score_data["ats_score"])
        match.matched_skills = json.dumps(score_data["matched_skills"])
        match.missing_skills = json.dumps(score_data["missing_skills"])
        db.commit()
        return {"status": "Complete", "score": score_data["ats_score"]}
    except Exception as exc:
        db.rollback()
        raise self.retry(exc=exc, countdown=60)
    finally:
        db.close()

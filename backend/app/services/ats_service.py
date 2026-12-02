from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.metrics.pairwise import cosine_similarity
from app.services.nlp_service import preprocess_text, extract_skills
from typing import Dict, List, Any

def calculate_ats_score(resume_text: str, job_description: str, job_required_skills: List[str]) -> Dict[str, Any]:
    # Ensure text is preprocessed
    processed_resume = preprocess_text(resume_text)
    processed_job = preprocess_text(job_description)
    
    # 1. Cosine Similarity between TF-IDF representations
    vectorizer = TfidfVectorizer()
    try:
        tfidf_matrix = vectorizer.fit_transform([processed_job, processed_resume])
        cosine_sim = float(cosine_similarity(tfidf_matrix[0:1], tfidf_matrix[1:2])[0][0])
    except Exception:
        cosine_sim = 0.0

    # 2. Skill Matching
    resume_skills = extract_skills(resume_text)
    
    # Lowercase required skills for matching
    required_skills_lower = [s.lower() for s in job_required_skills]
    
    matched_skills = [skill for skill in resume_skills if skill.lower() in required_skills_lower]
    missing_skills = [skill for skill in required_skills_lower if skill not in [s.lower() for s in resume_skills]]
    
    # Skill match score calculation
    skill_score = 0
    if required_skills_lower:
        skill_score = len(matched_skills) / len(required_skills_lower)
        
    # Final ATS Score Calculation (Weighted: 60% TF-IDF, 40% Skills)
    ats_score = (cosine_sim * 60) + (skill_score * 40)
    
    # Create improvement suggestions based on missing skills
    suggestions = []
    if missing_skills:
        suggestions.append(f"Consider adding these missing keywords/skills to your resume: {', '.join(missing_skills)}")
        
    if cosine_sim < 0.5:
        suggestions.append("Your resume content differs significantly from the job description context. Try aligning your experience descriptions with the job responsibilities.")
        
    return {
        "ats_score": round(float(ats_score), 2),
        "cosine_similarity": round(float(cosine_sim), 2),
        "skill_match_score": round(float(skill_score), 2),
        "matched_skills": matched_skills,
        "missing_skills": missing_skills,
        "improvement_suggestions": suggestions
    }

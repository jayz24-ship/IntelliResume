import os
from typing import Dict, Any, List
import json
import httpx # Use async httpx for fetching api if no SDK, but usually openai SDK is better. Doing raw requesting for fallback.
# For production we would use `import openai` but we want to avoid breaking if not installed initially.

class OpenAIService:
    def __init__(self):
        self.api_key = os.getenv("OPENAI_API_KEY")
        self.base_url = "https://api.openai.com/v1/chat/completions"

    async def generate_feedback(self, resume_text: str) -> Dict[str, Any]:
        if not self.api_key:
            return {"feedback": "OpenAI API Key not set. Mock feedback generated."}
            
        prompt = f"Analyze the following resume and provide ATS optimization tips, grammar improvement, formatting suggestions, and skill recommendations. Output in JSON format.\n\nRESUME:\n{resume_text}"
        
        headers = {
            "Authorization": f"Bearer {self.api_key}",
            "Content-Type": "application/json"
        }
        
        payload = {
            "model": "gpt-4o",
            "response_format": {"type": "json_object"},
            "messages": [
                {"role": "system", "content": "You are an expert AI Resume Analyst."},
                {"role": "user", "content": prompt}
            ]
        }
        
        async with httpx.AsyncClient() as client:
            try:
                response = await client.post(self.base_url, headers=headers, json=payload, timeout=30.0)
                response.raise_for_status()
                data = response.json()
                content = json.loads(data['choices'][0]['message']['content'])
                return content
            except Exception as e:
                return {"error": str(e), "feedback": "Failed to generate AI feedback."}
                
    async def generate_interview_questions(self, role: str, skills: List[str]) -> List[str]:
        if not self.api_key:
            return ["Tell me about your experience.", "What are your strengths?", "Where do you see yourself in 5 years?"]
            
        prompt = f"Generate 5 interview questions for a {role} who claims the following skills: {', '.join(skills)}. Include technical and behavioral questions."
        
        headers = {
            "Authorization": f"Bearer {self.api_key}",
            "Content-Type": "application/json"
        }
        
        payload = {
            "model": "gpt-4o",
            "messages": [
                {"role": "system", "content": "You are an expert Technical Interviewer."},
                {"role": "user", "content": prompt}
            ]
        }
        
        async with httpx.AsyncClient() as client:
            try:
                response = await client.post(self.base_url, headers=headers, json=payload, timeout=30.0)
                return response.json()['choices'][0]['message']['content'].split('\n')
            except Exception:
                return []

openai_service = OpenAIService()

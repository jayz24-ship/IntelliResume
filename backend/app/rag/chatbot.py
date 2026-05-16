from app.vector.qdrant_service import qdrant_db
from app.ml.openai_service import openai_service
from app.services.matching_service import get_embedding
import httpx
import os

class CareerAssistantRAG:
    """
    RAG Pipeline for AI Career Assistant.
    Retrieves context from Qdrant Vector DB and augments LLM generation.
    """
    def __init__(self):
        self.api_key = os.getenv("OPENAI_API_KEY")
        
    async def chat(self, user_query: str, user_id: int):
        # 1. Embed query
        query_vector = get_embedding(user_query)
        
        # 2. Retrieve relevant context (resumes or jobs) from Vector DB
        # Searching jobs as context to help recommend jobs or career paths
        relevant_jobs = qdrant_db.search_similar(query_vector, entity_type="job", limit=3)
        
        context_text = ""
        for hit in relevant_jobs:
            context_text += f"---\n{hit.payload.get('text', '')}\n"
            
        # 3. Construct Augmented Prompt
        augmented_prompt = f"""
        You are an expert AI Career Assistant and Resume Coach.
        Use the following retrieved job context to help answer the user's career query.
        
        RETRIEVED JOBS CONTEXT:
        {context_text}
        
        USER QUERY:
        {user_query}
        
        Provide a helpful, actionable response based on the context and your expertise.
        """
        
        # 4. Generate Response via LLM
        if not self.api_key:
            return "This is a mock RAG response. OpenAI API key is missing. Found context: " + str(len(relevant_jobs)) + " jobs."
            
        headers = {
            "Authorization": f"Bearer {self.api_key}",
            "Content-Type": "application/json"
        }
        
        payload = {
            "model": "gpt-4o",
            "messages": [
                {"role": "system", "content": "You are a helpful career guidance AI."},
                {"role": "user", "content": augmented_prompt}
            ]
        }
        
        async with httpx.AsyncClient() as client:
            try:
                response = await client.post("https://api.openai.com/v1/chat/completions", headers=headers, json=payload, timeout=30.0)
                return response.json()['choices'][0]['message']['content']
            except Exception as e:
                return f"Error connecting to LLM: {str(e)}"

rag_chatbot = CareerAssistantRAG()

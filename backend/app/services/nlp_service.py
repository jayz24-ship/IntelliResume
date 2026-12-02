import spacy
import nltk
from nltk.corpus import stopwords
from nltk.tokenize import word_tokenize
from nltk.stem import WordNetLemmatizer
import re
from typing import List, Dict

# Ensure you have 'en_core_web_sm' installed for spacy: python -m spacy download en_core_web_sm
# And nltk packages: punkt, stopwords, wordnet
try:
    nlp = spacy.load('en_core_web_sm')
except OSError:
    print("Downloading spacy model...")
    from spacy.cli import download
    download("en_core_web_sm")
    nlp = spacy.load('en_core_web_sm')

# Predefined tech skills list for ATS and job ingestion extraction
COMMON_SKILLS = [
    "python", "java", "javascript", "typescript", "react", "next.js", "node", "node.js",
    "sql", "postgresql", "mysql", "mongodb", "redis", "qdrant", "graphql", "rest api",
    "docker", "kubernetes", "terraform", "aws", "gcp", "azure", "linux", "ci/cd", "git",
    "machine learning", "deep learning", "nlp", "llm", "rag", "pytorch", "tensorflow",
    "scikit-learn", "pandas", "numpy", "spark", "kafka", "airflow",
    "fastapi", "django", "flask", "spring boot", "c++", "rust", "ruby", "go", "php",
    "html", "css", "tailwind", "vue", "angular", "agile", "scrum"
]

def preprocess_text(text: str) -> str:
    # Lowercase
    text = text.lower()
    # Remove special characters
    text = re.sub(r'[^a-zA-Z0-9\s]', ' ', text)
    # Tokenize
    try:
        tokens = word_tokenize(text)
    except LookupError:
        nltk.download('punkt')
        try:
            tokens = word_tokenize(text)
        except LookupError:
            nltk.download('punkt_tab')
            tokens = word_tokenize(text)
    
    # Remove stopwords
    try:
        stop_words = set(stopwords.words('english'))
    except LookupError:
        nltk.download('stopwords')
        stop_words = set(stopwords.words('english'))
        
    tokens = [w for w in tokens if not w in stop_words]
    
    # Lemmatize
    try:
        lemmatizer = WordNetLemmatizer()
        tokens = [lemmatizer.lemmatize(w) for w in tokens]
    except LookupError:
        nltk.download('wordnet')
        lemmatizer = WordNetLemmatizer()
        tokens = [lemmatizer.lemmatize(w) for w in tokens]
        
    return ' '.join(tokens)

def extract_skills(text: str) -> List[str]:
    text_processed = text.lower()
    extracted = []

    for skill in COMMON_SKILLS:
        pattern = r'(?<![a-z0-9])' + re.escape(skill) + r'(?![a-z0-9])'
        if re.search(pattern, text_processed):
            extracted.append(skill)

    return sorted(set(extracted))

def extract_email(text: str) -> str | None:
    email_pattern = r'[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}'
    match = re.search(email_pattern, text)
    return match.group(0) if match else None

def extract_phone(text: str) -> str | None:
    # A basic phone number regex for illustration
    phone_pattern = r'\b(?:\+?\d{1,3}[-.\s]?)?\(?\d{3}\)?[-.\s]?\d{3}[-.\s]?\d{4}\b'
    match = re.search(phone_pattern, text)
    return match.group(0) if match else None

def extract_education(text: str) -> List[str]:
    # Placeholder for more complex education extraction
    # Normally we look for 'University', 'College', 'Bachelor', 'Master'
    education_terms = ['bachelor', 'master', 'phd', 'university', 'college', 'b.sc', 'm.sc', 'b.tech']
    doc = nlp(text)
    education_sentences = []
    for sent in doc.sents:
        if any(term in sent.text.lower() for term in education_terms):
            education_sentences.append(sent.text.strip())
    return education_sentences

def extract_experience(text: str) -> List[str]:
    # Placeholder for experience extraction
    doc = nlp(text)
    experience_sents = []
    terms = ['experience', 'worked', 'engineer', 'developer', 'manager', 'years']
    for sent in doc.sents:
        if any(term in sent.text.lower() for term in terms):
            experience_sents.append(sent.text.strip())
            
    return experience_sents[:5] # Limit returning too many sentences

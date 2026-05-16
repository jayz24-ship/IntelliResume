import pdfplumber
import PyPDF2
import docx
import io

def parse_pdf(file_content: bytes) -> str:
    text = ""
    try:
        # Using pdfplumber for better extraction
        with pdfplumber.open(io.BytesIO(file_content)) as pdf:
            for page in pdf.pages:
                page_text = page.extract_text()
                if page_text:
                    text += page_text + "\n"
    except Exception as e:
        # Fallback to PyPDF2
        try:
            reader = PyPDF2.PdfReader(io.BytesIO(file_content))
            for page in reader.pages:
                text += page.extract_text() + "\n"
        except Exception as e2:
            raise ValueError(f"Could not parse PDF: {str(e2)}")
    return text

def parse_docx(file_content: bytes) -> str:
    try:
        doc = docx.Document(io.BytesIO(file_content))
        text = "\n".join([para.text for para in doc.paragraphs])
        return text
    except Exception as e:
        raise ValueError(f"Could not parse DOCX: {str(e)}")

def extract_text_from_file(filename: str, file_content: bytes) -> str:
    if filename.lower().endswith('.pdf'):
        return parse_pdf(file_content)
    elif filename.lower().endswith(('.docx', '.doc')):
        return parse_docx(file_content)
    else:
        raise ValueError("Unsupported file format. Please upload PDF or DOCX.")

from io import BytesIO
from subprocess import run, PIPE, DEVNULL
from shutil import which
from zipfile import ZipFile

from docx import Document
from pypdf import PdfReader


def extract_resume_text(filename: str, content: bytes) -> str:
    name = filename.lower()
    if name.endswith(".pdf"):
        try:
            text = "\n".join(page.extract_text() or "" for page in PdfReader(BytesIO(content)).pages).strip()
            if text:
                return text
        except Exception:
            if not which("pdftotext"):
                raise
        if which("pdftotext"):
            result = run(["pdftotext", "-", "-"], input=content, stdout=PIPE, stderr=DEVNULL, timeout=20, check=True)
            return result.stdout.decode("utf8", errors="replace").strip()
        return ""
    if name.endswith(".docx"):
        with ZipFile(BytesIO(content)) as archive:
            if sum(entry.file_size for entry in archive.infolist()) > 100 * 1024 * 1024:
                raise ValueError("Document expands beyond the supported size.")
        document = Document(BytesIO(content))
        parts = [document]
        for section in document.sections:
            parts.extend([section.header, section.footer])
        return "\n".join(p.text for part in parts for p in part._element.xpath(".//w:p")
                         if p.text and p.text.strip()).strip()
    raise ValueError("Only PDF and DOCX resumes are supported")

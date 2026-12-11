import os
from dotenv import load_dotenv

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
load_dotenv(os.path.join(BASE_DIR, ".env"))

DATA_DIR = os.path.join(BASE_DIR, 'data')
MEDICINES_CSV_PATH = os.path.join(DATA_DIR, 'medicines.csv')

# Firebase Admin credentials:
# Prefer FIREBASE_SERVICE_ACCOUNT_JSON (inline JSON for PaaS like Render),
# FIREBASE_CREDENTIALS_PATH / GOOGLE_APPLICATION_CREDENTIALS (local/VM file path outside git),
# or Application Default Credentials / Workload Identity in GCP environments.
FIREBASE_CREDENTIALS_PATH = (
    os.environ.get("FIREBASE_CREDENTIALS_PATH")
    or os.environ.get("GOOGLE_APPLICATION_CREDENTIALS")
)
FIREBASE_SERVICE_ACCOUNT_JSON = os.environ.get("FIREBASE_SERVICE_ACCOUNT_JSON")
FIREBASE_STORAGE_BUCKET = os.environ.get("FIREBASE_STORAGE_BUCKET", "quickmeds57.appspot.com")
FIREBASE_UPLOAD_BUCKET = os.environ.get("FIREBASE_UPLOAD_BUCKET", "quickmeds57.firebasestorage.app")

GEMINI_API_KEY = os.environ.get("GEMINI_API_KEY")


def get_gemini_api_key() -> str | None:
    """Returns the configured Gemini API key from environment, ignoring placeholders."""
    val = (os.environ.get("GEMINI_API_KEY") or GEMINI_API_KEY or "").strip()
    if not val or val.startswith("your_") or val.endswith("_here"):
        return None
    return val


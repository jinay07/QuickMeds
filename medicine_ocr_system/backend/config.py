import os
from dotenv import load_dotenv

BASE_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
load_dotenv(os.path.join(BASE_DIR, "backend", ".env"))

DATA_DIR = os.path.join(BASE_DIR, 'data')
MEDICINES_CSV_PATH = os.path.join(DATA_DIR, 'medicines.csv')
FIREBASE_KEY_PATH = os.path.join(BASE_DIR, 'firebase', 'medicines_ocr_key.json')
GEMINI_API_KEY = os.environ.get("GEMINI_API_KEY")


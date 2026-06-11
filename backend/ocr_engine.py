"""
ocr_engine.py — Dual-mode OCR dispatcher.

MODE 1 — Gemini Vision API  (USE_GEMINI_OCR=true, set on Render)
  Zero local RAM. Sends image to Google's servers. Used in production on
  Render free tier where PyTorch cannot fit within the 512MB memory limit.

MODE 2 — EasyOCR subprocess  (USE_GEMINI_OCR not set / false, default)
  Runs EasyOCR in a completely isolated subprocess so PyTorch never loads
  into the main Flask process. Used for local development and on servers
  with >= 1GB RAM.

Both modes return the same dict format so the rest of the pipeline
(text_cleaner → fuzzy_matcher → firebase lookup) is 100% identical.
"""

import os
import sys
import json
import subprocess

# ── Mode selector ──────────────────────────────────────────────────────────────
# Set USE_GEMINI_OCR=true in Render environment variables.
# Leave unset (or set to false) for local development to use EasyOCR.
_USE_GEMINI = os.environ.get("USE_GEMINI_OCR", "false").lower() in ("true", "1", "yes")

if _USE_GEMINI:
    print("[OCREngine] Mode: Gemini Vision API (zero local RAM)")
else:
    print("[OCREngine] Mode: EasyOCR subprocess")


# ── EasyOCR subprocess path ────────────────────────────────────────────────────

def _run_easyocr_worker(image_bytes: bytes) -> dict:
    """
    Spawns ocr_worker.py as a fresh subprocess.

    Why subprocess? PyTorch + EasyOCR require ~420MB RAM.
    Flask + Firebase takes ~100MB. Running both in the same process
    exceeds Render free tier's 512MB limit. A subprocess isolates the
    memory so only peak combined usage (not sustained) approaches the limit.
    Use this only on servers with >= 1GB RAM.
    """
    worker_script = os.path.join(
        os.path.dirname(os.path.abspath(__file__)),
        'ocr_worker.py'
    )

    try:
        result = subprocess.run(
            [sys.executable, worker_script],
            input=image_bytes,
            capture_output=True,
            timeout=180
        )

        if result.stderr:
            for line in result.stderr.decode('utf-8', errors='replace').splitlines():
                print(f"[OCRWorker] {line}")

        if result.returncode != 0 and not result.stdout:
            stderr = result.stderr.decode('utf-8', errors='replace')
            raise RuntimeError(f"OCR worker failed (exit {result.returncode}): {stderr[:400]}")

        stdout = result.stdout.decode('utf-8', errors='replace').strip()
        if not stdout:
            raise RuntimeError("OCR worker returned empty output")

        data = json.loads(stdout)
        if "error" in data:
            raise RuntimeError(f"OCR worker error: {data['error']}")

        return data

    except subprocess.TimeoutExpired:
        raise RuntimeError("OCR timed out after 3 minutes. Try a smaller/clearer image.")
    except json.JSONDecodeError as e:
        raise RuntimeError(f"OCR worker returned invalid JSON: {e}")


# ── Gemini Vision path ─────────────────────────────────────────────────────────

def _run_gemini_ocr(image_bytes: bytes) -> dict:
    """Delegates to gemini_ocr.gemini_extract_text()."""
    from gemini_ocr import gemini_extract_text
    return gemini_extract_text(image_bytes)


# ── Public interface ───────────────────────────────────────────────────────────

class OCREngine:
    """
    Drop-in replacement for the old OCREngine class.
    Routes extract_text() to Gemini or EasyOCR based on USE_GEMINI_OCR env var.
    """

    def extract_text(self, image_path_or_bytes) -> dict:
        if isinstance(image_path_or_bytes, str):
            with open(image_path_or_bytes, 'rb') as f:
                image_bytes = f.read()
        else:
            image_bytes = image_path_or_bytes

        if _USE_GEMINI:
            return _run_gemini_ocr(image_bytes)
        else:
            return _run_easyocr_worker(image_bytes)


# Singleton — lightweight, no models loaded at startup regardless of mode
_ocr_engine = OCREngine()


def get_ocr_engine() -> OCREngine:
    return _ocr_engine

import os
import sys
import json
import subprocess


def _run_ocr_worker(image_bytes: bytes) -> dict:
    """
    Spawns ocr_worker.py as a fresh subprocess.

    WHY a subprocess?
    -----------------
    Render Free Tier = 512MB RAM limit.
    PyTorch + EasyOCR alone consume ~380MB when loaded into RAM.
    Flask + Firebase + FuzzyMatcher consume ~100MB.
    Loading both in the same process = ~480-550MB → SIGKILL (OOM).

    By running EasyOCR in a separate process:
      - The main Flask process never imports PyTorch → stays ~100MB
      - The subprocess loads PyTorch + EasyOCR → peaks at ~380MB
      - After the subprocess exits, ALL memory is freed
      - Combined OS-level peak: ~480MB → safely under the 512MB limit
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
            timeout=180  # 3-minute timeout per scan
        )

        # Always print subprocess stderr (has EasyOCR verbose logs)
        if result.stderr:
            for line in result.stderr.decode('utf-8', errors='replace').splitlines():
                print(f"[OCRWorker] {line}")

        if result.returncode != 0 and not result.stdout:
            stderr = result.stderr.decode('utf-8', errors='replace')
            raise RuntimeError(f"OCR worker process failed (exit {result.returncode}): {stderr[:500]}")

        stdout = result.stdout.decode('utf-8', errors='replace').strip()
        if not stdout:
            raise RuntimeError("OCR worker returned empty output — likely crashed silently")

        data = json.loads(stdout)

        if "error" in data:
            tb = data.get("traceback", "")
            raise RuntimeError(f"OCR worker error: {data['error']}\n{tb}")

        return data

    except subprocess.TimeoutExpired:
        raise RuntimeError("OCR processing timed out after 3 minutes. Try a smaller or clearer image.")
    except json.JSONDecodeError as e:
        raise RuntimeError(f"OCR worker returned invalid JSON: {e}")


class OCREngine:
    """
    Thin wrapper that delegates to _run_ocr_worker().
    Maintains the same interface as before (extract_text) for drop-in compatibility.
    """
    def extract_text(self, image_path_or_bytes):
        if isinstance(image_path_or_bytes, str):
            with open(image_path_or_bytes, 'rb') as f:
                image_bytes = f.read()
        else:
            image_bytes = image_path_or_bytes

        return _run_ocr_worker(image_bytes)


# Singleton — no models loaded here, no memory cost at startup
_ocr_engine = OCREngine()


def get_ocr_engine() -> OCREngine:
    return _ocr_engine

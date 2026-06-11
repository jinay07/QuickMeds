"""
gemini_ocr.py — Gemini Vision API OCR (zero local RAM).

Used on Render (512MB free tier) where PyTorch/EasyOCR cannot fit in memory.
Returns the same dict format as ocr_worker.py so the rest of the pipeline
(text_cleaner → fuzzy_matcher) works identically for both codepaths.

Model: gemini-3.5-flash (same as the chatbot, consistent API key usage).
EasyOCR remains in the codebase (ocr_worker.py) and works when running
locally or on a server with enough RAM (>= 1GB).
"""
import os
import base64
import json
import time
import requests


def gemini_extract_text(image_bytes: bytes) -> dict:
    """
    Sends image to Gemini Vision, extracts all text fragments.

    Returns:
        {
            "dimensions": {"width": 0, "height": 0},
            "results": [{"text": str, "confidence": float, "bbox": list}]
        }
    """
    api_key = os.environ.get("GEMINI_API_KEY")
    if not api_key:
        raise RuntimeError("GEMINI_API_KEY environment variable not set")

    # Detect MIME type from magic bytes
    if image_bytes[:3] == b'\xff\xd8\xff':
        mime_type = "image/jpeg"
    elif image_bytes[:8] == b'\x89PNG\r\n\x1a\n':
        mime_type = "image/png"
    elif image_bytes[:4] == b'RIFF' and image_bytes[8:12] == b'WEBP':
        mime_type = "image/webp"
    else:
        mime_type = "image/jpeg"

    image_b64 = base64.b64encode(image_bytes).decode('utf-8')

    prompt = (
        "You are an OCR engine for medicine packages. "
        "Extract ALL text visible in this image. "
        "Return ONLY a valid JSON array of text strings, in order from "
        "most prominent/largest text first to least prominent. "
        "No explanations. No markdown. Just the JSON array.\n\n"
        'Example: ["Crocin", "650mg", "Paracetamol Tablets", "GlaxoSmithKline"]'
    )

    url = (
        "https://generativelanguage.googleapis.com/v1beta/models/"
        f"gemini-3.5-flash:generateContent?key={api_key}"
    )
    payload = {
        "contents": [{
            "parts": [
                {
                    "inline_data": {
                        "mime_type": mime_type,
                        "data": image_b64
                    }
                },
                {"text": prompt}
            ]
        }],
        "generationConfig": {
            "temperature": 0,
            "maxOutputTokens": 512
        }
    }

    # Retry up to 3 times on 429 (rate limit) with exponential backoff
    resp = None
    for attempt in range(3):
        resp = requests.post(
            url,
            json=payload,
            headers={"Content-Type": "application/json"},
            timeout=30
        )
        if resp.status_code == 429:
            wait = (attempt + 1) * 3  # 3s, 6s, 9s
            print(f"[GeminiOCR] Rate limited (429). Retrying in {wait}s... (attempt {attempt+1}/3)")
            time.sleep(wait)
            continue
        break
    resp.raise_for_status()

    data = resp.json()
    raw = data["candidates"][0]["content"]["parts"][0]["text"].strip()

    # Strip markdown code fences if Gemini wraps output in them
    if raw.startswith("```"):
        parts = raw.split("```")
        raw = parts[1] if len(parts) > 1 else raw
        if raw.startswith("json"):
            raw = raw[4:]
    raw = raw.strip()

    try:
        fragments = json.loads(raw)
    except json.JSONDecodeError:
        # Fallback: split by newlines
        fragments = [line.strip().strip('"').strip("'") for line in raw.split('\n') if line.strip()]

    if not isinstance(fragments, list):
        fragments = [str(fragments)]

    # Build results in the same format as ocr_worker.py
    # bbox is left as empty list — text_cleaner handles missing bbox gracefully
    # (size/center score defaults to 0, which is fine since Gemini already
    #  returns text in prominence order and we assign descending confidence)
    results = []
    total = len(fragments)
    for i, fragment in enumerate(fragments):
        fragment = str(fragment).strip()
        if fragment:
            # Assign descending confidence so the most prominent text ranks first
            confidence = max(0.95 - (i * 0.02), 0.60)
            results.append({
                "text": fragment,
                "confidence": confidence,
                "bbox": []
            })

    print(f"[GeminiOCR] Extracted {len(results)} text fragments from image.")

    return {
        "dimensions": {"width": 0, "height": 0},
        "results": results
    }

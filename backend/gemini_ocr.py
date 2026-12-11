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
from config import get_gemini_api_key

GEMINI_GENERATE_URL = (
    "https://generativelanguage.googleapis.com/v1beta/models/"
    "gemini-3.5-flash:generateContent"
)


def _gemini_headers(api_key: str) -> dict[str, str]:
    return {
        "Content-Type": "application/json",
        "x-goog-api-key": api_key,
    }


def gemini_extract_text(image_bytes: bytes) -> dict:
    """
    Sends image to Gemini Vision, extracts all text fragments.

    Returns:
        {
            "dimensions": {"width": 0, "height": 0},
            "results": [{"text": str, "confidence": float, "bbox": list}]
        }
    """
    api_key = get_gemini_api_key()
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
        "You are a specialized OCR engine for a medicine app. "
        "The image may be either:\n"
        "  A) A medicine package/label (printed text, brand name, dosage, composition)\n"
        "  B) A doctor's handwritten prescription (medicine names, dosage, frequency)\n\n"
        "Your task: Extract ALL text visible in the image.\n\n"
        "RULES:\n"
        "1. Return ONLY a valid JSON array of text strings.\n"
        "2. Order from most prominent/largest text FIRST to smallest text LAST.\n"
        "3. For medicine labels: include brand name, strength (e.g. '650mg'), "
        "composition, and manufacturer.\n"
        "4. For prescriptions: extract each medicine name separately. "
        "Include dosage and frequency if clearly written (e.g. '1-0-1', 'BD', 'TDS').\n"
        "5. Fix obvious OCR artifacts (e.g. '0' vs 'O', 'l' vs '1') using medical context.\n"
        "6. DO NOT include packaging noise like barcodes, random symbols, or pure numbers "
        "with no context.\n"
        "7. No explanations. No markdown. Just the JSON array.\n\n"
        'Example for label: ["Dolo", "650mg", "Paracetamol", "Micro Labs"]\n'
        'Example for prescription: ["Tab Augmentin 625", "BD x 5 days", "Tab Crocin 500", "SOS"]'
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
            GEMINI_GENERATE_URL,
            json=payload,
            headers=_gemini_headers(api_key),
            timeout=30
        )
        if resp.status_code == 429:
            wait = (attempt + 1) * 3  # 3s, 6s, 9s
            print(f"[GeminiOCR] Rate limited (429). Retrying in {wait}s... (attempt {attempt+1}/3)")
            time.sleep(wait)
            continue
        break
        
    if resp.status_code != 200:
        print(f"[GeminiOCR] Error response: {resp.text}")
        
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

def gemini_verify_prescription(image_bytes: bytes, cart_medicines: str) -> dict:
    """
    Verifies if an image is a medical prescription and cross-checks with cart medicines.
    Returns JSON dictionary.
    """
    api_key = get_gemini_api_key()
    if not api_key:
        raise RuntimeError("GEMINI_API_KEY environment variable not set")

    if image_bytes[:3] == b'\xff\xd8\xff':
        mime_type = "image/jpeg"
    elif image_bytes[:8] == b'\x89PNG\r\n\x1a\n':
        mime_type = "image/png"
    elif image_bytes[:4] == b'RIFF' and image_bytes[8:12] == b'WEBP':
        mime_type = "image/webp"
    else:
        mime_type = "image/jpeg"

    image_b64 = base64.b64encode(image_bytes).decode('utf-8')

    prompt = f"""You are a medical document verifier.
Analyze the image. Is it a valid medical prescription (handwritten or printed) or a medical invoice/bill?
If the image is completely irrelevant (e.g., a photo of a dog, a car, a selfie, a blank wall), reject it.
If it is a medical document but blurry/unreadable, accept it as a document but extract what you can.

The user is trying to order the following medicines:
[{cart_medicines}]

RETURN STRICTLY A JSON OBJECT with the following keys:
{{
  "is_document": true/false (false only if obviously not a medical document),
  "reason": "Explain why it is rejected or accepted",
  "doctor_name": "extracted name or null",
  "date": "extracted date or null",
  "medicines_found": ["array of strings"],
  "match_score": 0-100 (how well medicines_found matches the requested cart medicines. 0 if unreadable),
  "ocr_text": "all raw text extracted from the document"
}}
NO MARKDOWN. PURE JSON ONLY."""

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
            "maxOutputTokens": 4096
        }
    }

    try:
        for attempt in range(3):
            try:
                resp = requests.post(
                    GEMINI_GENERATE_URL,
                    json=payload,
                    headers=_gemini_headers(api_key),
                    timeout=60,
                )
                if resp.status_code == 429:
                    time.sleep((attempt + 1) * 3)
                    continue
                break
            except requests.exceptions.ReadTimeout:
                if attempt == 2:
                    raise
                print(f"[GeminiOCR] Read timeout on attempt {attempt+1}, retrying...")
                time.sleep(2)
        
        resp.raise_for_status()
        data = resp.json()
    except requests.exceptions.ReadTimeout:
        print("[GeminiOCR] Gemini API timed out completely.")
        return {
            "is_document": True,
            "reason": "AI verification timed out, sending to manual review",
            "match_score": 0,
            "ocr_text": "API Timeout"
        }
    except Exception as e:
        print(f"[GeminiOCR] API Error: {e}")
        return {
            "is_document": True,
            "reason": "AI verification error, sending to manual review",
            "match_score": 0,
            "ocr_text": "API Error"
        }
    raw = data["candidates"][0]["content"]["parts"][0]["text"].strip()

    import re
    # Extract just the JSON object from the raw output
    match = re.search(r'\{.*\}', raw, re.DOTALL)
    if match:
        raw = match.group(0)
    else:
        # fallback if regex fails
        if raw.startswith("```"):
            parts = raw.split("```")
            raw = parts[1] if len(parts) > 1 else raw
            if raw.startswith("json"):
                raw = raw[4:]
        raw = raw.strip()

    try:
        return json.loads(raw)
    except Exception as e:
        print(f"[GeminiOCR] JSON Decode Error: {e}. Raw: {raw}")
        return {
            "is_document": True,
            "reason": "Failed to parse AI response, sending to manual review",
            "match_score": 0,
            "ocr_text": raw
        }

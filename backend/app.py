# =========================
# app.py
# =========================

import sys
import os
import requests

sys.path.insert(
    0,
    os.path.dirname(os.path.abspath(__file__))
)

from flask import Flask, request, jsonify
from flask_cors import CORS

from ocr_engine import get_ocr_engine
from text_cleaner import clean_text
from fuzzy_matcher import fuzzy_matcher
from firebase_service import search_medicine_firebase, get_user_chat_context, upload_prescription_to_storage
from ai_service import ai_fallback_correction, get_chat_response

app = Flask(__name__)
CORS(app)

# Reject uploads larger than 8MB at the Flask layer immediately (HTTP 413)
# This prevents gunicorn worker from stalling on sock.recv() for oversized images
app.config['MAX_CONTENT_LENGTH'] = 8 * 1024 * 1024  # 8 MB

@app.errorhandler(413)
def too_large(e):
    return jsonify({
        "success": False,
        "message": "Image too large. Please use an image under 8MB."
    }), 413


@app.route('/health', methods=['GET'])
def health():
    return jsonify({
        "status":  "ok",
        "message": "Medicine OCR API running"
    })


@app.route('/scan-medicine', methods=['POST'])
def scan_medicine():
    print("\n[Scan-Medicine] Request received")
    print(f"[Scan-Medicine] Content-Length: {request.content_length}")
    print("[Scan-Medicine] Parsing multipart form files...")

    # =========================
    # IMAGE VALIDATION
    # =========================
    if 'image' not in request.files:
        print("[Scan-Medicine] Validation failed: 'image' not found in request.files")
        return jsonify({
            "success": False,
            "message": "No image uploaded"
        }), 400

    print("[Scan-Medicine] Image file found in request files")
    file = request.files['image']

    if file.filename == '':
        print("[Scan-Medicine] Validation failed: filename is empty")
        return jsonify({
            "success": False,
            "message": "Empty image filename"
        }), 400

    print(f"[Scan-Medicine] Reading image data for filename: {file.filename}")
    image_bytes = file.read()
    print(f"[Scan-Medicine] Read {len(image_bytes)} bytes")

    # =========================
    # FILE SIZE GUARD (prevent OOM on large uploads)
    # =========================
    MAX_IMAGE_BYTES = 10 * 1024 * 1024  # 10 MB cap
    if len(image_bytes) > MAX_IMAGE_BYTES:
        print(f"[Scan-Medicine] File size guard failed: {len(image_bytes)} bytes exceeds 10MB")
        return jsonify({
            "success": False,
            "message": "Image too large. Please upload an image smaller than 10MB."
        }), 413

    # =========================
    # OCR
    # =========================
    print("[Scan-Medicine] Getting OCR engine and extracting text...")
    try:
        engine      = get_ocr_engine()
        ocr_output  = engine.extract_text(image_bytes)
        raw_results = ocr_output["results"]
        image_dims  = ocr_output["dimensions"]
        print(f"[Scan-Medicine] OCR extraction finished. Found {len(raw_results)} text entries.")
    except requests.exceptions.HTTPError as e:
        print(f"[Scan-Medicine] OCR rate limit or API error: {str(e)}")
        if e.response is not None and e.response.status_code == 429:
            return jsonify({
                "success": False,
                "message": "OCR service temporarily unavailable due to high demand. Please try again later."
            }), 503
        else:
            return jsonify({
                "success": False,
                "message": "OCR service error."
            }), 503
    except Exception as e:
        print(f"[Scan-Medicine] OCR extraction failed: {str(e)}")
        import traceback
        traceback.print_exc()
        return jsonify({
            "success": False,
            "message": "Failed to extract text from image."
        }), 500

    # =========================
    # NO TEXT DETECTED
    # =========================
    if not raw_results:
        return jsonify({
            "success": False,
            "message": "No text detected"
        })

    # =========================
    # RAW TEXT  (for display)
    # =========================
    raw_text = " ".join(item["text"] for item in raw_results)

    # =========================
    # CLEAN / FILTER OCR OUTPUT
    # =========================
    cleaned_chunks = clean_text(raw_results, image_dims, min_confidence=0.40)

    print("\n========== CLEANED ==========")
    for c in cleaned_chunks:
        print(f"  [{c['rank_score']:.2f}] {c['text']}")

    # =========================
    # ALL TOKENS WERE NOISE
    # =========================
    if not cleaned_chunks:
        return jsonify({
            "success":      False,
            "ocr_text":     raw_text,
            "medicine_found": False,
            "message":      "OCR output too noisy — could not extract medicine name"
        })

    # =========================
    # MULTI-STRATEGY MATCHING
    # =========================
    match_result = fuzzy_matcher.match(cleaned_chunks)

    # =========================
    # AI FALLBACK / FIREBASE LOOKUP
    # =========================
    firebase_data = None
    ai_corrected = False

    # Extract match properties if available
    match_type     = match_result["match_type"] if match_result else "none"
    corrected_name = match_result["corrected_name"] if match_result else ""
    score          = match_result["score"] if match_result else 0
    details        = match_result["details"] if match_result else {}
    suggestions    = match_result.get("suggestions", []) if match_result else []

    if match_type in ("exact", "fuzzy") and score >= 93:
        # High confidence, trust RapidFuzz CSV matching, look up in Firebase using CSV match
        firebase_data = search_medicine_firebase(corrected_name)
    else:
        # Low confidence or no match -> Trigger Gemini Fallback
        top_3_texts = [c["text"] for c in cleaned_chunks[:3]]
        fallback_name = ai_fallback_correction(top_3_texts)
        
        if fallback_name and fallback_name.lower().strip() != "none":
            ai_corrected = True
            corrected_name = fallback_name
            # Direct Firebase lookup using Gemini's output
            firebase_data = search_medicine_firebase(fallback_name)
        else:
            # Gemini confirmed no medicine found, or failed
            ai_corrected = False
            if fallback_name and fallback_name.lower().strip() == "none":
                corrected_name = ""
                firebase_data = None
                match_type = "suggestions"

    # =========================
    # PRIORITY: Firebase > CSV
    # =========================
    if firebase_data:
        medicine = firebase_data
        source   = "firebase"
    else:
        medicine = {
            "name":         details.get("name",         ""),
            "generic":      details.get("generic",      ""),
            "manufacturer": details.get("manufacturer", ""),
            "uses":         details.get("uses",         ""),
        }
        source = "csv"

    # =========================
    # TIERED RESPONSE
    # Exact   → medicine_found = True,  direct result
    # Fuzzy   → medicine_found = True,  + "did_you_mean" flag + suggestions
    # Suggest → medicine_found = False, only suggestions list
    # =========================

    if match_type == "exact" and score >= 85 and not ai_corrected:
        return jsonify({
            "success":        True,
            "match_type":     "exact",
            "ocr_text":       raw_text,
            "corrected_text": corrected_name,
            "confidence":     score,
            "medicine_found": True,
            "source":         source,
            "ai_fallback":    False,
            "medicine":       medicine,
            "suggestions":    suggestions,
        })

    elif (match_type == "fuzzy" and score >= 85) or (ai_corrected and firebase_data):
        return jsonify({
            "success":        True,
            "match_type":     "ai_fallback" if ai_corrected else "fuzzy",
            "did_you_mean":   not ai_corrected,
            "ocr_text":       raw_text,
            "corrected_text": corrected_name,
            "confidence":     score if not ai_corrected else 95, # High confidence if AI and Firebase matched
            "medicine_found": True,
            "source":         source,
            "ai_fallback":    ai_corrected,
            "medicine":       medicine,
            "suggestions":    suggestions,
        })

    else:   # "suggestions" — low confidence and AI fallback failed/didn't find anything
        return jsonify({
            "success":        False,
            "match_type":     "suggestions",
            "ocr_text":       raw_text,
            "corrected_text": corrected_name,   # still pass best guess for search
            "confidence":     score,
            "medicine_found": False,
            "ai_fallback":    ai_corrected,
            "message":        "Low confidence — showing closest matches",
            "suggestions":    suggestions,
        })


@app.route('/upload-prescription', methods=['POST'])
def upload_prescription():
    """
    POST /upload-prescription
    Accepts: multipart/form-data with 'image' file and 'userId' field
    Returns: { success: bool, url: string }
    """
    if 'image' not in request.files:
        return jsonify({"success": False, "message": "No image uploaded"}), 400

    file = request.files['image']
    user_id = request.form.get('userId', 'unknown')

    if file.filename == '':
        return jsonify({"success": False, "message": "Empty filename"}), 400

    try:
        image_bytes = file.read()
        import time
        import os
        from werkzeug.utils import secure_filename
        from gemini_ocr import gemini_verify_prescription
        
        cart_medicines = request.form.get('cartMedicines', '')
        
        print(f"[Upload-Prescription] Verifying with Gemini. Cart Medicines: {cart_medicines}")
        gemini_result = gemini_verify_prescription(image_bytes, cart_medicines)
        
        if not gemini_result.get("is_document", True):
            print(f"[Upload-Prescription] Gemini Rejected: {gemini_result.get('reason')}")
            return jsonify({
                "success": False, 
                "message": gemini_result.get("reason", "Please upload a valid medical prescription image.")
            }), 400
        
        # Bypass Firebase Storage completely to avoid the billing/initialization issue.
        # Store the prescription in the backend's static folder and serve it directly.
        static_dir = os.path.join(app.root_path, 'static', 'prescriptions')
        os.makedirs(static_dir, exist_ok=True)
        
        filename = f"{secure_filename(user_id)}_{int(time.time() * 1000)}.jpg"
        file_path = os.path.join(static_dir, filename)
        
        with open(file_path, 'wb') as f:
            f.write(image_bytes)
            
        # Ensure url does not have double slashes if host_url ends with slash
        base_url = request.host_url.rstrip('/')
        url = f"{base_url}/static/prescriptions/{filename}"
        
        # Render load balancers might forward HTTP, so force HTTPS for the app
        if 'onrender.com' in url and url.startswith('http://'):
            url = url.replace('http://', 'https://')
        
        return jsonify({
            "success": True, 
            "url": url,
            "ocrResult": {
                "score": gemini_result.get("match_score", 0),
                "status": "approved" if gemini_result.get("match_score", 0) >= 85 else "needs_review",
                "text": gemini_result.get("ocr_text", ""),
                "medicines_found": gemini_result.get("medicines_found", []),
                "doctor_name": gemini_result.get("doctor_name", ""),
                "date": gemini_result.get("date", "")
            }
        })
        
    except Exception as e:
        print(f"[Upload-Prescription] Error: {e}")
        import traceback
        traceback.print_exc()
        return jsonify({"success": False, "message": str(e)}), 500



@app.route('/help-chat', methods=['POST'])
def help_chat():
    """
    POST /help-chat
    Accepts user message, chat history, userId and optional routes mapping. Returns AI reply.
    """
    try:
        data = request.get_json(silent=True) or {}
        message = data.get("message")
        history = data.get("history")
        user_id = data.get("userId")
        routes = data.get("routes")
        
        # Validation
        if not message or not user_id:
            return jsonify({"error": "message and userId are required"}), 400
            
        if history is None:
            history = []
            
        # 1. Fetch user orders context
        user_context = get_user_chat_context(user_id)
        
        # 2. Get Gemini response
        reply = get_chat_response(message, history, user_context, routes)
        
        return jsonify({"reply": reply})

    except Exception as e:
        print(f"[CORS Chat Endpoint Error]: {str(e)}")
        return jsonify({"error": "Internal server error"}), 500


if __name__ == "__main__":
    port = int(os.environ.get("PORT", 5000))
    print(f"Starting Medicine OCR API on port {port}...")
    app.run(
        host="0.0.0.0",
        port=port,
        debug=False
    )
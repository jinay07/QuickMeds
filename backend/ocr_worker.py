#!/usr/bin/env python
"""
ocr_worker.py — Standalone OCR subprocess worker.

This script is intentionally separate from the main Flask app.
It is spawned as a fresh process per scan request so that:
  - PyTorch and EasyOCR are NEVER loaded into the main Flask process
  - After OCR is done, this process exits and ALL memory is freed
  - Combined memory: ~100MB (Flask) + ~380MB (this worker) = ~480MB peak

Usage: Called automatically by ocr_engine.py via subprocess.run()
  Image bytes are passed via stdin, JSON results are written to stdout.
"""
import sys
import json
import gc


def main():
    # Read all image bytes from stdin
    image_bytes = sys.stdin.buffer.read()

    if not image_bytes:
        sys.stdout.write(json.dumps({"error": "No image data received"}))
        sys.exit(1)

    try:
        import torch
        torch.set_num_threads(1)
        torch.set_grad_enabled(False)

        import numpy as np
        import cv2
        import easyocr

        # Decode image
        nparr = np.frombuffer(image_bytes, np.uint8)
        img = cv2.imdecode(nparr, cv2.IMREAD_COLOR)

        if img is None:
            sys.stdout.write(json.dumps({"error": "Could not decode image. The file may be corrupt or unsupported."}))
            sys.exit(1)

        height, width = img.shape[:2]

        # --- Aggressively downscale large images ---
        # This significantly reduces memory used during EasyOCR inference
        # without meaningfully hurting accuracy on medicine labels
        MAX_DIM = 1280
        if max(height, width) > MAX_DIM:
            scale = MAX_DIM / max(height, width)
            new_w = int(width * scale)
            new_h = int(height * scale)
            img = cv2.resize(img, (new_w, new_h), interpolation=cv2.INTER_AREA)
            height, width = img.shape[:2]
            print(f"[OCRWorker] Downscaled image to {width}x{height}", file=sys.stderr)

        # --- Load EasyOCR (uses default ~/.EasyOCR model cache from build step) ---
        reader = easyocr.Reader(['en'], gpu=False, verbose=False)
        results = reader.readtext(img)

        extracted = []
        for (bbox, text, prob) in results:
            # Convert bbox tuples to lists for JSON serialization
            extracted.append({
                "text": text,
                "confidence": float(prob),
                "bbox": [list(point) for point in bbox]
            })

        output = {
            "dimensions": {"width": width, "height": height},
            "results": extracted
        }

        # Explicit cleanup before exit
        del img, nparr, reader, results
        gc.collect()

        sys.stdout.write(json.dumps(output))
        sys.exit(0)

    except Exception as e:
        import traceback
        error_output = {
            "error": str(e),
            "traceback": traceback.format_exc()
        }
        sys.stdout.write(json.dumps(error_output))
        sys.exit(1)


if __name__ == "__main__":
    main()

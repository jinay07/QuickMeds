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

        # --- Preprocessing for better accuracy ---
        # 1. Convert to grayscale and back for denoising (handles blurry images)
        gray = cv2.cvtColor(img, cv2.COLOR_BGR2GRAY)
        denoised = cv2.fastNlMeansDenoising(gray, h=10)
        img_processed = cv2.cvtColor(denoised, cv2.COLOR_GRAY2BGR)

        # 2. Sharpen — improves text edges on blurry medicine labels
        kernel = np.array([[0, -1, 0], [-1, 5, -1], [0, -1, 0]])
        img_processed = cv2.filter2D(img_processed, -1, kernel)

        # --- Load EasyOCR at full resolution (no artificial downscale) ---
        # paragraph=False gives better per-word bounding boxes
        # min_size=10 catches small text on labels
        # contrast_ths=0.1, adjust_contrast=0.5 helps faded/low-contrast labels
        reader = easyocr.Reader(['en'], gpu=False, verbose=False)
        results = reader.readtext(
            img_processed,
            paragraph=False,
            min_size=10,
            contrast_ths=0.1,
            adjust_contrast=0.5,
            text_threshold=0.6,
            low_text=0.3,
        )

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
        del img, img_processed, nparr, reader, results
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

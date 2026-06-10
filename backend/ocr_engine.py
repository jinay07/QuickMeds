import easyocr
import numpy as np
import cv2

class OCREngine:
    def __init__(self):
        # Load OCR model only once
        # Use GPU if available, fallback to CPU
        try:
            self.reader = easyocr.Reader(['en'], gpu=False)
        except Exception:
            self.reader = easyocr.Reader(['en'], gpu=False)

    def extract_text(self, image_path_or_bytes):
        """
        Extracts all text from the uploaded image.
        Returns a list of tuples: [(text, confidence), ...]
        """
        if isinstance(image_path_or_bytes, str):
            img = cv2.imread(image_path_or_bytes)
            results = self.reader.readtext(img)
        else:
            # Decode bytes to cv2 image
            nparr = np.frombuffer(image_path_or_bytes, np.uint8)
            img = cv2.imdecode(nparr, cv2.IMREAD_COLOR)
            results = self.reader.readtext(img)
            
        # Get image dimensions
        height, width = img.shape[:2]
            
        extracted = []
        for (bbox, text, prob) in results:
            extracted.append({
                "text": text,
                "confidence": prob,
                "bbox": bbox
            })
            
        return {
            "dimensions": {"width": width, "height": height},
            "results": extracted
        }

# Singleton instance for the app
ocr_engine = OCREngine()

def get_ocr_engine():
    return ocr_engine

import os
import numpy as np
import cv2
import gc

class OCREngine:
    def __init__(self):
        # Do not initialize the reader at startup to save RAM
        self.reader = None

    def get_reader(self):
        if self.reader is None:
            print("[OCREngine] Lazy loading PyTorch and EasyOCR models...")
            import torch
            # Limit threads to save memory and CPU overhead
            torch.set_num_threads(1)
            torch.set_grad_enabled(False)
            
            # Store models inside project directory so they are baked into the container
            base_dir = os.path.dirname(os.path.abspath(__file__))
            model_dir = os.path.join(base_dir, 'easyocr_models')
            os.makedirs(model_dir, exist_ok=True)
            print(f"[OCREngine] Using model storage directory: {model_dir}")
            if os.path.exists(model_dir):
                print(f"[OCREngine] Files: {os.listdir(model_dir)}")
            
            import easyocr
            try:
                self.reader = easyocr.Reader(['en'], gpu=False, model_storage_directory=model_dir)
            except Exception as e:
                print(f"[OCREngine] Initialization failed: {e}. Retrying...")
                self.reader = easyocr.Reader(['en'], gpu=False, model_storage_directory=model_dir)
            print("[OCREngine] EasyOCR loaded successfully.")
        return self.reader

    def extract_text(self, image_path_or_bytes):
        """
        Extracts all text from the uploaded image.
        Returns a dictionary with dimensions and OCR results.
        """
        reader = self.get_reader()

        if isinstance(image_path_or_bytes, str):
            img = cv2.imread(image_path_or_bytes)
            results = reader.readtext(img)
        else:
            # Decode bytes to cv2 image
            nparr = np.frombuffer(image_path_or_bytes, np.uint8)
            img = cv2.imdecode(nparr, cv2.IMREAD_COLOR)
            # Guard against corrupt / non-image files (e.g., PDFs, wrong extension)
            if img is None:
                raise ValueError(
                    "Could not decode image. The file may be corrupt, "
                    "in an unsupported format, or not an image."
                )
            results = reader.readtext(img)
            
        # Get image dimensions
        height, width = img.shape[:2]
            
        extracted = []
        for (bbox, text, prob) in results:
            extracted.append({
                "text": text,
                "confidence": float(prob),
                "bbox": bbox
            })
            
        # Clean up transient arrays and force garbage collection
        del img
        if not isinstance(image_path_or_bytes, str):
            del nparr
        gc.collect()

        return {
            "dimensions": {"width": width, "height": height},
            "results": extracted
        }

# Singleton instance for the app (lazy-loaded reader inside)
ocr_engine = OCREngine()

try:
    ocr_engine.get_reader()
except Exception as e:
    print(f"[OCREngine] Preload failed: {e}")

def get_ocr_engine():
    return ocr_engine

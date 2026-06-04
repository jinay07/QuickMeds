# =========================
# text_cleaner.py
# Smart OCR noise filter that:
#   - Removes random uppercase junk (M Wa Ma H K)
#   - Removes isolated single characters
#   - Removes low-confidence tokens
#   - Preserves medicine-like names (even short ones ≥ 3 chars)
# =========================

import re


# =========================================
# STOPWORDS — packaging / legal filler
# =========================================

STOPWORDS = {
    # packaging / legal
    "warning", "storage", "dosage", "physician", "children", "child",
    "reach", "keep", "below", "store", "stored", "dry", "place",
    "composition", "tablet", "tablets", "capsule", "capsules",
    "softgel", "softgels", "medicine", "drug", "marketed",
    "manufactured", "manufacturer", "batch", "retail",
    "schedule", "prescription", "chemist", "pharmacist",
    "doctor", "dosageas", "directed", "warningkeep",
    # common filler words
    "with", "and", "for", "from", "this", "that", "only",
    "under", "over", "your", "have", "been", "will", "may",
    "should", "each", "once", "daily", "twice", "before",
    "after", "food", "water", "use", "uses", "used",
    # units (keep the number, drop the unit word)
    "mg", "ml", "gm", "mcg", "iu",
}


# =========================================
# NORMALISE
# =========================================

def normalize(text: str) -> str:
    t = text.lower().strip()
    # remove special chars except spaces
    t = re.sub(r'[^a-z0-9\s]', ' ', t)
    # normalize spaces
    t = re.sub(r'\s+', ' ', t).strip()
    # split digit+unit  650mg → 650 mg
    t = re.sub(r'(\d+)(mg|ml|gm|mcg|iu)', r'\1 \2', t)
    return t


# =========================================
# NOISE PATTERN DETECTORS
# =========================================

def is_random_uppercase_noise(raw_text: str) -> bool:
    """
    Catches OCR junk like 'M Wa Ma H K M', 'U F M', etc.
    Heuristic: mostly short tokens, lots of single uppercase letters.
    """
    tokens = raw_text.strip().split()
    if not tokens:
        return True

    single_upper = sum(1 for t in tokens if len(t) == 1 and t.isupper())
    short_tokens = sum(1 for t in tokens if len(t) <= 2)

    # If most tokens are tiny AND we have several single-letter caps → noise
    if single_upper >= 2:
        return True
    if len(tokens) >= 3 and short_tokens / len(tokens) > 0.6:
        return True

    return False


def is_gibberish(text: str) -> bool:
    """Detects nonsense strings."""
    compact = text.replace(" ", "")

    if len(compact) < 3:
        return True

    words = text.split()

    # too many single-letter words
    if sum(1 for w in words if len(w) == 1) >= 2:
        return True

    # too many very short fragments
    if len(words) >= 4 and sum(1 for w in words if len(w) <= 2) >= 4:
        return True

    # zero vowels
    vowels = set("aeiou")
    vowel_count = sum(1 for c in compact if c in vowels)
    if vowel_count == 0:
        return True

    # too low vowel ratio (consonant cluster soup)
    if len(compact) > 3 and vowel_count / len(compact) < 0.18:
        return True

    # 5+ consecutive consonants
    if re.search(r'[bcdfghjklmnpqrstvwxyz]{5,}', compact):
        return True

    # almost all same char
    if len(set(compact)) <= 2 and len(compact) > 5:
        return True

    # mostly non-alpha
    non_alpha = sum(1 for c in compact if not c.isalpha())
    if non_alpha / len(compact) > 0.4:
        return True

    return False


def looks_like_medicine_name(text: str) -> bool:
    """
    Broad test: could this be a medicine/brand name?
    Deliberately permissive — let fuzzy matching filter noise later.
    """
    # too short or too long
    if len(text) < 3 or len(text) > 30:
        return False

    # full sentence → packaging text, not a name
    if len(text.split()) > 4:
        return False

    # mostly digits → batch/expiry number
    digit_ratio = sum(c.isdigit() for c in text) / len(text)
    if digit_ratio > 0.5:
        return False

    return True


# =========================================
# MAIN CLEANER
# =========================================

def clean_text(ocr_results: list, image_dims: dict = None, min_confidence: float = 0.40) -> list:
    """
    Args:
        ocr_results: list of {"text": str, "confidence": float, "bbox": list}
        image_dims: {"width": int, "height": int}
        min_confidence: minimum OCR confidence to consider

    Returns:
        Deduplicated list of {"text": str, "confidence": float}
        sorted by confidence descending.
    """
    candidates = []

    img_w = image_dims.get("width", 1) if image_dims else 1
    img_h = image_dims.get("height", 1) if image_dims else 1
    img_center_x = img_w / 2
    img_center_y = img_h / 2

    for item in ocr_results:
        raw_text   = item.get("text", "")
        confidence = item.get("confidence", 0.0)
        bbox       = item.get("bbox", [])

        # ── confidence filter ──
        if confidence < min_confidence:
            continue

        # ── catch random uppercase noise early ──
        if is_random_uppercase_noise(raw_text):
            continue

        # ── normalise ──
        text = normalize(raw_text)
        if not text:
            continue

        # ── remove stopwords token-by-token ──
        words = [
            w for w in text.split()
            if w not in STOPWORDS and len(w) >= 2
        ]
        cleaned = " ".join(words)
        if not cleaned:
            continue

        # ── gibberish filter ──
        if is_gibberish(cleaned):
            continue

        # ── medicine-name shape filter ──
        medicine_bonus = 0
        if not looks_like_medicine_name(cleaned):
            continue
        elif len(cleaned) >= 4 and sum(c.isdigit() for c in cleaned) == 0:
            medicine_bonus = 0.15 # Bonus for pure text names

        # ── calculate rank score ──
        # size score (relative height)
        size_score = 0
        center_score = 0
        if bbox and len(bbox) == 4:
            x_coords = [p[0] for p in bbox]
            y_coords = [p[1] for p in bbox]
            box_h = max(y_coords) - min(y_coords)
            box_w = max(x_coords) - min(x_coords)
            box_center_x = min(x_coords) + (box_w / 2)
            box_center_y = min(y_coords) + (box_h / 2)
            
            # Taller text is usually more important (up to a limit, e.g., 20% of image height)
            rel_height = min(box_h / img_h, 0.2) / 0.2 
            size_score = rel_height * 0.4

            # Closer to center is better
            dist_x = abs(box_center_x - img_center_x) / img_w
            dist_y = abs(box_center_y - img_center_y) / img_h
            center_dist = (dist_x**2 + dist_y**2)**0.5
            center_score = max(0, 0.5 - center_dist) * 0.4 # Max 0.2 points

        rank_score = (confidence * 0.4) + size_score + center_score + medicine_bonus

        candidates.append({
            "text":       cleaned,
            "confidence": confidence,
            "rank_score": rank_score,
            "raw_text":   raw_text
        })

    # ── deduplicate (keep highest rank_score per text) ──
    seen: dict[str, dict] = {}
    for item in candidates:
        t = item["text"]
        if t not in seen or item["rank_score"] > seen[t]["rank_score"]:
            seen[t] = item

    # Sort by rank_score descending so best tokens rank first
    final = sorted(
        seen.values(),
        key=lambda x: x["rank_score"],
        reverse=True,
    )

    return final
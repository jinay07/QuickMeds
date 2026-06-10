# =========================
# fuzzy_matcher.py
# Multi-strategy medicine matching:
#   1. Normalization
#   2. Rapidfuzz (WRatio, partial_ratio, token_set_ratio)
#   3. Phonetic (Soundex + simplified Metaphone)
#   4. Prefix / substring
#   5. Ensemble weighted score
#   6. Tiered output: exact / fuzzy / suggestions
# =========================

from rapidfuzz import process, fuzz
import pandas as pd
import re

from config import MEDICINES_CSV_PATH


# =========================================
# SOUNDEX  (no extra dependency)
# =========================================

def soundex(name: str) -> str:
    """Standard 4-character Soundex code."""
    name = re.sub(r'[^a-zA-Z]', '', name).upper()
    if not name:
        return "0000"

    mapping = {
        'BFPV': '1', 'CGJKQSXYZ': '2', 'DT': '3',
        'L': '4',    'MN': '5',         'R': '6'
    }

    def code(ch):
        for letters, digit in mapping.items():
            if ch in letters:
                return digit
        return '0'   # vowels / H / W / Y

    result = name[0]
    prev   = code(name[0])

    for ch in name[1:]:
        c = code(ch)
        if c != '0' and c != prev:
            result += c
        prev = c

    return (result + '000')[:4]


# =========================================
# SIMPLIFIED METAPHONE KEY
# =========================================

def metaphone_key(text: str) -> str:
    """
    Very lightweight phonetic normalisation:
    ph→f, ck→k, qu→k, collapse vowels,
    de-duplicate consecutive chars.
    Good enough to catch OCR spelling drift.
    """
    t = text.lower()
    t = re.sub(r'ph',   'f',  t)
    t = re.sub(r'ck',   'k',  t)
    t = re.sub(r'qu',   'k',  t)
    t = re.sub(r'[aeiou]+', 'a', t)   # collapse all vowel runs
    t = re.sub(r'[^a-z]',   '',  t)
    t = re.sub(r'(.)\1+',  r'\1', t)  # de-duplicate
    return t


# =========================================
# FUZZY MATCHER CLASS
# =========================================

class FuzzyMatcher:

    def __init__(self):
        self.medicines_list   = []   # original names (preserves casing)
        self.normalized_list  = []   # lowercased + stripped, parallel to above
        self.medicine_dict    = {}   # original_name → details dict
        self.phonetic_index   = {}   # soundex_code  → [original_name, ...]
        self.load_data()

    # ------------------------------------------
    # NORMALISATION
    # ------------------------------------------
    def _norm(self, text: str) -> str:
        t = str(text).lower().strip()
        t = re.sub(r'[^a-z0-9\s]', ' ', t)
        # split digit+unit concatenations: "Crocin500" → "crocin 500"
        t = re.sub(r'([a-z])(\d)', r'\1 \2', t)
        t = re.sub(r'(\d)([a-z])', r'\1 \2', t)
        t = re.sub(r'\s+', ' ', t).strip()
        return t

    # ------------------------------------------
    # LOAD CSV
    # ------------------------------------------
    def load_data(self):
        try:
            df = pd.read_csv(MEDICINES_CSV_PATH)

            for _, row in df.iterrows():
                name = str(row.get("Medicine Name", "")).strip()
                if not name:
                    continue

                norm = self._norm(name)

                self.medicines_list.append(name)
                self.normalized_list.append(norm)

                self.medicine_dict[name] = {
                    "name":         name,
                    "generic":      str(row.get("Composition",  "")).strip(),
                    "manufacturer": str(row.get("Manufacturer", "")).strip(),
                    "uses":         str(row.get("Uses",         "")).strip(),
                }

                # build phonetic index on the first word (brand token)
                first_token = norm.split()[0] if norm.split() else norm
                sdx = soundex(first_token)
                self.phonetic_index.setdefault(sdx, []).append(name)

            print(f"[FuzzyMatcher] Loaded {len(self.medicines_list)} medicines.")

        except Exception as e:
            print(f"[FuzzyMatcher] CSV loading failed: {e}")

    # ------------------------------------------
    # PER-CANDIDATE MULTI-STRATEGY SCORE
    # ------------------------------------------
    def _score(self, query_norm: str, query_meta: str, candidate_name: str) -> float:
        """
        Ensemble score (0-100) using 5 complementary strategies.
        """
        cand_norm = self._norm(candidate_name)
        cand_meta = metaphone_key(cand_norm)

        # ── 1. Rapidfuzz ensemble ──────────────────
        r_ratio      = fuzz.ratio(query_norm, cand_norm)
        r_partial    = fuzz.partial_ratio(query_norm, cand_norm)
        r_token_set  = fuzz.token_set_ratio(query_norm, cand_norm)
        r_wratio     = fuzz.WRatio(query_norm, cand_norm)

        fuzzy_score  = max(
            r_ratio,
            r_partial   * 0.92,
            r_token_set * 0.95,
            r_wratio
        )

        # ── 1.5 Length Penalty ─────────────────────
        # Prevent short queries (e.g., "aqua") from scoring highly against 
        # long medicine names (e.g., "Sifasi Aqua 5000IU Injection") just 
        # because they are a substring/subset.
        len_q = len(query_norm)
        len_c = len(cand_norm)
        if len_q > 0 and len_q < len_c:
            length_factor = 0.5 + 0.5 * (len_q / len_c)
            fuzzy_score = fuzzy_score * length_factor

        # ── 2. Prefix bonus ────────────────────────
        q3 = query_norm[:3]
        c3 = cand_norm[:3]
        prefix_bonus = 0
        if len(query_norm) >= 3 and len(cand_norm) >= 3:
            if cand_norm.startswith(q3):
                prefix_bonus = 8
            elif query_norm.startswith(c3):
                prefix_bonus = 5

        # ── 3. Substring bonus ─────────────────────
        sub_bonus = 0
        if len(query_norm) >= 4 and query_norm in cand_norm:
            sub_bonus = 10
        elif len(cand_norm) >= 4 and cand_norm in query_norm:
            sub_bonus = 5

        # ── 4. Phonetic (Soundex) bonus ────────────
        q_sdx  = soundex(query_norm.split()[0] if query_norm.split() else query_norm)
        c_sdx  = soundex(cand_norm.split()[0]  if cand_norm.split()  else cand_norm)
        phonetic_bonus = 12 if (q_sdx == c_sdx and q_sdx != "0000") else 0

        # ── 5. Metaphone bonus ─────────────────────
        meta_bonus = 5 if (query_meta and cand_meta and query_meta == cand_meta) else 0

        # Cap the total so that bonuses can't create an "exact" match out of a poor base score
        total = fuzzy_score + prefix_bonus + sub_bonus + phonetic_bonus + meta_bonus
        
        # If the base fuzzy_score is low, it shouldn't ever be considered an "exact" match
        if fuzzy_score < 75:
            total = min(total, 80.0)
        else:
            total = min(total, 100.0)
            
        return total

    # ------------------------------------------
    # MAIN MATCH — returns tiered result
    # ------------------------------------------
    def match(self, cleaned_candidates: list, top_n: int = 5) -> dict | None:
        """
        Args:
            cleaned_candidates: list of dicts {"text": str, "confidence": float}
            top_n: max similar suggestions to return

        Returns dict:
            {
              "match_type":     "exact" | "fuzzy" | "suggestions",
              "corrected_name": str,
              "score":          float,
              "details":        dict,      # full medicine info
              "suggestions":    list[dict] # up to top_n-1 alternatives
            }
        or None if nothing found.
        """
        if not cleaned_candidates:
            return None

        # Use only the top 4 candidates to construct the query
        # since they are now ranked by likelihood of being the medicine name
        top_candidates = cleaned_candidates[:4]
        query_text = " ".join(item["text"] for item in top_candidates)
        query_norm = self._norm(query_text)
        query_meta = metaphone_key(query_norm)

        # Guard: if the entire query is purely numeric (e.g., "500", "650")
        # it cannot uniquely identify a medicine — return None immediately.
        if re.fullmatch(r'[\d\s]+', query_norm):
            print(f"[Matcher] Rejected purely numeric query: '{query_norm}'")
            return None

        avg_ocr_conf = sum(
            item["confidence"] for item in cleaned_candidates
        ) / len(cleaned_candidates)

        print(f"\n[Matcher] query='{query_norm}'  ocr_conf={avg_ocr_conf:.2f}")

        # ── PHASE 1: rapidfuzz pre-filter (top 30) ──
        pre = process.extract(
            query_norm,
            self.normalized_list,
            scorer=fuzz.WRatio,
            limit=30,
            score_cutoff=25,
        )

        # Also add phonetic hits not already in pre-filter
        q_sdx = soundex(query_norm.split()[0] if query_norm.split() else query_norm)
        phonetic_hits = self.phonetic_index.get(q_sdx, [])
        pre_indices   = {idx for _, _, idx in pre}

        for hit_name in phonetic_hits:
            try:
                idx = self.medicines_list.index(hit_name)
                if idx not in pre_indices:
                    pre.append((self._norm(hit_name), 0, idx))
                    pre_indices.add(idx)
            except ValueError:
                pass

        if not pre:
            return None

        # ── PHASE 2: detailed multi-strategy scoring ──
        scored = []
        for _norm_name, _pre_score, idx in pre:
            orig_name    = self.medicines_list[idx]
            detail_score = self._score(query_norm, query_meta, orig_name)

            # Blend with OCR confidence (15 % weight)
            final_score  = detail_score * 0.85 + avg_ocr_conf * 100 * 0.15

            scored.append((orig_name, round(final_score, 2)))
            print(f"  {orig_name}: {final_score:.1f}")

        scored.sort(key=lambda x: x[1], reverse=True)

        if not scored:
            return None

        best_name, best_score = scored[0]
        details = self.medicine_dict.get(best_name)

        if not details:
            return None

        # ── PHASE 3: assign tier ──────────────────────
        # exact  : score ≥ 88  → show direct result
        # fuzzy  : score ≥ 65  → "Did you mean?"
        # suggestions : < 65  → broader list only
        if best_score >= 88:
            match_type = "exact"
        elif best_score >= 65:
            match_type = "fuzzy"
        else:
            match_type = "suggestions"

        # Build alternative suggestions
        suggestions = []
        for name, score in scored[1:top_n + 1]:
            if score < 45:
                break
            d = self.medicine_dict.get(name)
            if d:
                suggestions.append({
                    "name":    name,
                    "score":   score,
                    "generic": d.get("generic", ""),
                    "uses":    d.get("uses",    ""),
                })

        return {
            "match_type":     match_type,
            "corrected_name": best_name,
            "score":          best_score,
            "details":        details,
            "suggestions":    suggestions,
        }


# Singleton — loaded once at startup
fuzzy_matcher = FuzzyMatcher()
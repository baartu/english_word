
import json
import re
import os

from data_a1 import raw_text_a1
from data_a2 import raw_text_a2
from data_b1 import raw_text_b1
from data_b2 import raw_text_b2

POS_KEYWORDS = {
    'n.', 'v.', 'adj.', 'adv.', 'prep.', 'pron.', 'conj.', 'det.', 'exclam.', 
    'number', 'modal', 'auxiliary', 'article', 'indefinite', 'definite', 
    'infinitive', 'marker', 'plural', 'singular', 'symbol', 'title'
}

def clean_token(token):
    return token.strip(',./')

def is_pos(token):
    # Check if the token or its base part matches a known POS keyword
    # "n.," -> "n" matches "n" (wait "n." in set)
    # The set has "n.". 
    # Token "n.," -> clean "n."? No, just strip comma.
    t = token.rstrip(',')
    if t in POS_KEYWORDS:
        return True
    return False

def format_word(word):
    # Remove superscripts like can1 -> can
    return re.sub(r'\d+$', '', word).strip()

def parse_text(text, default_level):
    lines = text.strip().split('\n')
    words_data = []
    current_level = default_level

    for line in lines:
        line = line.strip()
        if not line:
            continue
        
        # Check for level headers
        if line in ['A1', 'A2', 'B1', 'B2']:
            current_level = line
            continue
        
        # Logic to separate word from type
        tokens = line.split()
        type_tokens = []
        word_tokens = []
        
        # Scan from end
        idx = len(tokens) - 1
        while idx >= 0:
            token = tokens[idx]
            if is_pos(token):
                type_tokens.insert(0, token)
                idx -= 1
            else:
                # Once we hit a non-POS, we assume everything before (inclusive) is the word
                # Wait, "used to modal v."
                # "v." (POS), "modal" (POS), "to" (Not POS)
                # So type is "modal v."
                # Word is "used to"
                word_tokens = tokens[:idx+1]
                break
        
        if not word_tokens:
            # Fallback if everything looked like POS types? (Unlikely)
            word_tokens = type_tokens
            type_tokens = []

        word_str = " ".join(word_tokens)
        word_str = format_word(word_str)
        type_str = " ".join(type_tokens)
        
        entry = {
            "word": word_str,
            "type": type_str,
            "level": current_level
        }
        words_data.append(entry)
    
    return words_data

all_words = []
all_words.extend(parse_text(raw_text_a1, "A1"))
all_words.extend(parse_text(raw_text_a2, "A2"))
all_words.extend(parse_text(raw_text_b1, "B1"))
all_words.extend(parse_text(raw_text_b2, "B2"))

print(f"Total words parsed: {len(all_words)}")

with open('words.json', 'w', encoding='utf-8') as f:
    json.dump(all_words, f, indent=2, ensure_ascii=False)

print("Saved to words.json")

"""sandhi.py — external sandhi for IAST, written forwards, used backwards.

The pada mission's own code (24 Sep 2026). A splitter proposes pausa forms for a line; this
module proves the proposal: it re-applies the classical external-sandhi rules to the pausa
forms and asks whether *some* legal path regenerates the surface letters exactly. If it does,
every junction gets a rule label (e.g. "aḥ+a→o '", "t+c→cc"); if it does not, the line is
flagged and the point where every path dies is reported.

Conventions (the established text's): anusvāra ṃ; avagraha as ASCII apostrophe with a space
before it (so 'cintayat); compounds solid. The checker compares on letters(): spaces and
hyphens removed, ṁ folded to ṃ, the apostrophe kept.

Rules are deliberately permissive where the tradition allows options (ṃ or the class nasal
before a stop; ḥ or the sibilant before k/p/s; hiatus where pragṛhya or e/o-final words allow
it): the point is to certify that a split is *possible*, not to choose between valid
spellings — the editions have already chosen, and their choice is the surface.

junction(a, b) returns a list of (drop, ins, nb, label):
    drop  – how many trailing units of a are removed
    ins   – string inserted in their place
    nb    – None: b unchanged; '' : b's first unit dropped; else replaces b's first unit
"""
import re, unicodedata

VOW = ['ai', 'au', 'a', 'ā', 'i', 'ī', 'u', 'ū', 'ṛ', 'ṝ', 'ḷ', 'e', 'o']
CONS2 = ['kh', 'gh', 'ch', 'jh', 'ṭh', 'ḍh', 'th', 'dh', 'ph', 'bh']
CONS1 = list('kgṅcjñṭḍṇtdnpbmyrlvśṣsh')
UNITS = ['m\u0310'] + CONS2 + VOW + CONS1 + ['ṃ', 'ḥ', "'", 'ḻ']
_unit_re = re.compile('|'.join(sorted(map(re.escape, UNITS), key=len, reverse=True)))

def nfc(s): return unicodedata.normalize('NFC', s)
def units(s):
    """IAST string → list of phonemic units (aspirates and diphthongs as one unit)."""
    s = nfc(s).replace('ṁ', 'ṃ').replace('’', "'")
    out, i = [], 0
    while i < len(s):
        m = _unit_re.match(s, i)
        if not m: raise ValueError(f'unknown character {s[i]!r} in {s!r}')
        out.append(m.group()); i = m.end()
    return out
def letters(s):
    return re.sub(r'[\s\-]', '', nfc(s)).replace('ṁ', 'ṃ').replace('’', "'")

def is_vowel(u): return u in VOW
VOICED_C = set('gṅjñḍṇdnbmyrlvh') | {'gh', 'jh', 'ḍh', 'dh', 'bh', 'ḻ'}
def voiced(u): return is_vowel(u) or u in VOICED_C
SHORT = set('aiuṛḷ')
CLASS_NASAL = {'k': 'ṅ', 'kh': 'ṅ', 'g': 'ṅ', 'gh': 'ṅ', 'c': 'ñ', 'ch': 'ñ', 'j': 'ñ', 'jh': 'ñ',
               'ṭ': 'ṇ', 'ṭh': 'ṇ', 'ḍ': 'ṇ', 'ḍh': 'ṇ', 't': 'n', 'th': 'n', 'd': 'n', 'dh': 'n',
               'p': 'm', 'ph': 'm', 'b': 'm', 'bh': 'm'}
GUNA = {'i': 'e', 'ī': 'e', 'u': 'o', 'ū': 'o', 'ṛ': 'ar', 'ṝ': 'ar', 'ḷ': 'al'}
VRDDHI = {'e': 'ai', 'ai': 'ai', 'o': 'au', 'au': 'au'}
SEMI = {'i': 'y', 'ī': 'y', 'u': 'v', 'ū': 'v', 'ṛ': 'r', 'ṝ': 'r', 'ḷ': 'l'}
LONG = {'a': 'ā', 'ā': 'ā', 'i': 'ī', 'ī': 'ī', 'u': 'ū', 'ū': 'ū', 'ṛ': 'ṝ', 'ṝ': 'ṝ'}

def junction(a, b, compound=False):
    if not a or not b: return [(0, '', None, '—')]
    x, y = a[-1], b[0]
    p = a[-2] if len(a) > 1 else ''
    out = []
    def add(drop, ins, nb, lab): out.append((drop, ins, nb, lab))
    # ---- vowel + vowel
    if is_vowel(x) and is_vowel(y):
        if x in ('a', 'ā'):
            if y in ('a', 'ā'): add(1, 'ā', '', f'{x}+{y}→ā')
            if x == 'ā' and y == 'a' and not compound: add(0, '', "'", "ā+a→ā ' (avagraha marked)")
            if x == 'ā' and y == 'ā' and not compound: add(0, '', "''", "ā+ā→ā '' (double avagraha)")
            elif y in GUNA: add(1, GUNA[y], '', f'{x}+{y}→{GUNA[y]}')
            elif y in VRDDHI: add(1, VRDDHI[y], '', f'{x}+{y}→{VRDDHI[y]}')
        elif x in SEMI:
            if LONG.get(x) == LONG.get(y): add(1, LONG[x], '', f'{x}+{y}→{LONG[x]}')
            else: add(1, SEMI[x], None, f'{x}+{y}→{SEMI[x]}{y}')
        elif x == 'e':
            if y == 'a' and not compound: add(0, '', "'", "e+a→e '")
            else: add(1, 'a', None, f'e+{y}→a {y}')
        elif x == 'o':
            if y == 'a' and not compound: add(0, '', "'", "o+a→o '")
            else: add(1, 'a', None, f'o+{y}→a {y}')
        elif x == 'ai': add(1, 'ā', None, f'ai+{y}→ā {y}')
        elif x == 'au': add(1, 'āv', None, f'au+{y}→āv {y}')
        add(0, '', None, f'{x}+{y} hiatus')
        return out
    # ---- visarga (pausa forms in -ḥ; -s / -r pausa forms are routed here too)
    if x == 'ḥ':
        w = ''.join(a)
        if p == 'a':
            if y == 'a':
                add(2, 'o', "'" if not compound else '', "aḥ+a→o '")
            elif is_vowel(y): add(1, '', None, f'aḥ+{y}→a {y}')
            elif voiced(y): add(2, 'o', None, f'aḥ+{y}→o {y}')
            if w in ('saḥ', 'eṣaḥ') and not is_vowel(y): add(1, '', None, 'saḥ+C→sa')
        elif p == 'ā':
            if voiced(y): add(1, '', None, f'āḥ+{y}→ā {y}')
        elif p == 'o':
            if y == 'r': add(2, 'o', None, 'oḥ+r→o r')
            elif voiced(y): add(1, 'r', None, f'oḥ+{y}→or {y}')
            if w == 'bhoḥ' and voiced(y): add(1, '', None, f'bhoḥ+{y}→bho {y}')
        else:
            if y == 'r': add(2, LONG.get(p, p), None, f'{p}ḥ+r→{LONG.get(p, p)} r')
            elif voiced(y): add(1, 'r', None, f'{p}ḥ+{y}→{p}r {y}')
        if y in ('c', 'ch'): add(1, 'ś', None, f'ḥ+{y}→ś{y}')
        elif y in ('ṭ', 'ṭh'): add(1, 'ṣ', None, f'ḥ+{y}→ṣ{y}')
        elif y in ('t', 'th'): add(1, 's', None, f'ḥ+{y}→s{y}')
        elif y in ('k', 'kh', 'p', 'ph'):
            add(0, '', None, f'ḥ+{y}→ḥ {y}')
            sib = 'ṣ' if y in ('k', 'kh') else 's'
            add(1, sib, None, f'ḥ+{y}→{sib}{y} (optional)')
        elif y in ('ś', 'ṣ', 's'):
            add(0, '', None, f'ḥ+{y}→ḥ {y}')
            add(1, y, None, f'ḥ+{y}→{y}{y} (optional)')
        return out
    # ---- final consonants
    if x == 'm':
        if is_vowel(y): add(0, '', None, 'm+V→m')
        else:
            add(1, 'ṃ', None, f'm+{y}→ṃ')
            if y in CLASS_NASAL: add(1, CLASS_NASAL[y], None, f'm+{y}→{CLASS_NASAL[y]} (class nasal)')
        return out
    def reroute(unit):
        # the pausa form ends in s / r / d: analyse as ḥ / ḥ / t, then keep that unit in
        # place if the rule left the final untouched
        res = junction(a[:-1] + [unit], b, compound)
        return [(max(d, 1), (unit if d == 0 else '') + ins, nb, lab) for d, ins, nb, lab in res]
    if x == 'd': return reroute('t')
    if x == 't':
        if y in ('c', 'ch'): add(1, 'c', None, f't+{y}→c{y}')
        elif y in ('j', 'jh'): add(1, 'j', None, f't+{y}→j{y}')
        elif y in ('ṭ', 'ṭh'): add(1, 'ṭ', None, f't+{y}→ṭ{y}')
        elif y in ('ḍ', 'ḍh'): add(1, 'ḍ', None, f't+{y}→ḍ{y}')
        elif y == 'l': add(1, 'l', None, 't+l→ll')
        elif y == 'ś': add(1, 'c', 'ch', 't+ś→cch'); add(1, 'c', None, 't+ś→cś')
        elif y in ('n', 'm'): add(1, 'n', None, f't+{y}→n{y}')
        elif y == 'h': add(1, 'd', 'dh', 't+h→ddh')
        elif voiced(y): add(1, 'd', None, f't+{y}→d {y}')
        else: add(0, '', None, f't+{y}→t')
        return out
    if x == 'k':
        if y in ('n', 'm'): add(1, 'ṅ', None, f'k+{y}→ṅ{y}')
        elif y == 'h': add(1, 'g', 'gh', 'k+h→ggh')
        elif voiced(y): add(1, 'g', None, f'k+{y}→g {y}')
        else: add(0, '', None, f'k+{y}→k')
        return out
    if x == 'ṭ':
        if y in ('n', 'm'): add(1, 'ṇ', None, f'ṭ+{y}→ṇ{y}')
        elif voiced(y): add(1, 'ḍ', None, f'ṭ+{y}→ḍ {y}')
        else: add(0, '', None, f'ṭ+{y}→ṭ')
        return out
    if x == 'p':
        if y in ('n', 'm'): add(1, 'm', None, f'p+{y}→m{y}')
        elif voiced(y): add(1, 'b', None, f'p+{y}→b {y}')
        else: add(0, '', None, f'p+{y}→p')
        return out
    if x == 'n':
        if is_vowel(y):
            if p in SHORT: add(1, 'nn', None, f'n+{y}→nn (after short vowel)')
            add(0, '', None, f'n+{y}→n')
        elif y in ('c', 'ch'): add(1, 'ṃś', None, f'n+{y}→ṃś{y}')
        elif y in ('ṭ', 'ṭh'): add(1, 'ṃṣ', None, f'n+{y}→ṃṣ{y}')
        elif y in ('t', 'th'): add(1, 'ṃs', None, f'n+{y}→ṃs{y}')
        elif y in ('j', 'jh'): add(1, 'ñ', None, f'n+{y}→ñ{y}')
        elif y == 'l': add(1, 'ṃl', None, 'n+l→ṃl'); add(1, 'm\u0310l', None, 'n+l→m̐l'); add(1, 'l', None, 'n+l→ll')
        elif y == 'ś': add(1, 'ñ', None, 'n+ś→ñś'); add(1, 'ñ', 'ch', 'n+ś→ñch')
        else: add(0, '', None, f'n+{y}→n')
        return out
    if x == 'ṅ':
        if is_vowel(y) and p in SHORT: add(1, 'ṅṅ', None, f'ṅ+{y}→ṅṅ')
        add(0, '', None, f'ṅ+{y}→ṅ'); return out
    if x == 'r':
        if y == 'r': add(2, LONG.get(p, p), None, f'{p}r+r→{LONG.get(p, p)} r')
        elif voiced(y): add(0, '', None, f'r+{y}→r')
        else: return reroute('ḥ')
        return out
    if x == 's': return reroute('ḥ')
    # a vowel before ch doubles it: always after a short vowel, optionally after a long one (vai cchinne; 26 Dec 2026)
    if is_vowel(x) and y == 'ch': add(0, '', 'cch', f'{x}+ch→{x} cch')
    add(0, '', None, '—')
    return out

def realise(words, compounds=None, target=None):
    """words: pausa strings; compounds: indices i where words[i]-words[i+1] is a compound
    seam. Yields (unit_list, labels, bounds): bounds[i] is the index in unit_list where
    word i's realised surface begins. If target (a letter string) is given, paths whose
    prefix already disagrees with it are pruned."""
    us = [units(w) for w in words]
    compounds = compounds or set()
    def ok_prefix(acc):
        if target is None: return True
        return target.startswith(''.join(acc))
    def rec(i, acc, cur, labels, bounds):
        if i == len(us) - 1:
            full = acc + cur
            if ok_prefix(full): yield full, labels, bounds
            return
        a = acc + cur
        for drop, ins, nb, lab in junction(cur if cur else a, us[i + 1], i in compounds):
            head = a[:len(a) - drop] + (units(ins) if ins else [])
            nxt = us[i + 1]
            if nb is None: tail = list(nxt)
            elif nb == '': tail = nxt[1:]
            else: tail = units(nb) + nxt[1:]
            if ok_prefix(head):
                yield from rec(i + 1, head, tail, labels + [lab], bounds + [len(head)])
    if us: yield from rec(0, [], us[0], [], [0])

def spans(unit_list, bounds):
    """unit-index bounds → (start, end) letter offsets per word"""
    off = [0]
    for u in unit_list: off.append(off[-1] + len(u))
    b = bounds + [len(unit_list)]
    return [(off[b[i]], off[b[i + 1]]) for i in range(len(bounds))]

PROBES = ['a', 'i', 'u', 'e', 'y', 'v', 'r', 'l', 'g', 'j', 'd', 'b', 'h', 'n', 'm',
          'k', 'c', 'ṭ', 't', 'p', 'ś', 'ṣ', 's']

def check(surface, words, compounds=None, line_final=True):
    """Does some legal sandhi path from the pausa words regenerate the surface letters?
    With line_final=True the last word may also stand in the form sandhi with an unseen next
    word would give it (kaścid at a line end, ananto before brahmā on the next line).
    Returns (ok, labels, spans) on success — spans = (start, end) letter offsets of each
    word in letters(surface) — or (False, None, best_prefix_len)."""
    target = letters(surface)
    best = 0
    for u, labels, bounds in realise(words, compounds, target):
        s = ''.join(u)
        if s == target: return True, labels, spans(u, bounds)
        best = max(best, len(s))
    if line_final:
        for pr in PROBES:
            for u, labels, bounds in realise(list(words) + [pr], compounds, None):
                s = ''.join(u)
                if s.startswith(target) and len(s) - len(target) <= 2:
                    sp = spans(u, bounds)[:-1]
                    sp[-1] = (sp[-1][0], len(target))
                    return True, labels[:-1] + [f'line-final: {labels[-1]} (next line)'], sp
    # no full path: find how far any path gets
    for u, labels, bounds in realise(words, compounds):
        s = ''.join(u); n = 0
        for c1, c2 in zip(s, target):
            if c1 != c2: break
            n += 1
        best = max(best, n)
    return False, None, best

if __name__ == '__main__':
    tests = [
        ("sāvarṇiḥ sūryatanayo yo manuḥ kathyate 'ṣṭamaḥ", ['sāvarṇiḥ', 'sūrya', 'tanayaḥ', 'yaḥ', 'manuḥ', 'kathyate', 'aṣṭamaḥ'], {1}),
        ("niśāmaya tad utpattiṃ vistarād gadato mama", ['niśāmaya', 'tat', 'utpattim', 'vistarāt', 'gadataḥ', 'mama'], set()),
        ("svārociṣe 'ntare pūrvaṃ caitravaṃśasamudbhavaḥ", ['svārociṣe', 'antare', 'pūrvam', 'caitra', 'vaṃśa', 'samudbhavaḥ'], {3, 4}),
        ("tasya pālayataḥ samyak prajāḥ putrān ivaurasān", ['tasya', 'pālayataḥ', 'samyak', 'prajāḥ', 'putrān', 'iva', 'aurasān'], set()),
        ("itaś cetaś ca vicaraṃs tasmin munivarāśrame", ['itas', 'ca', 'itas', 'ca', 'vicaran', 'tasmin', 'muni', 'vara', 'āśrame'], {6, 7}),
        ("so 'cintayat tadā tatra mamatvākṛṣṭacetanaḥ", ['saḥ', 'acintayat', 'tadā', 'tatra', 'mamatva', 'ākṛṣṭa', 'cetanaḥ'], {4, 5}),
        ("sa pṛṣṭas tena kas tvaṃ bho hetuś cāgamane 'tra kaḥ", ['saḥ', 'pṛṣṭaḥ', 'tena', 'kaḥ', 'tvam', 'bhoḥ', 'hetuḥ', 'ca', 'āgamane', 'atra', 'kaḥ'], set()),
        ("kolāvidhvaṃsinas tadā", ['kolā', 'vidhvaṃsinaḥ', 'tadā'], {0}),
        ("ebhiḥ stavaiś ca", ['ebhiḥ', 'stavaiḥ', 'ca'], set()),
        ("punar api", ['punar', 'api'], set()),
        ("kaścid", ['kaḥ', 'cit'], set()),
        ("tair yuddhe", ['taiḥ', 'yuddhe'], set()),
        ("nāma rājābhūt", ['nāma', 'rājā', 'abhūt'], set()),
        ("devī tvam", ['devī', 'tvam'], set()),
        ("WRONG: niśāmaya tad utpattiṃ", ['niśāmaya', 'tat', 'utpatti'], set()),
    ]
    for surf, words, cpd in tests:
        ok, labels, n = check(surf.replace('WRONG: ', ''), words, cpd)
        L = letters(surf.replace('WRONG: ', ''))
        print('OK ' if ok else 'NO ', surf, '|', (labels, [L[a:b] for a, b in n]) if ok else f'dies after {n} letters: {L[:n]}▮')

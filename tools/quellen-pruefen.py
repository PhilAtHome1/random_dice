#!/usr/bin/env python3
"""Prüft die Quellen der Quizfragen.

Für jede Frage in js/fragen/*.js wird jede angegebene Quelle abgerufen und geprüft,
ob die Seite erreichbar ist (HTTP 200) und ob alle Prüfwörter (die Kernaussagen der
Erklärung) wirklich im Text der Quelle vorkommen.

Aufruf:   python3 tools/quellen-pruefen.py            (alle Kategorien)
          python3 tools/quellen-pruefen.py js/fragen/sport.js
Abgerufene Seiten werden in einem Zwischenspeicher abgelegt (Ordner .quellen-cache,
mit --neu wird er ignoriert). Benötigt Internetzugang zu den Quellen-Seiten.
"""
import sys, re, os, json, ssl, html, glob, hashlib, unicodedata, urllib.request, urllib.parse

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
CACHE = os.path.join(ROOT, '.quellen-cache')
FRESH = '--neu' in sys.argv
os.makedirs(CACHE, exist_ok=True)
UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36"
CA = '/root/.ccr/ca-bundle.crt'
CTX = ssl.create_default_context(cafile=CA) if os.path.exists(CA) else ssl.create_default_context()

# Kürzel wie in js/fragen/kategorien.js (QUIZ.SOURCES)
PREFIX = dict(re.findall(r"(\w+): \{ base: '([^']+)'", open(os.path.join(ROOT, 'js/fragen/kategorien.js'), encoding='utf-8').read()))

def url_of(ref):
    m = re.match(r'^([a-z]+):(?!//)(.*)$', ref)
    if m and m.group(1) in PREFIX:
        return PREFIX[m.group(1)] + urllib.parse.quote(m.group(2), safe='/-_.~%()')
    return ref

def fetch(url):
    f = os.path.join(CACHE, hashlib.sha1(url.encode()).hexdigest())
    if os.path.exists(f) and not FRESH:
        d = json.load(open(f))
        return d['status'], d['final'], d['body']
    try:
        req = urllib.request.Request(url, headers={"User-Agent": UA, "Accept-Language": "de,en;q=0.8"})
        with urllib.request.urlopen(req, timeout=40, context=CTX) as r:
            st, final, body = r.status, r.geturl(), r.read().decode('utf-8', 'replace')
    except urllib.error.HTTPError as e:
        st, final, body = e.code, url, ''
    except Exception as e:
        return 0, url, str(e)
    json.dump({'status': st, 'final': final, 'body': body}, open(f, 'w'))
    return st, final, body

def text_of(body):
    m = re.search(r'(?s)<article[^>]*>(.*?)</article>', body)
    b = m.group(1) if m else body
    b = re.sub(r'(?s)<(script|style|nav|header|footer)[^>]*>.*?</\1>', ' ', b)
    return re.sub(r'\s+', ' ', html.unescape(re.sub(r'<[^>]+>', ' ', b))).strip()

def norm(s):
    s = unicodedata.normalize('NFKD', s.lower().replace('ß', 'ss'))
    s = ''.join(c for c in s if not unicodedata.combining(c))
    return re.sub(r'[\s.­  ,\-–]', '', s)

def check_file(path):
    src = open(path, encoding='utf-8').read()
    lines = re.findall(r"^\s*'(.*)',\s*$", src, re.M)
    bad = 0
    for ln in lines:
        parts = ln.split('|')
        if len(parts) < 7:
            print('KEINE QUELLE:', parts[0]); bad += 1; continue
        for s in parts[6].split(';'):
            ref, *words = s.split('~')
            url = url_of(ref)
            st, final, body = fetch(url)
            t = norm(text_of(body))
            missing = [w for w in words if norm(w) not in t]
            if st != 200 or missing or not words:
                bad += 1
                print(f'FEHLER [{st}] {ref} fehlt: {missing or "(kein Prüfwort)"} | {parts[0]}')
    print(f'{path}: {len(lines)} Fragen, {bad} Probleme')
    return bad


if __name__ == '__main__':
    files = [a for a in sys.argv[1:] if not a.startswith('--')] or sorted(
        f for f in glob.glob(os.path.join(ROOT, 'js/fragen/*.js')) if not f.endswith('kategorien.js'))
    sys.exit(1 if sum(check_file(f) for f in files) else 0)

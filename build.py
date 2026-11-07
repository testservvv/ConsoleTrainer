#!/usr/bin/env python3
"""Baut eine einzelne, eigenständige HTML-Datei (dist/konsolen-trainer.html)
aus index.html + allen CSS/JS-Dateien. Aufruf: python3 build.py"""
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parent
html = (ROOT / 'index.html').read_text(encoding='utf-8')


def inline_css(m):
    href = m.group(1)
    css = (ROOT / href).read_text(encoding='utf-8')
    return f'<style>\n/* {href} */\n{css}\n</style>'


def inline_js(m):
    src = m.group(1)
    js = (ROOT / src).read_text(encoding='utf-8')
    js = js.replace('</script', '<\\/script')
    return f'<script>\n/* {src} */\n{js}\n</script>'


html = re.sub(r'<link rel="stylesheet" href="(css/[^"]+)">', inline_css, html)
html = re.sub(r'<script src="(js/[^"]+)"></script>', inline_js, html)
out = ROOT / 'dist' / 'konsolen-trainer.html'
out.parent.mkdir(exist_ok=True)
out.write_text(html, encoding='utf-8')
print(f'{out} – {out.stat().st_size / 1024:.0f} KB')

# Variante für die Veröffentlichung als Artifact: ohne eigenes Dokument-Gerüst
frag = html
for pat in [r'<!doctype html>\s*', r'<html[^>]*>\s*', r'</html>\s*', r'<head>\s*', r'</head>\s*', r'<body>\s*', r'</body>\s*',
            r'<meta charset="utf-8">\s*', r'<meta name="viewport"[^>]*>\s*']:
    frag = re.sub(pat, '', frag, flags=re.I)
art = ROOT / 'dist' / 'artifact.html'
art.write_text(frag.strip() + '\n', encoding='utf-8')
print(f'{art} – {art.stat().st_size / 1024:.0f} KB')

"""Build a double-clickable game from an esbuild IIFE bundle of game.mjs."""
from pathlib import Path
from sys import argv
import base64
import re

root = Path(__file__).resolve().parent
html = (root / 'index.html').read_text(encoding='utf-8')
css = (root / 'style.css').read_text(encoding='utf-8')
js = Path(argv[1]).read_text(encoding='utf-8')
license_text = (root / 'vendor/LICENSE').read_text(encoding='utf-8')
icon = base64.b64encode((root / 'favicon.svg').read_bytes()).decode('ascii')
html = html.replace('./favicon.svg', f'data:image/svg+xml;base64,{icon}')
html = html.replace('<link rel="stylesheet" href="./style.css">', f'<style>\n{css}\n</style>')
js = re.sub(r'</script', lambda m: '<\\/' + m.group()[2:], js, flags=re.I)
html = html.replace('<script type="module" src="./game.mjs"></script>', f'<!--\n{license_text}\n-->\n<script>\n{js}\n</script>')
output = Path(argv[2]); output.parent.mkdir(parents=True, exist_ok=True)
output.write_text(html, encoding='utf-8')

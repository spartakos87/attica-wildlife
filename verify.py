"""Smoke checks for the static build, intended for Python 3.9+."""
from pathlib import Path
from html.parser import HTMLParser
from collections import Counter
from urllib.parse import urlsplit
import json
from check import check

class Audit(HTMLParser):
    def __init__(self):
        super().__init__()
        self.ids, self.local = [], []
        self.dialogs, self.closable = [], set()
    def handle_starttag(self, name, attrs):
        values = dict(attrs)
        if 'id' in values: self.ids.append(values['id'])
        if name == 'dialog':
            self.dialogs.append(values['id'])
        if self.dialogs and name == 'button' and 'close' in values.get('class', '').split():
            self.closable.add(self.dialogs[-1])
        for key in ('href','src'):
            if values.get(key, '').startswith('./'):
                self.local.append(urlsplit(values[key]).path)

    def handle_endtag(self, name):
        if name == 'dialog':
            dialog = self.dialogs.pop()
            assert dialog in self.closable, f'Missing close button in #{dialog}'

root = Path(__file__).parent
if (root/'dist'/'index.html').is_file(): root = root/'dist'
check(root/'sightings.json')
html = (root/'index.html').read_text('utf-8')
parser = Audit()
parser.feed(html)
assert not parser.dialogs, 'Unclosed dialog'
assert not [k for k,v in Counter(parser.ids).items() if v > 1], 'Duplicate ID'
for url in parser.local + ['assets/wildlife.webp','assets/attica.webp','assets/inter-400.woff','assets/inter-700.woff']:
    assert (root/url).is_file() and (root/url).stat().st_size, url
dataset = json.loads((root/'sightings.json').read_text('utf-8'))
assert set(r['species'] for r in dataset['records']) == {'wolf','boar','deer','fox'}
print('Verified all local references and the four filters.')

"""Validate the public sightings data without third-party dependencies."""
from collections import Counter
import json
from datetime import date, datetime, timedelta, timezone
from pathlib import Path
import re
from urllib.parse import urlsplit


def unique_object(items):
    values = {}
    for key, value in items:
        if key in values:
            raise ValueError(f'Duplicate JSON key {key!r}')
        values[key] = value
    return values


def parse_day(value):
    day = date.fromisoformat(value)
    if day.isoformat() != value:
        raise ValueError(f'Use YYYY-MM-DD for {value!r}')
    return day


def check(path):
    data = json.loads(path.read_text(encoding="utf-8"), object_pairs_hook=unique_object)
    checked = parse_day(data['checked'])
    if checked > datetime.now(timezone(timedelta(hours=3))).date():
        raise ValueError('Check date is in the future')
    ids, mentions, counts = set(), set(), Counter()
    for area, (label, lat, lng) in data['areas'].items():
        if not (re.fullmatch('[a-z0-9_-]+', area) and label.strip() and
                35.6 < lat < 38.6 and 22.8 < lng < 24.5):
            raise ValueError(f'Check area {area!r}')
    for item in data["records"]:
        key, area, species, url = (item[k] for k in ("id", "area", "species", "url"))
        source = urlsplit(url)
        published = parse_day(item['published'])
        if published > checked or (item['observed'] is not None and
                                    parse_day(item['observed']) > published):
            raise ValueError(f'Invalid dates in {key}')
        if not re.fullmatch('[a-z0-9_-]+', key) or key in ids or (species, area, url) in mentions:
            raise ValueError(f'Duplicate or invalid ID/source in {key}')
        if species not in ('wolf', 'deer', 'boar', 'fox') or area not in data['areas']:
            raise ValueError(f'Unknown area or species in {key}')
        if not (source.scheme == 'https' and source.hostname and not source.username
                and item['publisher'].strip() and item['summary'].strip()):
            raise ValueError(f'Missing source/summary in {key}')
        ids.add(key)
        mentions.add((species, area, url))
        counts[species] += 1
    print(len(ids), 'records in', len({r['area'] for r in data['records']}), 'areas', dict(counts))


if __name__ == '__main__':
    check(Path(__file__).with_name('sightings.json'))

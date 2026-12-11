#!/usr/bin/env python3
"""Build the explainer atlas: one offline-ish single HTML page (plus a shots/ folder) from
per-project research JSON, optional talk tracks and optional screenshot manifests.

usage:
  build.py --dir WORKDIR --apps moneypulse,auratutor [--names "MoneyPulse,AuraTutor"]
           [--template-dir DIR] [--pii-extra 'regex']

WORKDIR holds:  <app>.json (per SCHEMA.md), talk.json (optional, {app: talk-track}),
                shots/<app>/manifest.json + images (optional, per SHOTS-RULES.md).
Writes:         WORKDIR/index.html and WORKDIR/publish-files.json (input for publish_files).
Exit code 3 if the privacy grep finds anything (index.html is still written for inspection).
"""
import argparse
import json
import os
import re
import sys

ap = argparse.ArgumentParser()
ap.add_argument('--dir', required=True, help='work dir with <app>.json, talk.json, shots/')
ap.add_argument('--apps', required=True, help='comma-separated project keys, in tab order')
ap.add_argument('--names', help='comma-separated display names, same order as --apps')
ap.add_argument('--template-dir', default=os.path.dirname(os.path.abspath(__file__)),
                help='dir with head.html + app.js (default: this script\'s dir)')
ap.add_argument('--pii-extra', action='append', default=[],
                help='extra regex for the privacy grep (owner names, home domain, ...); repeatable')
a = ap.parse_args()

S = os.path.abspath(a.dir)
apps = [x.strip() for x in a.apps.split(',') if x.strip()]
names = [x.strip() for x in a.names.split(',')] if a.names else apps
if len(names) != len(apps):
    sys.exit('--names must have the same count as --apps')

d = {}
for k in apps:
    p = f'{S}/{k}.json'
    if not os.path.exists(p):
        sys.exit(f'missing {p} (write it per SCHEMA.md first)')
    d[k] = json.load(open(p))
d['_meta'] = {'order': apps, 'names': dict(zip(apps, names))}
if os.path.exists(f'{S}/talk.json'):
    d['_talk'] = json.load(open(f'{S}/talk.json'))

shots, files = {}, []
for k in apps:
    m = f'{S}/shots/{k}/manifest.json'
    if not os.path.exists(m):
        continue
    lst = []
    for s in json.load(open(m)):
        p = f'{S}/shots/{k}/{s["file"]}'
        if not os.path.exists(p):
            print('missing', p)
            continue
        s['src'] = f'shots/{k}/{s["file"]}'
        lst.append(s)
        files.append({'as': s['src'], 'path': p})
    shots[k] = lst
d['_shots'] = shots

s = json.dumps(d, ensure_ascii=False)
# Privacy grep: IPv4 addresses, emails, home-style hostnames, plus caller-supplied patterns.
pats = [r'\b\d{1,3}\.\d{1,3}\.\d{1,3}\.\d{1,3}\b',
        r'[\w.+-]+@[\w-]+\.[\w.]+',
        r'\b[\w-]+\.home\.[\w.-]+\b|\.home\.lab\b|\.local\b',
        r'\b(?:sk-|ghp_|github_pat_|xox[bpa]-|AKIA)[A-Za-z0-9_-]{8,}'] + a.pii_extra
bad = False
for pat in pats:
    hits = set(re.findall(pat, s, flags=re.I))
    if hits:
        bad = True
        print('PII?', pat, sorted(hits)[:5])

T = os.path.abspath(a.template_dir)
html = (open(f'{T}/head.html').read()
        + '<script id="data" type="application/json">' + s.replace('</', '<\\/') + '</script>\n<script>\n'
        + open(f'{T}/app.js').read() + '\n</script>\n</body></html>\n')
open(f'{S}/index.html', 'w').write(html)
json.dump([{'as': 'index.html', 'path': f'{S}/index.html'}] + files, open(f'{S}/publish-files.json', 'w'))
print('html', len(html), 'shots', {k: len(v) for k, v in shots.items()}, 'files', len(files),
      'MB', round(sum(os.path.getsize(f['path']) for f in files) / 1e6, 2))
sys.exit(3 if bad else 0)

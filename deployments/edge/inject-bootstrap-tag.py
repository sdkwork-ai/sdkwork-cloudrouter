#!/usr/bin/env python3
"""Idempotently add the trusted-host-channel bootstrap script tag to the served
Cloud Router portal shells (release cloud profile).

The tag is deferred so it stops blocking HTML parsing and subresource discovery
while still executing before the deferred/module application scripts. The
dedicated H5 cashier shell is patched as well.
"""
import os

TAG = '<script defer src="/__sdkwork/credential-entry-bootstrap.js"></script>'
LEGACY_TAG = '<script src="/__sdkwork/credential-entry-bootstrap.js"></script>'

SHELL_PATHS = (
    '/usr/share/sdkwork/router/web/pc/index.html',
    '/usr/share/sdkwork/router/web/h5/index.html',
    '/usr/share/sdkwork/router/web/h5/cashier.html',
)

for path in SHELL_PATHS:
    if not os.path.exists(path):
        continue
    with open(path, encoding='utf-8') as handle:
        html = handle.read()
    if TAG in html:
        print(f'{path}: bootstrap tag present')
        continue
    if LEGACY_TAG in html:
        html = html.replace(LEGACY_TAG, TAG, 1)
        with open(path, 'w', encoding='utf-8') as handle:
            handle.write(html)
        print(f'{path}: bootstrap tag upgraded to defer')
        continue
    index = html.find('<head>')
    if index < 0:
        raise SystemExit(f'{path}: <head> missing')
    index += len('<head>')
    with open(path, 'w', encoding='utf-8') as handle:
        handle.write(html[:index] + '\n    ' + TAG + html[index:])
    print(f'{path}: bootstrap tag injected')

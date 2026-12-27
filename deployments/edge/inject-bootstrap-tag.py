#!/usr/bin/env python3
"""Idempotently add the trusted-host-channel bootstrap script tag to the served
Cloud Router portal shells (release cloud profile).

The edge tag is deferred so it stops blocking HTML parsing and subresource
discovery while still executing before the deferred/module application scripts.
The renderer's own content-hashed public-application-token script MUST also be
deferred: a synchronous renderer script executes during parsing, before the
deferred edge tag, so the edge tag overwrites the valid exp:0 public token with
whatever the host currently publishes (the 2026-12-26 regression that let a
stale edge token break boot). With both tags deferred, document order is kept;
the edge tag is emitted first and the renderer token script after it. The
dedicated H5 cashier shell is patched as well.
"""
import os
import re

TAG = '<script defer src="/__sdkwork/credential-entry-bootstrap.js"></script>'
LEGACY_TAG = '<script src="/__sdkwork/credential-entry-bootstrap.js"></script>'
BUILD_TOKEN_TAG_RE = re.compile(
    r'<script(?P<attrs>[^>]*\bsrc="/credential-entry-bootstrap-[^"]+\.js"[^>]*)>'
)
DEFER_ATTR_RE = re.compile(r'\bdefer\b')

WEB_ROOT = os.environ.get('SDKWORK_CLOUDROUTER_WEB_ROOT', '/usr/share/sdkwork/router/web')
SHELL_PATHS = (
    f'{WEB_ROOT}/pc/index.html',
    f'{WEB_ROOT}/h5/index.html',
    f'{WEB_ROOT}/h5/cashier.html',
)


def defer_renderer_token_script(html: str) -> str:
    """Give the renderer's public-application token script the same defer order
    as the edge tag, so the public token (exp:0) always wins."""

    def upgrade(match: re.Match[str]) -> str:
        attrs = match.group('attrs')
        if DEFER_ATTR_RE.search(attrs):
            return match.group(0)
        return f'<script defer{attrs}>'

    return BUILD_TOKEN_TAG_RE.sub(upgrade, html)


for path in SHELL_PATHS:
    if not os.path.exists(path):
        continue
    with open(path, encoding='utf-8') as handle:
        html = handle.read()
    actions: list[str] = []
    if TAG not in html:
        if LEGACY_TAG in html:
            html = html.replace(LEGACY_TAG, TAG, 1)
            actions.append('bootstrap tag upgraded to defer')
        else:
            index = html.find('<head>')
            if index < 0:
                raise SystemExit(f'{path}: <head> missing')
            index += len('<head>')
            html = html[:index] + '\n    ' + TAG + html[index:]
            actions.append('bootstrap tag injected')
    deferred = defer_renderer_token_script(html)
    if deferred != html:
        html = deferred
        actions.append('renderer token script deferred')
    if not actions:
        print(f'{path}: bootstrap tag present')
        continue
    with open(path, 'w', encoding='utf-8') as handle:
        handle.write(html)
    print(f'{path}: {"; ".join(actions)}')

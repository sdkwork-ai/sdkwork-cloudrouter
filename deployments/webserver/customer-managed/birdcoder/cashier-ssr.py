#!/usr/bin/env python3
"""Edge renderer for the mobile cashier short link.

Serves the H5 `cashier.html` shell for mobile `/cashier/<capability-token>`
requests and, when the public anonymous cashier view is available, embeds the
whitelisted first view (amount, subject, allowed methods, deadline) directly in
the HTML. The browser then paints the payment summary without waiting for the
client bundle or an extra API round trip; the small vanilla JS bundle hydrates
the same markup for payment actions and status polling.

Design constraints:
- only GET/HEAD; only the public anonymous view endpoint is read;
- no client cookies, Authorization, Access-Token, or tenant headers are
  forwarded;
- the response is token-specific and MUST NOT be cached (`no-store`);
- the injected view is filtered to the anonymous whitelist and HTML/JSON
  escaped before insertion;
- failures fall back to the static `cashier.html` shell so the client fetches
  the view normally.
"""
from __future__ import annotations

import html
import http.client
import json
import os
import re
import socketserver
import sys
import time
from datetime import datetime, timezone
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import quote, unquote, urlsplit

WEB_ROOT = os.environ.get("SDKWORK_CLOUDROUTER_CASHIER_SSR_WEB_ROOT", "/usr/share/sdkwork/router/web/h5")
TEMPLATE_NAME = os.environ.get("SDKWORK_CLOUDROUTER_CASHIER_SSR_TEMPLATE", "cashier.html")
API_HOST = os.environ.get("SDKWORK_CLOUDROUTER_CASHIER_SSR_API_ADDR", "127.0.0.1")
API_PORT = int(os.environ.get("SDKWORK_CLOUDROUTER_CASHIER_SSR_API_PORT", "3913"))
API_TIMEOUT_SECONDS = float(os.environ.get("SDKWORK_CLOUDROUTER_CASHIER_SSR_API_TIMEOUT", "0.8"))
BIND_HOST = os.environ.get("SDKWORK_CLOUDROUTER_CASHIER_SSR_BIND", "127.0.0.1")
BIND_PORT = int(os.environ.get("SDKWORK_CLOUDROUTER_CASHIER_SSR_PORT", "4790"))

SSR_START = "<!--SDKWORK_CASHIER_SSR_START-->"
SSR_END = "<!--SDKWORK_CASHIER_SSR_END-->"
BOOTSTRAP_ID = "sdkwork-cashier-bootstrap"
TOKEN_PATTERN = re.compile(r"^(?:v1|s1)\.[A-Za-z0-9._~-]+$")
HOST_PATTERN = re.compile(r"^[A-Za-z0-9.-]+$")

ALLOWED_VIEW_FIELDS = (
    "orderId",
    "orderSn",
    "subject",
    "amount",
    "currencyCode",
    "expireTime",
    "status",
    "payable",
    "allowedMethods",
    "scene",
    "capabilityExpiresAt",
)

SUBJECT_LABELS = {
    "membership": "会员订阅",
    "membership subscription": "会员订阅",
    "vip": "会员订阅",
    "vip membership": "会员订阅",
    "points_recharge": "会员积分充值",
    "points recharge": "会员积分充值",
    "token_bank_recharge": "Token Bank 充值",
    "token bank recharge": "Token Bank 充值",
    "token_bank_plan_purchase": "Token Bank 套餐购买",
    "token bank plan purchase": "Token Bank 套餐购买",
    "token_bank_plan_renewal": "Token Bank 套餐续订",
    "token bank plan renewal": "Token Bank 套餐续订",
    "account_recharge_package": "账户价值包充值",
    "account recharge package": "账户价值包充值",
    "coupon_recharge": "兑换码充值",
    "coupon recharge": "兑换码充值",
    "refund_request": "退款申请",
    "refund request": "退款申请",
    "cash_withdrawal": "提现申请",
    "cash withdrawal": "提现申请",
    "product": "商品订单",
    "virtual_goods": "虚拟商品订单",
    "virtual goods": "虚拟商品订单",
}

CURRENCY_EXPONENTS = {
    "BIF": 0, "CLP": 0, "DJF": 0, "GNF": 0, "ISK": 0, "JPY": 0, "KMF": 0,
    "KRW": 0, "PYG": 0, "RWF": 0, "UGX": 0, "UYI": 0, "VUV": 0, "VND": 0,
    "XAF": 0, "XOF": 0, "XPF": 0, "BHD": 3, "IQD": 3, "JOD": 3, "KWD": 3,
    "LYD": 3, "OMR": 3, "TND": 3,
}


def resolve_api_host(request_host: str) -> str:
    host = (request_host or "").split(":", 1)[0].strip().lower()
    if not host or not HOST_PATTERN.match(host):
        return "api.birdcoder.com"
    if host.startswith("platform."):
        remainder = host[len("platform."):]
        if remainder.startswith("demo."):
            return f"api-demo.{remainder[len('demo.'):]}"
        return f"api.{remainder}"
    return "api.birdcoder.com"


def format_minor_units(minor: str, currency: str) -> str | None:
    raw = str(minor or "").strip()
    if not re.fullmatch(r"-?[0-9]+", raw):
        return None
    negative = raw.startswith("-")
    digits = raw[1:] if negative else raw
    code = str(currency or "").strip().upper()
    exponent = min(CURRENCY_EXPONENTS.get(code, 2), 3)
    padded = digits.rjust(exponent + 1, "0")
    if exponent == 0:
        whole, fraction = padded, ""
    else:
        whole, fraction = padded[:-exponent], "." + padded[-exponent:]
    return f"{'-' if negative else ''}{whole}{fraction}"


def localize_subject(subject: str) -> str:
    value = str(subject or "").strip()
    if not value:
        return ""
    normalized = re.sub(r"\s+", " ", value.lower().replace("_", " "))
    return SUBJECT_LABELS.get(normalized, value)


def parse_time_ms(value: object) -> float:
    text = str(value or "").strip()
    if not text:
        return 0.0
    try:
        return datetime.fromisoformat(text.replace("Z", "+00:00")).timestamp() * 1000.0
    except ValueError:
        return 0.0


def resolve_allowed_method_options(user_agent: str, allowed_methods: list[str]) -> list[dict[str, str]]:
    ua = user_agent or ""
    allowed = set(allowed_methods or [])
    is_mobile = bool(re.search(
        r"Android|iPhone|iPad|iPod|Mobile|Windows Phone|webOS|BlackBerry|IEMobile|Opera Mini",
        ua,
        re.IGNORECASE,
    ))
    is_alipay = bool(re.search(r"AlipayClient", ua, re.IGNORECASE))
    is_wechat = bool(re.search(r"MicroMessenger", ua, re.IGNORECASE))
    wechat = {"method": "wechat_pay", "label": "微信支付", "badge": "微", "bg": "#07C160"}
    alipay = {"method": "alipay_wap", "label": "支付宝", "badge": "支", "bg": "#1677FF"}
    if is_alipay:
        return [alipay] if "alipay_wap" in allowed else []
    if is_wechat:
        if not is_mobile:
            return [wechat] if "wechat_pay" in allowed else []
        if "wechat_jsapi" in allowed or "wechat_h5" in allowed:
            return [wechat]
        return []
    if not is_mobile:
        options = []
        if "wechat_pay" in allowed:
            options.append(wechat)
        if "alipay" in allowed:
            options.append({**alipay, "method": "alipay"})
        return options
    options = []
    if "wechat_h5" in allowed:
        options.append({**wechat, "method": "wechat_h5"})
    if "alipay_wap" in allowed:
        options.append(alipay)
    return options


def filter_view(raw: object) -> dict | None:
    if not isinstance(raw, dict):
        return None
    if not isinstance(raw.get("payable"), bool) or not isinstance(raw.get("status"), str):
        return None
    view: dict = {}
    for field in ALLOWED_VIEW_FIELDS:
        if field not in raw:
            continue
        value = raw[field]
        if field == "allowedMethods":
            if isinstance(value, list):
                view[field] = [item for item in value if isinstance(item, str)]
            else:
                view[field] = []
        elif field == "payable":
            view[field] = value
        elif isinstance(value, (str, bool)):
            view[field] = value
    view.setdefault("allowedMethods", [])
    return view


def view_phase(view: dict) -> str:
    if view.get("payable"):
        return "ready"
    status = str(view.get("status") or "").strip().lower()
    if status in {"paid", "fulfilled", "completed", "refunding", "refunded"}:
        return "paid"
    if status in {"expired", "timeout", "timed_out", "timed-out"}:
        return "expired"
    if status in {"cancelled", "canceled", "closed", "timeout", "refund"}:
        return "cancelled"
    return "not_payable"


def format_countdown(total_seconds: int) -> str:
    minutes = max(total_seconds, 0) // 60
    seconds = max(total_seconds, 0) % 60
    return f"{minutes:02d}:{seconds:02d}"


def render_view_markup(view: dict, user_agent: str) -> str:
    phase = view_phase(view)
    expiry = parse_time_ms(view.get("capabilityExpiresAt")) or parse_time_ms(view.get("expireTime"))
    remaining = max(int(((expiry if expiry else time.time() * 1000 + 900_000) - time.time() * 1000) // 1000), 0)
    if phase == "ready" and expiry and remaining <= 0:
        phase = "expired"
    escape = html.escape
    if phase == "paid":
        return (
            '<div class="min-h-screen bg-canvas px-5 py-6">'
            '<h1 class="mb-4 text-center text-[17px] font-semibold text-text-main">收银台</h1>'
            '<p class="text-sm text-text-sub">支付已完成，订单将尽快为您处理。</p>'
            '<button type="button" class="mt-6 w-full bg-brand-fill text-on-brand font-medium text-[15px] py-3 rounded-xl">'
            '登录后查看订单</button></div>'
        )
    if phase in {"expired", "cancelled", "not_payable"}:
        titles = {
            "expired": ("支付超时", "支付已超时，订单已自动关闭。"),
            "cancelled": ("订单已取消", "订单已取消，如有疑问请联系商家。"),
            "not_payable": ("订单不可支付", "该订单当前状态不支持支付。"),
        }
        title, desc = titles[phase]
        return (
            '<div class="min-h-screen bg-canvas px-5 py-6">'
            '<h1 class="mb-4 text-center text-[17px] font-semibold text-text-main">收银台</h1>'
            f'<p class="text-sm text-text-sub">{escape(desc)}</p>'
            '<button type="button" class="mt-6 w-full border border-border-color text-text-main font-medium text-[15px] py-3 rounded-xl">'
            '登录后查看订单</button></div>'
        )

    amount = view.get("amount", "")
    currency = view.get("currencyCode", "CNY")
    formatted = format_minor_units(amount, currency)
    amount_text = f"{amount} {currency}" if formatted is None else formatted
    symbol = "¥" if currency == "CNY" else "$" if currency == "USD" else ""
    amount_display = f"{symbol}{formatted}" if formatted is not None and symbol else amount_text
    subject = localize_subject(view.get("subject", ""))

    parts = [
        '<div class="min-h-screen bg-canvas px-5 py-6">',
        '<h1 class="mb-4 text-center text-[17px] font-semibold text-text-main">收银台</h1>',
        '<div class="rounded-2xl bg-surface p-5 shadow-sm">',
        '<p class="text-xs text-text-sub">支付金额</p>',
        f'<p class="mt-1 text-3xl font-bold text-text-main">{escape(amount_display)}</p>',
    ]
    if subject:
        parts.append(f'<p class="mt-2 text-sm text-text-sub">{escape(subject)}</p>')
    if remaining > 0:
        parts.append(
            f'<p class="mt-3 text-xs text-text-sub">剩余 {format_countdown(remaining)} 自动关闭</p>'
        )
    parts.append("</div>")

    options = resolve_allowed_method_options(user_agent, list(view.get("allowedMethods") or []))
    parts.append('<div class="mt-4 space-y-3">')
    if not options:
        parts.append('<p class="text-sm text-text-sub">请在微信或支付宝中打开本页面完成支付</p>')
    else:
        for option in options:
            parts.append(
                '<button type="button" class="flex w-full items-center gap-3 rounded-xl border border-border-color bg-surface px-4 py-4 text-left disabled:opacity-60">'
                f'<span class="flex h-8 w-8 items-center justify-center rounded-full text-white text-sm" style="background:{escape(option["bg"])}">{escape(option["badge"])}</span>'
                f'<span class="text-[15px] font-medium text-text-main">{escape(option["label"])}</span>'
                '</button>'
            )
    parts.append("</div></div>")
    return "".join(parts)


def json_for_template(payload: object) -> str:
    text = json.dumps(payload, ensure_ascii=False, separators=(",", ":"))
    return (
        text.replace("&", "\\u0026")
        .replace("<", "\\u003c")
        .replace(">", "\\u003e")
        .replace("\u2028", "\\u2028")
        .replace("\u2029", "\\u2029")
    )


def render_cashier_html(template: str, view: dict | None, request_host: str, user_agent: str) -> str:
    api_host = resolve_api_host(request_host)
    output = template
    if "rel=\"preconnect\"" not in output:
        output = output.replace(
            "<head>",
            f'<head>\n    <link rel="preconnect" href="https://{html.escape(api_host)}" crossorigin />',
            1,
        )
    if view is None:
        return output
    if SSR_START in output and SSR_END in output:
        start = output.index(SSR_START) + len(SSR_START)
        end = output.index(SSR_END)
        output = output[:start] + render_view_markup(view, user_agent) + output[end:]
    bootstrap = (
        f'<template id="{BOOTSTRAP_ID}">'
        f'{json_for_template({"view": view})}'
        "</template>"
    )
    if f'id="{BOOTSTRAP_ID}"' not in output:
        marker = '<script type="module"'
        index = output.find(marker)
        if index >= 0:
            output = output[:index] + bootstrap + "\n    " + output[index:]
        else:
            output = output.replace("</body>", f"{bootstrap}\n  </body>", 1)
    return output


def fetch_cashier_view(api_host: str, token: str) -> dict | None:
    path = f"/app/v3/api/cashier/{quote(token, safe='')}"
    connection = http.client.HTTPConnection(API_HOST, API_PORT, timeout=API_TIMEOUT_SECONDS)
    try:
        connection.request(
            "GET",
            path,
            headers={
                "Host": api_host,
                "Accept": "application/json",
                "User-Agent": "sdkwork-cloudrouter-cashier-ssr",
            },
        )
        response = connection.getresponse()
        if response.status != 200:
            return None
        body = response.read(262_144)
    except Exception:
        return None
    finally:
        connection.close()
    try:
        payload = json.loads(body.decode("utf-8"))
    except Exception:
        return None
    if not isinstance(payload, dict) or payload.get("code") != 0:
        return None
    data = payload.get("data")
    item = data.get("item") if isinstance(data, dict) else None
    return filter_view(item)


class CashierSsrHandler(BaseHTTPRequestHandler):
    protocol_version = "HTTP/1.1"
    server_version = "sdkwork-cashier-ssr"
    sys_version = ""

    def log_message(self, format: str, *args: object) -> None:  # noqa: A002
        # Never write the request path/token into service logs.
        return

    def _send(self, status: int, body: bytes, content_type: str) -> None:
        self.send_response(status)
        self.send_header("Content-Type", content_type)
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Cache-Control", "no-store")
        self.send_header("X-Content-Type-Options", "nosniff")
        self.send_header("Referrer-Policy", "strict-origin-when-cross-origin")
        self.end_headers()
        if self.command != "HEAD":
            self.wfile.write(body)

    def _template_path(self) -> str:
        return os.path.join(WEB_ROOT, TEMPLATE_NAME)

    def do_HEAD(self) -> None:  # noqa: N802
        self.do_GET()

    def do_GET(self) -> None:  # noqa: N802
        parsed = urlsplit(self.path)
        path = parsed.path
        if path == "/healthz":
            self._send(200, b"ok\n", "text/plain; charset=utf-8")
            return
        if not path.startswith("/cashier/"):
            self._send(404, b"not found\n", "text/plain; charset=utf-8")
            return
        segment = unquote(path[len("/cashier/"):]).strip("/")
        if not segment or "/" in segment:
            self._send(404, b"not found\n", "text/plain; charset=utf-8")
            return
        try:
            with open(self._template_path(), encoding="utf-8") as handle:
                template = handle.read()
        except OSError:
            self._send(503, b"cashier shell unavailable\n", "text/plain; charset=utf-8")
            return
        host = self.headers.get("Host", "")
        api_host = resolve_api_host(host)
        user_agent = self.headers.get("User-Agent", "")
        view = fetch_cashier_view(api_host, segment) if TOKEN_PATTERN.match(segment) else None
        rendered = render_cashier_html(template, view, host, user_agent)
        self._send(200, rendered.encode("utf-8"), "text/html; charset=utf-8")

    def do_POST(self) -> None:  # noqa: N802
        self._send(405, b"method not allowed\n", "text/plain; charset=utf-8")

    def do_PUT(self) -> None:  # noqa: N802
        self._send(405, b"method not allowed\n", "text/plain; charset=utf-8")


class ReusableThreadingHTTPServer(ThreadingHTTPServer):
    allow_reuse_address = True
    daemon_threads = True


def main() -> None:
    server = ReusableThreadingHTTPServer((BIND_HOST, BIND_PORT), CashierSsrHandler)
    print(f"sdkwork cashier ssr listening on {BIND_HOST}:{BIND_PORT}", flush=True)
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        pass
    finally:
        server.server_close()


if __name__ == "__main__":
    if len(sys.argv) > 1 and sys.argv[1] == "--check":
        # Tiny offline sanity check used by local verification.
        sample_template = (
            "<html><head></head><body><div id=\"root\">"
            f"{SSR_START}{SSR_END}</div>"
            "<script type=\"module\" src=\"/assets/x.js\"></script></body></html>"
        )
        sample_view = filter_view({
            "orderId": "1", "subject": "membership", "amount": "1234",
            "currencyCode": "CNY", "status": "pending_payment", "payable": True,
            "allowedMethods": ["wechat_jsapi"], "capabilityExpiresAt": "2099-01-01T00:00:00Z",
            "ownerUserId": "must-not-leak",
        })
        assert sample_view is not None and "ownerUserId" not in sample_view
        rendered = render_cashier_html(sample_template, sample_view, "platform.birdcoder.com", "MicroMessenger Mobile")
        assert "12.34" in rendered and "会员订阅" in rendered and "must-not-leak" not in rendered
        assert "sdkwork-cashier-bootstrap" in rendered and "api.birdcoder.com" in rendered
        print("cashier ssr check passed")
    else:
        main()

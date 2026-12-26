from __future__ import annotations

import importlib.util
import json
import tempfile
import threading
import unittest
import urllib.request
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
SSR_PATH = ROOT / "deployments" / "webserver" / "customer-managed" / "birdcoder" / "cashier-ssr.py"

spec = importlib.util.spec_from_file_location("cashier_ssr", SSR_PATH)
cashier_ssr = importlib.util.module_from_spec(spec)
assert spec.loader is not None
spec.loader.exec_module(cashier_ssr)


TEMPLATE = (
    '<html lang="zh-CN"><head><meta charset="UTF-8" /></head><body>'
    '<div id="root"><!--SDKWORK_CASHIER_SSR_START--><p>loading</p><!--SDKWORK_CASHIER_SSR_END--></div>'
    '<script type="module" src="/assets/cashier.js"></script></body></html>'
)


class CashierSsrTests(unittest.TestCase):
    def test_filter_view_keeps_only_whitelist(self) -> None:
        view = cashier_ssr.filter_view({
            "orderId": "ord-1",
            "subject": "membership",
            "amount": "1234",
            "currencyCode": "CNY",
            "status": "pending_payment",
            "payable": True,
            "allowedMethods": ["wechat_jsapi", 42],
            "capabilityExpiresAt": "2099-01-01T00:00:00Z",
            "ownerUserId": "must-not-leak",
            "phone": "13800000000",
        })
        self.assertIsNotNone(view)
        self.assertEqual(view["allowedMethods"], ["wechat_jsapi"])
        self.assertNotIn("ownerUserId", view)
        self.assertNotIn("phone", view)

    def test_filter_view_rejects_malformed_shape(self) -> None:
        self.assertIsNone(cashier_ssr.filter_view({"status": "pending_payment"}))
        self.assertIsNone(cashier_ssr.filter_view("not-an-object"))

    def test_resolve_api_host_maps_platform_names(self) -> None:
        self.assertEqual(cashier_ssr.resolve_api_host("platform.birdcoder.com"), "api.birdcoder.com")
        self.assertEqual(cashier_ssr.resolve_api_host("platform.sdkwork.com"), "api.sdkwork.com")
        self.assertEqual(cashier_ssr.resolve_api_host("platform.birdcoder.cn"), "api.birdcoder.cn")
        self.assertEqual(cashier_ssr.resolve_api_host("platform.demo.sdkwork.com"), "api-demo.sdkwork.com")
        self.assertEqual(cashier_ssr.resolve_api_host("evil.example.com"), "api.birdcoder.com")

    def test_render_injects_view_markup_bootstrap_and_preconnect(self) -> None:
        view = cashier_ssr.filter_view({
            "orderId": "ord-1",
            "subject": "membership",
            "amount": "1234",
            "currencyCode": "CNY",
            "status": "pending_payment",
            "payable": True,
            "allowedMethods": ["wechat_jsapi"],
            "capabilityExpiresAt": "2099-01-01T00:00:00Z",
        })
        rendered = cashier_ssr.render_cashier_html(
            TEMPLATE, view, "platform.birdcoder.com", "Mozilla/5.0 MicroMessenger Mobile"
        )
        self.assertNotIn("loading", rendered)
        self.assertIn("会员订阅", rendered)
        self.assertIn("¥12.34", rendered)
        self.assertIn("微信支付", rendered)
        self.assertIn("sdkwork-cashier-bootstrap", rendered)
        self.assertIn('rel="preconnect"', rendered)
        self.assertIn("https://api.birdcoder.com", rendered)

    def test_render_escapes_json_for_html_template(self) -> None:
        payload = cashier_ssr.json_for_template({"view": {"subject": "</template><script>alert(1)</script>&"}})
        self.assertNotIn("<", payload)
        self.assertNotIn(">", payload)
        self.assertNotIn("&", payload)
        self.assertIn("\\u003c", payload)
        self.assertIn("\\u003e", payload)
        self.assertIn("\\u0026", payload)

    def test_render_without_view_returns_static_shell(self) -> None:
        rendered = cashier_ssr.render_cashier_html(TEMPLATE, None, "platform.birdcoder.com", "")
        self.assertIn("loading", rendered)
        self.assertNotIn("sdkwork-cashier-bootstrap", rendered)
        self.assertIn('rel="preconnect"', rendered)

    def test_currency_minor_units_follow_iso_exponent(self) -> None:
        self.assertEqual(cashier_ssr.format_minor_units("1234", "CNY"), "12.34")
        self.assertEqual(cashier_ssr.format_minor_units("1234", "JPY"), "1234")
        self.assertEqual(cashier_ssr.format_minor_units("1234", "KWD"), "1.234")
        self.assertIsNone(cashier_ssr.format_minor_units("abc", "CNY"))

    def test_http_handler_serves_ssr_with_no_store_and_falls_back_to_shell(self) -> None:
        class FakeApi(BaseHTTPRequestHandler):
            def log_message(self, *args) -> None:
                return

            def do_GET(self) -> None:  # noqa: N802
                if self.path.startswith("/app/v3/api/cashier/s1.test"):
                    body = json.dumps({
                        "code": 0,
                        "data": {
                            "item": {
                                "orderId": "ord-1",
                                "subject": "membership",
                                "amount": "1234",
                                "currencyCode": "CNY",
                                "status": "pending_payment",
                                "payable": True,
                                "allowedMethods": ["wechat_h5"],
                                "capabilityExpiresAt": "2099-01-01T00:00:00Z",
                                "ownerUserId": "must-not-leak",
                            }
                        },
                    }).encode()
                    self.send_response(200)
                else:
                    body = b'{"code":40401}'
                    self.send_response(404)
                self.send_header("Content-Type", "application/json")
                self.send_header("Content-Length", str(len(body)))
                self.end_headers()
                self.wfile.write(body)

        with tempfile.TemporaryDirectory() as temp_dir:
            Path(temp_dir, "cashier.html").write_text(TEMPLATE, encoding="utf-8")
            api_server = ThreadingHTTPServer(("127.0.0.1", 0), FakeApi)
            threading.Thread(target=api_server.serve_forever, daemon=True).start()
            old_values = (
                cashier_ssr.WEB_ROOT,
                cashier_ssr.API_HOST,
                cashier_ssr.API_PORT,
                cashier_ssr.API_TIMEOUT_SECONDS,
            )
            cashier_ssr.WEB_ROOT = temp_dir
            cashier_ssr.API_HOST = "127.0.0.1"
            cashier_ssr.API_PORT = api_server.server_address[1]
            cashier_ssr.API_TIMEOUT_SECONDS = 1.0
            ssr_server = cashier_ssr.ReusableThreadingHTTPServer(("127.0.0.1", 0), cashier_ssr.CashierSsrHandler)
            threading.Thread(target=ssr_server.serve_forever, daemon=True).start()
            try:
                port = ssr_server.server_address[1]
                request = urllib.request.Request(
                    f"http://127.0.0.1:{port}/cashier/s1.test",
                    headers={
                        "Host": "platform.birdcoder.com",
                        "User-Agent": "Mozilla/5.0 MicroMessenger Mobile",
                    },
                )
                with urllib.request.urlopen(request, timeout=5) as response:
                    html = response.read().decode("utf-8")
                    self.assertEqual(response.status, 200)
                    self.assertEqual(response.headers.get("Cache-Control"), "no-store")
                self.assertIn("sdkwork-cashier-bootstrap", html)
                self.assertIn("会员订阅", html)
                self.assertIn("¥12.34", html)
                self.assertNotIn("must-not-leak", html)

                legacy_request = urllib.request.Request(
                    f"http://127.0.0.1:{port}/cashier/legacy-order-id",
                    headers={"Host": "platform.birdcoder.com"},
                )
                with urllib.request.urlopen(legacy_request, timeout=5) as response:
                    legacy_html = response.read().decode("utf-8")
                    self.assertEqual(response.status, 200)
                self.assertIn("loading", legacy_html)
                self.assertNotIn("sdkwork-cashier-bootstrap", legacy_html)
            finally:
                ssr_server.shutdown()
                ssr_server.server_close()
                api_server.shutdown()
                api_server.server_close()
                (
                    cashier_ssr.WEB_ROOT,
                    cashier_ssr.API_HOST,
                    cashier_ssr.API_PORT,
                    cashier_ssr.API_TIMEOUT_SECONDS,
                ) = old_values


if __name__ == "__main__":
    unittest.main()

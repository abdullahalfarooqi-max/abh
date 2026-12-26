"""End-to-end live HTTP API verification tests for Abdullah Business Hub."""

import io
import threading
import time
import unittest

import requests
import uvicorn
from PIL import Image

from app.db import get_connection
from server import UPLOADS_DIR, app


class ABHApiTests(unittest.TestCase):
    base_url = "http://127.0.0.1:18080"
    server: uvicorn.Server
    thread: threading.Thread

    @classmethod
    def setUpClass(cls) -> None:
        config = uvicorn.Config(app, host="127.0.0.1", port=18080, log_level="error")
        cls.server = uvicorn.Server(config)
        cls.thread = threading.Thread(target=cls.server.run, daemon=True)
        cls.thread.start()
        for _ in range(40):
            try:
                r = requests.get(f"{cls.base_url}/api/health", timeout=0.5)
                if r.ok:
                    break
            except Exception:
                time.sleep(0.1)

    @classmethod
    def tearDownClass(cls) -> None:
        cls.server.should_exit = True
        cls.thread.join(timeout=3)

    def test_storefront_and_admin_lifecycle(self) -> None:
        health = requests.get(f"{self.base_url}/api/health", timeout=5)
        self.assertEqual(health.status_code, 200)
        self.assertTrue(health.json()["ok"])

        sf = requests.get(f"{self.base_url}/api/storefront", timeout=5).json()
        self.assertGreaterEqual(len(sf["categories"]), 3)
        self.assertGreaterEqual(len(sf["products"]), 6)

        idx = requests.get(f"{self.base_url}/", timeout=5)
        self.assertEqual(idx.status_code, 200)
        self.assertIn("Abdullah Business Hub", idx.text)

        adm = requests.get(f"{self.base_url}/admin", timeout=5)
        self.assertEqual(adm.status_code, 200)
        self.assertIn("Seller Listing Studio", adm.text)

        hero_img = requests.get(f"{self.base_url}/assets/images/hero-organic.jpg", timeout=5)
        self.assertEqual(hero_img.status_code, 200)

        unauth = requests.post(
            f"{self.base_url}/api/products",
            json={"name_en": "X", "category_id": "cat-honey"},
            timeout=5,
        )
        self.assertEqual(unauth.status_code, 401)

        login = requests.post(
            f"{self.base_url}/api/admin/login",
            json={"passcode": "abh2026"},
            timeout=5,
        )
        self.assertEqual(login.status_code, 200)
        token = login.json()["token"]
        headers = {"X-Admin-Token": token}

        buf = io.BytesIO()
        Image.new("RGB", (64, 64), color=(200, 138, 30)).save(buf, format="JPEG")
        buf.seek(0)
        up = requests.post(
            f"{self.base_url}/api/upload",
            headers=headers,
            files={"file": ("sample.jpg", buf, "image/jpeg")},
            timeout=5,
        )
        self.assertEqual(up.status_code, 200)
        uploaded_name = up.json()["filename"]

        created = requests.post(
            f"{self.base_url}/api/products",
            headers=headers,
            json={
                "name_en": "Test Kalonji Honey",
                "name_ur": "ٹیسٹ کلونجی شہد",
                "category_id": "cat-honey",
                "variants": [{"label": "500g Jar", "price": 1900, "compare_price": 2200}],
                "image_url": up.json()["url"],
            },
            timeout=5,
        )
        self.assertEqual(created.status_code, 201)
        prod_id = created.json()["product"]["id"]

        updated = requests.put(
            f"{self.base_url}/api/products/{prod_id}",
            headers=headers,
            json={"in_stock": False, "stock_qty": 0},
            timeout=5,
        )
        self.assertEqual(updated.status_code, 200)
        self.assertFalse(updated.json()["product"]["in_stock"])

        deleted = requests.delete(
            f"{self.base_url}/api/products/{prod_id}",
            headers=headers,
            timeout=5,
        )
        self.assertEqual(deleted.status_code, 200)

        order_res = requests.post(
            f"{self.base_url}/api/orders",
            json={
                "customer_name": "Bilal Test",
                "customer_phone": "03001234567",
                "customer_city": "Islamabad",
                "customer_address": "Sector F-10",
                "items": [{"product_id": "prod-sidr-honey", "variant_label": "500g Glass Jar", "qty": 2}],
            },
            timeout=5,
        )
        self.assertEqual(order_res.status_code, 201)
        order_data = order_res.json()["order"]
        order_code = order_data["order_code"]
        self.assertEqual(order_data["subtotal"], 4900)
        self.assertEqual(order_data["delivery_fee"], 250)

        track = requests.get(f"{self.base_url}/api/orders/track/{order_code}", timeout=5)
        self.assertEqual(track.status_code, 200)
        self.assertEqual(track.json()["order"]["status"], "Pending")

        with get_connection() as conn:
            conn.execute("DELETE FROM orders WHERE order_code = ?", (order_code,))
            conn.execute("DELETE FROM admin_sessions WHERE token = ?", (token,))
            conn.commit()
        upload_path = UPLOADS_DIR / uploaded_name
        if upload_path.exists():
            upload_path.unlink()


if __name__ == "__main__":
    unittest.main(verbosity=2)

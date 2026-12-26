"""Database schema, seeding, and data access helpers for Abdullah Business Hub."""

from __future__ import annotations

import hashlib
import json
import os
import secrets
import sqlite3
from contextlib import contextmanager
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Iterator

BASE_DIR = Path(__file__).resolve().parent.parent
DATA_DIR = BASE_DIR / "data"
UPLOADS_DIR = BASE_DIR / "uploads"
DB_PATH = DATA_DIR / "abh.db"


def utc_now() -> str:
    """Return an ISO-8601 UTC timestamp string."""
    return datetime.now(timezone.utc).isoformat()


@contextmanager
def get_connection() -> Iterator[sqlite3.Connection]:
    """Yield a SQLite connection with row dictionary access and automatic closing."""
    DATA_DIR.mkdir(parents=True, exist_ok=True)
    UPLOADS_DIR.mkdir(parents=True, exist_ok=True)
    conn = sqlite3.connect(DB_PATH, check_same_thread=False)
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA foreign_keys = ON")
    try:
        yield conn
    except Exception:
        conn.rollback()
        raise
    finally:
        conn.close()


def hash_passcode(passcode: str, salt: str | None = None) -> str:
    """Hash a seller passcode with PBKDF2-HMAC-SHA256."""
    salt = salt or secrets.token_hex(16)
    digest = hashlib.pbkdf2_hmac(
        "sha256", passcode.encode("utf-8"), salt.encode("utf-8"), 120_000
    ).hex()
    return f"{salt}${digest}"


def verify_passcode(passcode: str, stored_hash: str) -> bool:
    """Verify a plaintext passcode against a stored salt$digest string."""
    if "$" not in stored_hash:
        return False
    salt, _ = stored_hash.split("$", 1)
    candidate = hash_passcode(passcode, salt)
    return secrets.compare_digest(candidate, stored_hash)


def init_db() -> None:
    """Create tables if missing and seed initial organic catalog on first run."""
    with get_connection() as conn:
        conn.executescript(
            """
            CREATE TABLE IF NOT EXISTS settings (
                key TEXT PRIMARY KEY,
                value TEXT NOT NULL
            );

            CREATE TABLE IF NOT EXISTS categories (
                id TEXT PRIMARY KEY,
                slug TEXT UNIQUE NOT NULL,
                name_en TEXT NOT NULL,
                name_ur TEXT NOT NULL DEFAULT '',
                description_en TEXT NOT NULL DEFAULT '',
                description_ur TEXT NOT NULL DEFAULT '',
                accent_color TEXT NOT NULL DEFAULT '#1B3B2B',
                icon TEXT NOT NULL DEFAULT 'leaf',
                sort_order INTEGER NOT NULL DEFAULT 0,
                created_at TEXT NOT NULL
            );

            CREATE TABLE IF NOT EXISTS products (
                id TEXT PRIMARY KEY,
                slug TEXT UNIQUE NOT NULL,
                category_id TEXT NOT NULL,
                name_en TEXT NOT NULL,
                name_ur TEXT NOT NULL DEFAULT '',
                tagline_en TEXT NOT NULL DEFAULT '',
                tagline_ur TEXT NOT NULL DEFAULT '',
                description_en TEXT NOT NULL DEFAULT '',
                description_ur TEXT NOT NULL DEFAULT '',
                origin TEXT NOT NULL DEFAULT '',
                purity_badge TEXT NOT NULL DEFAULT '100% Pure Organic',
                price INTEGER NOT NULL DEFAULT 0,
                compare_price INTEGER NOT NULL DEFAULT 0,
                unit_label TEXT NOT NULL DEFAULT '500g',
                variants_json TEXT NOT NULL DEFAULT '[]',
                benefits_json TEXT NOT NULL DEFAULT '[]',
                image_url TEXT NOT NULL DEFAULT '',
                gallery_json TEXT NOT NULL DEFAULT '[]',
                stock_qty INTEGER NOT NULL DEFAULT 25,
                in_stock INTEGER NOT NULL DEFAULT 1,
                featured INTEGER NOT NULL DEFAULT 0,
                sort_order INTEGER NOT NULL DEFAULT 0,
                created_at TEXT NOT NULL,
                updated_at TEXT NOT NULL,
                FOREIGN KEY (category_id) REFERENCES categories(id) ON DELETE RESTRICT
            );

            CREATE TABLE IF NOT EXISTS orders (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                order_code TEXT UNIQUE NOT NULL,
                customer_name TEXT NOT NULL,
                customer_phone TEXT NOT NULL,
                customer_city TEXT NOT NULL,
                customer_address TEXT NOT NULL,
                payment_method TEXT NOT NULL DEFAULT 'Cash on Delivery',
                notes TEXT NOT NULL DEFAULT '',
                items_json TEXT NOT NULL,
                subtotal INTEGER NOT NULL,
                delivery_fee INTEGER NOT NULL,
                total INTEGER NOT NULL,
                status TEXT NOT NULL DEFAULT 'Pending',
                created_at TEXT NOT NULL,
                updated_at TEXT NOT NULL
            );

            CREATE TABLE IF NOT EXISTS admin_sessions (
                token TEXT PRIMARY KEY,
                created_at TEXT NOT NULL
            );
            """
        )

        _seed_defaults(conn)
        conn.commit()


def _seed_defaults(conn: sqlite3.Connection) -> None:
    """Populate default settings, categories, and flagship organic products once."""
    now = utc_now()

    default_settings: dict[str, str] = {
        "brand_name": "Abdullah Business Hub",
        "brand_short": "ABH Organics",
        "brand_tagline_en": "Pure Organic Provisions — Direct From Harvest To Your Home",
        "brand_tagline_ur": "خالص آرگینک مصنوعات — قدرت کا خالص تحفہ آپ کے دسترخوان تک",
        "announcement_en": "100% Lab-Tested Pure Organic • Free Delivery Above Rs. 5,000 • Cash on Delivery Available",
        "announcement_ur": "100% خالص و لیب ٹیسٹڈ آرگینک مصنوعات • 5,000 روپے سے زائد آرڈر پر مفت ڈلیوری • کیش آن ڈلیوری",
        "whatsapp_number": "923001234567",
        "support_email": "orders@abdullahbusinesshub.com",
        "city_origin": "Pakistan",
        "currency": "Rs.",
        "free_shipping_threshold": "5000",
        "delivery_fee": "250",
        "admin_passcode_hash": hash_passcode("abh2026"),
        "seeded_v1": "1",
    }

    for k, v in default_settings.items():
        conn.execute(
            "INSERT OR IGNORE INTO settings (key, value) VALUES (?, ?)",
            (k, v),
        )

    existing_cats = conn.execute("SELECT COUNT(*) AS cnt FROM categories").fetchone()["cnt"]
    if existing_cats > 0:
        return

    categories = [
        {
            "id": "cat-honey",
            "slug": "honey",
            "name_en": "Raw & Wild Honey",
            "name_ur": "خالص شہد",
            "description_en": "Unheated, unfiltered single-origin honey harvested directly from wild flora and Sidr groves.",
            "description_ur": "بیری، پھلائی اور جنگلی پھولوں سے حاصل شدہ 100% خالص اور غیر گرم شدہ شہد۔",
            "accent_color": "#C88A1E",
            "icon": "honey",
            "sort_order": 1,
        },
        {
            "id": "cat-olive-oil",
            "slug": "olive-oil",
            "name_en": "Extra Virgin Olive Oil",
            "name_ur": "خالص زیتون کا تیل",
            "description_en": "First cold-pressed extra virgin olive oil rich in natural polyphenols and fresh harvest aroma.",
            "description_ur": "پہلی کولڈ پریسنگ سے تیار کردہ خالص ایکسٹرا ورجن زیتون کا تیل، صحت اور ذائقے سے بھرپور۔",
            "accent_color": "#2E5A44",
            "icon": "olive",
            "sort_order": 2,
        },
        {
            "id": "cat-desi-ghee",
            "slug": "desi-ghee",
            "name_en": "Pure Bilona Desi Ghee",
            "name_ur": "خالص دیسی گھی",
            "description_en": "Slow-churned traditional Bilona desi ghee crafted from pasture-raised cow & buffalo cultured butter.",
            "description_ur": "روایتی بلو نے کے طریقے سے تیار کردہ دانے دار اور خوشبودار خالص دیسی گھی۔",
            "accent_color": "#D49B2A",
            "icon": "ghee",
            "sort_order": 3,
        },
    ]

    for cat in categories:
        conn.execute(
            """
            INSERT INTO categories (id, slug, name_en, name_ur, description_en, description_ur, accent_color, icon, sort_order, created_at)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (
                cat["id"],
                cat["slug"],
                cat["name_en"],
                cat["name_ur"],
                cat["description_en"],
                cat["description_ur"],
                cat["accent_color"],
                cat["icon"],
                cat["sort_order"],
                now,
            ),
        )

    products = [
        {
            "id": "prod-sidr-honey",
            "slug": "royal-sidr-beri-honey",
            "category_id": "cat-honey",
            "name_en": "Royal Sidr (Beri) Raw Honey",
            "name_ur": "شاہی بیری کا خالص شہد",
            "tagline_en": "Single-Origin Karak Harvest • Rich Amber & Velvet Finish",
            "tagline_ur": "کرک کے جنگلات سے حاصل شدہ خالص بیری کا شہد",
            "description_en": "Harvested once a year during the autumn bloom of wild Sidr (Beri) trees. Unheated, raw, and packed with natural enzymes, antioxidants, and a deep caramel-woody richness.",
            "description_ur": "خزاں کے موسم میں بیری کے درختوں کے پھولوں سے سال میں ایک بار حاصل کیا جانے والا نایاب خالص شہد۔ بغیر کسی ملاوٹ اور گرم کیے محفوظ کیا گیا۔",
            "origin": "Karak & Kohat Valleys",
            "purity_badge": "Lab-Tested Raw",
            "price": 2450,
            "compare_price": 2800,
            "unit_label": "500g Jar",
            "variants": [
                {"label": "250g Glass Jar", "price": 1350, "compare_price": 1550, "sku": "ABH-SH-250"},
                {"label": "500g Glass Jar", "price": 2450, "compare_price": 2800, "sku": "ABH-SH-500"},
                {"label": "1kg Family Jar", "price": 4650, "compare_price": 5200, "sku": "ABH-SH-1K"},
            ],
            "benefits": [
                "Zero sugar syrup or heat pasteurization",
                "Rich in natural enzymes & pollen",
                "Glass jar sealed for long-lasting purity",
            ],
            "image_url": "/assets/images/sidr-honey.jpg",
            "stock_qty": 40,
            "in_stock": 1,
            "featured": 1,
            "sort_order": 1,
        },
        {
            "id": "prod-acacia-kalonji-honey",
            "slug": "wild-acacia-phulai-honey",
            "category_id": "cat-honey",
            "name_en": "Wild Acacia (Phulai) Forest Honey",
            "name_ur": "جنگلی پھلائی کا خالص شہد",
            "tagline_en": "Light Golden Floral Nectar • Slow Crystallizing",
            "tagline_ur": "پہاڑی پھلائی کے پھولوں کا ہلکا سنہری شہد",
            "description_en": "Delicately floral, light-bodied raw honey gathered from pristine foothills of Margalla and Potohar. Ideal for daily immunity, warm morning water, herbal tea, and kids.",
            "description_ur": "پوٹھو ہار اور پہاڑی علاقوں کی خالص پھلائی سے حاصل شدہ خوشبودار اور ہلکا شہد۔ روزمرہ استعمال اور قوت مدافعت کے لیے بہترین۔",
            "origin": "Potohar Foothills",
            "purity_badge": "100% Unfiltered",
            "price": 1850,
            "compare_price": 2150,
            "unit_label": "500g Jar",
            "variants": [
                {"label": "250g Glass Jar", "price": 1050, "compare_price": 1200, "sku": "ABH-AH-250"},
                {"label": "500g Glass Jar", "price": 1850, "compare_price": 2150, "sku": "ABH-AH-500"},
                {"label": "1kg Family Jar", "price": 3450, "compare_price": 3950, "sku": "ABH-AH-1K"},
            ],
            "benefits": [
                "Light floral aroma & gentle sweetness",
                "Low glycemic index natural nectar",
                "Sourced directly from ethical beekeepers",
            ],
            "image_url": "/assets/images/wild-honey.jpg",
            "stock_qty": 32,
            "in_stock": 1,
            "featured": 1,
            "sort_order": 2,
        },
        {
            "id": "prod-ev-olive-oil",
            "slug": "cold-pressed-extra-virgin-olive-oil",
            "category_id": "cat-olive-oil",
            "name_en": "Cold-Pressed Extra Virgin Olive Oil",
            "name_ur": "کولڈ پریس ایکسٹرا ورجن زیتون کا تیل",
            "tagline_en": "First Press < 0.3% Acidity • Rich Emerald-Gold",
            "tagline_ur": "پہلی کولڈ پریسنگ • قدرتی غذائیت سے بھرپور",
            "description_en": "Extracted mechanically below 27°C within hours of harvest to preserve vibrant chlorophyll, vitamin E, and heart-healthy polyphenols. Crafted for raw drizzling, salads, and holistic wellness.",
            "description_ur": "تازہ زیتون کے پھل سے ٹھنڈے دباؤ کے ذریعے حاصل کیا گیا خالص تیل، جس میں قدرتی وٹامن ای اور اینٹی آکسیڈنٹس مکمل محفوظ رہتے ہیں۔",
            "origin": "Chakwal Olive Valley",
            "purity_badge": "Cold-Pressed",
            "price": 2600,
            "compare_price": 2950,
            "unit_label": "500ml Dark Glass",
            "variants": [
                {"label": "250ml Dark Glass", "price": 1450, "compare_price": 1650, "sku": "ABH-OO-250"},
                {"label": "500ml Dark Glass", "price": 2600, "compare_price": 2950, "sku": "ABH-OO-500"},
                {"label": "1 Liter Bottle", "price": 4900, "compare_price": 5500, "sku": "ABH-OO-1L"},
            ],
            "benefits": [
                "UV-protected dark glass preserves freshness",
                "Zero solvent extraction or blending",
                "Peppers-fresh finish proving high polyphenols",
            ],
            "image_url": "/assets/images/olive-oil.jpg",
            "stock_qty": 28,
            "in_stock": 1,
            "featured": 1,
            "sort_order": 3,
        },
        {
            "id": "prod-bilona-cow-ghee",
            "slug": "a2-grass-fed-cow-bilona-desi-ghee",
            "category_id": "cat-desi-ghee",
            "name_en": "A2 Grass-Fed Cow Bilona Desi Ghee",
            "name_ur": "گائے کا خالص بلونا دیسی گھی",
            "tagline_en": "Traditional Curd-Churned • Golden Granular Aroma",
            "tagline_ur": "دہی کی لسی سے مکھن نکال کر تیار کردہ خالص دیسی گھی",
            "description_en": "Prepared using the ancestral Bilona method: pure A2 cow milk is cultured into curd, hand-churned into white makhan, and slow-simmered in small batches until richly aromatic and golden.",
            "description_ur": "خالص دودھ کا دہی جما کر، روایتی بلونے سے مکھن نکال کر ہلکی آنچ پر تیار کردہ سنہری دانے دار دیسی گھی۔",
            "origin": "Sargodha Pasture Farms",
            "purity_badge": "Bilona Hand-Churned",
            "price": 3200,
            "compare_price": 3600,
            "unit_label": "1kg Glass Jar",
            "variants": [
                {"label": "500g Glass Jar", "price": 1700, "compare_price": 1950, "sku": "ABH-CG-500"},
                {"label": "1kg Glass Jar", "price": 3200, "compare_price": 3600, "sku": "ABH-CG-1K"},
                {"label": "2kg Family Tin/Jar", "price": 6200, "compare_price": 6900, "sku": "ABH-CG-2K"},
            ],
            "benefits": [
                "Made from cultured curd makhan, not cream",
                "High smoke point for healthy cooking",
                "Zero vegetable oil, vanaspati, or preservatives",
            ],
            "image_url": "/assets/images/desi-ghee.jpg",
            "stock_qty": 22,
            "in_stock": 1,
            "featured": 1,
            "sort_order": 4,
        },
        {
            "id": "prod-buffalo-desi-ghee",
            "slug": "pure-punjab-buffalo-desi-ghee",
            "category_id": "cat-desi-ghee",
            "name_en": "Pure Punjab Buffalo Desi Ghee",
            "name_ur": "خالص بھینس کا دانے دار دیسی گھی",
            "tagline_en": "Creamy White-Gold Danedar • Rich Traditional Taste",
            "tagline_ur": "پنجاب کے فارمز کا خالص اور خوشبودار دانے دار گھی",
            "description_en": "Thick, velvety, and unmistakably rich traditional desi ghee churned from fresh farm buffalo milk. Crafted for parathas, halwas, and nourishing family meals.",
            "description_ur": "تازہ دودھ سے تیار کردہ گاڑھا، سفید سنہری اور روایتی ذائقے والا دیسی گھی، دیسی پکوان اور طاقت کے لیے بہترین۔",
            "origin": "Central Punjab Farms",
            "purity_badge": "100% Pure Farm",
            "price": 2950,
            "compare_price": 3300,
            "unit_label": "1kg Glass Jar",
            "variants": [
                {"label": "500g Glass Jar", "price": 1550, "compare_price": 1750, "sku": "ABH-BG-500"},
                {"label": "1kg Glass Jar", "price": 2950, "compare_price": 3300, "sku": "ABH-BG-1K"},
            ],
            "benefits": [
                "Authentic danedar texture & sweet milk aroma",
                "Small-batch slow simmered purity",
                "Hygienically packed in food-grade jars",
            ],
            "image_url": "/assets/images/desi-ghee.jpg",
            "stock_qty": 19,
            "in_stock": 1,
            "featured": 0,
            "sort_order": 5,
        },
        {
            "id": "prod-honey-olive-wellness-bundle",
            "slug": "sunnah-organic-wellness-duo",
            "category_id": "cat-honey",
            "name_en": "Sunnah Organic Wellness Duo (Sidr + Olive Oil)",
            "name_ur": "خالص شہد اور زیتون آئل ہیلتھ پیکیج",
            "tagline_en": "Gift-Ready Pantry Pair • 500g Sidr Honey + 500ml Olive Oil",
            "tagline_ur": "500 گرام بیری شہد اور 500 ملی لیٹر زیتون کے تیل کا خاص پیکیج",
            "description_en": "Our two signature pure provisions paired together for daily vitality and thoughtful gifting. Includes 500g Royal Sidr Honey and 500ml Cold-Pressed Extra Virgin Olive Oil.",
            "description_ur": "روزانہ کی صحت اور تحفے کے لیے بہترین جوڑی: 500 گرام خالص بیری کا شہد اور 500 ملی لیٹر کولڈ پریس زیتون کا تیل۔",
            "origin": "ABH Signature Curated",
            "purity_badge": "Value Bundle",
            "price": 4750,
            "compare_price": 5400,
            "unit_label": "2-Piece Gift Set",
            "variants": [
                {"label": "Standard Duo (500g + 500ml)", "price": 4750, "compare_price": 5400, "sku": "ABH-BND-1"},
                {"label": "Family Trio (+500g Desi Ghee)", "price": 6250, "compare_price": 7100, "sku": "ABH-BND-2"},
            ],
            "benefits": [
                "Save up to 12% compared to single jars",
                "Includes purity batch verification cards",
                "Qualifies near or above free shipping",
            ],
            "image_url": "/assets/images/hero-organic.jpg",
            "stock_qty": 15,
            "in_stock": 1,
            "featured": 1,
            "sort_order": 6,
        },
    ]

    for p in products:
        conn.execute(
            """
            INSERT INTO products (
                id, slug, category_id, name_en, name_ur, tagline_en, tagline_ur,
                description_en, description_ur, origin, purity_badge, price,
                compare_price, unit_label, variants_json, benefits_json,
                image_url, gallery_json, stock_qty, in_stock, featured, sort_order,
                created_at, updated_at
            )
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (
                p["id"],
                p["slug"],
                p["category_id"],
                p["name_en"],
                p["name_ur"],
                p["tagline_en"],
                p["tagline_ur"],
                p["description_en"],
                p["description_ur"],
                p["origin"],
                p["purity_badge"],
                p["price"],
                p["compare_price"],
                p["unit_label"],
                json.dumps(p["variants"], ensure_ascii=False),
                json.dumps(p["benefits"], ensure_ascii=False),
                p["image_url"],
                json.dumps([p["image_url"]], ensure_ascii=False),
                p["stock_qty"],
                p["in_stock"],
                p["featured"],
                p["sort_order"],
                now,
                now,
            ),
        )


def row_to_product(row: sqlite3.Row) -> dict[str, Any]:
    """Convert a SQLite product row into an API-ready dictionary."""
    data = dict(row)
    data["variants"] = json.loads(data.pop("variants_json", "[]") or "[]")
    data["benefits"] = json.loads(data.pop("benefits_json", "[]") or "[]")
    data["gallery"] = json.loads(data.pop("gallery_json", "[]") or "[]")
    data["in_stock"] = bool(data["in_stock"])
    data["featured"] = bool(data["featured"])
    return data


def row_to_order(row: sqlite3.Row) -> dict[str, Any]:
    """Convert a SQLite order row into an API-ready dictionary."""
    data = dict(row)
    data["items"] = json.loads(data.pop("items_json", "[]") or "[]")
    return data


def get_public_settings(conn: sqlite3.Connection) -> dict[str, str]:
    """Fetch public store settings (excluding sensitive secrets)."""
    rows = conn.execute("SELECT key, value FROM settings").fetchall()
    return {
        r["key"]: r["value"]
        for r in rows
        if r["key"] not in {"admin_passcode_hash", "seeded_v1"}
    }

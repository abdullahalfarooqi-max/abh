"""Starlette + Uvicorn backend for Abdullah Business Hub (ABH Organics)."""

from __future__ import annotations

import json
import os
import re
import secrets
import shutil
import sqlite3
import uuid
from pathlib import Path
from typing import Any

import uvicorn
from starlette.applications import Starlette
from starlette.middleware import Middleware
from starlette.middleware.cors import CORSMiddleware
from starlette.requests import Request
from starlette.responses import FileResponse, JSONResponse, Response
from starlette.routing import Mount, Route
from starlette.staticfiles import StaticFiles

from app.db import (
    BASE_DIR,
    UPLOADS_DIR,
    get_connection,
    get_public_settings,
    hash_passcode,
    init_db,
    row_to_order,
    row_to_product,
    utc_now,
    verify_passcode,
)

PUBLIC_DIR = BASE_DIR / "public"
ALLOWED_IMAGE_EXTS = {".png", ".jpg", ".jpeg", ".webp", ".gif"}
MAX_UPLOAD_BYTES = 10 * 1024 * 1024


def slugify(text: str, fallback: str = "item") -> str:
    """Create a clean URL-safe slug from text."""
    cleaned = re.sub(r"[^a-zA-Z0-9]+", "-", (text or "").strip().lower()).strip("-")
    return cleaned or f"{fallback}-{secrets.token_hex(3)}"


def unique_slug(conn: sqlite3.Connection, table: str, base_slug: str, exclude_id: str | None = None) -> str:
    """Ensure slug uniqueness inside a table."""
    candidate = base_slug
    counter = 2
    while True:
        if exclude_id:
            row = conn.execute(
                f"SELECT id FROM {table} WHERE slug = ? AND id != ?",
                (candidate, exclude_id),
            ).fetchone()
        else:
            row = conn.execute(
                f"SELECT id FROM {table} WHERE slug = ?",
                (candidate,),
            ).fetchone()
        if not row:
            return candidate
        candidate = f"{base_slug}-{counter}"
        counter += 1


def require_admin(request: Request, conn: sqlite3.Connection) -> bool:
    """Verify the X-Admin-Token header against stored admin sessions."""
    token = request.headers.get("X-Admin-Token", "").strip()
    if not token:
        return False
    row = conn.execute("SELECT token FROM admin_sessions WHERE token = ?", (token,)).fetchone()
    return row is not None


async def health(request: Request) -> JSONResponse:
    """Return backend health status and runtime mode."""
    return JSONResponse({"ok": True, "mode": "fullstack", "brand": "Abdullah Business Hub"})


async def storefront_data(request: Request) -> JSONResponse:
    """Return public settings, categories, and products in a single payload."""
    with get_connection() as conn:
        settings = get_public_settings(conn)
        categories = [
            dict(r)
            for r in conn.execute(
                "SELECT * FROM categories ORDER BY sort_order ASC, created_at ASC"
            ).fetchall()
        ]
        products = [
            row_to_product(r)
            for r in conn.execute(
                "SELECT * FROM products ORDER BY featured DESC, sort_order ASC, created_at DESC"
            ).fetchall()
        ]
    return JSONResponse(
        {"settings": settings, "categories": categories, "products": products}
    )


async def list_products(request: Request) -> JSONResponse:
    """List all products with optional category filter."""
    cat_id = request.query_params.get("category_id")
    with get_connection() as conn:
        if cat_id:
            rows = conn.execute(
                "SELECT * FROM products WHERE category_id = ? ORDER BY featured DESC, sort_order ASC, created_at DESC",
                (cat_id,),
            ).fetchall()
        else:
            rows = conn.execute(
                "SELECT * FROM products ORDER BY featured DESC, sort_order ASC, created_at DESC"
            ).fetchall()
        products = [row_to_product(r) for r in rows]
    return JSONResponse({"products": products})


async def create_product(request: Request) -> JSONResponse:
    """Create a new product listing (seller authenticated)."""
    with get_connection() as conn:
        if not require_admin(request, conn):
            return JSONResponse({"error": "Unauthorized"}, status_code=401)
        payload = await request.json()
        name_en = (payload.get("name_en") or "").strip()
        if not name_en:
            return JSONResponse({"error": "Product name is required."}, status_code=400)

        category_id = (payload.get("category_id") or "").strip()
        cat_exists = conn.execute("SELECT id FROM categories WHERE id = ?", (category_id,)).fetchone()
        if not cat_exists:
            return JSONResponse({"error": "Selected category does not exist."}, status_code=400)

        prod_id = f"prod-{secrets.token_hex(6)}"
        slug = unique_slug(conn, "products", slugify(payload.get("slug") or name_en, "product"))
        variants = payload.get("variants") or []
        benefits = payload.get("benefits") or []
        price = int(payload.get("price") or (variants[0]["price"] if variants else 0))
        compare_price = int(payload.get("compare_price") or (variants[0].get("compare_price", 0) if variants else 0))
        image_url = (payload.get("image_url") or "/assets/images/sidr-honey.jpg").strip()
        gallery = payload.get("gallery") or ([image_url] if image_url else [])
        now = utc_now()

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
                prod_id,
                slug,
                category_id,
                name_en,
                (payload.get("name_ur") or "").strip(),
                (payload.get("tagline_en") or "").strip(),
                (payload.get("tagline_ur") or "").strip(),
                (payload.get("description_en") or "").strip(),
                (payload.get("description_ur") or "").strip(),
                (payload.get("origin") or "Pakistan").strip(),
                (payload.get("purity_badge") or "100% Pure Organic").strip(),
                price,
                compare_price,
                (payload.get("unit_label") or (variants[0]["label"] if variants else "500g")).strip(),
                json.dumps(variants, ensure_ascii=False),
                json.dumps(benefits, ensure_ascii=False),
                image_url,
                json.dumps(gallery, ensure_ascii=False),
                int(payload.get("stock_qty") if payload.get("stock_qty") is not None else 25),
                1 if payload.get("in_stock", True) else 0,
                1 if payload.get("featured", False) else 0,
                int(payload.get("sort_order") or 50),
                now,
                now,
            ),
        )
        conn.commit()
        created = row_to_product(
            conn.execute("SELECT * FROM products WHERE id = ?", (prod_id,)).fetchone()
        )
    return JSONResponse({"product": created}, status_code=201)


async def update_product(request: Request) -> JSONResponse:
    """Update an existing product listing (seller authenticated)."""
    prod_id = request.path_params["product_id"]
    with get_connection() as conn:
        if not require_admin(request, conn):
            return JSONResponse({"error": "Unauthorized"}, status_code=401)
        existing = conn.execute("SELECT * FROM products WHERE id = ?", (prod_id,)).fetchone()
        if not existing:
            return JSONResponse({"error": "Product not found."}, status_code=404)

        payload = await request.json()
        cur = row_to_product(existing)

        name_en = (payload.get("name_en", cur["name_en"]) or "").strip()
        if not name_en:
            return JSONResponse({"error": "Product name is required."}, status_code=400)

        category_id = (payload.get("category_id", cur["category_id"]) or "").strip()
        cat_exists = conn.execute("SELECT id FROM categories WHERE id = ?", (category_id,)).fetchone()
        if not cat_exists:
            return JSONResponse({"error": "Category does not exist."}, status_code=400)

        variants = payload.get("variants", cur["variants"])
        benefits = payload.get("benefits", cur["benefits"])
        image_url = (payload.get("image_url", cur["image_url"]) or "").strip()
        gallery = payload.get("gallery", [image_url] if image_url else cur["gallery"])
        slug = unique_slug(
            conn,
            "products",
            slugify(payload.get("slug") or name_en, "product"),
            exclude_id=prod_id,
        )
        price = int(payload.get("price", cur["price"]) or 0)
        compare_price = int(payload.get("compare_price", cur["compare_price"]) or 0)

        conn.execute(
            """
            UPDATE products SET
                slug = ?, category_id = ?, name_en = ?, name_ur = ?,
                tagline_en = ?, tagline_ur = ?, description_en = ?, description_ur = ?,
                origin = ?, purity_badge = ?, price = ?, compare_price = ?,
                unit_label = ?, variants_json = ?, benefits_json = ?,
                image_url = ?, gallery_json = ?, stock_qty = ?, in_stock = ?,
                featured = ?, sort_order = ?, updated_at = ?
            WHERE id = ?
            """,
            (
                slug,
                category_id,
                name_en,
                (payload.get("name_ur", cur["name_ur"]) or "").strip(),
                (payload.get("tagline_en", cur["tagline_en"]) or "").strip(),
                (payload.get("tagline_ur", cur["tagline_ur"]) or "").strip(),
                (payload.get("description_en", cur["description_en"]) or "").strip(),
                (payload.get("description_ur", cur["description_ur"]) or "").strip(),
                (payload.get("origin", cur["origin"]) or "").strip(),
                (payload.get("purity_badge", cur["purity_badge"]) or "").strip(),
                price,
                compare_price,
                (payload.get("unit_label", cur["unit_label"]) or "").strip(),
                json.dumps(variants, ensure_ascii=False),
                json.dumps(benefits, ensure_ascii=False),
                image_url,
                json.dumps(gallery, ensure_ascii=False),
                int(payload.get("stock_qty", cur["stock_qty"])),
                1 if payload.get("in_stock", cur["in_stock"]) else 0,
                1 if payload.get("featured", cur["featured"]) else 0,
                int(payload.get("sort_order", cur["sort_order"])),
                utc_now(),
                prod_id,
            ),
        )
        conn.commit()
        updated = row_to_product(
            conn.execute("SELECT * FROM products WHERE id = ?", (prod_id,)).fetchone()
        )
    return JSONResponse({"product": updated})


async def delete_product(request: Request) -> JSONResponse:
    """Delete a product listing (seller authenticated)."""
    prod_id = request.path_params["product_id"]
    with get_connection() as conn:
        if not require_admin(request, conn):
            return JSONResponse({"error": "Unauthorized"}, status_code=401)
        cur = conn.execute("DELETE FROM products WHERE id = ?", (prod_id,))
        conn.commit()
        if cur.rowcount == 0:
            return JSONResponse({"error": "Product not found."}, status_code=404)
    return JSONResponse({"deleted": prod_id})


async def list_categories(request: Request) -> JSONResponse:
    """List all categories."""
    with get_connection() as conn:
        rows = conn.execute(
            "SELECT * FROM categories ORDER BY sort_order ASC, created_at ASC"
        ).fetchall()
        categories = [dict(r) for r in rows]
    return JSONResponse({"categories": categories})


async def create_category(request: Request) -> JSONResponse:
    """Create a new product category (seller authenticated)."""
    with get_connection() as conn:
        if not require_admin(request, conn):
            return JSONResponse({"error": "Unauthorized"}, status_code=401)
        payload = await request.json()
        name_en = (payload.get("name_en") or "").strip()
        if not name_en:
            return JSONResponse({"error": "Category name is required."}, status_code=400)

        cat_id = f"cat-{secrets.token_hex(4)}"
        slug = unique_slug(conn, "categories", slugify(payload.get("slug") or name_en, "cat"))
        max_order = conn.execute("SELECT COALESCE(MAX(sort_order), 0) AS m FROM categories").fetchone()["m"]

        conn.execute(
            """
            INSERT INTO categories (id, slug, name_en, name_ur, description_en, description_ur, accent_color, icon, sort_order, created_at)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (
                cat_id,
                slug,
                name_en,
                (payload.get("name_ur") or "").strip(),
                (payload.get("description_en") or "").strip(),
                (payload.get("description_ur") or "").strip(),
                (payload.get("accent_color") or "#2E5A44").strip(),
                (payload.get("icon") or "leaf").strip(),
                int(payload.get("sort_order") or (max_order + 1)),
                utc_now(),
            ),
        )
        conn.commit()
        created = dict(conn.execute("SELECT * FROM categories WHERE id = ?", (cat_id,)).fetchone())
    return JSONResponse({"category": created}, status_code=201)


async def update_category(request: Request) -> JSONResponse:
    """Update a category (seller authenticated)."""
    cat_id = request.path_params["category_id"]
    with get_connection() as conn:
        if not require_admin(request, conn):
            return JSONResponse({"error": "Unauthorized"}, status_code=401)
        existing = conn.execute("SELECT * FROM categories WHERE id = ?", (cat_id,)).fetchone()
        if not existing:
            return JSONResponse({"error": "Category not found."}, status_code=404)
        cur = dict(existing)
        payload = await request.json()
        name_en = (payload.get("name_en", cur["name_en"]) or "").strip()
        if not name_en:
            return JSONResponse({"error": "Category name is required."}, status_code=400)
        slug = unique_slug(
            conn, "categories", slugify(payload.get("slug") or name_en, "cat"), exclude_id=cat_id
        )
        conn.execute(
            """
            UPDATE categories SET
                slug = ?, name_en = ?, name_ur = ?, description_en = ?, description_ur = ?,
                accent_color = ?, icon = ?, sort_order = ?
            WHERE id = ?
            """,
            (
                slug,
                name_en,
                (payload.get("name_ur", cur["name_ur"]) or "").strip(),
                (payload.get("description_en", cur["description_en"]) or "").strip(),
                (payload.get("description_ur", cur["description_ur"]) or "").strip(),
                (payload.get("accent_color", cur["accent_color"]) or "#2E5A44").strip(),
                (payload.get("icon", cur["icon"]) or "leaf").strip(),
                int(payload.get("sort_order", cur["sort_order"])),
                cat_id,
            ),
        )
        conn.commit()
        updated = dict(conn.execute("SELECT * FROM categories WHERE id = ?", (cat_id,)).fetchone())
    return JSONResponse({"category": updated})


async def delete_category(request: Request) -> JSONResponse:
    """Delete an empty category (seller authenticated)."""
    cat_id = request.path_params["category_id"]
    with get_connection() as conn:
        if not require_admin(request, conn):
            return JSONResponse({"error": "Unauthorized"}, status_code=401)
        prod_count = conn.execute(
            "SELECT COUNT(*) AS cnt FROM products WHERE category_id = ?", (cat_id,)
        ).fetchone()["cnt"]
        if prod_count > 0:
            return JSONResponse(
                {"error": f"Cannot delete category with {prod_count} active products. Move or delete products first."},
                status_code=400,
            )
        cur = conn.execute("DELETE FROM categories WHERE id = ?", (cat_id,))
        conn.commit()
        if cur.rowcount == 0:
            return JSONResponse({"error": "Category not found."}, status_code=404)
    return JSONResponse({"deleted": cat_id})


async def upload_image(request: Request) -> JSONResponse:
    """Upload a product image to disk and return its public URL."""
    with get_connection() as conn:
        if not require_admin(request, conn):
            return JSONResponse({"error": "Unauthorized"}, status_code=401)

    form = await request.form()
    file = form.get("file")
    if not file or not hasattr(file, "filename"):
        return JSONResponse({"error": "No image file provided."}, status_code=400)

    ext = Path(file.filename or "").suffix.lower()
    if ext not in ALLOWED_IMAGE_EXTS:
        return JSONResponse(
            {"error": "Unsupported file type. Use PNG, JPG, WEBP, or GIF."},
            status_code=400,
        )

    try:
        content = await file.read()
        if len(content) > MAX_UPLOAD_BYTES:
            return JSONResponse({"error": "Image must be under 10 MB."}, status_code=400)

        UPLOADS_DIR.mkdir(parents=True, exist_ok=True)
        filename = f"{uuid.uuid4().hex[:12]}{ext}"
        dest = UPLOADS_DIR / filename
        dest.write_bytes(content)
    finally:
        await file.close()

    return JSONResponse({"url": f"/uploads/{filename}", "filename": filename})


async def create_order(request: Request) -> JSONResponse:
    """Submit a customer order and generate a tracking reference code."""
    payload = await request.json()
    customer_name = (payload.get("customer_name") or "").strip()
    customer_phone = (payload.get("customer_phone") or "").strip()
    customer_city = (payload.get("customer_city") or "").strip()
    customer_address = (payload.get("customer_address") or "").strip()
    items_input = payload.get("items") or []

    if not all([customer_name, customer_phone, customer_city, customer_address]):
        return JSONResponse({"error": "Please fill in all delivery contact fields."}, status_code=400)
    if not items_input:
        return JSONResponse({"error": "Your shopping bag is empty."}, status_code=400)

    with get_connection() as conn:
        settings = get_public_settings(conn)
        free_threshold = int(settings.get("free_shipping_threshold", "5000") or 5000)
        base_delivery = int(settings.get("delivery_fee", "250") or 250)

        verified_items: list[dict[str, Any]] = []
        subtotal = 0

        for item in items_input:
            prod_id = item.get("product_id")
            qty = max(1, int(item.get("qty") or 1))
            variant_label = (item.get("variant_label") or "").strip()
            prod_row = conn.execute("SELECT * FROM products WHERE id = ?", (prod_id,)).fetchone()
            if not prod_row:
                continue
            prod = row_to_product(prod_row)
            unit_price = prod["price"]
            matched_label = variant_label or prod["unit_label"]
            for v in prod.get("variants", []):
                if v.get("label") == variant_label:
                    unit_price = int(v.get("price") or unit_price)
                    matched_label = v["label"]
                    break
            line_total = unit_price * qty
            subtotal += line_total
            verified_items.append(
                {
                    "product_id": prod["id"],
                    "name_en": prod["name_en"],
                    "name_ur": prod["name_ur"],
                    "variant_label": matched_label,
                    "unit_price": unit_price,
                    "qty": qty,
                    "line_total": line_total,
                    "image_url": prod["image_url"],
                }
            )

        if not verified_items:
            return JSONResponse({"error": "No valid products found in order."}, status_code=400)

        delivery_fee = 0 if subtotal >= free_threshold else base_delivery
        total = subtotal + delivery_fee
        last_id = conn.execute("SELECT COALESCE(MAX(id), 0) AS m FROM orders").fetchone()["m"]
        order_code = f"ABH-{1001 + int(last_id)}"
        now = utc_now()

        conn.execute(
            """
            INSERT INTO orders (
                order_code, customer_name, customer_phone, customer_city,
                customer_address, payment_method, notes, items_json,
                subtotal, delivery_fee, total, status, created_at, updated_at
            )
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (
                order_code,
                customer_name,
                customer_phone,
                customer_city,
                customer_address,
                (payload.get("payment_method") or "Cash on Delivery").strip(),
                (payload.get("notes") or "").strip(),
                json.dumps(verified_items, ensure_ascii=False),
                subtotal,
                delivery_fee,
                total,
                "Pending",
                now,
                now,
            ),
        )
        conn.commit()
        order = row_to_order(
            conn.execute("SELECT * FROM orders WHERE order_code = ?", (order_code,)).fetchone()
        )
    return JSONResponse({"order": order}, status_code=201)


async def track_order(request: Request) -> JSONResponse:
    """Public sanitized order tracking lookup by order code."""
    code = request.path_params["order_code"].strip().upper()
    with get_connection() as conn:
        row = conn.execute("SELECT * FROM orders WHERE UPPER(order_code) = ?", (code,)).fetchone()
        if not row:
            return JSONResponse({"error": "Order reference not found."}, status_code=404)
        order = row_to_order(row)
    return JSONResponse(
        {
            "order": {
                "order_code": order["order_code"],
                "customer_name": order["customer_name"].split()[0] if order["customer_name"] else "",
                "customer_city": order["customer_city"],
                "status": order["status"],
                "payment_method": order["payment_method"],
                "subtotal": order["subtotal"],
                "delivery_fee": order["delivery_fee"],
                "total": order["total"],
                "items": [
                    {
                        "name_en": i["name_en"],
                        "variant_label": i["variant_label"],
                        "qty": i["qty"],
                        "line_total": i["line_total"],
                    }
                    for i in order["items"]
                ],
                "created_at": order["created_at"],
                "updated_at": order["updated_at"],
            }
        }
    )


async def admin_login(request: Request) -> JSONResponse:
    """Authenticate seller with passcode and return session token."""
    payload = await request.json()
    passcode = (payload.get("passcode") or "").strip()
    with get_connection() as conn:
        row = conn.execute(
            "SELECT value FROM settings WHERE key = 'admin_passcode_hash'"
        ).fetchone()
        if not row or not verify_passcode(passcode, row["value"]):
            return JSONResponse({"error": "Invalid seller passcode."}, status_code=401)

        token = secrets.token_urlsafe(32)
        conn.execute(
            "INSERT INTO admin_sessions (token, created_at) VALUES (?, ?)",
            (token, utc_now()),
        )
        conn.commit()
    return JSONResponse({"token": token})


async def admin_verify(request: Request) -> JSONResponse:
    """Check if the current admin token is valid."""
    with get_connection() as conn:
        if not require_admin(request, conn):
            return JSONResponse({"authenticated": False}, status_code=401)
    return JSONResponse({"authenticated": True})


async def admin_logout(request: Request) -> JSONResponse:
    """Invalidate the current admin session token."""
    token = request.headers.get("X-Admin-Token", "").strip()
    with get_connection() as conn:
        if token:
            conn.execute("DELETE FROM admin_sessions WHERE token = ?", (token,))
            conn.commit()
    return JSONResponse({"ok": True})


async def admin_orders(request: Request) -> JSONResponse:
    """Return all customer orders for seller dashboard."""
    with get_connection() as conn:
        if not require_admin(request, conn):
            return JSONResponse({"error": "Unauthorized"}, status_code=401)
        rows = conn.execute("SELECT * FROM orders ORDER BY id DESC").fetchall()
        orders = [row_to_order(r) for r in rows]
    return JSONResponse({"orders": orders})


async def admin_update_order(request: Request) -> JSONResponse:
    """Update customer order status (seller authenticated)."""
    order_id = int(request.path_params["order_id"])
    payload = await request.json()
    status = (payload.get("status") or "").strip()
    allowed = {"Pending", "Confirmed", "Dispatched", "Delivered", "Cancelled"}
    if status not in allowed:
        return JSONResponse({"error": "Invalid order status."}, status_code=400)

    with get_connection() as conn:
        if not require_admin(request, conn):
            return JSONResponse({"error": "Unauthorized"}, status_code=401)
        cur = conn.execute(
            "UPDATE orders SET status = ?, updated_at = ? WHERE id = ?",
            (status, utc_now(), order_id),
        )
        conn.commit()
        if cur.rowcount == 0:
            return JSONResponse({"error": "Order not found."}, status_code=404)
        updated = row_to_order(conn.execute("SELECT * FROM orders WHERE id = ?", (order_id,)).fetchone())
    return JSONResponse({"order": updated})


async def admin_update_settings(request: Request) -> JSONResponse:
    """Update store settings and optionally change seller passcode."""
    with get_connection() as conn:
        if not require_admin(request, conn):
            return JSONResponse({"error": "Unauthorized"}, status_code=401)
        payload = await request.json()
        editable_keys = {
            "brand_name",
            "brand_short",
            "brand_tagline_en",
            "brand_tagline_ur",
            "announcement_en",
            "announcement_ur",
            "whatsapp_number",
            "support_email",
            "city_origin",
            "currency",
            "free_shipping_threshold",
            "delivery_fee",
        }
        for key in editable_keys:
            if key in payload and payload[key] is not None:
                conn.execute(
                    "INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value",
                    (key, str(payload[key]).strip()),
                )

        new_passcode = (payload.get("new_passcode") or "").strip()
        if new_passcode:
            if len(new_passcode) < 4:
                return JSONResponse({"error": "New passcode must be at least 4 characters."}, status_code=400)
            conn.execute(
                "INSERT INTO settings (key, value) VALUES ('admin_passcode_hash', ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value",
                (hash_passcode(new_passcode),),
            )
        conn.commit()
        settings = get_public_settings(conn)
    return JSONResponse({"settings": settings})


async def admin_export(request: Request) -> JSONResponse:
    """Export categories, products, and settings for backup or static hosting."""
    with get_connection() as conn:
        if not require_admin(request, conn):
            return JSONResponse({"error": "Unauthorized"}, status_code=401)
        settings = get_public_settings(conn)
        categories = [dict(r) for r in conn.execute("SELECT * FROM categories ORDER BY sort_order ASC").fetchall()]
        products = [row_to_product(r) for r in conn.execute("SELECT * FROM products ORDER BY sort_order ASC").fetchall()]
    return JSONResponse(
        {
            "exported_at": utc_now(),
            "settings": settings,
            "categories": categories,
            "products": products,
        }
    )


async def admin_import(request: Request) -> JSONResponse:
    """Import categories, products, and settings from a JSON backup."""
    with get_connection() as conn:
        if not require_admin(request, conn):
            return JSONResponse({"error": "Unauthorized"}, status_code=401)
        payload = await request.json()
        now = utc_now()

        for k, v in (payload.get("settings") or {}).items():
            if k not in {"admin_passcode_hash", "seeded_v1"}:
                conn.execute(
                    "INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value",
                    (k, str(v)),
                )

        for cat in payload.get("categories") or []:
            cat_id = cat.get("id") or f"cat-{secrets.token_hex(4)}"
            conn.execute(
                """
                INSERT INTO categories (id, slug, name_en, name_ur, description_en, description_ur, accent_color, icon, sort_order, created_at)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                ON CONFLICT(id) DO UPDATE SET
                    slug = excluded.slug, name_en = excluded.name_en, name_ur = excluded.name_ur,
                    description_en = excluded.description_en, description_ur = excluded.description_ur,
                    accent_color = excluded.accent_color, icon = excluded.icon, sort_order = excluded.sort_order
                """,
                (
                    cat_id,
                    cat.get("slug") or slugify(cat.get("name_en", "cat")),
                    cat.get("name_en", "Category"),
                    cat.get("name_ur", ""),
                    cat.get("description_en", ""),
                    cat.get("description_ur", ""),
                    cat.get("accent_color", "#2E5A44"),
                    cat.get("icon", "leaf"),
                    int(cat.get("sort_order") or 1),
                    cat.get("created_at") or now,
                ),
            )

        for prod in payload.get("products") or []:
            prod_id = prod.get("id") or f"prod-{secrets.token_hex(6)}"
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
                ON CONFLICT(id) DO UPDATE SET
                    slug = excluded.slug, category_id = excluded.category_id,
                    name_en = excluded.name_en, name_ur = excluded.name_ur,
                    tagline_en = excluded.tagline_en, tagline_ur = excluded.tagline_ur,
                    description_en = excluded.description_en, description_ur = excluded.description_ur,
                    origin = excluded.origin, purity_badge = excluded.purity_badge,
                    price = excluded.price, compare_price = excluded.compare_price,
                    unit_label = excluded.unit_label, variants_json = excluded.variants_json,
                    benefits_json = excluded.benefits_json, image_url = excluded.image_url,
                    gallery_json = excluded.gallery_json, stock_qty = excluded.stock_qty,
                    in_stock = excluded.in_stock, featured = excluded.featured,
                    sort_order = excluded.sort_order, updated_at = excluded.updated_at
                """,
                (
                    prod_id,
                    prod.get("slug") or slugify(prod.get("name_en", "prod")),
                    prod.get("category_id"),
                    prod.get("name_en", "Organic Product"),
                    prod.get("name_ur", ""),
                    prod.get("tagline_en", ""),
                    prod.get("tagline_ur", ""),
                    prod.get("description_en", ""),
                    prod.get("description_ur", ""),
                    prod.get("origin", "Pakistan"),
                    prod.get("purity_badge", "100% Pure Organic"),
                    int(prod.get("price") or 0),
                    int(prod.get("compare_price") or 0),
                    prod.get("unit_label", "500g"),
                    json.dumps(prod.get("variants") or [], ensure_ascii=False),
                    json.dumps(prod.get("benefits") or [], ensure_ascii=False),
                    prod.get("image_url", ""),
                    json.dumps(prod.get("gallery") or [], ensure_ascii=False),
                    int(prod.get("stock_qty") or 0),
                    1 if prod.get("in_stock", True) else 0,
                    1 if prod.get("featured", False) else 0,
                    int(prod.get("sort_order") or 50),
                    prod.get("created_at") or now,
                    now,
                ),
            )
        conn.commit()
    return JSONResponse({"ok": True})


async def serve_index(request: Request) -> Response:
    """Serve storefront index page."""
    return FileResponse(PUBLIC_DIR / "index.html")


async def serve_admin(request: Request) -> Response:
    """Serve Seller Listing Studio admin page."""
    return FileResponse(PUBLIC_DIR / "admin.html")


init_db()
UPLOADS_DIR.mkdir(parents=True, exist_ok=True)
(PUBLIC_DIR / "assets" / "images").mkdir(parents=True, exist_ok=True)

routes = [
    Route("/", serve_index),
    Route("/index.html", serve_index),
    Route("/admin", serve_admin),
    Route("/admin.html", serve_admin),
    Route("/api/health", health, methods=["GET"]),
    Route("/api/storefront", storefront_data, methods=["GET"]),
    Route("/api/products", list_products, methods=["GET"]),
    Route("/api/products", create_product, methods=["POST"]),
    Route("/api/products/{product_id}", update_product, methods=["PUT"]),
    Route("/api/products/{product_id}", delete_product, methods=["DELETE"]),
    Route("/api/categories", list_categories, methods=["GET"]),
    Route("/api/categories", create_category, methods=["POST"]),
    Route("/api/categories/{category_id}", update_category, methods=["PUT"]),
    Route("/api/categories/{category_id}", delete_category, methods=["DELETE"]),
    Route("/api/upload", upload_image, methods=["POST"]),
    Route("/api/orders", create_order, methods=["POST"]),
    Route("/api/orders/track/{order_code}", track_order, methods=["GET"]),
    Route("/api/admin/login", admin_login, methods=["POST"]),
    Route("/api/admin/verify", admin_verify, methods=["GET"]),
    Route("/api/admin/logout", admin_logout, methods=["POST"]),
    Route("/api/admin/orders", admin_orders, methods=["GET"]),
    Route("/api/admin/orders/{order_id}", admin_update_order, methods=["PUT"]),
    Route("/api/admin/settings", admin_update_settings, methods=["PUT"]),
    Route("/api/admin/export", admin_export, methods=["GET"]),
    Route("/api/admin/import", admin_import, methods=["POST"]),
    Mount("/uploads", app=StaticFiles(directory=str(UPLOADS_DIR)), name="uploads"),
    Mount("/", app=StaticFiles(directory=str(PUBLIC_DIR), html=True), name="public"),
]

app = Starlette(
    routes=routes,
    middleware=[
        Middleware(
            CORSMiddleware,
            allow_origins=["*"],
            allow_methods=["*"],
            allow_headers=["*"],
        )
    ],
)

if __name__ == "__main__":
    port = int(os.environ.get("PORT", "8080"))
    uvicorn.run("server:app", host="0.0.0.0", port=port, reload=False)

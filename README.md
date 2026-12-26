# Abdullah Business Hub — Pure Organic Provisions

Modern bilingual (English / اردو RTL) e-commerce storefront and self-listing Seller Studio for **Abdullah Business Hub**, built for **Raw & Wild Honey**, **Cold-Pressed Extra Virgin Olive Oil**, **Traditional Bilona Desi Ghee**, and expandable organic categories.

## Features
- **Editorial Organic Storefront (`/`)**: Category spotlights, dynamic size/weight variants (`250g`, `500g`, `1kg`, `500ml`, `1L`), Quick View modal, Home Purity Verification guide, Order Tracking (`ABH-XXXX`), slide-over Shopping Bag with free-delivery bar, Cash on Delivery checkout, and direct WhatsApp order links.
- **Bilingual English & اردو (RTL)**: Instant language toggle across both the Storefront and Seller Studio.
- **Seller Self-Listing Studio (`/admin`)**: Add/edit/delete products, upload product photos, configure pack size pricing variants, add custom categories, manage customer orders, update WhatsApp/delivery settings, and export/import JSON catalog backups.

## Run Locally
```bash
pip install -r requirements.txt
python server.py
```
- Storefront: `http://localhost:8080/`
- Seller Studio: `http://localhost:8080/admin` (Default passcode: `abh2026` — change inside Store Settings)

## Deploy to Render / Railway
- **Build Command:** `pip install -r requirements.txt`
- **Start Command:** `uvicorn server:app --host 0.0.0.0 --port $PORT`

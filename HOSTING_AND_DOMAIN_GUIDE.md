# Abdullah Business Hub (ABH Organics) — Website & Hosting Guide

## 1. Domain Name Suggestions (ڈومین نیم کے مشورے)
Since your brand is **Abdullah Business Hub** focusing on **Pure Organic Products (Honey, Olive Oil, Desi Ghee)**:
- `abdullahorganics.pk` / `abdullahorganics.com`
- `abhorganics.com` / `abhorganics.pk`
- `abdullahbusinesshub.com` / `abdullahbusinesshub.pk`
- `purebyabdullah.com` / `khalisbyabdullah.pk`

---

## 2. How to Run Locally on Windows (اپنے کمپیوٹر پر چلانے کا طریقہ)
1. Double-click **`start.bat`** inside `c:\Users\HP\OneDrive\Desktop\abh`.
2. Open your browser:
   - **Customer Storefront:** `http://localhost:8080/`
   - **Seller Self-Listing Studio (خود پروڈکٹس ڈالنے کا پینل):** `http://localhost:8080/admin`
   - **Default Seller Passcode:** `abh2026` *(Change it immediately inside **Store Settings & Backup**)*

---

## 3. Recommended Hosting Options (ہوسٹنگ کے بہترین طریقے)

### Option A: Live Full-Stack Hosting (Recommended — Real Database + Image Uploads)
Because this website includes a live SQLite database (`data/abh.db`) and image uploads (`uploads/`), deploy it on any Python-compatible host:
- **Render / Railway / Fly.io / PythonAnywhere / Hostinger VPS**
- Start Command: `uvicorn server:app --host 0.0.0.0 --port $PORT`
- Build Command: `pip install -r requirements.txt`
- Note: Attach a persistent disk/volume to `/data` and `/uploads` on cloud hosts so newly added products and photos stay saved across restarts.

### Option B: Static Shared Hosting (cPanel / Netlify / Cloudflare Pages)
If you upload only the `public/` folder to a static host:
- The website automatically switches to **Browser Local Mode** so you can still preview and edit listings locally, and use **Export Catalog JSON** inside Seller Studio to back up your catalog. For live multi-customer database updates, **Option A** is recommended.

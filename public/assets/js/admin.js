/**
 * Seller Self-Listing Studio — Abdullah Business Hub
 * Enables the business owner to add/edit/delete organic products, upload photos,
 * define size/weight variants, create categories, manage orders, and export backups.
 */

(() => {
  const {
    getLang,
    setLang,
    formatPrice,
    toast,
    detectBackend,
    fetchStorefront,
    getLocalState,
    saveLocalState,
    getAdminToken,
    setAdminToken,
    apiFetch,
  } = window.ABH;

  const ADM_I18N = {
    en: {
      viewStore: "View Store",
      studioTitle: "ABH Seller Listing Studio",
      studioSub: "Manage Organic Products, Categories & Orders",
      logout: "Lock Studio",
      loginHeading: "Open Seller Studio",
      loginSub: "Enter your seller passcode to add products, upload photos, update prices, and manage customer orders.",
      passcodeLabel: "Seller Passcode",
      unlockBtn: "Unlock Studio",
      tabProducts: "Products & Listings",
      tabCategories: "Categories",
      tabOrders: "Customer Orders",
      tabSettings: "Store Settings & Backup",
      addProductBtn: "+ Add New Product",
      catMgrTitle: "Organic Product Categories",
      ordersMgrTitle: "Customer Orders",
      settingsTitle: "Storefront Settings & Passcode",
    },
    ur: {
      viewStore: "ویب سائٹ دیکھیں",
      studioTitle: "عبداللہ بزنس ہب — سیلر اسٹوڈیو",
      studioSub: "اپنی آرگینک پروڈکٹس، قیمتیں اور آرڈرز خود مینج کریں",
      logout: "لاگ آؤٹ",
      loginHeading: "سیلر پینل کھولیں",
      loginSub: "پروڈکٹس شامل کرنے، تصاویر اپ لوڈ کرنے، اور آرڈرز دیکھنے کے لیے اپنا پاس کوڈ درج کریں۔",
      passcodeLabel: "سیلر پاس کوڈ",
      unlockBtn: "پینل کھولیں",
      tabProducts: "پروڈکٹس اور لسٹنگ",
      tabCategories: "کیٹیگریز",
      tabOrders: "کسٹمر آرڈرز",
      tabSettings: "اسٹور سیٹنگز و بیک اپ",
      addProductBtn: "+ نئی پروڈکٹ شامل کریں",
      catMgrTitle: "آرگینک مصنوعات کی کیٹیگریز",
      ordersMgrTitle: "کسٹمر آرڈرز",
      settingsTitle: "اسٹور سیٹنگز اور پاس کوڈ",
    },
  };

  const PRESET_IMAGES = [
    { label: "Sidr Honey", url: "/assets/images/sidr-honey.jpg" },
    { label: "Wild Honey", url: "/assets/images/wild-honey.jpg" },
    { label: "Olive Oil", url: "/assets/images/olive-oil.jpg" },
    { label: "Desi Ghee", url: "/assets/images/desi-ghee.jpg" },
    { label: "Organic Trio", url: "/assets/images/hero-organic.jpg" },
  ];

  const state = {
    online: false,
    settings: {},
    categories: [],
    products: [],
    orders: [],
    activeTab: "products",
    searchQuery: "",
    filterCat: "all",
  };

  function esc(str) {
    return String(str ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function applyTranslations() {
    const lang = getLang();
    const dict = ADM_I18N[lang] || ADM_I18N.en;
    document.querySelectorAll(".lang-btn").forEach((b) => {
      b.classList.toggle("active", b.dataset.lang === lang);
    });
    document.querySelectorAll("[data-adm]").forEach((el) => {
      const k = el.dataset.adm;
      if (dict[k]) el.textContent = dict[k];
    });
  }

  function updateBackendBadge() {
    const dot = document.getElementById("backend-mode-dot");
    const txt = document.getElementById("backend-mode-text");
    if (state.online) {
      dot.classList.remove("offline");
      txt.textContent = "Live SQLite Server Connected";
    } else {
      dot.classList.add("offline");
      txt.textContent = "Static Browser Mode (LocalStorage)";
    }
  }

  async function refreshAll() {
    state.online = await detectBackend();
    updateBackendBadge();
    const data = await fetchStorefront();
    state.settings = data.settings || {};
    state.categories = data.categories || [];
    state.products = data.products || [];

    if (state.online && getAdminToken()) {
      try {
        const ordRes = await apiFetch("/api/admin/orders");
        state.orders = ordRes.orders || [];
      } catch (_) {
        state.orders = [];
      }
    } else {
      state.orders = JSON.parse(localStorage.getItem("abh_local_orders") || "[]");
    }

    renderKPIs();
    renderCategoryFilters();
    renderProductsTable();
    renderCategoriesList();
    renderOrdersList();
    fillSettingsForm();
  }

  function renderKPIs() {
    const inStockCount = state.products.filter((p) => p.in_stock).length;
    const pendingOrders = state.orders.filter((o) => o.status === "Pending").length;
    document.getElementById("kpi-grid").innerHTML = `
      <div class="kpi-card">
        <div class="kpi-label">Listed Products</div>
        <div class="kpi-value">${state.products.length}</div>
      </div>
      <div class="kpi-card">
        <div class="kpi-label">In Stock Items</div>
        <div class="kpi-value">${inStockCount}</div>
      </div>
      <div class="kpi-card">
        <div class="kpi-label">Categories</div>
        <div class="kpi-value">${state.categories.length}</div>
      </div>
      <div class="kpi-card">
        <div class="kpi-label">Orders (${pendingOrders} Pending)</div>
        <div class="kpi-value">${state.orders.length}</div>
      </div>
    `;
  }

  function renderCategoryFilters() {
    const sel = document.getElementById("adm-cat-filter");
    sel.innerHTML = `<option value="all">All Categories</option>` +
      state.categories.map((c) => `<option value="${esc(c.id)}">${esc(c.name_en)}</option>`).join("");
    sel.value = state.filterCat;
  }

  function renderProductsTable() {
    const tbody = document.getElementById("products-tbody");
    const currency = state.settings.currency || "Rs.";
    const q = state.searchQuery.trim().toLowerCase();

    const filtered = state.products.filter((p) => {
      if (state.filterCat !== "all" && p.category_id !== state.filterCat) return false;
      if (q && !`${p.name_en} ${p.name_ur} ${p.origin} ${p.purity_badge}`.toLowerCase().includes(q)) return false;
      return true;
    });

    if (!filtered.length) {
      tbody.innerHTML = `<tr><td colspan="6" style="text-align:center; padding:32px;" class="muted">No products match your filter. Click "+ Add New Product" to create one!</td></tr>`;
      return;
    }

    tbody.innerHTML = filtered
      .map((p) => {
        const cat = state.categories.find((c) => c.id === p.category_id);
        const variants = Array.isArray(p.variants) ? p.variants : [];
        const minPrice = variants.length ? Math.min(...variants.map((v) => Number(v.price || 0))) : p.price;
        const maxPrice = variants.length ? Math.max(...variants.map((v) => Number(v.price || 0))) : p.price;
        const priceLabel =
          minPrice === maxPrice
            ? formatPrice(minPrice, currency)
            : `${formatPrice(minPrice, currency)} – ${formatPrice(maxPrice, currency)}`;

        return `
          <tr>
            <td>
              <div class="prod-cell">
                <img class="prod-thumb" src="${esc(p.image_url || "/assets/images/sidr-honey.jpg")}" alt="" onerror="this.src='/assets/images/hero-organic.jpg'" />
                <div>
                  <strong style="color:var(--forest-deep);">${esc(p.name_en)}</strong>
                  ${p.name_ur ? `<div class="urdu-text" style="font-size:0.86rem; color:var(--muted);">${esc(p.name_ur)}</div>` : ""}
                  <small class="muted">${esc(p.origin || "")} • ${esc(p.purity_badge || "")}</small>
                </div>
              </div>
            </td>
            <td><span class="pill pill-forest">${esc(cat ? cat.name_en : "Uncategorized")}</span></td>
            <td>
              <strong>${esc(priceLabel)}</strong>
              <div class="muted" style="font-size:0.78rem;">${variants.length ? `${variants.length} pack sizes` : esc(p.unit_label)}</div>
            </td>
            <td>
              <button type="button" class="switch-pill ${p.in_stock ? "on" : "off"}" data-toggle-stock="${esc(p.id)}">
                ${p.in_stock ? `In Stock (${p.stock_qty})` : "Out of Stock"}
              </button>
            </td>
            <td>
              <button type="button" class="switch-pill ${p.featured ? "on" : "off"}" data-toggle-feat="${esc(p.id)}">
                ${p.featured ? "★ Featured" : "Standard"}
              </button>
            </td>
            <td>
              <div class="action-group">
                <button type="button" class="btn btn-outline btn-sm" data-edit-prod="${esc(p.id)}">Edit</button>
                <button type="button" class="btn btn-danger btn-sm" data-del-prod="${esc(p.id)}">Delete</button>
              </div>
            </td>
          </tr>
        `;
      })
      .join("");

    tbody.querySelectorAll("[data-toggle-stock]").forEach((btn) => {
      btn.addEventListener("click", () => toggleProductField(btn.dataset.toggleStock, "in_stock"));
    });
    tbody.querySelectorAll("[data-toggle-feat]").forEach((btn) => {
      btn.addEventListener("click", () => toggleProductField(btn.dataset.toggleFeat, "featured"));
    });
    tbody.querySelectorAll("[data-edit-prod]").forEach((btn) => {
      btn.addEventListener("click", () => openProductEditor(btn.dataset.editProd));
    });
    tbody.querySelectorAll("[data-del-prod]").forEach((btn) => {
      btn.addEventListener("click", () => deleteProduct(btn.dataset.delProd));
    });
  }

  async function toggleProductField(prodId, field) {
    const prod = state.products.find((p) => p.id === prodId);
    if (!prod) return;
    const nextVal = !prod[field];

    try {
      if (state.online) {
        await apiFetch(`/api/products/${prodId}`, {
          method: "PUT",
          body: JSON.stringify({ [field]: nextVal }),
        });
      } else {
        const local = getLocalState();
        const target = local.products.find((p) => p.id === prodId);
        if (target) target[field] = nextVal;
        saveLocalState(local);
      }
      await refreshAll();
      toast("Product updated");
    } catch (err) {
      toast(err.message, true);
    }
  }

  async function deleteProduct(prodId) {
    const prod = state.products.find((p) => p.id === prodId);
    if (!prod || !confirm(`Delete "${prod.name_en}" permanently?`)) return;
    try {
      if (state.online) {
        await apiFetch(`/api/products/${prodId}`, { method: "DELETE" });
      } else {
        const local = getLocalState();
        local.products = local.products.filter((p) => p.id !== prodId);
        saveLocalState(local);
      }
      await refreshAll();
      toast("Product deleted");
    } catch (err) {
      toast(err.message, true);
    }
  }

  function addVariantRow(variant = { label: "", price: "", compare_price: "" }) {
    const wrap = document.getElementById("variants-container");
    const row = document.createElement("div");
    row.className = "variant-row";
    row.innerHTML = `
      <input type="text" class="input var-label" placeholder="Pack Size (e.g. 500g Jar)" value="${esc(variant.label || "")}" required />
      <input type="number" class="input var-price" placeholder="Price (Rs.)" value="${esc(variant.price ?? "")}" min="0" required />
      <input type="number" class="input var-compare" placeholder="Old Price (optional)" value="${esc(variant.compare_price ?? "")}" min="0" />
      <button type="button" class="btn btn-danger btn-sm var-remove">✕</button>
    `;
    row.querySelector(".var-remove").addEventListener("click", () => {
      if (wrap.children.length > 1) row.remove();
      else toast("At least one price size is required", true);
    });
    wrap.appendChild(row);
  }

  function renderPresetThumbs(selectedUrl) {
    const box = document.getElementById("pe-preset-thumbs");
    box.innerHTML = PRESET_IMAGES.map(
      (img) => `
      <button type="button" class="preset-thumb-btn ${img.url === selectedUrl ? "active" : ""}" data-preset-url="${esc(img.url)}" title="${esc(img.label)}">
        <img src="${esc(img.url)}" alt="${esc(img.label)}" />
      </button>
    `
    ).join("");
    box.querySelectorAll(".preset-thumb-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        const url = btn.dataset.presetUrl;
        document.getElementById("pe-image-url").value = url;
        document.getElementById("pe-img-preview").src = url;
        renderPresetThumbs(url);
      });
    });
  }

  function openProductEditor(prodId = null) {
    const form = document.getElementById("product-editor-form");
    form.reset();

    const catSelect = document.getElementById("pe-category-select");
    catSelect.innerHTML = state.categories
      .map((c) => `<option value="${esc(c.id)}">${esc(c.name_en)} ${c.name_ur ? `(${esc(c.name_ur)})` : ""}</option>`)
      .join("");

    const varWrap = document.getElementById("variants-container");
    varWrap.innerHTML = "";

    const prod = prodId ? state.products.find((p) => p.id === prodId) : null;
    document.getElementById("pe-heading").textContent = prod ? `Edit: ${prod.name_en}` : "Add New Organic Product";

    if (prod) {
      form.id.value = prod.id;
      form.name_en.value = prod.name_en || "";
      form.name_ur.value = prod.name_ur || "";
      form.category_id.value = prod.category_id || (state.categories[0]?.id || "");
      form.origin.value = prod.origin || "";
      form.purity_badge.value = prod.purity_badge || "";
      form.tagline_en.value = prod.tagline_en || "";
      form.tagline_ur.value = prod.tagline_ur || "";
      form.description_en.value = prod.description_en || "";
      form.description_ur.value = prod.description_ur || "";
      form.benefits_text.value = (prod.benefits || []).join("\n");
      form.stock_qty.value = prod.stock_qty ?? 25;
      form.in_stock.checked = Boolean(prod.in_stock);
      form.featured.checked = Boolean(prod.featured);
      const imgUrl = prod.image_url || "/assets/images/sidr-honey.jpg";
      form.image_url.value = imgUrl;
      document.getElementById("pe-img-preview").src = imgUrl;
      renderPresetThumbs(imgUrl);

      const vars = Array.isArray(prod.variants) && prod.variants.length
        ? prod.variants
        : [{ label: prod.unit_label || "500g", price: prod.price, compare_price: prod.compare_price }];
      vars.forEach(addVariantRow);
    } else {
      form.id.value = "";
      form.purity_badge.value = "100% Pure Organic";
      form.origin.value = "Pakistan";
      form.stock_qty.value = 25;
      form.in_stock.checked = true;
      const defaultImg = "/assets/images/sidr-honey.jpg";
      form.image_url.value = defaultImg;
      document.getElementById("pe-img-preview").src = defaultImg;
      renderPresetThumbs(defaultImg);
      addVariantRow({ label: "500g Glass Jar", price: 1800, compare_price: 2100 });
    }

    openModal("product-editor-modal");
  }

  async function handleImageFileUpload(e) {
    const file = e.target.files?.[0];
    if (!file) return;

    if (state.online) {
      try {
        const fd = new FormData();
        fd.append("file", file);
        const res = await apiFetch("/api/upload", { method: "POST", body: fd });
        document.getElementById("pe-image-url").value = res.url;
        document.getElementById("pe-img-preview").src = res.url;
        toast("Photo uploaded to server!");
      } catch (err) {
        toast(err.message, true);
      }
    } else {
      // Compress to JPEG Data URL for standalone static browser mode
      const reader = new FileReader();
      reader.onload = () => {
        const img = new Image();
        img.onload = () => {
          const canvas = document.createElement("canvas");
          const maxDim = 900;
          const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
          canvas.width = Math.round(img.width * scale);
          canvas.height = Math.round(img.height * scale);
          canvas.getContext("2d").drawImage(img, 0, 0, canvas.width, canvas.height);
          const dataUrl = canvas.toDataURL("image/jpeg", 0.85);
          document.getElementById("pe-image-url").value = dataUrl;
          document.getElementById("pe-img-preview").src = dataUrl;
          toast("Photo attached locally!");
        };
        img.src = reader.result;
      };
      reader.readAsDataURL(file);
    }
  }

  async function handleSaveProduct(e) {
    e.preventDefault();
    const form = e.target;
    const prodId = form.id.value.trim();

    const variantRows = Array.from(document.querySelectorAll("#variants-container .variant-row"));
    const variants = variantRows
      .map((r) => ({
        label: r.querySelector(".var-label").value.trim(),
        price: Number(r.querySelector(".var-price").value || 0),
        compare_price: Number(r.querySelector(".var-compare").value || 0),
      }))
      .filter((v) => v.label && v.price > 0);

    if (!variants.length) {
      toast("Please add at least one valid size & price.", true);
      return;
    }

    const payload = {
      name_en: form.name_en.value.trim(),
      name_ur: form.name_ur.value.trim(),
      category_id: form.category_id.value,
      origin: form.origin.value.trim(),
      purity_badge: form.purity_badge.value.trim(),
      tagline_en: form.tagline_en.value.trim(),
      tagline_ur: form.tagline_ur.value.trim(),
      description_en: form.description_en.value.trim(),
      description_ur: form.description_ur.value.trim(),
      benefits: form.benefits_text.value
        .split("\n")
        .map((s) => s.trim())
        .filter(Boolean),
      price: variants[0].price,
      compare_price: variants[0].compare_price || 0,
      unit_label: variants[0].label,
      variants,
      image_url: form.image_url.value.trim() || "/assets/images/sidr-honey.jpg",
      stock_qty: Number(form.stock_qty.value || 0),
      in_stock: form.in_stock.checked,
      featured: form.featured.checked,
    };

    try {
      if (state.online) {
        if (prodId) {
          await apiFetch(`/api/products/${prodId}`, { method: "PUT", body: JSON.stringify(payload) });
        } else {
          await apiFetch("/api/products", { method: "POST", body: JSON.stringify(payload) });
        }
      } else {
        const local = getLocalState();
        if (prodId) {
          const idx = local.products.findIndex((p) => p.id === prodId);
          if (idx >= 0) local.products[idx] = { ...local.products[idx], ...payload };
        } else {
          local.products.unshift({
            id: `prod-${Date.now()}`,
            slug: payload.name_en.toLowerCase().replace(/[^a-z0-9]+/g, "-"),
            ...payload,
          });
        }
        saveLocalState(local);
      }
      closeModals();
      await refreshAll();
      toast(prodId ? "Product updated!" : "New product published!");
    } catch (err) {
      toast(err.message, true);
    }
  }

  function renderCategoriesList() {
    const box = document.getElementById("categories-list");
    box.innerHTML = state.categories
      .map((c) => {
        const prodCount = state.products.filter((p) => p.category_id === c.id).length;
        return `
          <div style="border:1px solid var(--border); border-radius:var(--radius-md); padding:18px; background:var(--bg-alabaster); border-top:4px solid ${esc(c.accent_color || "#2E5A44")};">
            <div style="display:flex; justify-content:space-between; align-items:flex-start; gap:8px;">
              <div>
                <strong style="font-size:1.05rem; color:var(--forest-deep);">${esc(c.name_en)}</strong>
                ${c.name_ur ? `<div class="urdu-text" style="color:var(--amber-rich);">${esc(c.name_ur)}</div>` : ""}
              </div>
              <span class="pill pill-forest">${prodCount} ${prodCount === 1 ? "product" : "products"}</span>
            </div>
            <p class="muted" style="font-size:0.86rem; margin:8px 0 14px;">${esc(c.description_en || "")}</p>
            <div class="action-group">
              <button type="button" class="btn btn-outline btn-sm" data-edit-cat="${esc(c.id)}">Edit</button>
              <button type="button" class="btn btn-danger btn-sm" data-del-cat="${esc(c.id)}">Delete</button>
            </div>
          </div>
        `;
      })
      .join("");

    box.querySelectorAll("[data-edit-cat]").forEach((btn) => {
      btn.addEventListener("click", () => openCategoryEditor(btn.dataset.editCat));
    });
    box.querySelectorAll("[data-del-cat]").forEach((btn) => {
      btn.addEventListener("click", () => deleteCategory(btn.dataset.delCat));
    });
  }

  function openCategoryEditor(catId = null) {
    const form = document.getElementById("category-editor-form");
    form.reset();
    const cat = catId ? state.categories.find((c) => c.id === catId) : null;
    document.getElementById("ce-heading").textContent = cat ? `Edit Category: ${cat.name_en}` : "Add New Category";
    if (cat) {
      form.id.value = cat.id;
      form.name_en.value = cat.name_en || "";
      form.name_ur.value = cat.name_ur || "";
      form.description_en.value = cat.description_en || "";
      form.description_ur.value = cat.description_ur || "";
      form.icon.value = cat.icon || "leaf";
      form.accent_color.value = cat.accent_color || "#2E5A44";
    } else {
      form.id.value = "";
      form.accent_color.value = "#2E5A44";
    }
    openModal("category-editor-modal");
  }

  async function handleSaveCategory(e) {
    e.preventDefault();
    const form = e.target;
    const catId = form.id.value.trim();
    const payload = {
      name_en: form.name_en.value.trim(),
      name_ur: form.name_ur.value.trim(),
      description_en: form.description_en.value.trim(),
      description_ur: form.description_ur.value.trim(),
      icon: form.icon.value,
      accent_color: form.accent_color.value,
    };
    try {
      if (state.online) {
        if (catId) await apiFetch(`/api/categories/${catId}`, { method: "PUT", body: JSON.stringify(payload) });
        else await apiFetch("/api/categories", { method: "POST", body: JSON.stringify(payload) });
      } else {
        const local = getLocalState();
        if (catId) {
          const idx = local.categories.findIndex((c) => c.id === catId);
          if (idx >= 0) local.categories[idx] = { ...local.categories[idx], ...payload };
        } else {
          local.categories.push({ id: `cat-${Date.now()}`, slug: payload.name_en.toLowerCase().replace(/[^a-z0-9]+/g, "-"), ...payload });
        }
        saveLocalState(local);
      }
      closeModals();
      await refreshAll();
      toast(catId ? "Category updated!" : "Category added!");
    } catch (err) {
      toast(err.message, true);
    }
  }

  async function deleteCategory(catId) {
    if (!confirm("Delete this category? (Only empty categories can be deleted.)")) return;
    try {
      if (state.online) {
        await apiFetch(`/api/categories/${catId}`, { method: "DELETE" });
      } else {
        const local = getLocalState();
        if (local.products.some((p) => p.category_id === catId)) {
          throw new Error("Move or delete products in this category first.");
        }
        local.categories = local.categories.filter((c) => c.id !== catId);
        saveLocalState(local);
      }
      await refreshAll();
      toast("Category deleted");
    } catch (err) {
      toast(err.message, true);
    }
  }

  function renderOrdersList() {
    const box = document.getElementById("orders-list");
    const currency = state.settings.currency || "Rs.";
    if (!state.orders.length) {
      box.innerHTML = `<div class="muted" style="padding:28px; text-align:center;">No customer orders received yet.</div>`;
      return;
    }

    const statuses = ["Pending", "Confirmed", "Dispatched", "Delivered", "Cancelled"];
    box.innerHTML = state.orders
      .map((ord) => {
        const phoneDigits = (ord.customer_phone || "").replace(/\D/g, "");
        const waMsg = encodeURIComponent(
          `Assalam-o-Alaikum ${ord.customer_name}! Your Abdullah Business Hub order ${ord.order_code} (${formatPrice(ord.total, currency)}) is currently: ${ord.status}.`
        );
        return `
          <div class="order-card">
            <div class="order-head">
              <div>
                <strong style="font-size:1.05rem; color:var(--forest-deep);">${esc(ord.order_code)}</strong>
                <span class="muted" style="font-size:0.84rem; margin-left:8px;">${esc(ord.customer_name)} • ${esc(ord.customer_phone)} • ${esc(ord.customer_city)}</span>
              </div>
              <div style="display:flex; gap:8px; align-items:center; flex-wrap:wrap;">
                <select class="select" style="width:auto; padding:6px 10px; font-size:0.84rem;" data-order-status="${esc(ord.id || ord.order_code)}">
                  ${statuses.map((s) => `<option value="${s}" ${ord.status === s ? "selected" : ""}>${s}</option>`).join("")}
                </select>
                ${phoneDigits ? `<a href="https://wa.me/${phoneDigits}?text=${waMsg}" target="_blank" rel="noopener" class="btn btn-amber btn-sm">WhatsApp Customer</a>` : ""}
              </div>
            </div>
            <div style="font-size:0.88rem; color:var(--ink-soft); margin-bottom:8px;">
              <strong>Address:</strong> ${esc(ord.customer_address)} • <strong>Payment:</strong> ${esc(ord.payment_method)}
            </div>
            <div style="font-size:0.88rem; display:flex; flex-direction:column; gap:3px;">
              ${(ord.items || []).map((i) => `<div>• ${esc(i.name_en)} (${esc(i.variant_label)}) × ${i.qty} — ${esc(formatPrice(i.line_total, currency))}</div>`).join("")}
            </div>
            <div style="margin-top:8px; font-weight:800; color:var(--forest-deep);">Total: ${esc(formatPrice(ord.total, currency))}</div>
          </div>
        `;
      })
      .join("");

    box.querySelectorAll("[data-order-status]").forEach((sel) => {
      sel.addEventListener("change", async () => {
        const oid = sel.dataset.orderStatus;
        try {
          if (state.online) {
            await apiFetch(`/api/admin/orders/${oid}`, {
              method: "PUT",
              body: JSON.stringify({ status: sel.value }),
            });
          } else {
            const localOrders = JSON.parse(localStorage.getItem("abh_local_orders") || "[]");
            const target = localOrders.find((o) => String(o.id || o.order_code) === String(oid));
            if (target) target.status = sel.value;
            localStorage.setItem("abh_local_orders", JSON.stringify(localOrders));
          }
          toast(`Order status set to ${sel.value}`);
          await refreshAll();
        } catch (err) {
          toast(err.message, true);
        }
      });
    });
  }

  function fillSettingsForm() {
    const form = document.getElementById("settings-form");
    const s = state.settings || {};
    ["brand_name", "whatsapp_number", "announcement_en", "announcement_ur", "support_email", "currency", "free_shipping_threshold", "delivery_fee"].forEach((k) => {
      if (form[k] && s[k] !== undefined) form[k].value = s[k];
    });
    form.new_passcode.value = "";
  }

  async function handleSaveSettings(e) {
    e.preventDefault();
    const fd = new FormData(e.target);
    const payload = Object.fromEntries(fd.entries());
    try {
      if (state.online) {
        await apiFetch("/api/admin/settings", { method: "PUT", body: JSON.stringify(payload) });
      } else {
        const local = getLocalState();
        Object.assign(local.settings, payload);
        if (payload.new_passcode) localStorage.setItem("abh_local_passcode", payload.new_passcode);
        saveLocalState(local);
      }
      toast("Store settings saved!");
      await refreshAll();
    } catch (err) {
      toast(err.message, true);
    }
  }

  async function handleExportJson() {
    try {
      let data;
      if (state.online) {
        data = await apiFetch("/api/admin/export");
      } else {
        data = { exported_at: new Date().toISOString(), ...getLocalState() };
      }
      const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `abh-catalog-backup-${new Date().toISOString().slice(0, 10)}.json`;
      a.click();
      URL.revokeObjectURL(url);
      toast("Catalog JSON exported!");
    } catch (err) {
      toast(err.message, true);
    }
  }

  async function handleImportJson(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      if (state.online) {
        await apiFetch("/api/admin/import", { method: "POST", body: JSON.stringify(parsed) });
      } else {
        saveLocalState({
          settings: parsed.settings || getLocalState().settings,
          categories: parsed.categories || [],
          products: parsed.products || [],
        });
      }
      await refreshAll();
      toast("Catalog restored from JSON backup!");
    } catch (err) {
      toast(err.message || "Invalid JSON backup file", true);
    }
    e.target.value = "";
  }

  function openModal(id) {
    document.getElementById("adm-backdrop").classList.add("open");
    document.getElementById(id).classList.add("open");
  }

  function closeModals() {
    document.getElementById("adm-backdrop").classList.remove("open");
    document.querySelectorAll(".modal.open").forEach((m) => m.classList.remove("open"));
  }

  function showWorkspace(authenticated) {
    document.getElementById("login-gate").style.display = authenticated ? "none" : "grid";
    document.getElementById("admin-workspace").style.display = authenticated ? "block" : "none";
    document.getElementById("logout-btn").style.display = authenticated ? "inline-flex" : "none";
  }

  async function handleLogin(e) {
    e.preventDefault();
    const passcode = document.getElementById("passcode-input").value.trim();
    state.online = await detectBackend();

    try {
      if (state.online) {
        const res = await apiFetch("/api/admin/login", {
          method: "POST",
          body: JSON.stringify({ passcode }),
        });
        setAdminToken(res.token);
      } else {
        const expected = localStorage.getItem("abh_local_passcode") || "abh2026";
        if (passcode !== expected) throw new Error("Invalid seller passcode.");
        setAdminToken("local-session");
      }
      showWorkspace(true);
      await refreshAll();
      toast("Welcome to Abdullah Business Hub Studio!");
    } catch (err) {
      toast(err.message, true);
    }
  }

  async function handleLogout() {
    if (state.online && getAdminToken()) {
      await apiFetch("/api/admin/logout", { method: "POST" }).catch(() => {});
    }
    setAdminToken("");
    showWorkspace(false);
    document.getElementById("passcode-input").value = "";
  }

  async function init() {
    setLang(getLang());
    applyTranslations();
    state.online = await detectBackend();
    updateBackendBadge();

    document.querySelectorAll(".lang-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        setLang(btn.dataset.lang);
        applyTranslations();
      });
    });

    document.getElementById("login-form").addEventListener("submit", handleLogin);
    document.getElementById("logout-btn").addEventListener("click", handleLogout);

    document.querySelectorAll(".studio-tab").forEach((tab) => {
      tab.addEventListener("click", () => {
        document.querySelectorAll(".studio-tab").forEach((t) => t.classList.remove("active"));
        tab.classList.add("active");
        const target = tab.dataset.tab;
        ["products", "categories", "orders", "settings"].forEach((name) => {
          document.getElementById(`tab-${name}`).style.display = name === target ? "block" : "none";
        });
      });
    });

    document.getElementById("adm-prod-search").addEventListener("input", (e) => {
      state.searchQuery = e.target.value;
      renderProductsTable();
    });
    document.getElementById("adm-cat-filter").addEventListener("change", (e) => {
      state.filterCat = e.target.value;
      renderProductsTable();
    });

    document.getElementById("new-product-btn").addEventListener("click", () => openProductEditor(null));
    document.getElementById("add-variant-row-btn").addEventListener("click", () => addVariantRow());
    document.getElementById("pe-file-input").addEventListener("change", handleImageFileUpload);
    document.getElementById("pe-image-url").addEventListener("input", (e) => {
      document.getElementById("pe-img-preview").src = e.target.value || "/assets/images/sidr-honey.jpg";
    });
    document.getElementById("product-editor-form").addEventListener("submit", handleSaveProduct);

    document.getElementById("new-category-btn").addEventListener("click", () => openCategoryEditor(null));
    document.getElementById("category-editor-form").addEventListener("submit", handleSaveCategory);

    document.getElementById("refresh-orders-btn").addEventListener("click", refreshAll);
    document.getElementById("settings-form").addEventListener("submit", handleSaveSettings);
    document.getElementById("export-json-btn").addEventListener("click", handleExportJson);
    document.getElementById("import-json-input").addEventListener("change", handleImportJson);

    ["pe-close", "pe-cancel-btn", "ce-close", "ce-cancel-btn", "adm-backdrop"].forEach((id) => {
      document.getElementById(id)?.addEventListener("click", closeModals);
    });

    // Check existing session
    const token = getAdminToken();
    if (token) {
      if (state.online) {
        try {
          await apiFetch("/api/admin/verify");
          showWorkspace(true);
          await refreshAll();
          return;
        } catch (_) {
          setAdminToken("");
        }
      } else {
        showWorkspace(true);
        await refreshAll();
        return;
      }
    }
    showWorkspace(false);
  }

  init();
})();

/**
 * Storefront Application Logic — Abdullah Business Hub
 * Renders dynamic organic catalog, category spotlights, variant pricing,
 * shopping bag & checkout drawer, WhatsApp integration, and order tracking.
 */

(() => {
  const { t, getLang, setLang, formatPrice, toast, fetchStorefront, detectBackend, apiFetch } = window.ABH;

  const state = {
    settings: {},
    categories: [],
    products: [],
    activeCategory: "all",
    searchQuery: "",
    inStockOnly: false,
    sortBy: "featured",
    selectedVariants: {}, // productId -> variantIndex
    cart: JSON.parse(localStorage.getItem("abh_cart") || "[]"),
    checkoutOpen: false,
    lastOrder: null,
  };

  function esc(str) {
    return String(str ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function localized(item, field) {
    const lang = getLang();
    if (lang === "ur" && item[`${field}_ur`]) return item[`${field}_ur`];
    return item[`${field}_en`] || item[`${field}_ur`] || "";
  }

  function getActiveVariant(prod) {
    const variants = Array.isArray(prod.variants) && prod.variants.length ? prod.variants : null;
    if (!variants) {
      return {
        label: prod.unit_label || "Standard",
        price: Number(prod.price || 0),
        compare_price: Number(prod.compare_price || 0),
      };
    }
    const idx = Math.min(state.selectedVariants[prod.id] || 0, variants.length - 1);
    return variants[idx];
  }

  function categoryIconSvg(icon) {
    if (icon === "honey") {
      return `<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9"><path d="M12 2L19 6.5V17.5L12 22L5 17.5V6.5L12 2Z"/><circle cx="12" cy="12" r="3"/></svg>`;
    }
    if (icon === "olive") {
      return `<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9"><path d="M11 20A7 7 0 0 1 9.8 6.1C15.5 5 17 4.48 19 2c1 2 2 4.18 2 8 0 5.5-4.78 10-10 10z"/><path d="M2 21c0-3 1.85-5.36 5.08-6C9.5 14.52 12 13 13 12"/></svg>`;
    }
    if (icon === "ghee") {
      return `<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9"><path d="M12 3c2.5 4.2 6 7.4 6 11a6 6 0 1 1-12 0c0-3.6 3.5-6.8 6-11z"/></svg>`;
    }
    return `<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9"><path d="M12 2a10 10 0 1 0 10 10A10 10 0 0 0 12 2zm0 5v10m-5-5h10"/></svg>`;
  }

  function applySettingsToDom() {
    const s = state.settings || {};
    const lang = getLang();
    const brandName = s.brand_name || "Abdullah Business Hub";
    document.getElementById("header-brand-name").textContent = brandName;
    document.getElementById("footer-brand-name").textContent = brandName;
    document.getElementById("announcement-text").textContent =
      lang === "ur"
        ? (s.announcement_ur || t("heroPill"))
        : (s.announcement_en || s.announcement_ur || "");
    document.getElementById("footer-email").textContent = s.support_email || "orders@abdullahbusinesshub.com";
    document.getElementById("footer-origin").textContent = `${s.city_origin || "Pakistan"} • Nationwide Delivery`;
    document.getElementById("year-now").textContent = new Date().getFullYear();

    const waDigits = (s.whatsapp_number || "923001234567").replace(/\D/g, "");
    const waHref = `https://wa.me/${waDigits}?text=${encodeURIComponent(
      `Assalam-o-Alaikum! I would like to inquire about organic products at ${brandName}.`
    )}`;
    document.getElementById("hero-whatsapp-link").href = waHref;
    document.getElementById("footer-whatsapp-link").href = waHref;
  }

  function applyTranslations() {
    const lang = getLang();
    document.querySelectorAll(".lang-btn").forEach((btn) => {
      btn.classList.toggle("active", btn.dataset.lang === lang);
    });
    document.querySelectorAll("[data-i18n]").forEach((el) => {
      const key = el.dataset.i18n;
      el.textContent = t(key);
    });
    const searchInput = document.getElementById("catalog-search");
    if (searchInput) searchInput.placeholder = t("searchPlaceholder");
    const trackInput = document.getElementById("track-code-input");
    if (trackInput) trackInput.placeholder = t("trackPlaceholder");
    applySettingsToDom();
  }

  function renderCategories() {
    const grid = document.getElementById("categories-grid");
    const filterBar = document.getElementById("category-filters");

    const counts = {};
    state.products.forEach((p) => {
      counts[p.category_id] = (counts[p.category_id] || 0) + 1;
    });

    grid.innerHTML = state.categories
      .map((cat) => {
        const count = counts[cat.id] || 0;
        const name = localized(cat, "name");
        const desc = localized(cat, "description");
        const secondary = getLang() === "en" && cat.name_ur ? `<span class="urdu-text" style="font-size:0.95rem;color:var(--amber-rich);">${esc(cat.name_ur)}</span>` : "";
        return `
          <article class="category-card" style="--cat-accent: ${esc(cat.accent_color || "#2E5A44")}" data-cat-id="${esc(cat.id)}">
            <div class="category-top">
              <div class="category-icon-box">${categoryIconSvg(cat.icon)}</div>
              <span class="category-count">${count} ${getLang() === "ur" ? "مصنوعات" : (count === 1 ? "item" : "items")}</span>
            </div>
            <div>
              <h3>${esc(name)}</h3>
              ${secondary}
            </div>
            <p>${esc(desc)}</p>
            <span class="category-cta">${getLang() === "ur" ? "پروڈکٹس دیکھیں ←" : "Browse Collection →"}</span>
          </article>
        `;
      })
      .join("");

    grid.querySelectorAll(".category-card").forEach((card) => {
      card.addEventListener("click", () => {
        state.activeCategory = card.dataset.catId;
        renderFilterPills();
        renderProducts();
        document.getElementById("catalog").scrollIntoView({ behavior: "smooth" });
      });
    });

    renderFilterPills();
  }

  function renderFilterPills() {
    const bar = document.getElementById("category-filters");
    const pills = [
      { id: "all", label: getLang() === "ur" ? "تمام مصنوعات" : "All Products" },
      ...state.categories.map((c) => ({ id: c.id, label: localized(c, "name") })),
    ];
    bar.innerHTML = pills
      .map(
        (p) => `
        <button type="button" class="filter-pill ${state.activeCategory === p.id ? "active" : ""}" data-cat="${esc(p.id)}">
          ${esc(p.label)}
        </button>
      `
      )
      .join("");

    bar.querySelectorAll(".filter-pill").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.activeCategory = btn.dataset.cat;
        renderFilterPills();
        renderProducts();
      });
    });
  }

  function filteredProducts() {
    const q = state.searchQuery.trim().toLowerCase();
    let list = state.products.filter((p) => {
      if (state.activeCategory !== "all" && p.category_id !== state.activeCategory) return false;
      if (state.inStockOnly && !p.in_stock) return false;
      if (q) {
        const hay = `${p.name_en} ${p.name_ur} ${p.tagline_en} ${p.description_en} ${p.origin} ${p.purity_badge}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    if (state.sortBy === "price-asc") {
      list = [...list].sort((a, b) => getActiveVariant(a).price - getActiveVariant(b).price);
    } else if (state.sortBy === "price-desc") {
      list = [...list].sort((a, b) => getActiveVariant(b).price - getActiveVariant(a).price);
    }
    return list;
  }

  function renderProducts() {
    const grid = document.getElementById("products-grid");
    const currency = state.settings.currency || "Rs.";
    const list = filteredProducts();

    const countEl = document.getElementById("catalog-count-label");
    if (countEl) {
      countEl.textContent =
        getLang() === "ur"
          ? `${list.length} خالص آرگینک مصنوعات دستیاب ہیں`
          : `Showing ${list.length} small-batch organic ${list.length === 1 ? "provision" : "provisions"}`;
    }

    if (!list.length) {
      grid.innerHTML = `
        <div style="grid-column: 1 / -1; text-align: center; padding: 56px 24px; background: var(--bg-surface); border-radius: var(--radius-lg); border: 1px dashed var(--border-strong);">
          <p style="font-size: 1.05rem; margin: 0 0 12px;">${esc(t("noProductsFound"))}</p>
          <button type="button" class="btn btn-outline btn-sm" id="reset-filters-btn">Reset Filters</button>
        </div>
      `;
      document.getElementById("reset-filters-btn")?.addEventListener("click", () => {
        state.activeCategory = "all";
        state.searchQuery = "";
        state.inStockOnly = false;
        document.getElementById("catalog-search").value = "";
        document.getElementById("in-stock-only").checked = false;
        renderFilterPills();
        renderProducts();
      });
      return;
    }

    grid.innerHTML = list
      .map((prod) => {
        const activeVar = getActiveVariant(prod);
        const variants = Array.isArray(prod.variants) ? prod.variants : [];
        const activeIdx = state.selectedVariants[prod.id] || 0;
        const discountPct =
          activeVar.compare_price > activeVar.price
            ? Math.round(((activeVar.compare_price - activeVar.price) / activeVar.compare_price) * 100)
            : 0;
        const cat = state.categories.find((c) => c.id === prod.category_id);
        const catName = cat ? localized(cat, "name") : "Organic";

        return `
          <article class="product-card" data-prod-id="${esc(prod.id)}">
            <div class="product-media" data-quick-view="${esc(prod.id)}">
              <img src="${esc(prod.image_url || "/assets/images/sidr-honey.jpg")}" alt="${esc(localized(prod, "name"))}" loading="lazy" onerror="this.src='/assets/images/hero-organic.jpg'" />
              <div class="product-badges">
                <span class="badge-purity">${esc(prod.purity_badge || "100% Pure")}</span>
                ${discountPct > 0 ? `<span class="badge-discount">${esc(t("save"))} ${discountPct}%</span>` : ""}
              </div>
            </div>
            <div class="product-body">
              <div class="product-meta-row">
                <span>${esc(catName)}</span>
                <span style="color: var(--muted); font-weight: 600;">${esc(prod.origin || "Pakistan")}</span>
              </div>
              <h3 class="product-title" data-quick-view="${esc(prod.id)}">${esc(localized(prod, "name"))}</h3>
              ${getLang() === "en" && prod.name_ur ? `<div class="urdu-text" style="font-size: 0.9rem; color: var(--muted); margin-top:-4px;">${esc(prod.name_ur)}</div>` : ""}
              <p class="product-tagline">${esc(localized(prod, "tagline") || localized(prod, "description").slice(0, 90))}</p>

              ${
                variants.length
                  ? `<div class="variant-pills">
                      ${variants
                        .map(
                          (v, i) => `
                        <button type="button" class="variant-pill ${i === activeIdx ? "active" : ""}" data-prod="${esc(prod.id)}" data-vidx="${i}">
                          ${esc(v.label)}
                        </button>
                      `
                        )
                        .join("")}
                    </div>`
                  : `<div style="font-size: 0.8rem; color: var(--muted); font-weight: 600;">Pack: ${esc(prod.unit_label)}</div>`
              }

              <div class="product-footer">
                <div class="price-block">
                  <span class="price-current">${esc(formatPrice(activeVar.price, currency))}</span>
                  ${activeVar.compare_price > activeVar.price ? `<span class="price-compare">${esc(formatPrice(activeVar.compare_price, currency))}</span>` : ""}
                </div>
                <div class="card-actions">
                  <button type="button" class="btn btn-ghost btn-sm" data-quick-view="${esc(prod.id)}">${esc(t("quickView"))}</button>
                  <button type="button" class="btn btn-primary btn-sm" data-add-bag="${esc(prod.id)}" ${!prod.in_stock ? "disabled style='opacity:0.5;cursor:not-allowed'" : ""}>
                    ${prod.in_stock ? esc(t("addToBag")) : esc(t("outOfStock"))}
                  </button>
                </div>
              </div>
            </div>
          </article>
        `;
      })
      .join("");

    grid.querySelectorAll(".variant-pill").forEach((btn) => {
      btn.addEventListener("click", (e) => {
        e.stopPropagation();
        state.selectedVariants[btn.dataset.prod] = Number(btn.dataset.vidx);
        renderProducts();
      });
    });

    grid.querySelectorAll("[data-quick-view]").forEach((el) => {
      el.addEventListener("click", () => openProductModal(el.dataset.quickView));
    });

    grid.querySelectorAll("[data-add-bag]").forEach((btn) => {
      btn.addEventListener("click", () => addToCart(btn.dataset.addBag, 1));
    });
  }

  function openProductModal(prodId) {
    const prod = state.products.find((p) => p.id === prodId);
    if (!prod) return;
    const currency = state.settings.currency || "Rs.";
    const variants = Array.isArray(prod.variants) && prod.variants.length
      ? prod.variants
      : [{ label: prod.unit_label || "Standard", price: prod.price, compare_price: prod.compare_price }];
    let selectedIdx = state.selectedVariants[prod.id] || 0;
    let qty = 1;

    const modal = document.getElementById("product-modal");
    const content = document.getElementById("pm-content");

    function paintModal() {
      const v = variants[selectedIdx] || variants[0];
      const waDigits = (state.settings.whatsapp_number || "923001234567").replace(/\D/g, "");
      const waOrderText = encodeURIComponent(
        `Assalam-o-Alaikum! I want to order:\n• ${prod.name_en} (${v.label}) × ${qty}\n• Price: ${formatPrice(v.price * qty, currency)}`
      );

      content.innerHTML = `
        <div class="modal-photo">
          <img src="${esc(prod.image_url || "/assets/images/sidr-honey.jpg")}" alt="${esc(localized(prod, "name"))}" onerror="this.src='/assets/images/hero-organic.jpg'" />
        </div>
        <div style="display:flex; flex-direction:column; gap:12px;">
          <div style="display:flex; gap:8px; flex-wrap:wrap;">
            <span class="pill pill-forest">${esc(prod.purity_badge || "100% Pure")}</span>
            <span class="pill pill-amber">${esc(prod.origin || "Pakistan")}</span>
          </div>
          <h2 id="pm-title" style="font-family:var(--font-display); font-size:1.7rem; margin:0; color:var(--forest-deep);">${esc(localized(prod, "name"))}</h2>
          ${prod.name_ur && getLang() === "en" ? `<div class="urdu-text" style="color:var(--amber-rich); font-size:1.05rem;">${esc(prod.name_ur)}</div>` : ""}
          <p style="margin:0; color:var(--ink-soft); font-size:0.95rem;">${esc(localized(prod, "description"))}</p>

          ${
            prod.benefits && prod.benefits.length
              ? `<ul class="benefits-list">${prod.benefits.map((b) => `<li>${esc(b)}</li>`).join("")}</ul>`
              : ""
          }

          <div>
            <div style="font-size:0.82rem; font-weight:700; margin-bottom:6px; color:var(--muted);">Select Size / Weight</div>
            <div class="variant-pills">
              ${variants
                .map(
                  (vr, i) => `
                <button type="button" class="variant-pill ${i === selectedIdx ? "active" : ""}" data-mvar="${i}">
                  ${esc(vr.label)} — ${esc(formatPrice(vr.price, currency))}
                </button>
              `
                )
                .join("")}
            </div>
          </div>

          <div style="display:flex; align-items:center; justify-content:space-between; gap:16px; margin-top:8px; padding-top:14px; border-top:1px solid var(--border);">
            <div>
              <div class="price-current" style="font-size:1.5rem;">${esc(formatPrice(v.price * qty, currency))}</div>
              ${v.compare_price > v.price ? `<div class="price-compare">${esc(formatPrice(v.compare_price * qty, currency))}</div>` : ""}
            </div>
            <div class="qty-stepper">
              <button type="button" id="pm-dec">−</button>
              <span>${qty}</span>
              <button type="button" id="pm-inc">+</button>
            </div>
          </div>

          <div style="display:flex; flex-wrap:wrap; gap:10px; margin-top:6px;">
            <button type="button" class="btn btn-primary" style="flex:1;" id="pm-add-btn" ${!prod.in_stock ? "disabled" : ""}>
              ${prod.in_stock ? esc(t("addToBag")) : esc(t("outOfStock"))}
            </button>
            <a href="https://wa.me/${waDigits}?text=${waOrderText}" target="_blank" rel="noopener" class="btn btn-amber">
              WhatsApp Order
            </a>
          </div>
        </div>
      `;

      content.querySelectorAll("[data-mvar]").forEach((btn) => {
        btn.addEventListener("click", () => {
          selectedIdx = Number(btn.dataset.mvar);
          state.selectedVariants[prod.id] = selectedIdx;
          paintModal();
          renderProducts();
        });
      });

      content.querySelector("#pm-dec")?.addEventListener("click", () => {
        if (qty > 1) {
          qty -= 1;
          paintModal();
        }
      });

      content.querySelector("#pm-inc")?.addEventListener("click", () => {
        qty += 1;
        paintModal();
      });

      content.querySelector("#pm-add-btn")?.addEventListener("click", () => {
        addToCart(prod.id, qty, selectedIdx);
        closeOverlays();
      });
    }

    paintModal();
    openOverlay(modal);
  }

  function saveCart() {
    localStorage.setItem("abh_cart", JSON.stringify(state.cart));
    renderCart();
  }

  function addToCart(prodId, qty = 1, forceVariantIdx = null) {
    const prod = state.products.find((p) => p.id === prodId);
    if (!prod || !prod.in_stock) return;
    if (forceVariantIdx !== null) state.selectedVariants[prod.id] = forceVariantIdx;
    const v = getActiveVariant(prod);

    const existing = state.cart.find(
      (item) => item.product_id === prod.id && item.variant_label === v.label
    );
    if (existing) {
      existing.qty += qty;
    } else {
      state.cart.push({
        product_id: prod.id,
        name_en: prod.name_en,
        name_ur: prod.name_ur,
        variant_label: v.label,
        unit_price: Number(v.price),
        image_url: prod.image_url,
        qty,
      });
    }
    state.checkoutOpen = false;
    state.lastOrder = null;
    saveCart();
    openBagDrawer();
    toast(`${localized(prod, "name")} (${v.label}) added to bag`);
  }

  function renderCart() {
    const totalCount = state.cart.reduce((sum, i) => sum + i.qty, 0);
    document.getElementById("bag-count").textContent = totalCount;
    document.getElementById("drawer-bag-count").textContent = totalCount;

    const currency = state.settings.currency || "Rs.";
    const freeThreshold = Number(state.settings.free_shipping_threshold || 5000);
    const baseDelivery = Number(state.settings.delivery_fee || 250);
    const subtotal = state.cart.reduce((sum, i) => sum + i.unit_price * i.qty, 0);
    const deliveryFee = subtotal === 0 || subtotal >= freeThreshold ? 0 : baseDelivery;
    const total = subtotal + deliveryFee;

    const pct = Math.min(100, Math.round((subtotal / freeThreshold) * 100));
    document.getElementById("shipping-progress-bar").style.width = `${pct}%`;
    const remaining = Math.max(0, freeThreshold - subtotal);
    document.getElementById("shipping-msg").textContent =
      subtotal >= freeThreshold
        ? (getLang() === "ur" ? "مبارک ہو! آپ کو مفت ڈلیوری مل گئی ہے" : "Unlocked FREE nationwide delivery!")
        : (getLang() === "ur"
            ? `مفت ڈلیوری کے لیے مزید ${formatPrice(remaining, currency)} کی خریداری کریں`
            : `Add ${formatPrice(remaining, currency)} more for FREE delivery`);

    const body = document.getElementById("bag-items-container");
    const foot = document.getElementById("bag-footer");

    if (state.lastOrder) {
      const ord = state.lastOrder;
      const waDigits = (state.settings.whatsapp_number || "923001234567").replace(/\D/g, "");
      const waSummary = encodeURIComponent(
        `Assalam-o-Alaikum ABH! My Order ${ord.order_code}:\n` +
          ord.items.map((i) => `• ${i.name_en} (${i.variant_label}) × ${i.qty} = ${formatPrice(i.line_total, currency)}`).join("\n") +
          `\nTotal: ${formatPrice(ord.total, currency)}\nName: ${ord.customer_name}\nCity: ${ord.customer_city}\nAddress: ${ord.customer_address}`
      );
      body.innerHTML = `
        <div style="background:var(--bg-surface); border:1px solid var(--border); border-radius:var(--radius-md); padding:22px; text-align:center;">
          <div class="pill pill-success" style="margin-bottom:10px;">✓ ${esc(t("orderPlaced"))}</div>
          <h3 style="font-family:var(--font-display); margin:0 0 6px; color:var(--forest-deep);">Order #${esc(ord.order_code)}</h3>
          <p class="muted" style="font-size:0.9rem; margin:0 0 16px;">Save this reference code to track your order anytime.</p>
          <a href="https://wa.me/${waDigits}?text=${waSummary}" target="_blank" rel="noopener" class="btn btn-amber" style="width:100%; margin-bottom:10px;">
            ${esc(t("sendWhatsapp"))}
          </a>
          <button type="button" class="btn btn-outline btn-sm" id="continue-shopping-btn" style="width:100%;">Continue Shopping</button>
        </div>
      `;
      foot.innerHTML = "";
      document.getElementById("continue-shopping-btn")?.addEventListener("click", () => {
        state.lastOrder = null;
        closeOverlays();
        renderCart();
      });
      return;
    }

    if (!state.cart.length) {
      body.innerHTML = `
        <div style="text-align:center; padding:48px 16px;">
          <p class="muted" style="margin:0 0 16px;">${esc(t("emptyBag"))}</p>
          <button type="button" class="btn btn-primary btn-sm" id="empty-browse-btn">${esc(t("browseBtn"))}</button>
        </div>
      `;
      foot.innerHTML = "";
      document.getElementById("empty-browse-btn")?.addEventListener("click", closeOverlays);
      return;
    }

    if (state.checkoutOpen) {
      body.innerHTML = `
        <form id="checkout-form" style="display:flex; flex-direction:column; gap:12px;">
          <div style="display:flex; justify-content:space-between; align-items:center;">
            <strong style="color:var(--forest-deep);">${esc(t("checkoutTitle"))}</strong>
            <button type="button" class="btn btn-ghost btn-sm" id="back-to-bag-btn">← Back</button>
          </div>
          <div class="field">
            <label>Full Name *</label>
            <input type="text" name="customer_name" class="input" required placeholder="e.g. Muhammad Bilal" />
          </div>
          <div class="field">
            <label>Phone / WhatsApp *</label>
            <input type="tel" name="customer_phone" class="input" required placeholder="0300-1234567" />
          </div>
          <div class="field">
            <label>City *</label>
            <input type="text" name="customer_city" class="input" required placeholder="Islamabad / Lahore / Karachi" />
          </div>
          <div class="field">
            <label>Complete Delivery Address *</label>
            <textarea name="customer_address" class="textarea" style="min-height:70px;" required placeholder="House #, Street, Sector / Town"></textarea>
          </div>
          <div class="field">
            <label>Payment Method</label>
            <select name="payment_method" class="select">
              <option value="Cash on Delivery">Cash on Delivery (COD)</option>
              <option value="Bank Transfer / IBFT">Bank Transfer / Raast</option>
              <option value="JazzCash / EasyPaisa">JazzCash / EasyPaisa</option>
            </select>
          </div>
          <div class="field">
            <label>Notes (Optional)</label>
            <input type="text" name="notes" class="input" placeholder="Call before delivery, etc." />
          </div>
          <button type="submit" class="btn btn-primary btn-lg" id="submit-order-btn" style="margin-top:6px;">
            ${esc(t("placeOrder"))} • ${esc(formatPrice(total, currency))}
          </button>
        </form>
      `;
      foot.innerHTML = "";
      document.getElementById("back-to-bag-btn")?.addEventListener("click", () => {
        state.checkoutOpen = false;
        renderCart();
      });
      document.getElementById("checkout-form")?.addEventListener("submit", handlePlaceOrder);
      return;
    }

    body.innerHTML = state.cart
      .map(
        (item, idx) => `
      <div class="cart-item">
        <img src="${esc(item.image_url || "/assets/images/sidr-honey.jpg")}" alt="${esc(item.name_en)}" onerror="this.src='/assets/images/hero-organic.jpg'" />
        <div class="cart-item-details">
          <div class="cart-item-top">
            <div>
              <div class="cart-item-title">${esc(getLang() === "ur" && item.name_ur ? item.name_ur : item.name_en)}</div>
              <div class="muted" style="font-size:0.78rem;">${esc(item.variant_label)}</div>
            </div>
            <button type="button" class="cart-remove" data-rm="${idx}" aria-label="Remove">✕</button>
          </div>
          <div class="cart-item-bottom">
            <div class="qty-stepper" style="transform:scale(0.88); transform-origin:left;">
              <button type="button" data-dec="${idx}">−</button>
              <span>${item.qty}</span>
              <button type="button" data-inc="${idx}">+</button>
            </div>
            <strong style="color:var(--forest-deep);">${esc(formatPrice(item.unit_price * item.qty, currency))}</strong>
          </div>
        </div>
      </div>
    `
      )
      .join("");

    foot.innerHTML = `
      <div class="summary-row"><span>${esc(t("subtotal"))}</span><span>${esc(formatPrice(subtotal, currency))}</span></div>
      <div class="summary-row"><span>${esc(t("delivery"))}</span><span>${deliveryFee === 0 ? esc(t("free")) : esc(formatPrice(deliveryFee, currency))}</span></div>
      <div class="summary-row total"><span>${esc(t("total"))}</span><span>${esc(formatPrice(total, currency))}</span></div>
      <button type="button" class="btn btn-primary btn-lg" id="proceed-checkout-btn" style="width:100%; margin-top:4px;">
        ${esc(t("checkoutTitle"))} →
      </button>
    `;

    body.querySelectorAll("[data-rm]").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.cart.splice(Number(btn.dataset.rm), 1);
        saveCart();
      });
    });
    body.querySelectorAll("[data-dec]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const i = Number(btn.dataset.dec);
        if (state.cart[i].qty > 1) state.cart[i].qty -= 1;
        else state.cart.splice(i, 1);
        saveCart();
      });
    });
    body.querySelectorAll("[data-inc]").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.cart[Number(btn.dataset.inc)].qty += 1;
        saveCart();
      });
    });
    document.getElementById("proceed-checkout-btn")?.addEventListener("click", () => {
      state.checkoutOpen = true;
      renderCart();
    });
  }

  async function handlePlaceOrder(e) {
    e.preventDefault();
    const form = e.target;
    const submitBtn = document.getElementById("submit-order-btn");
    submitBtn.disabled = true;
    submitBtn.textContent = "Processing...";

    const fd = new FormData(form);
    const payload = {
      customer_name: fd.get("customer_name"),
      customer_phone: fd.get("customer_phone"),
      customer_city: fd.get("customer_city"),
      customer_address: fd.get("customer_address"),
      payment_method: fd.get("payment_method"),
      notes: fd.get("notes"),
      items: state.cart.map((i) => ({
        product_id: i.product_id,
        variant_label: i.variant_label,
        qty: i.qty,
      })),
    };

    try {
      const online = await detectBackend();
      let order;
      if (online) {
        const res = await apiFetch("/api/orders", {
          method: "POST",
          body: JSON.stringify(payload),
        });
        order = res.order;
      } else {
        // Offline static fallback
        const subtotal = state.cart.reduce((s, i) => s + i.unit_price * i.qty, 0);
        const freeThreshold = Number(state.settings.free_shipping_threshold || 5000);
        const delivery_fee = subtotal >= freeThreshold ? 0 : Number(state.settings.delivery_fee || 250);
        order = {
          order_code: `ABH-${Math.floor(1000 + Math.random() * 9000)}`,
          ...payload,
          items: state.cart.map((i) => ({ ...i, line_total: i.unit_price * i.qty })),
          subtotal,
          delivery_fee,
          total: subtotal + delivery_fee,
          status: "Pending",
          created_at: new Date().toISOString(),
        };
        const localOrders = JSON.parse(localStorage.getItem("abh_local_orders") || "[]");
        localOrders.unshift(order);
        localStorage.setItem("abh_local_orders", JSON.stringify(localOrders));
      }

      state.lastOrder = order;
      state.cart = [];
      state.checkoutOpen = false;
      saveCart();
      toast(`Order ${order.order_code} confirmed!`);
    } catch (err) {
      toast(err.message || "Could not place order", true);
      submitBtn.disabled = false;
    }
  }

  function openOverlay(el) {
    document.getElementById("backdrop").classList.add("open");
    el.classList.add("open");
  }

  function openBagDrawer() {
    openOverlay(document.getElementById("bag-drawer"));
  }

  function closeOverlays() {
    document.getElementById("backdrop").classList.remove("open");
    document.querySelectorAll(".modal.open, .drawer.open").forEach((el) => el.classList.remove("open"));
  }

  function initPurityTabs() {
    const copy = {
      en: {
        honey: "Pure raw honey stays thick and settles gently to the bottom of a glass of cool water before slowly dissolving—and raw floral honey naturally granulates over winter months without losing quality.",
        olive: "Real cold-pressed extra virgin olive oil develops a slight cloudy thickness when chilled in the refrigerator for a few hours and carries a fresh grassy aroma with a mild peppery warmth in the throat.",
        ghee: "Rub a tiny drop of pure Bilona Desi Ghee on the back of your warm palm: genuine ghee melts cleanly with a sweet nutty butter aroma and leaves no waxy residue.",
      },
      ur: {
        honey: "خالص کچا شہد ٹھنڈے پانی کے گلاس میں فوراً گھلنے کے بجائے تہہ میں بیٹھتا ہے اور سردیوں میں قدرتی طور پر جم بھی سکتا ہے، جو اس کے غیر گرم شدہ اور خالص ہونے کی نشانی ہے۔",
        olive: "اصلی کولڈ پریس ایکسٹرا ورجن زیتون کا تیل چند گھنٹے فریج میں رکھنے پر ہلکا سا گاڑھا اور دھندلا ہو جاتا ہے اور اس میں تازہ زیتون کی ہلکی خوشبو اور گلے میں ہلکی سی تیزی محسوس ہوتی ہے۔",
        ghee: "خالص بلونا دیسی گھی کا ایک قطرہ ہتھیلی پر ملیں: اصلی دیسی گھی جسم کی حرارت سے فوراً پگھل کر خالص خوشبو دیتا ہے اور موم جیسا اثر نہیں چھوڑتا۔",
      },
    };
    let activeKey = "honey";
    const renderCopy = () => {
      const lang = getLang();
      document.getElementById("verify-content").textContent = (copy[lang] || copy.en)[activeKey];
    };
    document.querySelectorAll(".verify-tab").forEach((tab) => {
      tab.addEventListener("click", () => {
        document.querySelectorAll(".verify-tab").forEach((x) => x.classList.remove("active"));
        tab.classList.add("active");
        activeKey = tab.dataset.verify || "honey";
        renderCopy();
      });
    });
    window._refreshVerifyCopy = renderCopy;
    renderCopy();
  }

  async function handleTrackOrder(e) {
    e.preventDefault();
    const code = document.getElementById("track-code-input").value.trim().toUpperCase();
    const resBox = document.getElementById("track-result");
    if (!code) return;
    resBox.innerHTML = `<span class="muted">Checking...</span>`;

    try {
      const online = await detectBackend();
      let order = null;
      if (online) {
        const data = await apiFetch(`/api/orders/track/${encodeURIComponent(code)}`);
        order = data.order;
      } else {
        const localOrders = JSON.parse(localStorage.getItem("abh_local_orders") || "[]");
        order = localOrders.find((o) => (o.order_code || "").toUpperCase() === code) || null;
        if (!order) throw new Error("Order reference not found.");
      }

      const currency = state.settings.currency || "Rs.";
      resBox.innerHTML = `
        <div style="background:var(--bg-surface); border:1px solid var(--border); border-radius:var(--radius-md); padding:16px;">
          <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:8px;">
            <strong>${esc(order.order_code)}</strong>
            <span class="pill pill-amber">${esc(order.status)}</span>
          </div>
          <div class="muted" style="font-size:0.86rem; margin-bottom:10px;">
            Destination: ${esc(order.customer_city)} • ${esc(order.payment_method)}
          </div>
          <div style="font-size:0.9rem; display:flex; flex-direction:column; gap:4px;">
            ${order.items.map((i) => `<div>• ${esc(i.name_en)} (${esc(i.variant_label)}) × ${i.qty}</div>`).join("")}
          </div>
          <div style="margin-top:10px; padding-top:8px; border-top:1px solid var(--border); font-weight:700;">
            Total: ${esc(formatPrice(order.total, currency))}
          </div>
        </div>
      `;
    } catch (err) {
      resBox.innerHTML = `<div class="pill pill-danger">${esc(err.message)}</div>`;
    }
  }

  async function init() {
    setLang(getLang());
    const data = await fetchStorefront();
    state.settings = data.settings || {};
    state.categories = data.categories || [];
    state.products = data.products || [];

    applyTranslations();
    renderCategories();
    renderProducts();
    renderCart();
    initPurityTabs();

    document.querySelectorAll(".lang-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        setLang(btn.dataset.lang);
        applyTranslations();
        renderCategories();
        renderProducts();
        renderCart();
        if (window._refreshVerifyCopy) window._refreshVerifyCopy();
      });
    });

    document.getElementById("catalog-search")?.addEventListener("input", (e) => {
      state.searchQuery = e.target.value;
      renderProducts();
    });
    document.getElementById("in-stock-only")?.addEventListener("change", (e) => {
      state.inStockOnly = e.target.checked;
      renderProducts();
    });
    document.getElementById("catalog-sort")?.addEventListener("change", (e) => {
      state.sortBy = e.target.value;
      renderProducts();
    });

    document.getElementById("open-bag-btn")?.addEventListener("click", openBagDrawer);
    document.getElementById("close-bag-btn")?.addEventListener("click", closeOverlays);
    document.getElementById("pm-close")?.addEventListener("click", closeOverlays);
    document.getElementById("track-close")?.addEventListener("click", closeOverlays);
    document.getElementById("backdrop")?.addEventListener("click", closeOverlays);

    const openTrack = () => openOverlay(document.getElementById("track-modal"));
    document.getElementById("open-track-btn")?.addEventListener("click", openTrack);
    document.getElementById("footer-track-btn")?.addEventListener("click", openTrack);
    document.getElementById("track-form")?.addEventListener("submit", handleTrackOrder);

    document.getElementById("mobile-menu-btn")?.addEventListener("click", () => {
      document.getElementById("nav-links").classList.toggle("open");
    });

    window.addEventListener("scroll", () => {
      document.getElementById("site-header")?.classList.toggle("scrolled", window.scrollY > 12);
    });
  }

  init();
})();

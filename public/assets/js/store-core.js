/**
 * Shared Core Module for Abdullah Business Hub (ABH Organics)
 * Handles Dual-Mode Storage (Full-Stack REST API with SQLite OR LocalStorage fallback for static hosting),
 * Bilingual Translations (English & Urdu with RTL), Formatting, and Toast UI.
 */

window.ABH = (() => {
  const DEFAULT_DATA = {
    settings: {
      brand_name: "Abdullah Business Hub",
      brand_short: "ABH Organics",
      brand_tagline_en: "Pure Organic Provisions — Direct From Harvest To Your Home",
      brand_tagline_ur: "خالص آرگینک مصنوعات — قدرت کا خالص تحفہ آپ کے دسترخوان تک",
      announcement_en: "100% Lab-Tested Pure Organic • Free Delivery Above Rs. 5,000 • Cash on Delivery Available",
      announcement_ur: "100% خالص و لیب ٹیسٹڈ آرگینک مصنوعات • 5,000 روپے سے زائد آرڈر پر مفت ڈلیوری • کیش آن ڈلیوری",
      whatsapp_number: "923001234567",
      support_email: "orders@abdullahbusinesshub.com",
      city_origin: "Pakistan",
      currency: "Rs.",
      free_shipping_threshold: "5000",
      delivery_fee: "250",
    },
    categories: [
      {
        id: "cat-honey",
        slug: "honey",
        name_en: "Raw & Wild Honey",
        name_ur: "خالص شہد",
        description_en: "Unheated, unfiltered single-origin honey harvested directly from wild flora and Sidr groves.",
        description_ur: "بیری، پھلائی اور جنگلی پھولوں سے حاصل شدہ 100% خالص اور غیر گرم شدہ شہد۔",
        accent_color: "#C88A1E",
        icon: "honey",
        sort_order: 1,
      },
      {
        id: "cat-olive-oil",
        slug: "olive-oil",
        name_en: "Extra Virgin Olive Oil",
        name_ur: "خالص زیتون کا تیل",
        description_en: "First cold-pressed extra virgin olive oil rich in natural polyphenols and fresh harvest aroma.",
        description_ur: "پہلی کولڈ پریسنگ سے تیار کردہ خالص ایکسٹرا ورجن زیتون کا تیل، صحت اور ذائقے سے بھرپور۔",
        accent_color: "#2E5A44",
        icon: "olive",
        sort_order: 2,
      },
      {
        id: "cat-desi-ghee",
        slug: "desi-ghee",
        name_en: "Pure Bilona Desi Ghee",
        name_ur: "خالص دیسی گھی",
        description_en: "Slow-churned traditional Bilona desi ghee crafted from pasture-raised cow & buffalo cultured butter.",
        description_ur: "روایتی بلونے کے طریقے سے تیار کردہ دانے دار اور خوشبودار خالص دیسی گھی۔",
        accent_color: "#D49B2A",
        icon: "ghee",
        sort_order: 3,
      },
    ],
    products: [
      {
        id: "prod-sidr-honey",
        slug: "royal-sidr-beri-honey",
        category_id: "cat-honey",
        name_en: "Royal Sidr (Beri) Raw Honey",
        name_ur: "شاہی بیری کا خالص شہد",
        tagline_en: "Single-Origin Karak Harvest • Rich Amber & Velvet Finish",
        tagline_ur: "کرک کے جنگلات سے حاصل شدہ خالص بیری کا شہد",
        description_en: "Harvested once a year during the autumn bloom of wild Sidr (Beri) trees. Unheated, raw, and packed with natural enzymes, antioxidants, and a deep caramel-woody richness.",
        description_ur: "خزاں کے موسم میں بیری کے درختوں کے پھولوں سے سال میں ایک بار حاصل کیا جانے والا نایاب خالص شہد۔ بغیر کسی ملاوٹ اور گرم کیے محفوظ کیا گیا۔",
        origin: "Karak & Kohat Valleys",
        purity_badge: "Lab-Tested Raw",
        price: 2450,
        compare_price: 2800,
        unit_label: "500g Jar",
        variants: [
          { label: "250g Glass Jar", price: 1350, compare_price: 1550, sku: "ABH-SH-250" },
          { label: "500g Glass Jar", price: 2450, compare_price: 2800, sku: "ABH-SH-500" },
          { label: "1kg Family Jar", price: 4650, compare_price: 5200, sku: "ABH-SH-1K" },
        ],
        benefits: [
          "Zero sugar syrup or heat pasteurization",
          "Rich in natural enzymes & pollen",
          "Glass jar sealed for long-lasting purity",
        ],
        image_url: "/assets/images/sidr-honey.jpg",
        stock_qty: 40,
        in_stock: true,
        featured: true,
        sort_order: 1,
      },
      {
        id: "prod-acacia-kalonji-honey",
        slug: "wild-acacia-phulai-honey",
        category_id: "cat-honey",
        name_en: "Wild Acacia (Phulai) Forest Honey",
        name_ur: "جنگلی پھلائی کا خالص شہد",
        tagline_en: "Light Golden Floral Nectar • Slow Crystallizing",
        tagline_ur: "پہاڑی پھلائی کے پھولوں کا ہلکا سنہری شہد",
        description_en: "Delicately floral, light-bodied raw honey gathered from pristine foothills of Margalla and Potohar. Ideal for daily immunity, warm morning water, herbal tea, and kids.",
        description_ur: "پوٹھو ہار اور پہاڑی علاقوں کی خالص پھلائی سے حاصل شدہ خوشبودار اور ہلکا شہد۔ روزمرہ استعمال اور قوت مدافعت کے لیے بہترین۔",
        origin: "Potohar Foothills",
        purity_badge: "100% Unfiltered",
        price: 1850,
        compare_price: 2150,
        unit_label: "500g Jar",
        variants: [
          { label: "250g Glass Jar", price: 1050, compare_price: 1200, sku: "ABH-AH-250" },
          { label: "500g Glass Jar", price: 1850, compare_price: 2150, sku: "ABH-AH-500" },
          { label: "1kg Family Jar", price: 3450, compare_price: 3950, sku: "ABH-AH-1K" },
        ],
        benefits: [
          "Light floral aroma & gentle sweetness",
          "Low glycemic index natural nectar",
          "Sourced directly from ethical beekeepers",
        ],
        image_url: "/assets/images/wild-honey.jpg",
        stock_qty: 32,
        in_stock: true,
        featured: true,
        sort_order: 2,
      },
      {
        id: "prod-ev-olive-oil",
        slug: "cold-pressed-extra-virgin-olive-oil",
        category_id: "cat-olive-oil",
        name_en: "Cold-Pressed Extra Virgin Olive Oil",
        name_ur: "کولڈ پریس ایکسٹرا ورجن زیتون کا تیل",
        tagline_en: "First Press < 0.3% Acidity • Rich Emerald-Gold",
        tagline_ur: "پہلی کولڈ پریسنگ • قدرتی غذائیت سے بھرپور",
        description_en: "Extracted mechanically below 27°C within hours of harvest to preserve vibrant chlorophyll, vitamin E, and heart-healthy polyphenols. Crafted for raw drizzling, salads, and holistic wellness.",
        description_ur: "تازہ زیتون کے پھل سے ٹھنڈے دباؤ کے ذریعے حاصل کیا گیا خالص تیل، جس میں قدرتی وٹامن ای اور اینٹی آکسیڈنٹس مکمل محفوظ رہتے ہیں۔",
        origin: "Chakwal Olive Valley",
        purity_badge: "Cold-Pressed",
        price: 2600,
        compare_price: 2950,
        unit_label: "500ml Dark Glass",
        variants: [
          { label: "250ml Dark Glass", price: 1450, compare_price: 1650, sku: "ABH-OO-250" },
          { label: "500ml Dark Glass", price: 2600, compare_price: 2950, sku: "ABH-OO-500" },
          { label: "1 Liter Bottle", price: 4900, compare_price: 5500, sku: "ABH-OO-1L" },
        ],
        benefits: [
          "UV-protected dark glass preserves freshness",
          "Zero solvent extraction or blending",
          "Peppery-fresh finish proving high polyphenols",
        ],
        image_url: "/assets/images/olive-oil.jpg",
        stock_qty: 28,
        in_stock: true,
        featured: true,
        sort_order: 3,
      },
      {
        id: "prod-bilona-cow-ghee",
        slug: "a2-grass-fed-cow-bilona-desi-ghee",
        category_id: "cat-desi-ghee",
        name_en: "A2 Grass-Fed Cow Bilona Desi Ghee",
        name_ur: "گائے کا خالص بلونا دیسی گھی",
        tagline_en: "Traditional Curd-Churned • Golden Granular Aroma",
        tagline_ur: "دہی کی لسی سے مکھن نکال کر تیار کردہ خالص دیسی گھی",
        description_en: "Prepared using the ancestral Bilona method: pure A2 cow milk is cultured into curd, hand-churned into white makhan, and slow-simmered in small batches until richly aromatic and golden.",
        description_ur: "خالص دودھ کا دہی جما کر، روایتی بلونے سے مکھن نکال کر ہلکی آنچ پر تیار کردہ سنہری دانے دار دیسی گھی۔",
        origin: "Sargodha Pasture Farms",
        purity_badge: "Bilona Hand-Churned",
        price: 3200,
        compare_price: 3600,
        unit_label: "1kg Glass Jar",
        variants: [
          { label: "500g Glass Jar", price: 1700, compare_price: 1950, sku: "ABH-CG-500" },
          { label: "1kg Glass Jar", price: 3200, compare_price: 3600, sku: "ABH-CG-1K" },
          { label: "2kg Family Jar", price: 6200, compare_price: 6900, sku: "ABH-CG-2K" },
        ],
        benefits: [
          "Made from cultured curd makhan, not cream",
          "High smoke point for healthy cooking",
          "Zero vegetable oil, vanaspati, or preservatives",
        ],
        image_url: "/assets/images/desi-ghee.jpg",
        stock_qty: 22,
        in_stock: true,
        featured: true,
        sort_order: 4,
      },
      {
        id: "prod-buffalo-desi-ghee",
        slug: "pure-punjab-buffalo-desi-ghee",
        category_id: "cat-desi-ghee",
        name_en: "Pure Punjab Buffalo Desi Ghee",
        name_ur: "خالص بھینس کا دانے دار دیسی گھی",
        tagline_en: "Creamy White-Gold Danedar • Rich Traditional Taste",
        tagline_ur: "پنجاب کے فارمز کا خالص اور خوشبودار دانے دار گھی",
        description_en: "Thick, velvety, and unmistakably rich traditional desi ghee churned from fresh farm buffalo milk. Crafted for parathas, halwas, and nourishing family meals.",
        description_ur: "تازہ دودھ سے تیار کردہ گاڑھا، سفید سنہری اور روایتی ذائقے والا دیسی گھی، دیسی پکوان اور طاقت کے لیے بہترین۔",
        origin: "Central Punjab Farms",
        purity_badge: "100% Pure Farm",
        price: 2950,
        compare_price: 3300,
        unit_label: "1kg Glass Jar",
        variants: [
          { label: "500g Glass Jar", price: 1550, compare_price: 1750, sku: "ABH-BG-500" },
          { label: "1kg Glass Jar", price: 2950, compare_price: 3300, sku: "ABH-BG-1K" },
        ],
        benefits: [
          "Authentic danedar texture & sweet milk aroma",
          "Small-batch slow simmered purity",
          "Hygienically packed in food-grade jars",
        ],
        image_url: "/assets/images/desi-ghee.jpg",
        stock_qty: 19,
        in_stock: true,
        featured: false,
        sort_order: 5,
      },
      {
        id: "prod-honey-olive-wellness-bundle",
        slug: "sunnah-organic-wellness-duo",
        category_id: "cat-honey",
        name_en: "Sunnah Organic Wellness Duo (Sidr + Olive Oil)",
        name_ur: "خالص شہد اور زیتون آئل ہیلتھ پیکیج",
        tagline_en: "Gift-Ready Pantry Pair • 500g Sidr Honey + 500ml Olive Oil",
        tagline_ur: "500 گرام بیری شہد اور 500 ملی لیٹر زیتون کے تیل کا خاص پیکیج",
        description_en: "Our two signature pure provisions paired together for daily vitality and thoughtful gifting. Includes 500g Royal Sidr Honey and 500ml Cold-Pressed Extra Virgin Olive Oil.",
        description_ur: "روزانہ کی صحت اور تحفے کے لیے بہترین جوڑی: 500 گرام خالص بیری کا شہد اور 500 ملی لیٹر کولڈ پریس زیتون کا تیل۔",
        origin: "ABH Signature Curated",
        purity_badge: "Value Bundle",
        price: 4750,
        compare_price: 5400,
        unit_label: "2-Piece Gift Set",
        variants: [
          { label: "Standard Duo (500g + 500ml)", price: 4750, compare_price: 5400, sku: "ABH-BND-1" },
          { label: "Family Trio (+500g Desi Ghee)", price: 6250, compare_price: 7100, sku: "ABH-BND-2" },
        ],
        benefits: [
          "Save up to 12% compared to single jars",
          "Includes purity batch verification cards",
          "Qualifies near or above free shipping",
        ],
        image_url: "/assets/images/hero-organic.jpg",
        stock_qty: 15,
        in_stock: true,
        featured: true,
        sort_order: 6,
      },
    ],
  };

  const I18N = {
    en: {
      collections: "Collections",
      purity: "Our Purity",
      trackOrder: "Track Order",
      sellerStudio: "Seller Studio",
      bag: "Bag",
      heroPill: "100% Pure & Lab-Verified Harvests",
      heroTitle: "Pure From Nature. Honest To Your Table.",
      heroSub: "Abdullah Business Hub curates single-origin Raw Honey, Cold-Pressed Extra Virgin Olive Oil, and Traditional Bilona Desi Ghee — direct from trusted farms without a single drop of compromise.",
      exploreBtn: "Explore Organic Collection",
      whatsappBtn: "Order on WhatsApp",
      statOrigin: "Single-Origin",
      statOriginSub: "Direct Farm Harvests",
      statPure: "0% Additives",
      statPureSub: "No Sugar or Seed Oils",
      statPack: "Glass Sealed",
      statPackSub: "Hygienic Batch Packaging",
      catHeading: "Curated Organic Categories",
      catSub: "Three pillars of sunnah & traditional nourishment, thoughtfully sourced and small-batch packed.",
      allProducts: "All Organic Products",
      searchPlaceholder: "Search Sidr honey, cold-pressed olive oil, desi ghee...",
      inStockOnly: "In Stock Only",
      sortFeatured: "Sort: Featured",
      sortLow: "Price: Low to High",
      sortHigh: "Price: High to Low",
      addToBag: "Add to Bag",
      quickView: "Details",
      outOfStock: "Out of Stock",
      save: "SAVE",
      purityTitle: "Why Families Trust Abdullah Business Hub",
      puritySub: "Every batch is checked for moisture, purity, and natural aroma before it earns our seal.",
      verifyTitle: "Check Purity At Home",
      faqTitle: "Frequently Asked Questions",
      footerNote: "Pure Organic Provisions • Honey, Cold-Pressed Olive Oil & Traditional Desi Ghee.",
      emptyBag: "Your shopping bag is currently empty.",
      browseBtn: "Browse Products",
      subtotal: "Subtotal",
      delivery: "Delivery",
      free: "FREE",
      total: "Total",
      checkoutTitle: "Complete Your Order",
      placeOrder: "Confirm & Place Order",
      orderPlaced: "Order Received!",
      sendWhatsapp: "Send Confirmation on WhatsApp",
      trackTitle: "Track Your ABH Order",
      trackPlaceholder: "Enter Order Code (e.g. ABH-1001)",
      trackBtn: "Check Status",
      noProductsFound: "No organic products matched your filter.",
      puritySealTitle: "ABH Batch Purity Guarantee",
      puritySealSub: "Honey • Olive Oil • Desi Ghee",
      listProductsBtn: "+ List Products",
      manageCatsBtn: "+ Manage Categories",
      verifyHoneyTab: "Raw Honey Test",
      verifyOliveTab: "Olive Oil Fridge Test",
      verifyGheeTab: "Desi Ghee Palm Test",
      purityCharterBadge: "ABH Purity Charter",
      pillar1Title: "1. Unheated Raw Honey",
      pillar1Desc: "Zero sugar feeding, zero flash-pasteurization. Natural pollen and enzymes remain intact.",
      pillar2Title: "2. Cold-Pressed < 27°C",
      pillar2Desc: "Mechanical first-press olive oil packed in dark UV-shielded glass for peak antioxidants.",
      pillar3Title: "3. True Curd Bilona Ghee",
      pillar3Desc: "Made from cultured whole-milk curd makhan, never synthetic cream or vegetable fat.",
      pillar4Title: "4. Transparent Batching",
      pillar4Desc: "100% refund promise if any lab test finds adulteration in your ABH sealed jar.",
    },
    ur: {
      collections: "مصنوعات",
      purity: "ہمارا معیار",
      trackOrder: "آرڈر ٹریک کریں",
      sellerStudio: "سیلر پینل",
      bag: "بیگ",
      heroPill: "100% خالص اور لیب سے تصدیق شدہ مصنوعات",
      heroTitle: "قدرت کا خالص تحفہ۔ سیدھا آپ کے دسترخوان تک۔",
      heroSub: "عبداللہ بزنس ہب آپ کے لیے پیش کرتا ہے خالص بیری و جنگلی شہد، کولڈ پریس ایکسٹرا ورجن زیتون کا تیل، اور روایتی بلونا دیسی گھی — بغیر کسی ملاوٹ اور کیمیکل کے۔",
      exploreBtn: "خالص مصنوعات دیکھیں",
      whatsappBtn: "واٹس ایپ پر آرڈر کریں",
      statOrigin: "خالص ماخذ",
      statOriginSub: "براہِ راست فارم سے",
      statPure: "صفر ملاوٹ",
      statPureSub: "چینی یا ملاوٹی تیل سے پاک",
      statPack: "شیشے کے جار",
      statPackSub: "محفوظ اور معیاری پیکنگ",
      catHeading: "ہماری خالص آرگینک کیٹیگریز",
      catSub: "سنتِ نبوی اور روایتی صحت بخش غذا کے خالص ستون، چھوٹے بیچز میں تازہ تیار کردہ۔",
      allProducts: "تمام مصنوعات",
      searchPlaceholder: "بیری کا شہد، زیتون کا تیل، یا دیسی گھی تلاش کریں...",
      inStockOnly: "صرف دستیاب مصنوعات",
      sortFeatured: "ترتیب: خاص مصنوعات",
      sortLow: "قیمت: کم سے زیادہ",
      sortHigh: "قیمت: زیادہ سے کم",
      addToBag: "بیگ میں شامل کریں",
      quickView: "تفصیل",
      outOfStock: "اسٹاک ختم",
      save: "بچت",
      purityTitle: "عبداللہ بزنس ہب پر اعتماد کی وجہ",
      puritySub: "ہر بیچ کو پیکنگ سے پہلے خالص پن، خوشبو اور معیار کے سخت پیمانے پر پرکھا جاتا ہے۔",
      verifyTitle: "گھر پر خالص پن خود جانچیں",
      faqTitle: "اکثر پوچھے جانے والے سوالات",
      footerNote: "خالص آرگینک مصنوعات • شہد، کولڈ پریس زیتون کا تیل اور خالص دیسی گھی۔",
      emptyBag: "آپ کا شاپنگ بیگ فی الحال خالی ہے۔",
      browseBtn: "مصنوعات دیکھیں",
      subtotal: "کل رقم",
      delivery: "ڈلیوری چارجز",
      free: "مفت",
      total: "حتمی بل",
      checkoutTitle: "آرڈر مکمل کریں",
      placeOrder: "آرڈر کنفرم کریں",
      orderPlaced: "آرڈر موصول ہو گیا!",
      sendWhatsapp: "واٹس ایپ پر آرڈر بھیجیں",
      trackTitle: "اپنے آرڈر کا اسٹیٹس دیکھیں",
      trackPlaceholder: "آرڈر کوڈ درج کریں (مثال: ABH-1001)",
      trackBtn: "اسٹیٹس چیک کریں",
      noProductsFound: "آپ کی تلاش کے مطابق کوئی پروڈکٹ نہیں ملی۔",
      puritySealTitle: "ABH خالص پن کی گارنٹی",
      puritySealSub: "خالص شہد • زیتون کا تیل • دیسی گھی",
      listProductsBtn: "+ پروڈکٹس شامل کریں",
      manageCatsBtn: "+ کیٹیگریز مینج کریں",
      verifyHoneyTab: "خالص شہد کا ٹیسٹ",
      verifyOliveTab: "زیتون آئل فریج ٹیسٹ",
      verifyGheeTab: "دیسی گھی ہتھیلی ٹیسٹ",
      purityCharterBadge: "ABH خالص پن کا عہد",
      pillar1Title: "1۔ غیر گرم شدہ خالص شہد",
      pillar1Desc: "چینی کی ملاوٹ اور ہیٹ پروسیسنگ سے پاک، قدرتی پولن اور غذائیت مکمل محفوظ۔",
      pillar2Title: "2۔ کولڈ پریسڈ (< 27°C)",
      pillar2Desc: "پہلے دباؤ سے نکالا گیا زیتون کا تیل، دھوپ سے محفوظ گہرے شیشے کی بوتل میں۔",
      pillar3Title: "3۔ روایتی دہی بلونا گھی",
      pillar3Desc: "دہی کے مکھن سے تیار کردہ خالص دیسی گھی، مصنوعی کریم یا بناسپتی سے مکمل پاک۔",
      pillar4Title: "4۔ شفاف بیچ گارنٹی",
      pillar4Desc: "اگر کسی بھی لیب ٹیسٹ میں ملاوٹ ثابت ہو تو 100% رقم واپسی کی ضمانت۔",
    },
  };

  let backendOnline = null;

  function getLang() {
    return localStorage.getItem("abh_lang") || "en";
  }

  function setLang(lang) {
    localStorage.setItem("abh_lang", lang);
    document.documentElement.lang = lang === "ur" ? "ur" : "en";
    document.documentElement.dir = lang === "ur" ? "rtl" : "ltr";
  }

  function t(key) {
    const lang = getLang();
    return (I18N[lang] && I18N[lang][key]) || I18N.en[key] || key;
  }

  function formatPrice(amount, currency = "Rs.") {
    const num = Number(amount || 0);
    return `${currency} ${num.toLocaleString("en-PK")}`;
  }

  function toast(message, isError = false) {
    let wrap = document.getElementById("toast-container");
    if (!wrap) {
      wrap = document.createElement("div");
      wrap.id = "toast-container";
      wrap.className = "toast-container";
      document.body.appendChild(wrap);
    }
    const el = document.createElement("div");
    el.className = `toast ${isError ? "error" : ""}`;
    el.textContent = message;
    wrap.appendChild(el);
    setTimeout(() => el.remove(), 3600);
  }

  function getLocalState() {
    try {
      const raw = localStorage.getItem("abh_local_catalog");
      if (raw) return JSON.parse(raw);
    } catch (_) {}
    const clone = JSON.parse(JSON.stringify(DEFAULT_DATA));
    localStorage.setItem("abh_local_catalog", JSON.stringify(clone));
    return clone;
  }

  function saveLocalState(state) {
    localStorage.setItem("abh_local_catalog", JSON.stringify(state));
  }

  async function detectBackend() {
    if (backendOnline !== null) return backendOnline;
    try {
      const res = await fetch("/api/health", { cache: "no-store" });
      if (res.ok) {
        const data = await res.json();
        backendOnline = Boolean(data && data.ok);
        return backendOnline;
      }
    } catch (_) {}
    backendOnline = false;
    return false;
  }

  async function fetchStorefront() {
    const online = await detectBackend();
    if (online) {
      const res = await fetch("/api/storefront", { cache: "no-store" });
      if (res.ok) return await res.json();
    }
    return getLocalState();
  }

  function getAdminToken() {
    return sessionStorage.getItem("abh_admin_token") || "";
  }

  function setAdminToken(token) {
    if (token) sessionStorage.setItem("abh_admin_token", token);
    else sessionStorage.removeItem("abh_admin_token");
  }

  async function apiFetch(url, options = {}) {
    const headers = new Headers(options.headers || {});
    const token = getAdminToken();
    if (token) headers.set("X-Admin-Token", token);
    if (options.body && !(options.body instanceof FormData) && !headers.has("Content-Type")) {
      headers.set("Content-Type", "application/json");
    }
    const res = await fetch(url, { ...options, headers });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new Error(data.error || `Request failed (${res.status})`);
    }
    return data;
  }

  return {
    DEFAULT_DATA,
    I18N,
    getLang,
    setLang,
    t,
    formatPrice,
    toast,
    detectBackend,
    fetchStorefront,
    getLocalState,
    saveLocalState,
    getAdminToken,
    setAdminToken,
    apiFetch,
  };
})();

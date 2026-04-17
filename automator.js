const { chromium } = require('playwright');

// ── Generateur de fausses donnees ──────────────────────────────────────────

const FIRST_NAMES = ['Mohamed', 'Youcef', 'Karim', 'Amine', 'Walid', 'Sofiane', 'Riad', 'Bilal',
                     'Sara', 'Amina', 'Nadia', 'Fatima', 'Yasmine', 'Lina', 'Meriem', 'Asma'];
const LAST_NAMES  = ['Benali', 'Boudiaf', 'Khelifi', 'Mansouri', 'Hamdi', 'Zerrouki', 'Boudaoud',
                     'Taleb', 'Rahmani', 'Belkacem', 'Hadj', 'Saidi', 'Meziane', 'Chouikh'];
const WILAYAS     = ['Alger', 'Oran', 'Constantine', 'Annaba', 'Blida', 'Batna', 'Setif', 'Tizi Ouzou'];
const STREETS     = ['Rue Didouche Mourad', 'Cite Les Pins', 'Rue Larbi Ben Mhidi',
                     'Boulevard Zighout Youcef', 'Cite 500 Logements', 'Rue Ben Boulaïd'];

function rand(arr) { return arr[Math.floor(Math.random() * arr.length)]; }

function randomPhone() {
  const prefixes = ['0550', '0551', '0555', '0770', '0771', '0660', '0661'];
  return rand(prefixes) + String(Math.floor(Math.random() * 9000000) + 1000000);
}

function generateFakeCustomer() {
  return {
    firstName : rand(FIRST_NAMES),
    lastName  : rand(LAST_NAMES),
    phone     : randomPhone(),
    email     : `test${Math.floor(Math.random() * 9999)}@testmail.dz`,
    wilaya    : rand(WILAYAS),
    address   : `${rand(STREETS)}, ${Math.floor(Math.random() * 200) + 1}`,
    city      : rand(WILAYAS),
    zip       : String(Math.floor(Math.random() * 90000) + 10000),
    note      : 'Commande de test'
  };
}

// ── Detection de la plateforme ─────────────────────────────────────────────

async function detectPlatform(page) {
  const html = await page.content();
  if (html.includes('Shopify') || html.includes('shopify') || html.includes('myshopify')) return 'shopify';
  if (html.includes('woocommerce') || html.includes('WooCommerce')) return 'woocommerce';
  return 'generic';
}

function detectPageType(url) {
  const u = url.toLowerCase();
  if (u.includes('/checkout') || u.includes('checkout'))       return 'checkout';
  if (u.includes('/cart') || u.includes('/panier'))            return 'cart';
  if (u.includes('/products/') || u.includes('?product'))     return 'product';
  if (u.includes('/shop') || u.includes('/boutique'))         return 'shop';
  return 'unknown';
}

// ── Fermer les popups / cookies ────────────────────────────────────────────

async function dismissPopups(page) {
  const closeSelectors = [
    'button[class*="close"]', 'button[aria-label*="close"]', 'button[aria-label*="Close"]',
    '.modal-close', '.popup-close', '[data-dismiss="modal"]',
    'button:has-text("Accepter")', 'button:has-text("Accept")',
    'button:has-text("OK")', 'button:has-text("Fermer")',
    '.cookie-accept', '#cookie-accept', '[id*="cookie"] button'
  ];
  for (const sel of closeSelectors) {
    try {
      const el = await page.$(sel);
      if (el && await el.isVisible()) {
        await el.click();
        await page.waitForTimeout(400);
      }
    } catch (_) {}
  }
}

// ── Ajouter au panier ──────────────────────────────────────────────────────

async function addToCart(page, platform, log) {
  log({ type: 'info', msg: 'Ajout au panier...' });

  // Selectionner une variante si disponible (taille, couleur, etc.)
  const variantSelectors = [
    'select[name="id"]',           // Shopify variant select
    '.single-option-selector',
    'select[id*="option"]',
    'select[id*="variant"]',
  ];
  for (const sel of variantSelectors) {
    try {
      const el = await page.$(sel);
      if (el) {
        const options = await el.$$('option:not([disabled])');
        if (options.length > 0) await options[0].click();
      }
    } catch (_) {}
  }

  // Boutons add-to-cart selon plateforme
  const addToCartSelectors = [
    // Shopify
    '[name="add"]',
    'button[data-action="add-to-cart"]',
    '.product-form__submit',
    '#AddToCart',
    '[id*="AddToCart"]',
    // WooCommerce
    '.single_add_to_cart_button',
    '[name="add-to-cart"]',
    'button.add_to_cart_button',
    // Generic
    'button[class*="add-to-cart"]',
    'button[class*="addtocart"]',
    'button[id*="add-to-cart"]',
    'input[value*="Ajouter"]',
    'button:has-text("Ajouter au panier")',
    'button:has-text("Add to cart")',
    'button:has-text("Commander")',
    'button:has-text("Acheter")',
  ];

  for (const sel of addToCartSelectors) {
    try {
      const btn = await page.$(sel);
      if (btn && await btn.isVisible() && await btn.isEnabled()) {
        await btn.click();
        log({ type: 'ok', msg: `Produit ajoute au panier (${sel})` });
        await page.waitForTimeout(2000);
        return true;
      }
    } catch (_) {}
  }

  log({ type: 'warn', msg: 'Bouton add-to-cart non trouve, tentative de navigation directe vers checkout' });
  return false;
}

// ── Naviguer vers le checkout ──────────────────────────────────────────────

async function goToCheckout(page, platform, baseUrl, log) {
  log({ type: 'info', msg: 'Navigation vers le checkout...' });

  const origin = new URL(baseUrl).origin;

  // D'abord essayer de cliquer sur un bouton "Checkout" / "Commander"
  const checkoutBtnSelectors = [
    'a[href*="/checkout"]',
    'button:has-text("Checkout")',
    'button:has-text("Commander")',
    'a:has-text("Checkout")',
    'a:has-text("Commander maintenant")',
    '[name="checkout"]',
    '.cart__checkout',
    '#checkout-btn',
  ];

  for (const sel of checkoutBtnSelectors) {
    try {
      const btn = await page.$(sel);
      if (btn && await btn.isVisible()) {
        await btn.click();
        await page.waitForLoadState('domcontentloaded', { timeout: 15000 });
        log({ type: 'ok', msg: 'Navigation checkout via bouton' });
        await page.waitForTimeout(2000);
        return true;
      }
    } catch (_) {}
  }

  // Navigation directe selon plateforme
  const checkoutUrls = platform === 'shopify'
    ? [`${origin}/checkout`]
    : [`${origin}/checkout`, `${origin}/commander`, `${origin}/passer-commande`];

  for (const url of checkoutUrls) {
    try {
      await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 20000 });
      await page.waitForTimeout(2000);
      const currentUrl = page.url();
      if (!currentUrl.includes('cart') && currentUrl !== baseUrl) {
        log({ type: 'ok', msg: `Checkout atteint: ${currentUrl}` });
        return true;
      }
    } catch (_) {}
  }

  log({ type: 'warn', msg: 'Impossible de naviguer vers le checkout automatiquement' });
  return false;
}

// ── Remplir le formulaire ──────────────────────────────────────────────────

async function fillField(page, selectors, value) {
  for (const sel of selectors) {
    try {
      const el = await page.$(sel);
      if (el && await el.isVisible()) {
        await el.click({ force: true });
        await el.fill('');
        await el.type(value, { delay: 30 });
        return true;
      }
    } catch (_) {}
  }
  return false;
}

async function fillCheckoutForm(page, platform, customer, log) {
  log({ type: 'info', msg: `Remplissage formulaire (${platform})...` });
  await page.waitForTimeout(1000);

  if (platform === 'woocommerce') {
    await fillField(page, ['#billing_first_name'], customer.firstName);
    await fillField(page, ['#billing_last_name'],  customer.lastName);
    await fillField(page, ['#billing_phone'],      customer.phone);
    await fillField(page, ['#billing_email'],      customer.email);
    await fillField(page, ['#billing_address_1'],  customer.address);
    await fillField(page, ['#billing_city'],       customer.city);
    await fillField(page, ['#billing_postcode'],   customer.zip);

    // Wilaya/State select
    try {
      await page.selectOption('#billing_state', { label: customer.wilaya }).catch(() => {});
    } catch (_) {}

    await fillField(page, ['#order_comments'], customer.note);

    // COD payment
    try {
      await page.click('#payment_method_cod').catch(() =>
        page.click('[value="cod"]').catch(() => {})
      );
      log({ type: 'ok', msg: 'COD selectionne' });
    } catch (_) {}

  } else if (platform === 'shopify') {
    await fillField(page, ['#checkout_email', '[name="checkout[email]"]', 'input[type="email"]'], customer.email);
    await fillField(page, ['#checkout_shipping_address_first_name', '[name="checkout[shipping_address][first_name]"]'], customer.firstName);
    await fillField(page, ['#checkout_shipping_address_last_name',  '[name="checkout[shipping_address][last_name]"]'],  customer.lastName);
    await fillField(page, ['#checkout_shipping_address_phone',      '[name="checkout[shipping_address][phone]"]'],      customer.phone);
    await fillField(page, ['#checkout_shipping_address_address1',   '[name="checkout[shipping_address][address1]"]'],   customer.address);
    await fillField(page, ['#checkout_shipping_address_city',       '[name="checkout[shipping_address][city]"]'],       customer.city);
    await fillField(page, ['#checkout_shipping_address_zip',        '[name="checkout[shipping_address][zip]"]'],        customer.zip);

  } else {
    // Generic: detection par name/id/placeholder
    const fields = [
      { value: customer.firstName, hints: ['first_name', 'prenom', 'firstname', 'fname', 'given'] },
      { value: customer.lastName,  hints: ['last_name', 'nom', 'lastname', 'lname', 'family'] },
      { value: customer.phone,     hints: ['phone', 'tel', 'telephone', 'mobile', 'gsm'] },
      { value: customer.email,     hints: ['email', 'mail', 'courriel'] },
      { value: customer.address,   hints: ['address', 'adresse', 'addr', 'rue', 'street'] },
      { value: customer.city,      hints: ['city', 'ville', 'commune', 'localite'] },
      { value: customer.zip,       hints: ['zip', 'postal', 'postcode', 'code_postal'] },
    ];

    for (const field of fields) {
      for (const hint of field.hints) {
        const sels = [
          `input[name*="${hint}" i]`, `input[id*="${hint}" i]`,
          `input[placeholder*="${hint}" i]`, `textarea[name*="${hint}" i]`
        ];
        const ok = await fillField(page, sels, field.value);
        if (ok) break;
      }
    }

    // COD - chercher par texte
    const codTexts = ['cash on delivery', 'cod', 'livraison', 'paiement.*livraison', 'contre.*remboursement'];
    for (const text of codTexts) {
      try {
        const el = page.locator(`label`).filter({ hasText: new RegExp(text, 'i') }).first();
        if (await el.isVisible({ timeout: 1000 })) {
          await el.click();
          log({ type: 'ok', msg: 'Option COD selectionnee' });
          break;
        }
      } catch (_) {}
    }
  }

  log({ type: 'ok', msg: 'Formulaire rempli' });
}

// ── Soumettre la commande ──────────────────────────────────────────────────

async function submitOrder(page, log) {
  const submitSelectors = [
    '#place_order',
    'button[name="woocommerce_checkout_place_order"]',
    '[id*="place_order"]',
    '[id*="place-order"]',
    'button[type="submit"][class*="checkout"]',
    'button[type="submit"][class*="order"]',
    '.btn-place-order',
    'button[type="submit"]',
    'input[type="submit"]',
  ];

  for (const sel of submitSelectors) {
    try {
      const btn = await page.$(sel);
      if (btn && await btn.isVisible() && await btn.isEnabled()) {
        await btn.click();
        log({ type: 'ok', msg: 'Commande soumise !' });
        await page.waitForTimeout(3000);
        return true;
      }
    } catch (_) {}
  }

  log({ type: 'warn', msg: 'Bouton de soumission introuvable' });
  return false;
}

// ── Detecter formulaire de commande sur la page courante ──────────────────

async function hasOrderFormOnPage(page) {
  const formFieldSelectors = [
    'input[name*="phone" i]', 'input[id*="phone" i]', 'input[placeholder*="phone" i]',
    'input[name*="tel" i]',   'input[id*="tel" i]',   'input[placeholder*="tel" i]',
    'input[name*="gsm" i]',   'input[id*="gsm" i]',
    'input[placeholder*="numero" i]', 'input[placeholder*="téléphone" i]',
    'input[placeholder*="telephone" i]',
  ];
  for (const sel of formFieldSelectors) {
    try {
      const el = await page.$(sel);
      if (el && await el.isVisible()) return true;
    } catch (_) {}
  }
  return false;
}

// ── Remplir formulaire direct sur la page produit (style DZ dropshipping) ─

async function fillDirectOrderForm(page, customer, log) {
  log({ type: 'info', msg: 'Formulaire direct detecte sur la page, remplissage...' });

  const fields = [
    { value: customer.firstName, hints: ['first_name', 'prenom', 'firstname', 'fname', 'given', 'nom_prenom', 'fullname', 'full_name', 'name'] },
    { value: customer.lastName,  hints: ['last_name', 'nom', 'lastname', 'lname', 'family'] },
    { value: customer.phone,     hints: ['phone', 'tel', 'telephone', 'mobile', 'gsm', 'numero', 'num'] },
    { value: customer.email,     hints: ['email', 'mail', 'courriel'] },
    { value: customer.address,   hints: ['address', 'adresse', 'addr', 'rue', 'street'] },
    { value: customer.city,      hints: ['city', 'ville', 'commune', 'localite'] },
    { value: customer.wilaya,    hints: ['wilaya', 'state', 'region', 'province', 'governorat'] },
    { value: customer.zip,       hints: ['zip', 'postal', 'postcode', 'code_postal'] },
  ];

  let filledCount = 0;
  for (const field of fields) {
    for (const hint of field.hints) {
      const sels = [
        `input[name*="${hint}" i]`, `input[id*="${hint}" i]`,
        `input[placeholder*="${hint}" i]`, `textarea[name*="${hint}" i]`,
        `textarea[id*="${hint}" i]`, `textarea[placeholder*="${hint}" i]`,
      ];
      const ok = await fillField(page, sels, field.value);
      if (ok) { filledCount++; break; }
    }
  }

  // Selectionner wilaya dans un <select>
  try {
    const selectSels = [
      'select[name*="wilaya" i]', 'select[id*="wilaya" i]',
      'select[name*="state" i]',  'select[id*="state" i]',
      'select[name*="region" i]', 'select[id*="region" i]',
      'select[name*="province" i]',
    ];
    for (const sel of selectSels) {
      const el = await page.$(sel);
      if (el) {
        await page.selectOption(sel, { label: customer.wilaya }).catch(async () => {
          // essayer par valeur partielle
          const options = await el.$$('option');
          for (const opt of options) {
            const text = (await opt.textContent()) || '';
            if (text.toLowerCase().includes(customer.wilaya.toLowerCase())) {
              const val = await opt.getAttribute('value');
              if (val) await page.selectOption(sel, val);
              break;
            }
          }
        });
        log({ type: 'ok', msg: `Wilaya selectionnee: ${customer.wilaya}` });
        break;
      }
    }
  } catch (_) {}

  // Option COD
  const codTexts = ['cash on delivery', 'cod', 'livraison', 'paiement.*livraison', 'contre.*remboursement', 'a la livraison'];
  for (const text of codTexts) {
    try {
      const el = page.locator('label, input[type="radio"]').filter({ hasText: new RegExp(text, 'i') }).first();
      if (await el.isVisible({ timeout: 500 })) {
        await el.click();
        log({ type: 'ok', msg: 'Option COD selectionnee' });
        break;
      }
    } catch (_) {}
  }

  if (filledCount > 0) {
    log({ type: 'ok', msg: `Formulaire rempli (${filledCount} champ(s))` });
    return true;
  }
  log({ type: 'warn', msg: 'Aucun champ de formulaire rempli sur cette page' });
  return false;
}

// ── Logique principale ─────────────────────────────────────────────────────

async function runOrderAutomation(config, log) {
  const { url, count, delay } = config;
  const isHeadless = process.env.RAILWAY_ENVIRONMENT ? true : config.headless !== false;

  const browser = await chromium.launch({
    headless: isHeadless,
    args: ['--no-sandbox', '--disable-setuid-sandbox', '--disable-dev-shm-usage']
  });

  let successCount = 0;

  for (let i = 1; i <= count; i++) {
    if (!browser.isConnected()) break;

    const customer = generateFakeCustomer();
    log({ type: 'info', msg: `\n─── Commande ${i}/${count} ───` });
    log({ type: 'info', msg: `Client: ${customer.firstName} ${customer.lastName} | ${customer.phone} | ${customer.wilaya}` });

    const context = await browser.newContext({
      userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/120.0.0.0 Safari/537.36',
      viewport: { width: 1280, height: 800 }
    });
    const page = await context.newPage();

    try {
      // 1. Charger la page
      log({ type: 'info', msg: `Chargement: ${url}` });
      await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 30000 });
      await page.waitForTimeout(2000);
      await dismissPopups(page);

      // 2. Detecter plateforme et type de page
      const platform = await detectPlatform(page);
      const pageType = detectPageType(page.url());
      log({ type: 'info', msg: `Plateforme: ${platform} | Page: ${pageType}` });

      // 3. Verifier si le formulaire de commande est deja present sur la page
      const hasDirectForm = await hasOrderFormOnPage(page);

      if (hasDirectForm) {
        // Formulaire direct sur la page (dropshipping DZ typique)
        log({ type: 'info', msg: 'Mode formulaire direct (page produit avec commande integree)' });
        const filled = await fillDirectOrderForm(page, customer, log);
        if (!filled) {
          log({ type: 'error', msg: `Commande ${i}: impossible de remplir le formulaire` });
          continue;
        }
      } else if (pageType === 'checkout') {
        // Deja sur la page checkout
        await dismissPopups(page);
        const finalPlatform = await detectPlatform(page);
        await fillCheckoutForm(page, finalPlatform, customer, log);
      } else {
        // Flux standard: panier → checkout
        if (pageType === 'product' || pageType === 'shop' || pageType === 'unknown') {
          const added = await addToCart(page, platform, log);
          await dismissPopups(page);

          if (!added) {
            log({ type: 'warn', msg: 'Bouton add-to-cart introuvable, tentative checkout direct' });
          }

          const afterAddUrl = page.url();
          // Verifier si apres le clic on a deja un formulaire ou si on est redirige
          const hasFormAfterAdd = await hasOrderFormOnPage(page);
          if (hasFormAfterAdd) {
            await fillDirectOrderForm(page, customer, log);
          } else if (!afterAddUrl.includes('checkout')) {
            const reached = await goToCheckout(page, platform, url, log);
            if (!reached) {
              log({ type: 'error', msg: `Commande ${i}: impossible d'atteindre le checkout` });
              continue;
            }
            await dismissPopups(page);
            const finalPlatform = await detectPlatform(page);
            await fillCheckoutForm(page, finalPlatform, customer, log);
          } else {
            await dismissPopups(page);
            const finalPlatform = await detectPlatform(page);
            await fillCheckoutForm(page, finalPlatform, customer, log);
          }
        } else if (pageType === 'cart') {
          const reached = await goToCheckout(page, platform, url, log);
          if (!reached) {
            log({ type: 'error', msg: `Commande ${i}: impossible d'atteindre le checkout depuis le panier` });
            continue;
          }
          await dismissPopups(page);
          const finalPlatform = await detectPlatform(page);
          await fillCheckoutForm(page, finalPlatform, customer, log);
        }
      }

      await page.waitForTimeout(800);

      // 4. Soumettre si active
      if (config.submit) {
        const submitted = await submitOrder(page, log);
        if (submitted) {
          successCount++;
        } else {
          log({ type: 'error', msg: `Commande ${i}: bouton de soumission introuvable` });
        }
      } else {
        log({ type: 'ok', msg: 'Formulaire rempli (soumission desactivee)' });
        successCount++;
      }

    } catch (err) {
      log({ type: 'error', msg: `Erreur commande ${i}: ${err.message}` });
    } finally {
      await context.close();
    }

    if (i < count) {
      const waitMs = (delay || 3) * 1000;
      log({ type: 'info', msg: `Attente ${delay || 3}s...` });
      await new Promise(r => setTimeout(r, waitMs));
    }
  }

  await browser.close();
  log({ type: 'ok', msg: `\nTermine ! ${successCount}/${count} commande(s) traitee(s).` });
}

module.exports = { runOrderAutomation };

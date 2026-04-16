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
    note      : 'Commande de test - veuillez ignorer'
  };
}

// ── Strategies de remplissage selon la plateforme ──────────────────────────

async function detectPlatform(page) {
  const html = await page.content();
  if (html.includes('woocommerce') || html.includes('WooCommerce')) return 'woocommerce';
  if (html.includes('Shopify') || html.includes('shopify')) return 'shopify';
  return 'generic';
}

async function fillField(page, selectors, value) {
  for (const sel of selectors) {
    try {
      const el = await page.$(sel);
      if (el) {
        await el.fill('');
        await el.fill(value);
        return true;
      }
    } catch (_) {}
  }
  return false;
}

async function selectOption(page, selectors, value) {
  for (const sel of selectors) {
    try {
      const el = await page.$(sel);
      if (el) {
        // Try by label text first, then by value
        await page.selectOption(sel, { label: value }).catch(() =>
          page.selectOption(sel, { value: value }).catch(() => {})
        );
        return true;
      }
    } catch (_) {}
  }
  return false;
}

// ── WooCommerce ────────────────────────────────────────────────────────────

async function fillWooCommerce(page, customer, log) {
  log({ type: 'info', msg: 'Plateforme detectee: WooCommerce' });

  await fillField(page, ['#billing_first_name', '[name="billing_first_name"]'], customer.firstName);
  await fillField(page, ['#billing_last_name',  '[name="billing_last_name"]'],  customer.lastName);
  await fillField(page, ['#billing_phone',       '[name="billing_phone"]'],      customer.phone);
  await fillField(page, ['#billing_email',       '[name="billing_email"]'],      customer.email);
  await fillField(page, ['#billing_address_1',   '[name="billing_address_1"]'],  customer.address);
  await fillField(page, ['#billing_city',        '[name="billing_city"]'],       customer.city);
  await fillField(page, ['#billing_postcode',    '[name="billing_postcode"]'],   customer.zip);

  // Wilaya/State
  await selectOption(page, ['#billing_state', '[name="billing_state"]'], customer.wilaya);

  // Order notes
  await fillField(page, ['#order_comments', '[name="order_comments"]'], customer.note);

  // Select COD payment
  const codSelectors = [
    '[for="payment_method_cod"]',
    '#payment_method_cod',
    '[value="cod"]'
  ];
  for (const sel of codSelectors) {
    try {
      await page.click(sel);
      log({ type: 'ok', msg: 'Mode COD selectionne' });
      break;
    } catch (_) {}
  }
}

// ── Shopify ────────────────────────────────────────────────────────────────

async function fillShopify(page, customer, log) {
  log({ type: 'info', msg: 'Plateforme detectee: Shopify' });

  await fillField(page, ['#checkout_shipping_address_first_name', '[name="checkout[shipping_address][first_name]"]'], customer.firstName);
  await fillField(page, ['#checkout_shipping_address_last_name',  '[name="checkout[shipping_address][last_name]"]'],  customer.lastName);
  await fillField(page, ['#checkout_shipping_address_phone',      '[name="checkout[shipping_address][phone]"]'],      customer.phone);
  await fillField(page, ['#checkout_email',                       '[name="checkout[email]"]'],                        customer.email);
  await fillField(page, ['#checkout_shipping_address_address1',   '[name="checkout[shipping_address][address1]"]'],   customer.address);
  await fillField(page, ['#checkout_shipping_address_city',       '[name="checkout[shipping_address][city]"]'],       customer.city);
  await fillField(page, ['#checkout_shipping_address_zip',        '[name="checkout[shipping_address][zip]"]'],        customer.zip);
}

// ── Generic (site custom) ──────────────────────────────────────────────────

async function fillGeneric(page, customer, log) {
  log({ type: 'info', msg: 'Plateforme: generique - detection automatique des champs' });

  const fieldMap = [
    { value: customer.firstName, hints: ['first_name', 'prenom', 'firstname', 'given_name'] },
    { value: customer.lastName,  hints: ['last_name', 'nom', 'lastname', 'family_name'] },
    { value: customer.phone,     hints: ['phone', 'tel', 'telephone', 'mobile'] },
    { value: customer.email,     hints: ['email', 'mail', 'e-mail'] },
    { value: customer.address,   hints: ['address', 'adresse', 'addr', 'rue'] },
    { value: customer.city,      hints: ['city', 'ville', 'commune'] },
    { value: customer.zip,       hints: ['zip', 'postal', 'code_postal', 'postcode'] },
  ];

  for (const field of fieldMap) {
    for (const hint of field.hints) {
      const selectors = [
        `input[name*="${hint}"]`,
        `input[id*="${hint}"]`,
        `input[placeholder*="${hint}"]`,
        `textarea[name*="${hint}"]`
      ];
      const found = await fillField(page, selectors, field.value);
      if (found) break;
    }
  }

  // Try to find and click COD option
  const codTexts = ['cash on delivery', 'cod', 'paiement a la livraison', 'livraison'];
  for (const text of codTexts) {
    try {
      const el = await page.locator(`label:has-text("${text}")`).first();
      if (await el.isVisible()) {
        await el.click();
        log({ type: 'ok', msg: 'Option COD trouvee et selectionnee' });
        break;
      }
    } catch (_) {}
  }
}

// ── Logique principale ─────────────────────────────────────────────────────

async function runOrderAutomation(config, log) {
  const { url, count, headless, delay } = config;
  // Sur Railway (env de prod), toujours headless
  const isHeadless = process.env.RAILWAY_ENVIRONMENT ? true : headless !== false;
  const browser = await chromium.launch({
    headless: isHeadless,
    args: ['--no-sandbox', '--disable-setuid-sandbox', '--disable-dev-shm-usage']
  });

  for (let i = 1; i <= count; i++) {
    if (!browser.isConnected()) break;

    const customer = generateFakeCustomer();
    log({ type: 'info', msg: `\n─── Commande ${i}/${count} ───` });
    log({ type: 'info', msg: `Client: ${customer.firstName} ${customer.lastName} | Tel: ${customer.phone}` });

    const context = await browser.newContext({
      userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/120.0.0.0 Safari/537.36'
    });
    const page = await context.newPage();

    try {
      // 1. Charger la page
      log({ type: 'info', msg: `Chargement: ${url}` });
      await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 30000 });
      await page.waitForTimeout(1500);

      // 2. Detecter la plateforme et remplir
      const platform = await detectPlatform(page);
      if (platform === 'woocommerce')      await fillWooCommerce(page, customer, log);
      else if (platform === 'shopify')     await fillShopify(page, customer, log);
      else                                 await fillGeneric(page, customer, log);

      await page.waitForTimeout(800);

      // 3. Soumettre si demande
      if (config.submit) {
        const submitSelectors = [
          '#place_order',
          '[name="woocommerce_checkout_place_order"]',
          'button[type="submit"]',
          '.btn-place-order',
          '[value="place_order"]',
          'input[type="submit"]'
        ];
        let submitted = false;
        for (const sel of submitSelectors) {
          try {
            const btn = await page.$(sel);
            if (btn && await btn.isVisible()) {
              await btn.click();
              log({ type: 'ok', msg: `Commande soumise avec succes` });
              submitted = true;
              await page.waitForTimeout(2000);
              break;
            }
          } catch (_) {}
        }
        if (!submitted) {
          log({ type: 'warn', msg: 'Bouton de soumission non trouve - formulaire rempli uniquement' });
        }
      } else {
        log({ type: 'ok', msg: 'Formulaire rempli (mode apercu - pas de soumission)' });
      }

    } catch (err) {
      log({ type: 'error', msg: `Erreur commande ${i}: ${err.message}` });
    } finally {
      if (!headless) {
        await page.waitForTimeout(3000);
      }
      await context.close();
    }

    // Delai entre commandes
    if (i < count) {
      const waitMs = (delay || 3) * 1000;
      log({ type: 'info', msg: `Attente ${delay || 3}s avant la prochaine commande...` });
      await new Promise(r => setTimeout(r, waitMs));
    }
  }

  await browser.close();
  log({ type: 'ok', msg: `\nTermine ! ${count} commande(s) traitee(s).` });
}

module.exports = { runOrderAutomation };

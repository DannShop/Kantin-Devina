import { developerSocialUrl, developerWhatsAppNumber } from "./config.js";
import { connect, readRows, mediaUrl, httpsUrl, status, element, SETTINGS_ID } from "./shared.js";

const find = (id) => document.getElementById(id);
const menuStatus = find("menu-status");
const promoStatus = find("promo-status");
const settingsStatus = find("settings-status");
const idr = new Intl.NumberFormat("id-ID", { style: "currency", currency: "IDR", maximumFractionDigits: 2 });

function card(client, record, folder, content) {
  const article = element("article", "", "card");
  const imageUrl = mediaUrl(client, record.image_path, folder);
  if (imageUrl) {
    const image = element("img");
    image.src = imageUrl;
    image.alt = "";
    image.loading = "lazy";
    image.decoding = "async";
    image.addEventListener("error", () => image.remove(), { once: true });
    article.append(image);
  }
  const body = element("div", "", "card-body");
  body.append(...content);
  article.append(body);
  return article;
}

function priceText(menu) {
  if (menu.price_type === "fixed" && menu.price != null) return idr.format(menu.price);
  if (menu.price_type === "contact") return "Tanyakan harga ke petugas kantin.";
  return "Harga menyesuaikan lauk dan porsi";
}

async function showMenus(client) {
  const [categories, menus] = await Promise.all([
    readRows(client, "menu_categories", "id,name"),
    readRows(client, "menus", "id,category_id,name,description,image_path,price,price_type,is_available"),
  ]);
  const filters = find("menu-filters");
  const list = find("menu-list");
  const options = [{ id: null, name: "Semua" }, ...categories];
  const buttons = options.map(({ id, name }) => {
    const button = element("button", name);
    button.type = "button";
    button.addEventListener("click", () => render(id));
    return button;
  });

  function render(categoryId) {
    buttons.forEach((button, index) => button.setAttribute("aria-pressed", options[index].id === categoryId));
    const filtered = categoryId ? menus.filter((menu) => menu.category_id === categoryId) : menus;
    list.replaceChildren(...filtered.map((menu) => card(client, menu, "menus", [
      element("span", menu.is_available ? "Tersedia" : "Habis", menu.is_available ? "tag" : "tag sold"),
      element("h3", menu.name),
      ...(menu.description ? [element("p", menu.description)] : []),
      element("p", priceText(menu)),
    ])));
    status(menuStatus, filtered.length ? `${filtered.length} menu ditampilkan.` : "Belum ada menu untuk ditampilkan.");
  }

  filters.replaceChildren(...buttons);
  filters.hidden = !categories.length;
  render(null);
}

async function showPromos(client) {
  const banners = await readRows(client, "banners", "id,title,subtitle,image_path,cta_label,cta_url");
  find("promo-list").replaceChildren(...banners.map((banner) => {
    const content = [element("h3", banner.title), element("p", banner.subtitle)];
    const url = httpsUrl(banner.cta_url);
    if (url && banner.cta_label) {
      const link = element("a", banner.cta_label, "button outline");
      link.href = url;
      content.push(link);
    }
    return card(client, banner, "banners", content);
  }));
  find("promos").hidden = !banners.length;
  status(promoStatus);
}

function whatsappUrl(number) {
  const digits = number?.trim();
  return /^[1-9][0-9]{7,14}$/.test(digits || "") ? "https://wa.me/" + digits : null;
}

function showMaps(configuredUrl) {
  const link = find("maps-link");
  const map = find("location-map");
  const address = find("address").textContent.trim();
  const query = encodeURIComponent(address);
  link.href = httpsUrl(configuredUrl) || "https://www.google.com/maps/search/?api=1&query=" + query;
  link.hidden = false;
  const embed = "https://www.google.com/maps?output=embed&q=" + query;
  if (map.src !== embed) map.src = embed;
  map.hidden = false;
}

function showContactLinks(id, contacts) {
  const nav = find(id);
  if (!nav) return;
  const links = contacts.filter(([, url]) => url).map(([label, url]) => {
    const link = element("a", label);
    link.href = url;
    return link;
  });
  nav.replaceChildren(...links);
  nav.hidden = links.length === 0;
}

async function showSettings(client) {
  const { data, error } = await client.from("site_settings")
    .select("business_name,tagline,about_description,address,opening_hours,instagram_url,whatsapp_number,google_maps_url")
    .eq("id", SETTINGS_ID).maybeSingle();
  if (error) throw error;
  if (data) {
    document.querySelectorAll("[data-business]").forEach((node) => { node.textContent = data.business_name; });
    if (settingsStatus) {
      document.title = data.business_name + " | Kantin Prasmanan Pontianak";
      find("tagline").textContent = data.tagline;
      find("description").textContent = data.about_description;
      find("address").textContent = data.address;
      find("hours").textContent = data.opening_hours.display;
      showMaps(data.google_maps_url);
    } else {
      document.title = "Menu | " + data.business_name;
    }
    showContactLinks("contact-links", [
      ["Instagram Kantin", httpsUrl(data.instagram_url)],
      ["WhatsApp Kantin", whatsappUrl(data.whatsapp_number)],
    ]);
  }
  if (settingsStatus) status(settingsStatus, data ? "" : "Informasi yang ditampilkan berasal dari data awal kantin.");
}

async function init() {
  if (settingsStatus) showMaps();
  showContactLinks("developer-links", [
    ["DannShop di media sosial", httpsUrl(developerSocialUrl)],
    ["Tanya via WhatsApp", whatsappUrl(developerWhatsAppNumber)],
  ]);
  if (menuStatus) status(menuStatus, "Memuat katalog…");
  if (promoStatus) status(promoStatus, "Memuat promo…");
  if (settingsStatus) status(settingsStatus, "Memuat informasi kantin…");
  let client;
  try {
    client = await connect();
  } catch {
    if (menuStatus) status(menuStatus, "Koneksi katalog gagal. Muat ulang halaman untuk mencoba lagi.", true);
    if (promoStatus) status(promoStatus, "Promo belum dapat dimuat.", true);
    if (settingsStatus) status(settingsStatus, "Informasi terbaru belum dapat dimuat.", true);
    return;
  }
  if (!client) {
    if (menuStatus) status(menuStatus, "Belum ada menu untuk ditampilkan.");
    if (promoStatus) status(promoStatus);
    if (settingsStatus) status(settingsStatus);
    return;
  }
  const requests = [showSettings(client).catch(() => {
    if (settingsStatus) status(settingsStatus, "Informasi terbaru belum dapat dimuat.", true);
  })];
  if (menuStatus) {
    requests.push(showMenus(client).catch(() => status(menuStatus, "Katalog belum dapat dimuat. Muat ulang halaman untuk mencoba lagi.", true)));
  }
  if (promoStatus) {
    requests.push(showPromos(client).catch(() => status(promoStatus, "Promo belum dapat dimuat.", true)));
  }
  await Promise.all(requests);
}

init();

import { developerSocialUrl, developerWhatsAppNumber } from "./config.js";
import { connect, readRows, formatPrice, mediaUrl, httpsUrl, status, element, SETTINGS_ID } from "./shared.js";

const find = (id) => document.getElementById(id);
const menuStatus = find("menu-status");
const promoStatus = find("promo-status");
const settingsStatus = find("settings-status");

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
  if (menu.price_type === "fixed" && menu.price != null) return formatPrice(menu.price);
  if (menu.price_type === "contact") return "Tanyakan harga ke petugas kantin.";
  return "Harga menyesuaikan lauk dan porsi";
}

function menuCard(client, menu, category) {
  const meta = element("div", "", "card-meta");
  meta.append(element("span", category), element("span",
    menu.is_available ? "Tersedia" : "Habis", menu.is_available ? "tag" : "tag sold"));
  return card(client, menu, "menus", [
    meta,
    element(menuStatus ? "h2" : "h3", menu.name),
    ...(menu.description ? [element("p", menu.description)] : []),
    element("p", priceText(menu), "price"),
  ]);
}

async function showHighlights(client) {
  const { data, error } = await client.from("menus")
    .select("name,description,image_path,price,price_type,is_available,menu_categories(name)")
    .eq("is_available", true).order("sort_order").order("id").limit(3);
  if (error) throw error;
  if (!data.length) return;
  find("highlights").replaceChildren(...data.map(menu => menuCard(client, menu, menu.menu_categories?.name)));
  find("menu").hidden = false;
  const featured = data.find(menu => menu.image_path);
  const src = mediaUrl(client, featured?.image_path, "menus");
  if (!src) return;
  const photo = element("img");
  photo.alt = featured.name;
  photo.addEventListener("load", () => find("cover").replaceChildren(photo), { once: true });
  photo.src = src;
}

async function showMenus(client) {
  const [categories, menus] = await Promise.all([
    readRows(client, "menu_categories", "id,name"),
    readRows(client, "menus", "id,category_id,name,description,image_path,price,price_type,is_available"),
  ]);
  const filters = find("menu-filters");
  const list = find("menu-list");
  const names = new Map(categories.map(category => [category.id, category.name]));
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
    list.replaceChildren(...filtered.map(menu => menuCard(client, menu, names.get(menu.category_id))));
    const emptyMessage = categoryId ? "Belum ada menu di kategori ini." : "Belum ada menu untuk ditampilkan.";
    status(menuStatus, filtered.length ? filtered.length + " menu ditampilkan." : emptyMessage);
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
      const tagline = find("tagline");
      if (tagline.textContent !== data.tagline) tagline.textContent = data.tagline;
      find("description").textContent = data.about_description;
      find("address").textContent = data.address;
      document.querySelectorAll("[data-hours]").forEach(node => { node.textContent = data.opening_hours.display; });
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
    requests.push(showHighlights(client).catch(() => {
      find("menu").hidden = false;
      status(find("highlights-status"), "Pilihan menu belum dapat dimuat.", true);
    }));
    requests.push(showPromos(client).catch(() => status(promoStatus, "Promo belum dapat dimuat.", true)));
  }
  await Promise.all(requests);
}

init();

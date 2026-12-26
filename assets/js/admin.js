import { connect, readRows, mediaUrl, httpsUrl, status, element, MEDIA_BUCKET, SETTINGS_ID } from "./shared.js";

const find = (id) => document.getElementById(id);
const authView = find("auth-view");
const login = find("login");
const logout = find("logout");
const cms = find("cms");
const authStatus = find("auth-status");
const cmsStatus = find("cms-status");
const content = find("content");
const sections = find("sections");
const stats = find("stats");
const photoTypes = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" };
const maxPhotoSize = 5 * 1024 * 1024;
const number = { type: "number", min: 0, max: 2147483647, step: 1, required: true };
const slug = { name: "slug", label: "Slug (huruf kecil, angka, tanda hubung)", maxLength: 120, pattern: String.raw`[a-z0-9]+(?:\x2D[a-z0-9]+)*`, required: true };
const name = { name: "name", label: "Nama", maxLength: 120, required: true };
const sort = { ...number, name: "sort_order", label: "Urutan", defaultValue: 0 };
const photo = {
  name: "photo",
  label: "Gambar",
  type: "file",
};
const url = { type: "url", maxLength: 2048 };

const groups = {
  menus: {
    title: "Menu",
    fields: [
      name, slug, { name: "category_id", label: "Kategori", required: true, options: () => rows.menu_categories.map((row) => [row.id, row.name]) },
      { name: "description", label: "Deskripsi", type: "textarea", maxLength: 1200 },
      { name: "price_type", label: "Jenis harga", options: [["variable", "Variabel"], ["fixed", "Tetap"], ["contact", "Tanyakan harga"]] },
      { ...number, name: "price", label: "Harga tetap (Rp)", max: 9999999999.99, step: .01 },
      { name: "is_available", label: "Tersedia", type: "checkbox", defaultValue: true }, sort,
      { ...photo, help: "Saran crop 1200 × 750 px (16:10). Letakkan hidangan di tengah foto." },
    ],
  },
  menu_categories: {
    title: "Kategori",
    fields: [name, slug, sort, { name: "is_active", label: "Aktif", type: "checkbox", defaultValue: true }],
  },
  banners: {
    title: "Banner",
    fields: [
      { name: "title", label: "Judul", maxLength: 120, required: true },
      { name: "subtitle", label: "Detail promo", type: "textarea", maxLength: 1200, required: true },
      { name: "cta_label", label: "Teks tombol", maxLength: 80 },
      { ...url, name: "cta_url", label: "Tautan tombol (HTTPS)" },
      { name: "is_active", label: "Aktif", type: "checkbox" },
      { name: "start_at", label: "Mulai (WIB)", type: "datetime-local" },
      { name: "end_at", label: "Berakhir (WIB)", type: "datetime-local" }, sort,
      { ...photo, help: "Saran crop 1600 × 900 px (16:9). Sisakan ruang di tepi dan isi teks promo di kolom Judul dan Detail promo." },
    ],
  },
  site_settings: {
    title: "Pengaturan",
    fields: [
      { ...name, name: "business_name", label: "Nama usaha" },
      { name: "tagline", label: "Tagline", maxLength: 180, required: true },
      { name: "about_description", label: "Tentang kantin", type: "textarea", maxLength: 2000, required: true },
      { name: "address", label: "Alamat", type: "textarea", maxLength: 600, required: true },
      { name: "opening_hours", label: "Jam operasional (sertakan zona waktu)", maxLength: 250, required: true },
      { ...url, name: "instagram_url", label: "Tautan Instagram (HTTPS)" },
      { name: "whatsapp_number", label: "WhatsApp (kode negara dan nomor, tanpa + atau spasi)", type: "tel", pattern: "[1-9][0-9]{7,14}", maxLength: 15 },
      { ...url, name: "google_maps_url", label: "Tautan Google Maps (HTTPS)" },
    ],
  },
};

let client;
let adminId = null;
let busy = false;
let active = "menus";
let rows;
let viewVersion = 0;

function button(label, action, style = "outline") {
  const node = element("button", label, "button " + style);
  node.type = "button";
  node.addEventListener("click", action);
  return node;
}

function showLogin(message, error = false) {
  adminId = null;
  viewVersion++;
  rows = null;
  cms.hidden = true;
  content.replaceChildren();
  stats.replaceChildren();
  sections.replaceChildren();
  logout.hidden = true;
  authView.hidden = false;
  login.hidden = !client;
  status(authStatus, message, error);
}

async function loadRows() {
  const version = viewVersion;
  const entries = await Promise.all(Object.keys(groups).map(async (table) =>
    [table, await readRows(client, table, "*", table === "site_settings" ? "id" : "sort_order")]
  ));
  if (version !== viewVersion) return;
  rows = Object.fromEntries(entries);
  renderDashboard();
  renderSection();
}

async function refresh(message = "", warning = false) {
  status(cmsStatus, "Memuat data…");
  try {
    await loadRows();
    if (adminId) status(cmsStatus, message, warning);
  } catch {
    rows = null;
    stats.replaceChildren();
    content.replaceChildren(button("Coba lagi", () => run(() => refresh())));
    status(cmsStatus, [message, "Data admin belum dapat dimuat."].filter(Boolean).join(" "), true);
  }
}

async function authorize(user) {
  const { data, error } = await client.from("profiles").select("id").eq("id", user.id).eq("role", "admin").maybeSingle();
  if (error || !data) {
    await client.auth.signOut({ scope: "local" });
    let message = "Akun ini belum diberi akses admin. Periksa peran pada profil akun di Supabase.";
    if (error?.code === "42P01" || error?.code === "PGRST205") {
      message = "Tabel profil belum ditemukan. Periksa apakah migration SQL sudah dijalankan di proyek Supabase ini.";
    } else if (error?.code === "42501") {
      message = "Pembacaan profil ditolak. Periksa grant dan kebijakan RLS dari migration.";
    } else if (error) {
      message = "Peran admin belum dapat diperiksa. Coba lagi atau periksa konfigurasi proyek Supabase.";
    }
    showLogin(message, true);
    return;
  }
  adminId = user.id;
  viewVersion++;
  const focusDashboard = authView.contains(document.activeElement);
  authView.hidden = true;
  logout.hidden = false;
  cms.hidden = false;
  status(authStatus);
  if (focusDashboard) find("dashboard-title").focus();
  await refresh();
}

function renderDashboard() {
  const now = Date.now();
  const activeBanners = rows.banners.filter(({ is_active, start_at, end_at }) => is_active &&
    (!start_at || Date.parse(start_at) <= now) && (!end_at || Date.parse(end_at) > now));
  const counts = [
    ["Jumlah menu", rows.menus.length],
    ["Menu tersedia", rows.menus.filter((row) => row.is_available).length],
    ["Kategori", rows.menu_categories.length],
    ["Banner aktif", activeBanners.length],
  ];
  stats.replaceChildren(...counts.map(([label, count]) => {
    const tile = element("div");
    tile.append(element("dt", label), element("dd", String(count)));
    return tile;
  }));
}

function rowLabel(row) {
  if (active === "menus") return row.name + (row.is_available ? " · Tersedia" : " · Habis");
  if (active === "menu_categories") return row.name + (row.is_active ? " · Aktif" : " · Nonaktif");
  return row.title + (row.is_active ? " · Diaktifkan" : " · Nonaktif");
}

function renderSection() {
  sections.replaceChildren(...Object.entries(groups).map(([table, group]) => {
    const item = button(group.title, () => {
      status(cmsStatus);
      active = table;
      renderSection();
      find("panel-title").focus();
    });
    item.setAttribute("aria-pressed", String(table === active));
    return item;
  }));
  find("panel-title").textContent = groups[active].title;
  find("panel-title").tabIndex = -1;
  if (active === "site_settings") {
    renderEditor(rows.site_settings[0], false);
    return;
  }

  const missingCategories = active === "menus" && !rows.menu_categories.length;
  const add = button("Tambah " + groups[active].title.toLowerCase(), () => renderEditor(), "");
  add.disabled = missingCategories;
  content.replaceChildren(add);
  if (missingCategories) content.append(element("p", "Tambahkan kategori sebelum membuat menu.", "status"));
  if (!rows[active].length) {
    content.append(element("p", "Belum ada data.", "status"));
    return;
  }
  const list = element("ul", "", "records");
  for (const row of rows[active]) {
    const item = element("li", "", "record");
    const actions = element("div", "", "actions");
    const label = rowLabel(row);
    const edit = button("Edit", () => renderEditor(row));
    const remove = button("Hapus", () => removeRecord(active, row), "danger");
    edit.setAttribute("aria-label", "Edit " + label);
    remove.setAttribute("aria-label", "Hapus " + label);
    actions.append(edit, remove);
    item.append(element("strong", label), actions);
    list.append(item);
  }
  content.append(list);
}

function wibInput(value) {
  return value ? new Date(Date.parse(value) + 7 * 3600 * 1000).toISOString().slice(0, 16) : "";
}

function fieldNode(field, record) {
  let value = record?.[field.name] ?? field.defaultValue ?? "";
  if (field.name === "opening_hours") value = value.display ?? "";
  if (field.type === "datetime-local") value = wibInput(value);
  const type = field.type || "text";
  const label = element("label", field.label);
  const input = element(field.options ? "select" : type === "textarea" ? "textarea" : "input");
  if (input.tagName === "INPUT") input.type = type;
  input.name = field.name;
  for (const attr of ["required", "maxLength", "pattern", "min", "max", "step"]) {
    if (field[attr] !== undefined) input[attr] = field[attr];
  }
  if (field.options) {
    const options = typeof field.options === "function" ? field.options() : field.options;
    for (const [key, text] of options) input.add(new Option(text, key));
  }
  if (type === "file") input.accept = Object.keys(photoTypes).join(",");
  else if (type === "checkbox") input.checked = Boolean(value);
  else if (!field.options || value !== "") input.value = value;
  label.append(input);
  if (field.help) {
    const hint = element("span", field.help + " Format JPEG, PNG, atau WebP, maksimal 5 MB.", "field-hint");
    hint.id = field.name + "-hint";
    input.setAttribute("aria-describedby", hint.id);
    label.append(hint);
  }
  return label;
}

function renderEditor(record, focus = true) {
  const table = active;
  const form = element("form", "", "editor");
  const heading = element("h3", table === "site_settings" ? "Informasi bisnis" : record ? "Edit data" : "Tambah data");
  heading.tabIndex = -1;
  form.append(heading, ...groups[table].fields.map((field) => fieldNode(field, record)));
  if (record?.image_path) {
    const image = element("img", "", "editor-preview");
    image.src = mediaUrl(client, record.image_path, table);
    image.alt = "Gambar saat ini";
    image.addEventListener("error", () => image.remove(), { once: true });
    form.append(image, fieldNode({ name: "remove_photo", label: "Lepas gambar saat ini", type: "checkbox" }));
  }
  if (table === "menus") {
    const priceType = form.elements.namedItem("price_type");
    const price = form.elements.namedItem("price");
    const updatePrice = () => {
      const fixed = priceType.value === "fixed";
      price.disabled = !fixed;
      price.required = fixed;
      price.parentElement.hidden = !fixed;
    };
    priceType.addEventListener("change", updatePrice);
    updatePrice();
  }
  const actions = element("div", "", "actions");
  const save = element("button", "Simpan", "button");
  save.type = "submit";
  actions.append(save);
  if (table !== "site_settings") actions.append(button("Batal", () => {
    status(cmsStatus);
    renderSection();
    content.querySelector("button:not(:disabled)")?.focus();
  }));
  form.append(actions);
  form.addEventListener("submit", (event) => {
    event.preventDefault();
    run(() => saveRecord(table, record, form));
  });
  content.replaceChildren(form);
  if (focus) heading.focus();
}

function inputValues(table, form) {
  const payload = {};
  for (const field of groups[table].fields) {
    const input = form.elements.namedItem(field.name);
    if (input.type === "file") continue;
    const value = input.value.trim();
    if (input.required && !value) throw new Error(field.label + " wajib diisi.");
    if (input.type === "checkbox") payload[field.name] = input.checked;
    else if (input.type === "number") payload[field.name] = input.disabled || value === "" ? null : Number(value);
    else if (input.type === "datetime-local") payload[field.name] = value ? new Date(value + "+07:00").toISOString() : null;
    else if (input.type === "url") {
      payload[field.name] = httpsUrl(value);
      if (value && !payload[field.name]) throw new Error(field.label + " harus berupa tautan HTTPS yang valid.");
    } else payload[field.name] = value || null;
  }
  if (table === "site_settings") payload.opening_hours = { display: payload.opening_hours };
  if (table === "banners") {
    if (Boolean(payload.cta_label) !== Boolean(payload.cta_url)) throw new Error("Isi teks dan tautan tombol bersama-sama.");
    if (payload.start_at && payload.end_at && payload.start_at >= payload.end_at) {
      throw new Error("Waktu berakhir harus setelah waktu mulai.");
    }
  }
  return payload;
}

async function validatePhoto(file) {
  if (!Object.hasOwn(photoTypes, file.type) || !file.size || file.size > maxPhotoSize) {
    throw new Error("Pilih gambar JPEG, PNG, atau WebP dengan ukuran maksimal 5 MB.");
  }
  const bytes = new Uint8Array(await file.slice(0, 12).arrayBuffer());
  const signature = {
    "image/jpeg": bytes[0] === 255 && bytes[1] === 216 && bytes[2] === 255,
    "image/png": [137, 80, 78, 71, 13, 10, 26, 10].every((byte, index) => byte === bytes[index]),
    "image/webp": String.fromCharCode(...bytes.slice(0, 4)) === "RIFF" &&
      String.fromCharCode(...bytes.slice(8, 12)) === "WEBP",
  };
  if (!signature[file.type]) throw new Error("Isi file tidak cocok dengan format gambar.");
  let bitmap;
  try {
    bitmap = await createImageBitmap(file);
  } catch {
    throw new Error("File gambar rusak atau tidak dapat dibuka.");
  }
  bitmap.close();
}

async function unlinkPhoto(path) {
  if (!path) return false;
  try {
    const { error } = await client.storage.from(MEDIA_BUCKET).remove([path]);
    return Boolean(error);
  } catch {
    return true;
  }
}

function checkWrite({ data, error }) {
  if (error?.code === "23505") throw new Error("Slug ini sudah digunakan atau data dibuat pada sesi lain.");
  if (error?.code === "23503") throw new Error("Kategori masih dipakai menu atau kategori pilihan sudah dihapus.");
  if (error?.code === "42501") throw new Error("Akses admin ditolak. Periksa penetapan peran dan kebijakan Supabase.");
  if (error) throw new Error("Perubahan belum dapat dikonfirmasi. Muat ulang data sebelum mencoba lagi.");
  if (!data) throw new Error("Data berubah pada sesi lain atau akses dicabut. Muat ulang halaman sebelum mengedit.");
}

async function saveRecord(table, record, form) {
  const version = viewVersion;
  const payload = inputValues(table, form);
  const file = form.elements.namedItem("photo")?.files[0];
  const remove = form.elements.namedItem("remove_photo")?.checked;
  let uploadedPath;
  if (file && remove) throw new Error("Pilih satu tindakan untuk gambar: ganti atau lepas.");
  if (file) {
    await validatePhoto(file);
    if (version !== viewVersion) return;
    uploadedPath = table + "/" + crypto.randomUUID() + "." + photoTypes[file.type];
    const { error } = await client.storage.from(MEDIA_BUCKET).upload(uploadedPath, file, {
      contentType: file.type, cacheControl: "86400", upsert: false,
    });
    if (error) throw new Error("Gambar belum dapat diunggah.");
    payload.image_path = uploadedPath;
  } else if (remove) {
    payload.image_path = null;
  }
  if (version !== viewVersion) return;
  if (table === "site_settings") payload.id = SETTINGS_ID;
  const request = record
    ? client.from(table).update(payload).eq("id", record.id).eq("updated_at", record.updated_at)
    : client.from(table).insert(payload);
  try {
    checkWrite(await request.select("id").maybeSingle());
  } catch (error) {
    if (uploadedPath) throw new Error(error.message + " File unggahan mungkin tersisa di Storage.");
    throw error;
  }
  if (version !== viewVersion) return;
  const cleanupFailed = (uploadedPath || remove) ? await unlinkPhoto(record?.image_path) : false;
  await refresh(cleanupFailed ? "Data disimpan. Gambar lama perlu dibersihkan dari Storage." : "Data disimpan.", cleanupFailed);
}

function removeRecord(table, record) {
  if (table === "menu_categories" && rows.menus.some((menu) => menu.category_id === record.id)) {
    status(cmsStatus, "Pindahkan menu ke kategori lain sebelum menghapus kategori ini.", true);
    cmsStatus.focus();
    return;
  }
  if (!window.confirm(`Hapus “${record.name || record.title}”?`)) return;
  run(async () => {
    const version = viewVersion;
    checkWrite(await client.from(table).delete().eq("id", record.id)
      .eq("updated_at", record.updated_at).select("id").maybeSingle());
    if (version !== viewVersion) return;
    const cleanupFailed = await unlinkPhoto(record.image_path);
    await refresh(cleanupFailed ? "Data dihapus. Gambar lama perlu dibersihkan dari Storage." : "Data dihapus.", cleanupFailed);
  });
}

async function run(action) {
  if (busy || !adminId) return;
  busy = true;
  const version = viewVersion;
  const focused = document.activeElement;
  const controls = [...cms.querySelectorAll("button, input, select, textarea"), logout].filter((node) => !node.disabled);
  controls.forEach((node) => { node.disabled = true; });
  status(cmsStatus, "Memproses…");
  try {
    await action();
  } catch (error) {
    if (version === viewVersion) status(cmsStatus, error.message || "Operasi gagal. Coba lagi.", true);
  } finally {
    busy = false;
    controls.forEach((node) => { node.disabled = false; });
    if (version === viewVersion) {
      if (!cmsStatus.hidden) cmsStatus.focus();
      else if (focused?.isConnected) focused.focus();
    }
  }
}

function signInErrorMessage(error) {
  switch (error?.code) {
    case "email_not_confirmed":
      return "Email belum dikonfirmasi. Selesaikan konfirmasi di Supabase sebelum masuk.";
    case "email_provider_disabled":
      return "Login email belum aktif. Periksa provider Email di Supabase.";
    case "over_request_rate_limit":
      return "Terlalu banyak percobaan masuk. Tunggu sebentar sebelum mencoba lagi.";
  }
  if (error?.status === 401 || error?.message === "Invalid API key") {
    return "Supabase menolak permintaan masuk. Pastikan URL dan publishable key berasal dari proyek yang sama.";
  }
  if (error?.name === "AuthRetryableFetchError" || error?.status >= 500) {
    return "Koneksi ke Supabase terganggu. Periksa koneksi dan coba lagi.";
  }
  return "Gagal masuk. Periksa email dan kata sandi.";
}

login.addEventListener("submit", async (event) => {
  event.preventDefault();
  const submit = login.querySelector("button");
  if (!client || submit.disabled) return;
  const { email, password } = Object.fromEntries(new FormData(login));
  submit.disabled = true;
  submit.textContent = "Sedang masuk…";
  status(authStatus, "Memeriksa kredensial…");
  try {
    const { data, error } = await client.auth.signInWithPassword({ email: email.trim(), password });
    if (error || !data?.user) showLogin(signInErrorMessage(error), true);
    else await authorize(data.user);
  } catch {
    showLogin("Login belum dapat diproses. Coba lagi.", true);
  } finally {
    login.elements.namedItem("password").value = "";
    submit.disabled = false;
    submit.textContent = "Masuk";
  }
});

logout.addEventListener("click", () => run(async () => {
  const { error } = await client.auth.signOut({ scope: "local" });
  if (error) throw new Error("Keluar gagal. Coba lagi.");
  showLogin("Anda telah keluar.");
  login.elements.namedItem("email").focus();
}));

async function init() {
  try {
    client = await connect({ admin: true });
    if (!client) {
      showLogin("Isi konfigurasi Supabase sebelum menggunakan panel admin.");
      return;
    }
    client.auth.onAuthStateChange((event, session) => {
      if (event === "SIGNED_OUT" || (adminId && session?.user.id !== adminId)) showLogin("Silakan masuk kembali.");
    });
    const { data: { session } } = await client.auth.getSession();
    if (!session) {
      showLogin("");
      return;
    }
    const { data, error } = await client.auth.getUser();
    if (error || !data.user) showLogin("Sesi belum dapat diperiksa. Silakan masuk kembali.", true);
    else await authorize(data.user);
  } catch {
    showLogin("Koneksi admin belum dapat dimuat. Muat ulang halaman untuk mencoba lagi.", true);
  }
}

init();

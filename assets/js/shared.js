import { supabaseUrl, supabasePublicKey } from "./config.js";

export const MEDIA_BUCKET = "kantin-media";
export const SETTINGS_ID = "00000000-0000-4000-8000-000000000001";

export async function connect({ admin = false } = {}) {
  if (!supabaseUrl || !supabasePublicKey) return null;
  const { createClient } = await import("https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.49.4/+esm");
  return createClient(supabaseUrl, supabasePublicKey, {
    auth: {
      persistSession: admin,
      autoRefreshToken: admin,
      detectSessionInUrl: false,
    },
  });
}

export async function readRows(client, table, columns = "*", sort = "sort_order") {
  const rows = [];
  const pageSize = 100;
  for (let offset = 0; ; offset += pageSize) {
    let query = client.from(table).select(columns);
    if (sort !== "id") query = query.order(sort);
    const { data, error } = await query.order("id").range(offset, offset + pageSize - 1);
    if (error) throw error;
    rows.push(...data);
    if (data.length < pageSize) return rows;
  }
}

export function mediaUrl(client, path, folder) {
  const validPath = /^(menus|banners)\/[0-9a-f-]{36}\.(jpg|png|webp)$/;
  if (!path || !validPath.test(path) || !path.startsWith(folder + "/")) return null;
  return client.storage.from(MEDIA_BUCKET).getPublicUrl(path).data.publicUrl;
}

export function httpsUrl(value) {
  if (!value || !/^https:\/\//i.test(value)) return null;
  try {
    const url = new URL(value);
    return url.hostname && !url.username && !url.password ? url.href : null;
  } catch {
    return null;
  }
}

export function status(node, message = "", error = false) {
  node.textContent = message;
  node.hidden = !message;
  node.dataset.error = String(error);
}

export function element(tag, text, className) {
  const node = document.createElement(tag);
  if (text) node.textContent = text;
  if (className) node.className = className;
  return node;
}

const idr = new Intl.NumberFormat("id-ID", { style: "currency", currency: "IDR", minimumFractionDigits: 0, maximumFractionDigits: 2 });

export function formatPrice(value) {
  return idr.format(value);
}

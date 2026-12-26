## PRD — Kantin Devina

**Tujuan:** membuat website promosi Kantin Devina yang responsif dan bisa dikelola pemilik lewat admin sederhana. Pengunjung bisa melihat menu, promo, informasi kantin, dan lokasi. Website juga menjadi portfolio DannShop Digital Integrasi.

### Informasi bisnis

- Nama: Kantin Devina
- Model: kantin prasmanan
- Jam operasional: 06.00–22.00 WIB
- Alamat: Jl. Letjen Soeprapto No. 19, RT 03/RW 34, Kelurahan Benua Melayu Darat, Kecamatan Pontianak Selatan, Kota Pontianak, Kalimantan Barat 78122
- Target utama: mahasiswa IAIN Pontianak
- Instagram: `@kantin.devina` — URL lengkap perlu dikonfirmasi pemilik sebelum publikasi
- Tagline: **Makan Enak, Hemat, dan Bebas Pilih.**
- Promo Jumat Hemat hanya ditampilkan jika pemilik mengaktifkan dan mengisi detail promonya.

### Target utama

1. Menyediakan informasi permanen tentang menu, lokasi, jam buka, dan promo.
2. Memudahkan pemilik memperbarui konten tanpa coding.
3. Membantu calon pelanggan menemukan kantin dan mengetahui pilihan makanan.
4. Menjadi portfolio real project DannShop Digital Integrasi.

### Pengguna

- **Pengunjung:** melihat menu, kategori, promo, informasi, serta tautan lokasi dan media sosial.
- **Admin/pemilik:** mengelola menu, kategori, banner, dan informasi bisnis.

### Halaman dan fitur publik

- Navbar responsif.
- Hero dengan CTA menuju menu dan lokasi.
- Katalog menu dari Supabase.
- Filter kategori.
- Status menu tersedia/tidak tersedia.
- Harga opsional dan dukungan harga bervariasi karena sistem prasmanan.
- Banner promosi aktif.
- Informasi keunggulan kantin.
- Deskripsi bisnis.
- Alamat, jam operasional, Google Maps, Instagram, dan WhatsApp bila disediakan.
- Footer Kantin Devina dengan kredit developer: **Website by DannShop Digital Integrasi**.

Kalau harga menu tidak tetap, tampilan perlu memakai keterangan seperti **“Harga menyesuaikan lauk dan porsi”**. Jangan membuat harga contoh seolah-olah harga asli.

### Admin panel

- Login dengan Supabase Auth; tidak ada pendaftaran admin publik.
- Dashboard ringkas: jumlah menu, menu tersedia, kategori, dan banner aktif.
- CRUD menu dan kategori.
- Upload gambar menu.
- CRUD banner, termasuk status aktif dan jadwal mulai/berakhir.
- Edit informasi bisnis dan tautan sosial.
- Validasi input, notifikasi hasil, loading state, empty state, dan konfirmasi sebelum hapus.

### Design system

- Arah: modern, hangat, bersih, menggugah selera, mobile-first.
- Warna:
  - Warm Cream `#F8F5EE`
  - Tomato Red `#D94B2B`
  - Leaf Green `#234C36`
  - Golden Yellow `#F2B84B`
  - Charcoal `#292821`
  - White `#FFFFFF`
- Font heading: Plus Jakarta Sans.
- Font body: Inter.
- Foto makanan nyata dan konsisten; hindari gambar placeholder yang bisa disangka menu aktual.
- Animasi ringan, dengan dukungan `prefers-reduced-motion`.

### Stack yang disepakati

- Vanilla HTML, CSS, dan JavaScript ES Modules.
- Supabase JS SDK v2 untuk Auth, database, dan Storage.
- Supabase PostgreSQL.
- Vercel static hosting.
- Lucide untuk ikon; library tambahan seperti AOS atau SweetAlert2 sifatnya opsional.
- Tidak memakai React, Next.js, Vue, Angular, atau framework build.

## ERD

Relasi inti:

```mermaid
erDiagram
    AUTH_USERS ||--|| PROFILES : has
    MENU_CATEGORIES ||--o{ MENUS : contains

    AUTH_USERS {
        uuid id PK
    }

    PROFILES {
        uuid id PK_FK
        text full_name
        text role
        timestamptz created_at
        timestamptz updated_at
    }

    MENU_CATEGORIES {
        uuid id PK
        text name
        text slug UK
        integer sort_order
        boolean is_active
        timestamptz created_at
        timestamptz updated_at
    }

    MENUS {
        uuid id PK
        uuid category_id FK
        text name
        text slug UK
        text description
        text image_url
        numeric price
        text price_type
        boolean is_available
        integer sort_order
        timestamptz created_at
        timestamptz updated_at
    }

    BANNERS {
        uuid id PK
        text title
        text subtitle
        text image_url
        text cta_label
        text cta_url
        boolean is_active
        timestamptz start_at
        timestamptz end_at
        integer sort_order
        timestamptz created_at
        timestamptz updated_at
    }

    SITE_SETTINGS {
        uuid id PK
        text business_name
        text tagline
        text about_description
        text address
        jsonb opening_hours
        text instagram_url
        text whatsapp_number
        text google_maps_url
        timestamptz updated_at
    }
```

### Catatan tabel

- `profiles.id` mengacu ke `auth.users.id`.
- Satu kategori punya banyak menu; setiap menu punya satu kategori.
- `price_type`: `fixed`, `variable`, atau `contact`.
- `price` boleh kosong untuk harga variabel/kontak, tetapi tidak boleh negatif.
- `banners` punya jadwal opsional; banner publik aktif jika `is_active = true` dan waktu sekarang berada dalam jadwalnya.
- `site_settings` dirancang sebagai satu record konfigurasi bisnis.

## Saran kritis sebelum dijadikan acuan Codex

1. **Hindari menghapus kategori yang masih dipakai menu.** Lebih aman blokir penghapusan atau wajibkan menu dipindah dulu. Untuk data menu, pertimbangkan menonaktifkan/arsipkan daripada hapus permanen.
2. **Pilih bucket Storage yang sederhana.** Bisa gunakan satu bucket publik `kantin-media` dengan folder `menus/` dan `banners/`; policy upload, update, dan delete tetap hanya untuk admin. Ini mengurangi konfigurasi awal.
3. **Jangan mengandalkan `profiles.role` begitu saja untuk keamanan.** Role harus tidak bisa diubah user sendiri. Kebijakan RLS wajib memastikan admin melalui sumber yang tidak dapat diedit oleh pemilik akun biasa. Untuk satu admin, provisioning manual dan policy yang jelas sudah cukup.
4. **Menu yang `is_available = false` tetap dapat tampil dengan label “Habis”**, supaya pengunjung tahu menu itu memang ada. Kalau pemilik ingin menyembunyikannya, tambahkan pilihan terpisah seperti `is_visible`; jangan samakan “habis” dengan “disembunyikan”.
5. **Jangan simpan `image_url` saja jika bisa menyimpan path Storage.** Simpan `image_path`, lalu buat URL publik saat ditampilkan. Ini lebih mudah kalau gambar kelak perlu diganti atau dihapus dari bucket.
6. **Hapus jadwal banner bila belum diperlukan di MVP.** Kalau pemilik belum butuh promo terjadwal, `is_active` saja cukup. `start_at` dan `end_at` bisa ditambahkan nanti agar admin panel lebih sederhana.
7. **Sebelum implementasi, validasi fakta bisnis dari pemilik:** alamat lengkap, jam operasional, tautan Instagram/WhatsApp/Maps, daftar menu, harga atau cara menjelaskan harga prasmanan, dan izin penggunaan foto/identitas.

Rekomendasi gw: **MVP menggunakan satu admin, satu bucket media, promo aktif/nonaktif, menu dengan status tersedia/habis, dan data bisnis yang bisa diedit.** Jadwal banner dan fitur tambahan lain boleh ditunda. Ini menjaga implementasi Codex tetap sederhana tanpa mengorbankan kebutuhan inti.
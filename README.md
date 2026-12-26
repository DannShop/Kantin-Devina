# Kantin Devina

Website promosi kantin dan CMS statis. Landing page ada di `/`, katalog di `/menu`, dan panel admin di `/admin`. Desain dan cakupan fitur mengacu pada [PRD dan ERD](prd%26erd.md).

## Menjalankan secara lokal

Sajikan root proyek dengan server HTTP statis, karena browser memuat ES Modules. Jika Python 3 tersedia, jalankan perintah berikut dari root proyek.

```sh
python -m http.server 8080 --bind 127.0.0.1
```

Buka `http://127.0.0.1:8080/`, `http://127.0.0.1:8080/menu/`, dan `http://127.0.0.1:8080/admin/`. Server lokal sederhana dapat menambahkan slash di akhir alamat direktori. Konfigurasi kosong menampilkan informasi awal dari PRD dan katalog kosong. Panel admin menampilkan status konfigurasi sampai Supabase dihubungkan.

## Setup Supabase

1. Gunakan proyek Supabase baru, atau periksa konflik tabel, bucket, dan kebijakan pada proyek yang sudah ada. Jalankan [migration awal](supabase/migrations/202612260001_initial.sql) satu kali melalui SQL Editor sebagai pemilik proyek. Jika memakai Supabase CLI, gunakan file yang sama dalam riwayat migration proyek.
2. Aktifkan provider Email di Authentication. Nonaktifkan pendaftaran akun dan anonymous sign-ins. Tambahkan pengguna pemilik melalui **Authentication → Users** dan selesaikan konfirmasi email jika diperlukan. Atur URL situs di **Authentication → URL Configuration** sesuai domain produksi. Login CMS menggunakan email dan kata sandi.
3. Salin UUID pengguna dari Authentication. Jalankan SQL berikut dengan mengganti UUID contoh menggunakan UUID akun tersebut. Ulangi hanya untuk akun yang memang perlu akses pengelolaan.

   ```sql
   insert into public.profiles (id, role)
   values ('<UUID_AKUN_DARI_AUTH_USERS>'::uuid, 'admin')
   on conflict (id) do update set role = excluded.role;
   ```

   Ubah `role` menjadi `viewer` atau hapus profil lewat SQL Editor untuk mencabut akses. Akses tulis diperiksa dari profil pada setiap permintaan.
4. Isi `supabaseUrl` dan `supabasePublicKey` di [config.js](assets/js/config.js) dengan URL proyek dan **publishable key** (atau legacy **anon key**). File konfigurasi dibaca langsung oleh browser. Simpan secret key dan service-role key di luar proyek frontend.
5. Masuk ke admin dan periksa fakta bisnis awal. Tambahkan kategori, menu, serta media yang diizinkan pemilik. Isi tautan Maps, Instagram, dan nomor WhatsApp setelah disetujui pemilik. Peta di halaman memakai pin Google Maps yang tersemat di `index.html`. Jika lokasi pindah, perbarui nilai `src` pada iframe `location-map` dengan URL dari Google Maps → Bagikan → Sematkan peta. Tombol di samping peta membuka tautan Maps dari admin jika diisi, atau hasil pencarian alamat jika kosong. Instagram dan WhatsApp kantin muncul di footer sesuai isian masing-masing. Isi detail dan aktifkan banner Jumat Hemat bila pemilik menginginkan publikasi.

Kontak DannShop Digital Integrasi bersifat opsional. Untuk menampilkannya di kartu jasa pembuatan website pada footer, isi `developerSocialUrl` dengan URL HTTPS dan/atau `developerWhatsAppNumber` dengan nomor WhatsApp bisnis berformat internasional tanpa tanda tambah atau spasi di [config.js](assets/js/config.js).

## Perilaku data dan akses

- Pengaturan bisnis memakai satu baris dengan ID tetap. Migration hanya mengisi fakta bisnis dari PRD. Tautan, daftar menu, harga, dan banner menunggu masukan pemilik.
- Kategori aktif tampil di filter publik. Menonaktifkan kategori menyembunyikan menu di dalamnya. Menu habis di kategori aktif tetap tampil, dengan label **Habis**. Pindahkan menu ke kategori lain sebelum menghapus kategori.
- Harga tetap membutuhkan angka rupiah. Harga variabel dan harga yang perlu ditanyakan ditampilkan sebagai keterangan.
- Banner publik membutuhkan judul, detail, status aktif, dan jadwal yang sesuai bila diisi. Waktu admin memakai WIB. Waktu mulai inklusif dan waktu berakhir eksklusif. Waktu publikasi ditentukan oleh database saat permintaan data. Muat ulang halaman publik untuk memperbarui promo selama halaman sudah terbuka.
- Akun tanpa profil admin hanya memiliki akses baca publik dan dapat membaca perannya sendiri jika memiliki profil. Perubahan peran hanya dilakukan lewat administrasi database. RLS melindungi tabel meskipun API dipanggil langsung.
- Bucket publik `kantin-media` memakai folder `menus/` dan `banners/`. URL objek yang diketahui dapat diakses publik secara langsung, termasuk file banner sebelum jadwal tayang. Gunakan bucket ini hanya untuk media promosi yang sudah siap diakses publik. Pembacaan daftar objek lewat API, unggah, dan hapus memerlukan peran admin. Browser memeriksa format dan decoding gambar. Storage membatasi MIME dan ukuran hingga 5 MB. Gunakan JPEG, PNG, atau WebP.
- Gambar pengganti diunggah ke path baru. CMS menghapus file lama setelah perubahan database dikonfirmasi. Jika simpan terputus atau penghapusan objek gagal, periksa referensi `image_path` di `menus` dan `banners` sebelum membersihkan file tersisa melalui dashboard Storage.
- Slug unik dalam masing-masing tabel, untuk identitas data. Link tombol banner dan kontak memakai URL HTTPS. Nomor WhatsApp memakai format internasional dengan kode negara, tanpa tanda tambah atau spasi.

## Panduan gambar

| Gambar | Ukuran saran | Cara menyiapkan |
| --- | --- | --- |
| Menu | 1200 × 750 px (16:10) | Tempatkan hidangan di tengah agar bagian utama tetap terlihat pada kartu. |
| Banner | 1600 × 900 px (16:9) | Sisakan ruang di tepi foto. Isi judul dan detail promo di CMS supaya terbaca pada layar kecil. |
| Foto utama beranda | Mengikuti foto menu | Beranda menampilkan hingga tiga menu tersedia sesuai urutan tampil. Foto pertama yang ada di antara ketiganya juga muncul di samping judul. Posisikan objek utama di tengah agar tetap terlihat dalam bingkai lengkung. Jika foto belum tersedia, beranda memakai ilustrasi. |

Crop gambar sebelum unggah bila komposisinya penting. Ukuran piksel di atas adalah rekomendasi. Kartu menu dan banner memotong tampilan dari tengah supaya proporsinya konsisten, dan file di Storage tetap memakai resolusi unggahan. Format yang diterima adalah JPEG, PNG, dan WebP hingga 5 MB.

Favicon tersedia di `/favicon.ico`, dan metadata dasar serta judul dan deskripsi berbagi tautan berada di `index.html`. Setelah domain produksi dan gambar berbagi final tersedia, gunakan URL HTTPS absolut untuk canonical, `og:url`, dan `og:image`. Ukuran yang disarankan untuk gambar berbagi adalah 1200 × 630 px.

## Deploy statis ke Vercel

1. Impor repository ke Vercel dan pilih root proyek ini. Pilih preset **Other**, dengan **Build Command** dan **Install Command** kosong. Gunakan root proyek sebagai output statis. Proyek ini tidak memerlukan langkah build atau environment variable frontend.
2. Pastikan [config.js](assets/js/config.js) berisi URL dan kunci publik sebelum deploy. [vercel.json](vercel.json) memuat header keamanan untuk domain standar `*.supabase.co`, jsDelivr untuk SDK, Google Fonts, dan iframe Google Maps. Jika memakai custom domain Supabase, tambahkan origin HTTPS yang persis ke direktif `connect-src` dan `img-src`. [.vercelignore](.vercelignore) mengecualikan dokumen dan migration dari unggahan Vercel.
3. Setelah deploy, buka langsung `/`, `/menu`, dan `/admin`. Jika `/admin` membuka landing page, periksa bahwa proyek memakai root ini dan tidak memiliki rewrite tambahan yang mengarahkan semua URL ke `/index.html`. Periksa konsol browser untuk kegagalan pemuatan SDK, font, atau konten akibat konfigurasi atau CSP.

## Verifikasi setelah konfigurasi

1. Buka halaman publik pada viewport ponsel dan desktop. Uji navigasi, fokus keyboard, empty state, filter kategori, label habis, format harga, tautan lokasi dan sosial.
2. Dengan publishable key tanpa sesi, periksa bahwa API hanya membaca kategori aktif, menu di kategori aktif, banner aktif pada jadwalnya, dan pengaturan bisnis. Pastikan profil dan operasi tulis ditolak dan daftar objek bucket tidak dapat dilihat. Ulangi percobaan tulis dengan akun yang tidak diberi profil admin.
3. Dengan akun admin, periksa penambahan, penyuntingan, dan penghapusan menu, kategori, serta banner. Coba hapus kategori yang dipakai menu, masukkan jadwal banner yang terbalik, dan unggah file tidak valid. Simpan perubahan informasi bisnis lalu muat ulang halaman publik.
4. Uji unggah, ganti, lepas, dan hapus gambar. Periksa path dan URL publik untuk gambar yang aktif. Verifikasi promo sebelum jadwal, pada rentang tayang, dan setelah waktu berakhir.
# Kantin-Devina

# ZEXX STORE

Toko produk digital bertema merah dan hitam. Pembeli bisa checkout QRIS sebagai tamu, mengunggah bukti pembayaran, dan melacak pesanan. Masuk dengan Google diperlukan untuk menggunakan CS Center. Zexx Bot menjawab pertanyaan umum sebelum pembeli meminta bantuan admin; admin membalas dari panel toko.

## Menjalankan proyek

Gunakan Node.js 22.12+ atau 24 dan Netlify CLI. Dari proyek yang terhubung ke situs Netlify, jalankan `npm ci` lalu `netlify dev --port 8889`. Netlify Dev dipakai untuk memuat frontend dan API. OAuth Google perlu diperiksa pada situs Netlify yang sudah terbit dengan penyedia Google aktif karena Netlify Identity tidak berjalan di Netlify Dev.

React dan Vite menyajikan antarmuka, Hono menangani `/api/*` di Netlify Server, Drizzle menggunakan Netlify Database untuk katalog, transaksi, dan percakapan, sedangkan Netlify Blobs menyimpan file. Netlify menerapkan migrasi di `netlify/database/migrations` saat deploy. Jika skema berubah, jalankan `npm run migrate:generate -- --name <nama_migrasi>` untuk membuat migrasi baru.

## Mengoperasikan toko

- Akses admin hanya diberikan kepada akun Google terverifikasi `fathiranwarudin7@gmail.com`. Akun tersebut masuk melalui tombol **Masuk Google** dan mendapatkan akses ke `/admin` tanpa kata sandi admin terpisah.
- Ubah logo, identitas, banner, teks katalog, dan footer dari **Panel Admin → Tampilan Toko**. Perubahan berlaku untuk semua pengunjung.
- Produk boleh tanpa kategori dan tanpa opsi perangkat. Buat kategori dari editor produk atau tab **Kategori**. Jika kategori dihapus, produknya tetap ada tanpa kategori. Admin dapat menghapus produk tanpa menghapus riwayat transaksi.
- Dari editor produk, pilih **Tambah Perangkat** dan isi harga tiap pilihan dalam rupiah (misalnya `250.000` untuk **1 Perangkat** dan `450.000` untuk **2 Perangkat**). Harga yang dikosongkan memakai harga dasar produk. Pembeli dapat menentukan jumlah tiap pilihan saat checkout; stok tetap digunakan bersama dan harga yang dibayar dicatat di transaksi.
- Sebelum menerima pembayaran, atur produk sungguhan dan unggah QRIS merchant resmi di **Panel Admin → Pengaturan QRIS**. Produk bawaan ditandai sebagai contoh dan tidak dapat dibeli sampai admin mengubahnya menjadi produk aktif yang bukan contoh.
- Pembeli membayar nominal yang tertera, lalu mengunggah screenshot. Saat bukti masuk, pesanan mendapat nomor unik dan waktu pembelian dalam WIB hingga detik. Stok berkurang saat bukti diajukan dan dikembalikan bila admin menolaknya.
- Cocokkan dana di aplikasi merchant atau mutasi rekening sebelum menyetujui pesanan. Toko tidak memungut dana melalui gateway, memverifikasi settlement secara otomatis, atau mengirim produk otomatis.
- Riwayat akun mengikuti akun Google yang dipakai saat checkout. Riwayat tamu bergantung pada cookie browser yang sama. Screenshot pesanan hanya bisa dilihat admin, dan lampiran chat hanya bisa dibuka pembeli pemilik percakapan atau admin.

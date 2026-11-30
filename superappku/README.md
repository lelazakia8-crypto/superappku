# Superappku

Aplikasi ojek dan pesan antar makanan lokal untuk koridor Jatimekar–Padalarang, Kabupaten Bandung Barat. Dibangun dengan Next.js App Router, TypeScript, Supabase, dan Mapbox.

## Jalankan di komputer lokal

Gunakan Node.js 22 LTS atau versi Node.js yang lebih baru dan npm. Salin konfigurasi lalu isi nilai proyek uji coba.

```sh
npm ci
cp .env.example .env.local
npm run dev
```

Buka [http://localhost:3000](http://localhost:3000). Halaman awal dapat dibuka sebelum Supabase disambungkan. Pendaftaran, penyimpanan, dan pelacakan lintas perangkat memerlukan Supabase, termasuk saat Mode Demo. Mode Demo melewati penyedia peta dan memakai rute skematis serta koordinat simulasi berlabel.

## Siapkan Supabase

1. Buat **proyek Supabase khusus uji coba**. Jalankan isi [migrasi SQL](supabase/migrations/202611290001_superappku.sql) sekali di SQL Editor, atau gunakan `supabase link --project-ref PROJECT_REF` lalu `supabase db push`. Migrasi membuat skema, bucket foto publik, RLS, tarif awal, dan publikasi Realtime.
2. Aktifkan login Email/Password. Aplikasi sendiri menerima pendaftaran di halaman Daftar menggunakan akun server melalui Admin API. Matikan **Allow new users to sign up** pada endpoint Auth publik supaya pembuatan akun selalu melewati validasi aplikasi. Akun yang dibuat aplikasi langsung terkonfirmasi melalui `email_confirm: true`. Untuk proyek uji coba, set **Confirm email** ke nonaktif selaras dengan konfigurasi lokal yang disediakan.
3. Di pengaturan **Authentication → URL Configuration**, set **Site URL** ke domain aplikasi. Tambahkan `http://localhost:3000/auth/callback` untuk uji lokal dan `https://DOMAIN-VERCEL/auth/callback` untuk deployment. Gunakan URL spesifik setiap lingkungan jika memakai Vercel Preview. Uji email reset dengan SMTP yang dapat mengirim ke alamat penguji. Untuk pengujian lokal via Supabase CLI dan Docker, jalankan `supabase start`, ambil URL dan kunci dari `supabase status`, dan buka kotak masuk yang ditampilkan CLI.
4. Ambil URL proyek, publishable key (atau anon key lama), dan service-role key. Simpan service-role key di server. Trigger membuat profil dari metadata aplikasi saat Auth membuat akun. Akun yang dibuat manual lewat dashboard tanpa metadata Superappku tidak mempunyai profil aplikasi.
5. Dari dashboard **Pemilik Resto**, klik **Isi katalog demo** untuk menambahkan dua resto fiktif dan empat menu. Data dimiliki akun yang mengisinya sehingga akun tersebut dapat menerima pesanan contoh. Opsi **Tambah resto** dan **Tambah menu** juga dapat digunakan saat menguji pembuatan katalog.

## Environment variables

| Variabel | Lokasi | Nilai |
| --- | --- | --- |
| `APP_URL` | Server | Origin aplikasi, misalnya `http://localhost:3000` atau `https://superappku.vercel.app`. |
| `NEXT_PUBLIC_SUPABASE_URL` | Browser dan server | URL API Supabase. |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Browser dan server | Publishable key atau anon JWT proyek. |
| `SUPABASE_SERVICE_ROLE_KEY` | Server | Service-role key untuk pendaftaran melalui Admin API dan RPC penyimpanan pesanan. |
| `NEXT_PUBLIC_MAPBOX_TOKEN` | Browser | Token publik Mapbox untuk Mapbox GL JS. Batasi ke origin aplikasi sesuai konfigurasi token. |
| `MAPBOX_SERVER_TOKEN` | Server | Token terpisah yang dapat memakai Geocoding v6 dan Directions. Geocoding menggunakan opsi penyimpanan permanen karena alamat dan koordinat disimpan bersama pesanan. Pastikan akun Mapbox mengizinkan dan memiliki penagihan yang sesuai untuk permanent geocoding. |
| `SERVICE_BBOX` | Server | Batas nyata `barat,selatan,timur,utara` dalam derajat desimal. Titik jemput atau resto serta tujuan diperiksa server. |
| `NEXT_PUBLIC_SPOTIFY_PLAYLIST` | Browser | URL playlist `https://open.spotify.com/playlist/ID`. Kosongkan untuk memakai playlist bawaan. |

Dokumen Pemerintah Provinsi Jawa Barat mencantumkan Desa Jatimekar di Kecamatan Cipeundeuy, Kabupaten Bandung Barat. Batas nyata dibiarkan kosong pada template agar pengelola dapat mencocokkannya dengan titik jemput yang akan dilayani, setelah memeriksa titik Jatimekar dan Padalarang yang diinginkan. Untuk pengujian saja, kotak contoh `107.25,-6.93,107.59,-6.67` mencakup titik contoh demo dan wilayah di sekitarnya. Kotak tersebut mencakup wilayah di sekitar koridor operasional. Rute sungguhan memakai profil jalan Mapbox Directions `driving`. Navigasi driver dibuka sebagai tautan eksternal dengan koordinat tujuan.

Tarif diatur per jenis pada tabel `public.tariffs`. Nilai awal ojek Rp3.000/km minimum Rp8.000 dan makanan Rp2.500/km minimum Rp6.000. Checkout mengirim total yang ditampilkan agar server dapat mendeteksi perubahan sebelum menyimpan status, jarak, tarif, dan item dalam satu transaksi. Jam operasional disimpan dan ditampilkan dalam WIB. Pemilik mengendalikan status buka/tutup dengan sakelar.

## Deploy ke Vercel

1. Push folder proyek ini ke repositori Git. Di Vercel, import repositori dan pilih preset **Next.js**. Jika proyek terletak di subfolder, set **Root Directory** ke folder Superappku.
2. Tambahkan variabel di **Settings → Environment Variables** pada lingkungan yang sesuai. Simpan kunci rahasia hanya pada nama server di tabel di atas.
3. Deploy. Jika nilai `NEXT_PUBLIC_` atau domain final berubah, perbarui konfigurasi dan redeploy sehingga bundle browser memakai nilai yang benar.
4. Cocokkan `APP_URL`, **Site URL**, serta **Redirect URLs** Supabase dengan domain hasil deployment. Jalankan skenario uji di bawah.

## Uji tiga peran

Gunakan tiga profil browser terpisah atau tiga perangkat. Dua tab di profil browser yang sama menggunakan sesi Auth yang sama.

| Uji | Langkah | Hasil yang diharapkan |
| --- | --- | --- |
| Pendaftaran | Buat Konsumen, Driver, dan Pemilik Resto dengan email berbeda dari halaman awal. Keluar lalu masuk kembali pada masing-masing sesi. | Ketiganya langsung masuk ke dashboard sesuai peran, dan driver diminta melengkapi kendaraan sebelum online. |
| Ojek demo | Konsumen memilih **Stasiun Padalarang** dan **Alun-alun Padalarang**. Buat order setelah jarak dan tarif muncul. Driver online memilih **Ambil Order**, **Jalankan simulasi lokasi**, kemudian **Saya sudah tiba**, **Mulai perjalanan**, dan **Selesaikan perjalanan**. | Konsumen melihat status, detail kendaraan, dan posisi berlabel simulasi. Ketika selesai, pesanan masuk riwayat dan posisi tidak lagi ditampilkan. Untuk perangkat yang sama, tampilkan jendela driver berdampingan dengan konsumen agar halaman driver aktif. |
| Makanan demo | Pemilik membuat resto demo, menambah menu, lalu konsumen mencari resto dan mengisi keranjang. Pilih lokasi antar yang berbeda dari resto. Setelah checkout, pemilik mengonfirmasi dan menandai siap. Driver mengambil tawaran, mengambil makanan, lalu menyelesaikan. | Ongkir muncul setelah alamat dipilih. Ketiga peran melihat status terakhir. Riwayat menyimpan nama, harga, jumlah, dan catatan item meski menu kemudian diubah atau dihapus. |
| Muat ulang | Muat ulang browser pada tiap peran, lalu buka Pesanan atau Riwayat. | Sesi dan riwayat tetap dapat dibuka. |
| Peta dan GPS | Isi konfigurasi Mapbox dan batas layanan. Matikan Mode Demo, cari alamat, ubah pin, dan buat order. Izinkan GPS pada perangkat driver melalui HTTPS atau localhost. | Rute mengikuti jalan. GPS dikirim saat halaman order driver aktif. Titik di luar area dan rute gagal menampilkan pesan yang dapat ditindaklanjuti. |
| Realtime | Dengan Supabase terhubung, cek status WebSocket `SUBSCRIBED` dan buat perubahan dari sesi berbeda. | Pesanan aktif dan posisi diperbarui melalui publikasi Supabase Realtime. Jika WebSocket terganggu, halaman yang terlihat mengambil pembaruan tiap sekitar lima detik. |

Verifikasi lokal yang dapat dijalankan tanpa kredensial eksternal:

```sh
npm run check
npm test
npm run build
```

`npm test` menjalankan migrasi di PostgreSQL tertanam. Uji mencakup trigger profil, role dan RLS, penawaran order tanpa tujuan konsumen, klaim tunggal, tarif, urutan status, privasi tracking, dan persistensi. Dua pemanggilan klaim dijadwalkan bersamaan di harness, sementara PostgreSQL menggunakan penguncian transaksi dan indeks unik menjaga invariant pada deployment.

## Hasil uji lokal

Pengujian browser memakai tiga konteks terpisah dengan Next.js, Supabase Auth, PostgREST, PostgreSQL, dan Supabase Storage lokal. Ketiga peran berhasil mendaftar, mendapat sesi otomatis, keluar, dan masuk kembali. Skenario ojek dan makanan Mode Demo selesai dari browser. Lokasi simulasi terlihat di konsumen saat order aktif, lalu penayangan tracking berhenti setelah selesai. Resto dan menu dibuat melalui dashboard, foto diunggah ke Storage, dan foto menu dimuat dari katalog konsumen. Riwayat dapat dibuka kembali setelah muat ulang. Dashboard konsumen diuji pada lebar 390 piksel. Reset password diuji melalui SMTP lokal, callback PKCE, dan login ulang menggunakan password baru.

Uji database dan build produksi lulus. Dua versi layanan Realtime lokal gagal menuntaskan langganan WebSocket karena lingkungan uji menolak akses informasi antarmuka jaringan yang dibutuhkan generator ID langganan. Perubahan pesanan dan posisi antarsesi tetap teruji lewat pembaruan berkala. Validasi WebSocket pada Supabase uji coba, rute Mapbox dengan token proyek, GPS perangkat sungguhan, dan deployment Vercel masih perlu dijalankan.

## Dokumentasi penyedia

- [Peraturan Gubernur Jawa Barat, lampiran yang mencantumkan Desa Jatimekar](https://peraturan.bpk.go.id/Download/376282/2024pg00320030.pdf)
- [Supabase Admin API dan konfirmasi akun](https://supabase.com/docs/reference/javascript/auth-admin-createuser)
- [Supabase Auth Redirect URLs](https://supabase.com/docs/guides/auth/redirect-urls)
- [Mapbox Geocoding API](https://docs.mapbox.com/api/search/geocoding/)
- [Mapbox Directions API](https://docs.mapbox.com/api/navigation/directions/)
- [Next.js di Vercel](https://vercel.com/docs/frameworks/full-stack/nextjs)

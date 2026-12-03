# Company Video Loop Player

Aplikasi web statis berbasis **HTML5, CSS3, dan Vanilla JavaScript** untuk menampilkan video informasi perusahaan secara berulang tanpa batas (*infinite loop*) pada TV **LG 55UR7500PSC (webOS 23)** melalui browser bawaan TV.

Tidak memerlukan framework, backend, database, API key, atau laptop yang selalu menyala.

---

## Struktur Proyek

```text
company-video-loop-player/
├── index.html
├── style.css
├── script.js
└── README.md
```

---

## Fitur Utama

- **Display Mode (Digital Signage)**: Tampilan layar penuh (*fullscreen*), latar belakang hitam murni, `object-fit: contain`, tanpa margin, tanpa scrollbar, tanpa tombol permanen, dan *infinite loop* (`loop` HTML5 + fallback event `ended`).
- **Admin Mode**: Panel pengaturan minimalis beresolusi 1920 × 1080 yang mudah dibaca dari jarak jauh dan dapat dinavigasi menggunakan tombol arah + OK pada remote TV LG.
- **Sumber Video Perusahaan Default**: URL MP4 langsung dari GitHub Release (`https://github.com/rikiteguhmaulana/company-video-loop-player/releases/download/V.1/Video-perusahaan.mp4`) langsung dimuat secara default saat halaman pertama kali dibuka tanpa perlu mengetik ulang URL di TV.
- **Dukungan URL MP4 Lain & Google Drive (Opsional)**: Mendukung penggantian URL MP4 langsung lain atau Google Drive melalui Admin Mode.
- **Penyimpanan LocalStorage**: URL video, pilihan sumber, pengaturan *autoplay*, dan *mute/unmute* otomatis tersimpan di browser TV meskipun browser ditutup atau TV dimatikan.
- **Fallback Kebijakan Autoplay & Fullscreen**: Jika browser TV memblokir autoplay dengan suara, tombol besar **MULAI PUTAR** akan muncul agar pengguna cukup menekan **OK** satu kali tanpa mematikan suara secara permanen.
- **Penanganan Error Jelas (Tanpa Reload Berulang)**: Menampilkan pesan kesalahan spesifik (URL tidak valid, akses Google Drive diblokir/belum publik, format tidak didukung, autoplay diblokir, internet terputus, atau video gagal dimuat) tanpa melakukan reload halaman secara terus-menerus.

---

## Hasil Pengujian & Keterbatasan Google Drive

Pengujian langsung dilakukan terhadap URL video perusahaan default:

- **Google Drive URL**: `https://drive.google.com/file/d/1F7uNGcXOXQ3OPBhQpn7f1Tbv-pd5wmFb/view?usp=sharing`
- **File ID**: `1F7uNGcXOXQ3OPBhQpn7f1Tbv-pd5wmFb`
- **Nama & Ukuran File**: `Cedea Pabrik + Do and Dont2 revisi.mp4` (**434 MB**)
- **URL Streaming yang Diuji**: `https://drive.google.com/uc?export=download&id=1F7uNGcXOXQ3OPBhQpn7f1Tbv-pd5wmFb`

### Temuan Teknis (Mengapa Google Drive Gagal pada HTML5 `<video>`)

1. **Peringatan Virus Scan untuk File > 100 MB**  
   Permintaan ke `https://drive.google.com/uc?export=download&id=1F7uNGcXOXQ3OPBhQpn7f1Tbv-pd5wmFb` dialihkan (HTTP `303`) ke `drive.usercontent.google.com` dan mengembalikan halaman HTML (`Content-Type: text/html`) berisi peringatan *"Google Drive can't scan this file for viruses (434M)"*, bukan aliran video MP4. Elemen HTML5 `<video>` menolak konten HTML dengan error `MEDIA_ERR_SRC_NOT_SUPPORTED` (kode 4).
2. **Pembatasan `Cross-Origin-Resource-Policy: same-site` & CORS**  
   Meskipun parameter `&confirm=t` ditambahkan pada `drive.usercontent.google.com/download?id=...&export=download&confirm=t` sehingga server mengirim `video/mp4` (`206 Partial Content`), Google Drive menyertakan header keamanan **`Cross-Origin-Resource-Policy: same-site`** serta membatasi permintaan lintas domain (*cross-origin*) dari browser modern (Chrome / Chromium pada LG webOS 23). Akibatnya browser memblokir aliran video tersebut.
3. **Batas Kuota & Tidak Dirancang untuk Streaming 24/7**  
   Google Drive adalah layanan penyimpanan file, bukan CDN video. Pengulangan video 434 MB terus-menerus di TV signage juga berisiko terkena batas kuota unduhan harian Google (*Download Quota Exceeded*).

> **Catatan**: Sesuai ketentuan proyek, aplikasi **tidak** menggunakan `<iframe>` Google Drive sebagai solusi loop utama dan **tidak** menyembunyikan kegagalan Google Drive. Saat Google Drive ditolak browser, aplikasi menampilkan pesan error yang jelas beserta tombol untuk membuka **Admin Mode**.

### Solusi Rekomendasi untuk Pemutaran 24/7 yang Stabil di LG TV

Agar video perusahaan dapat diputar otomatis dan berulang tanpa batas di browser LG webOS 23:

1. Konversi/pastikan video menggunakan format **MP4 (codec video H.264 / AVC, audio AAC)** dengan opsi *faststart* (`moov` atom di awal file) dan ukuran wajar (misalnya 1080p bitrate 4–8 Mbps agar hemat bandwidth dan cepat buffering).
2. Unggah file MP4 tersebut ke layanan hosting file langsung gratis/murah yang mendukung *HTTP Range Request* dan streaming lintas domain, misalnya:
   - **Cloudflare R2** (paket gratis 10 GB storage, gratis egress bandwidth, sangat ideal untuk digital signage 24/7).
   - **GitHub Releases** (file aset hingga 2 GB per file pada repository publik — *jangan* taruh file video di dalam Git commit repository).
   - **Server lokal / NAS kantor** (HTTP/HTTPS di jaringan LAN yang sama dengan TV LG agar tidak memakan kuota internet kantor).
3. Buka **Admin Mode** di TV, pilih **URL MP4 Langsung**, masukkan URL MP4 tersebut, klik **SIMPAN**, uji dengan **TEST VIDEO**, lalu klik **MULAI PUTAR**.

---

## 1. Menjalankan Aplikasi Secara Lokal

### Cara A — Menggunakan Python (Direkomendasikan)
Buka terminal di dalam folder proyek, lalu jalankan:

```bash
python -m http.server 8080
```

Kemudian buka browser di alamat:

```text
http://localhost:8080
```

### Cara B — Menggunakan Node.js
```bash
npx serve .
```

### Cara C — Membuka Langsung File HTML
Anda juga dapat membuka file `index.html` langsung di browser, namun menjalankan melalui server lokal (`http://localhost`) lebih disarankan agar perilaku `LocalStorage` dan kebijakan keamanan browser identik dengan saat sudah di-deploy.

---

## 2. Mengunggah Source Code ke GitHub

Pastikan **tidak** memasukkan file video (`.mp4`) ke dalam repository.

1. Buat repository baru di [GitHub](https://github.com/new) dengan nama misalnya `company-video-loop-player` (Visibility: **Public** agar dapat menggunakan GitHub Pages gratis).
2. Jalankan perintah berikut di terminal pada folder proyek:

```bash
git init
git add index.html style.css script.js README.md
git commit -m "Initial commit: Company Video Loop Player"
git branch -M main
git remote add origin https://github.com/USERNAME_ANDA/company-video-loop-player.git
git push -u origin main
```

---

## 3. Deployment Gratis Menggunakan GitHub Pages

1. Buka repository `company-video-loop-player` di GitHub.
2. Klik tab **Settings** → pilih menu **Pages** di sisi kiri.
3. Pada bagian **Build and deployment**:
   - **Source**: pilih **Deploy from a branch**.
   - **Branch**: pilih **main**, folder **/(root)**, lalu klik **Save**.
4. Tunggu 1–2 menit hingga tautan website aktif, dengan format:

```text
https://USERNAME_ANDA.github.io/company-video-loop-player/
```

---

## 4. Alternatif Deployment Gratis Menggunakan Netlify

### Cara A — Drag & Drop (Tercepat, Tanpa Git)
1. Masuk ke [Netlify](https://app.netlify.com/).
2. Buka tab **Sites** → seret (*drag and drop*) folder `company-video-loop-player` ke area upload.
3. Dalam beberapa detik, Netlify akan memberikan URL HTTPS gratis (contoh: `https://nama-proyek.netlify.app`).

### Cara B — Terhubung ke GitHub (Auto-Deploy)
1. Di dashboard Netlify, klik **Add new site** → **Import an existing project**.
2. Pilih **GitHub** dan pilih repository `company-video-loop-player`.
3. Biarkan **Build command** kosong dan **Publish directory** diisi `.` (root).
4. Klik **Deploy site**.

*(Alternatif lain yang juga gratis: **Cloudflare Pages**, dengan langkah serupa menghubungkan repository GitHub tanpa build command.)*

---

## 5. Membuka Website Melalui Browser LG TV (55UR7500PSC / webOS 23)

1. Pastikan TV LG sudah terhubung ke internet (Wi-Fi atau kabel LAN).
2. Tekan tombol **Home** pada Magic Remote LG.
3. Buka aplikasi **Web Browser** bawaan LG webOS.
4. Arahkan kursor ke bilah alamat (*address bar*) di bagian atas, lalu ketik URL GitHub Pages atau Netlify Anda (contoh: `https://USERNAME_ANDA.github.io/company-video-loop-player/`).
5. Simpan halaman ke **Bookmarks** di browser TV agar mudah dibuka kembali kapan saja.
6. Nonaktifkan fitur *Auto Power Off / Screen Saver* di pengaturan TV jika TV digunakan untuk pemutaran informasi perusahaan seharian.

---

## 6. Memasukkan URL Video & Memulai Pemutaran

### Cara Masuk ke Admin Mode
- **Keyboard**: Tekan tombol `S`, `A`, atau `ESC`.
- **Remote TV LG**: Tekan tombol **Merah**, **INFO**, atau **BACK**.
- **Magic Remote Pointer**: Klik area sudut kanan atas layar (*invisible corner trigger*), atau klik tombol **BUKA PENGATURAN** jika overlay sedang tampil.
- **URL Langsung**: Tambahkan `?mode=admin` di belakang URL (contoh: `https://.../index.html?mode=admin`).

### Langkah Pengaturan di Admin Mode
1. Pilih sumber video aktif:
   - **URL MP4 Langsung (Default)**: Sudah terisi otomatis dengan tautan GitHub Release `Video-perusahaan.mp4`.
   - **Google Drive (Opsional)**: Tersedia sebagai opsi tambahan jika ingin menguji tautan Google Drive.
2. Atur opsi **Autoplay saat Dibuka** dan **Mode Bisu (Mute / Unmute)** sesuai kebutuhan ruangan.
3. Klik **SIMPAN** untuk menyimpan konfigurasi ke `LocalStorage`.
4. Klik **TEST VIDEO** untuk memastikan video berhasil dimuat dan memeriksa resolusi/durasi pada panel **Status Video**.
5. Klik **MULAI PUTAR** untuk masuk ke **Display Mode** layar penuh dengan *infinite loop*.
6. Jika browser TV menahan autoplay bersuara saat pertama dibuka, tekan **OK** satu kali pada tombol **MULAI PUTAR** yang tampil di layar.

### Ringkasan Pintasan Keyboard & Remote TV

| Tombol Keyboard | Tombol Remote LG TV | Fungsi |
| :--- | :--- | :--- |
| `S` / `A` / `ESC` | Merah / INFO / BACK | Berpindah antara **Display Mode** dan **Admin Mode** |
| `F` | Biru | Masuk / keluar layar penuh (*Fullscreen*) |
| `M` | Kuning | Mute / Unmute suara |
| `Enter` | OK | Memulai pemutaran / memilih tombol aktif |
| `Panah Atas` / `Bawah` | D-Pad Atas / Bawah | Navigasi antar menu di **Admin Mode** |
| — | Play / Pause | Memutar / menjeda video |

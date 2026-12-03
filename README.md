# Company Video Loop Player

Aplikasi web statis berbasis **HTML5, CSS3, dan Vanilla JavaScript** untuk menampilkan video informasi perusahaan secara berulang tanpa batas (*infinite loop*) pada TV **LG 55UR7500PSC (webOS 23)** melalui browser bawaan TV.

Tidak memerlukan framework, backend, database, API key, kartu kredit, atau laptop yang selalu menyala.

- **Repository**: https://github.com/rikiteguhmaulana/company-video-loop-player
- **URL GitHub Pages**: https://rikiteguhmaulana.github.io/company-video-loop-player/
- **Sumber Video Default Aktif**: `https://github.com/rikiteguhmaulana/company-video-loop-player/releases/download/V.1/Video-perusahaan.mp4`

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
- **Sumber Video Perusahaan Default (GitHub Releases)**: Tautan MP4 langsung dari GitHub Release (`V.1/Video-perusahaan.mp4`) dimuat otomatis saat aplikasi pertama kali dibuka tanpa perlu mengetik ulang URL di TV.
- **Penyegaran Stream Aman untuk Pemutaran Lama**: Jika token redirect sementara GitHub Release kedaluwarsa setelah pemutaran berjalan lama (> 1 jam), aplikasi melakukan satu kali penyegaran stream secara terkontrol (*single guarded refresh*) tanpa melakukan reload halaman berulang.
- **Dukungan URL MP4 Lain & Google Drive (Opsional)**: Admin dapat mengganti URL MP4 langsung lain atau menguji tautan Google Drive kapan saja melalui Admin Mode.
- **Penyimpanan LocalStorage**: URL video, pilihan sumber, pengaturan *autoplay*, dan *mute/unmute* otomatis tersimpan di browser TV (`company_video_loop_player_config_v2`) meskipun browser ditutup atau TV dimatikan.
- **Fallback Kebijakan Autoplay & Fullscreen**: Jika browser TV memblokir autoplay dengan suara, tombol besar **MULAI PUTAR** akan muncul agar pengguna cukup menekan **OK** satu kali tanpa mematikan suara secara permanen.
- **Penanganan Error Jelas (Tanpa Reload Berulang)**: Menampilkan pesan kesalahan spesifik (URL tidak valid, akses video diblokir/tidak publik, format tidak didukung, autoplay diblokir, internet terputus, atau video gagal dimuat) tanpa melakukan reload halaman terus-menerus.

---

## Alasan Menggunakan GitHub Releases (Hasil Pengujian Google Drive)

Pengujian awal dilakukan terhadap tautan Google Drive video perusahaan:

- **Google Drive URL**: `https://drive.google.com/file/d/1F7uNGcXOXQ3OPBhQpn7f1Tbv-pd5wmFb/view?usp=sharing`
- **File ID**: `1F7uNGcXOXQ3OPBhQpn7f1Tbv-pd5wmFb`
- **Nama & Ukuran File**: `Cedea Pabrik + Do and Dont2 revisi.mp4` (**434 MB**)
- **URL Streaming yang Diuji**: `https://drive.google.com/uc?export=download&id=1F7uNGcXOXQ3OPBhQpn7f1Tbv-pd5wmFb`

### Temuan Teknis (Mengapa Google Drive Tidak Kompatibel)

1. **Peringatan Virus Scan untuk File > 100 MB**  
   Permintaan ke `https://drive.google.com/uc?export=download&id=1F7uNGcXOXQ3OPBhQpn7f1Tbv-pd5wmFb` dialihkan (HTTP `303`) ke `drive.usercontent.google.com` dan mengembalikan halaman HTML (`Content-Type: text/html`) berisi peringatan *"Google Drive can't scan this file for viruses (434M)"*, bukan aliran video MP4. Elemen HTML5 `<video>` menolaknya dengan error `MEDIA_ERR_SRC_NOT_SUPPORTED` (kode 4).
2. **Pembatasan `Cross-Origin-Resource-Policy: same-site` & CORS**  
   Meskipun parameter `&confirm=t` ditambahkan pada `drive.usercontent.google.com/download?id=...&export=download&confirm=t` sehingga server mengirim `video/mp4` (`206 Partial Content`), Google Drive menyertakan header **`Cross-Origin-Resource-Policy: same-site`** serta membatasi permintaan lintas domain (*cross-origin*) dari browser modern (Edge, Chrome, dan LG webOS 23). Akibatnya pemutaran langsung diblokir browser.
3. **Solusi 100% Gratis Tanpa Kartu Kredit yang Terbukti Berjalan**  
   File video diunggah sebagai aset pada **GitHub Releases** (mendukung hingga **2 GB** per file tanpa memasukkannya ke Git commit, merespons `206 Partial Content` dengan *HTTP Range Request*, dan telah teruji langsung memutar serta mengulang video perusahaan di browser).

### Alternatif Hosting Direct MP4 Gratis Lainnya (Tanpa Kartu Kredit)

- **Dropbox**: Gratis 2 GB; salin link berbagi lalu ubah akhiran `dl=0` menjadi `raw=1` *(disarankan kompres video < 100 MB agar tidak terkena limit bandwidth harian 20 GB)*.
- **Cloudinary**: Paket gratis tanpa kartu kredit dengan CDN video khusus *(batas ukuran file 100 MB, cocok jika video dikompres dulu ke H.264 1080p ~60–90 MB)*.
- **Server Lokal / NAS Kantor**: Menyajikan file MP4 di jaringan Wi-Fi/LAN lokal (mis. `http://192.168.1.10:8080/video.mp4`) — gratis, privat, dan tanpa konsumsi kuota internet.

---

## 1. Menjalankan Aplikasi Secara Lokal

### Cara A — Menggunakan Python (Direkomendasikan)
Buka terminal/PowerShell di dalam folder proyek, lalu jalankan:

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
File `index.html` dapat dibuka langsung di browser, namun server lokal (`http://localhost`) lebih disarankan agar perilaku `LocalStorage` dan kebijakan autoplay identik dengan versi online.

---

## 2. Mengunggah / Memperbarui Source Code ke GitHub

Pastikan **tidak** memasukkan file video (`.mp4`) ke dalam Git commit repository.

```bash
git add index.html style.css script.js README.md
git commit -m "Update Company Video Loop Player"
git push origin main
```

---

## 3. Deployment Gratis Menggunakan GitHub Pages

1. Buka halaman pengaturan Pages repository Anda:  
   https://github.com/rikiteguhmaulana/company-video-loop-player/settings/pages
2. Pada bagian **Build and deployment**:
   - **Source**: pilih **Deploy from a branch**.
   - **Branch**: pilih **`main`**, folder **`/(root)`**, lalu klik **Save**.
3. Tunggu 1–2 menit hingga website aktif di:

```text
https://rikiteguhmaulana.github.io/company-video-loop-player/
```

---

## 4. Alternatif Deployment Gratis Menggunakan Netlify

### Cara A — Drag & Drop (Tanpa Git)
1. Login ke [Netlify](https://app.netlify.com/) → buka menu **Sites**.
2. Tarik dan lepas (*drag and drop*) folder `Company-video-loop-player` ke area upload.
3. Netlify langsung memberikan URL HTTPS gratis.

### Cara B — Terhubung ke GitHub (Auto-Deploy)
1. Klik **Add new site** → **Import an existing project** → pilih **GitHub**.
2. Pilih repository `rikiteguhmaulana/company-video-loop-player`.
3. Biarkan **Build command** kosong dan **Publish directory** diisi `.`, lalu klik **Deploy site**.

---

## 5. Cara Mengganti Video Perusahaan di Masa Depan (GitHub Releases)

Jika suatu saat video perusahaan diperbarui:

1. Pastikan format video baru adalah **MP4 (codec video H.264 / AVC, audio AAC)** dan nama file tidak memakai spasi (contoh: `Video-perusahaan-v2.mp4`).
2. Buka tab **Releases** di repository GitHub → klik **Draft a new release**.
3. Isi tag baru (misalnya `V.2`), unggah file MP4 pada bagian **Assets**, lalu klik **Publish release**.
4. Pada daftar **Assets**, **klik kanan** pada nama file MP4 berwarna biru (bukan ikon copy `sha256`) → pilih **Copy link address**.
5. Pilih salah satu cara menerapkan URL baru:
   - **Langsung di TV (tanpa ubah kode)**: Buka **Admin Mode** di TV → tempel URL baru pada kolom **URL MP4 Langsung** → klik **SIMPAN** → **MULAI PUTAR**.
   - **Ubah default untuk semua TV**: Perbarui nilai `DEFAULT_DIRECT_URL` di `script.js`, naikkan versi `STORAGE_KEY` jika perlu, lalu `git push origin main`.

---

## 6. Membuka & Menggunakan di TV LG 55UR7500PSC (webOS 23)

1. Pastikan TV LG terhubung ke internet (Wi-Fi atau kabel LAN).
2. Tekan tombol **Home** pada Magic Remote LG → buka aplikasi **Web Browser**.
3. Ketik URL GitHub Pages pada bilah alamat:
   ```text
   https://rikiteguhmaulana.github.io/company-video-loop-player/
   ```
4. Simpan halaman tersebut ke **Bookmarks** agar mudah dibuka kembali.
5. Video perusahaan default akan langsung dimuat otomatis tanpa perlu mengetik URL. Jika browser TV menahan autoplay bersuara, tekan **OK** satu kali pada tombol **MULAI PUTAR**.
6. Nonaktifkan fitur *Auto Power Off / Screen Saver* pada pengaturan TV LG jika layar digunakan untuk pemutaran seharian.

---

## 7. Panduan Admin Mode & Pintasan Remote TV

### Cara Masuk ke Admin Mode
- **Keyboard**: Tekan tombol `S`, `A`, atau `ESC`.
- **Remote TV LG**: Tekan tombol **Merah**, **INFO**, atau **BACK**.
- **Magic Remote Pointer**: Klik area sudut kanan atas layar (*invisible corner trigger*), atau klik tombol **BUKA PENGATURAN** saat overlay tampil.
- **URL Langsung**: `https://rikiteguhmaulana.github.io/company-video-loop-player/?mode=admin`

### Langkah Pengaturan di Admin Mode
1. Pilih sumber video aktif:
   - **URL MP4 Langsung (Default)**: Sudah terisi otomatis dengan tautan GitHub Release `Video-perusahaan.mp4`.
   - **Google Drive (Opsional)**: Tersedia jika ingin menguji tautan Google Drive.
2. Atur **Autoplay saat Dibuka** dan **Mode Bisu (Mute / Unmute)** sesuai kebutuhan ruangan.
3. Klik **SIMPAN** untuk menyimpan ke `LocalStorage`.
4. Klik **TEST VIDEO** untuk memeriksa pratinjau, resolusi, durasi, dan status pemutaran.
5. Klik **MULAI PUTAR** untuk masuk ke **Display Mode** layar penuh dengan *infinite loop*.

### Ringkasan Pintasan Keyboard & Remote TV

| Tombol Keyboard | Tombol Remote LG TV | Fungsi |
| :--- | :--- | :--- |
| `S` / `A` / `ESC` | Merah / INFO / BACK | Berpindah antara **Display Mode** dan **Admin Mode** |
| `F` | Biru | Masuk / keluar layar penuh (*Fullscreen*) |
| `M` | Kuning | Mute / Unmute suara |
| `Enter` | OK | Memulai pemutaran / memilih tombol aktif |
| `Panah Atas` / `Bawah` | D-Pad Atas / Bawah | Navigasi antar menu di **Admin Mode** |
| — | Play / Pause | Memutar / menjeda video |

# Siri Wau Bulan

Siri animasi pendek menegak (1080×1920, 30 fps) tentang Awe, budak kampung di Kelantan, dan wau yang menjadi bulan.

| Episod | Video | Cerita |
|---|---|---|
| 1. Tali Putus | `out/ep1-tali-putus.mp4` (47.5 s) | Tali wau Awe putus. Wau itu naik melepasi awan dan menjadi bulan, kemudian menarik Awe ke langit |
| 2. Pungguk | `out/ep2-pungguk.mp4` (50 s) | Di atas awan, Awe jumpa Pungguk yang rindukan bulan. Mereka naik ke bulan dan berjoget, sampai sesuatu membuka mata |

`out/wau-bulan.mp4` ialah versi asal (42.5 s) sebelum ia dijadikan siri.

Semua gambar dilukis dengan kod (Canvas 2D) dan semua bunyi disintesis dengan numpy dan scipy. Tiada gambar, video atau sampel muzik luar. Fon: Rakkas (lesen OFL, lihat `fonts/`).

| Fail | Isi |
|---|---|
| `index.html` | Pratonton dalam pelayar (`?ep=2` untuk pilih episod, klik untuk main, `#t=17` untuk lompat ke saat 17) |
| `src/film.js` | Episod 1: babak, masa, kamera, teks |
| `src/ep2.js` | Episod 2 |
| `src/art.js` | Lukisan: langit, awan, sawah, rumah, wau, Awe, Pungguk, belon dialog |
| `muzik.py` | Lagu, kesan bunyi dan suara watak |
| `render.mjs` | Render bingkai dan gabung dengan audio |

## Bina semula

Perlukan Node + Playwright (Chromium), Python + numpy + scipy, dan ffmpeg.

```bash
python3 muzik.py 1 && node render.mjs --ep 1     # out/ep1-tali-putus.mp4
python3 muzik.py 2 && node render.mjs --ep 2     # out/ep2-pungguk.mp4
node render.mjs --ep 2 --stills 2,17.6,39 --dir /tmp/pegun   # bingkai pegun untuk semakan
```

`python3 muzik.py 1 --ukur` turut memaparkan ukuran adunan. Untuk pratonton, buka melalui pelayan tempatan: `python3 -m http.server` dalam folder ini.

## Garis masa (96 BPM, 1 bar = 2.5 s)

Semua potongan babak jatuh pada ketukan muzik.

| Episod 1 | Babak |
|---|---|
| 0–2.5 | Cangkuk: empat potongan pantas |
| 2.5–5 | Tajuk |
| 5–13.75 | Awe berlari, wau naik |
| 13.75–20 | Tali menegang, putus pada 17.5 |
| 20–27.5 | *Drop*: wau menembusi awan, berderai menjadi bulan |
| 27.5–35 | Malam di sawah, Awe sedih |
| 35–42.5 | *Drop* kedua: tali cahaya, Awe ditarik naik |
| 42.5–47.5 | Bersambung |

| Episod 2 | Babak |
|---|---|
| 0–5 | Cangkuk dan tajuk |
| 5–10 | Naik melanggar awan |
| 10–20 | Jumpa Pungguk |
| 20–27.5 | *Drop*: terbang ke bulan |
| 27.5–37.5 | Menggelongsor dan berjoget atas bulan |
| 37.5–45 | Gerhana, Rahu muncul |
| 45–50 | Bersambung |

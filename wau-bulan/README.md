# Wau Bulan

Filem animasi pendek (42.5 saat, 1080×1920, 30 fps). Seorang budak kampung bermain wau di sawah. Talinya putus, wau itu terbang melepasi awan, dan menjadi bulan.

Semua gambar dilukis dengan kod (Canvas 2D) dan semua bunyi disintesis dengan numpy. Tiada gambar, video atau sampel muzik luar. Fon: Rakkas (lesen OFL, lihat `fonts/`).

| Fail | Isi |
|---|---|
| `out/wau-bulan.mp4` | Video siap |
| `index.html` | Pratonton dalam pelayar (klik untuk main, `#t=17` untuk lompat ke saat 17) |
| `src/film.js` | Babak, masa, kamera, teks |
| `src/art.js` | Lukisan: langit, awan, sawah, rumah, wau, budak |
| `audio.py` | Muzik dan kesan bunyi |
| `render.mjs` | Render bingkai dan gabung dengan audio |

## Bina semula

Perlukan Node + Playwright (Chromium), Python + numpy, dan ffmpeg.

```bash
python3 audio.py                      # audio/wau-bulan.wav
node render.mjs                       # out/wau-bulan.mp4
node render.mjs --stills 2,17.6,39 --dir /tmp/pegun   # bingkai pegun untuk semakan
```

Untuk pratonton, buka melalui pelayan tempatan: `python3 -m http.server` dalam folder ini.

## Garis masa (96 BPM, 1 bar = 2.5 s)

| Saat | Babak |
|---|---|
| 0–5 | Tajuk, kampung waktu petang |
| 5–10 | Berlari di batas, wau naik |
| 10–13.75 | Wau di angkasa, senja turun |
| 13.75–20 | Tali menegang, putus pada 17.5 |
| 20–27.5 | Wau naik menembusi awan |
| 27.5–32.5 | Wau berderai menjadi buruj, sabitnya menjadi bulan |
| 32.5–42.5 | Malam di sawah, tali cahaya, teks akhir |

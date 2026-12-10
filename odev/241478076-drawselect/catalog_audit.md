# Katalog Tarayıcı Oynatma Denetimi (`catalog_audit.md`)

- **Test Aracı:** Playwright + Google Chrome (`headless=True`, `--autoplay-policy=no-user-gesture-required`, `--mute-audio`, YouTube IFrame Player API)
- **Toplam Klip:** 22 (`21` normal + `1` fallback)
- **Embed `onReady` Başlatan Klip:** 22 / 22 (100/101/150/153 hatası: 0)
- **Tam Oynatma Doğrulanan (Başlangıç + `end_s` Durma):** 2 / 22
- **Kısmi Doğrulanan (Yalnızca `start_s` Oynatma Başladı, `seekTo(end_s)` Sırasında Hata/Zaman Aşımı):** 9 / 22
- **Otomatik Tarayıcıda Başlatılamayan / Hata Alan (`ERROR_5`):** 11 / 22
- **İnsan Tarafından Manuel Görsel İzlenen Klip:** 0 / 22 *(yalnızca otomatik tarayıcı + `yt-dlp` altyazı/bölüm denetimi yapıldı)*

> **Not:** Otomatik tarayıcı ortamında `start_s >= 75` olan kliplerde ve `seekTo(end_s - 2.0)` çağrısı sırasında YouTube HTML5 oynatıcısı `Hata Kodu 5` döndürmüş veya tamponlamada zaman aşımına uğramıştır. Bu klipler başarılı sayılmamış, gerçek çıktılarıyla raporlanmıştır.

| clip_id | YouTube video ID | Kaynak başlığı | Kanal | start_s | end_s | Embed durumu | Playback durumu | Hata kodu | Doğrulama sonucu |
|---|---|---|---|---:|---:|---|---|---|---|
| `SPHERE_SHADING_01` | `V3WmrWUEIJo` | Shading Light and Form - Basics | Proko | 45 | 95 | onReady OK | PLAYING (45.24s) -> ERROR_5 | 5 | KISMİ / DOĞRULANAMADI (yt_error_5) |
| `CAST_SHADOW_01` | `V3WmrWUEIJo` | Shading Light and Form - Basics | Proko | 105 | 155 | onReady OK | Başlamadı (ERROR_5) | 5 | BAŞARISIZ / DOĞRULANAMADI (yt_error_5) |
| `VALUE_SCALE_01` | `xcCJ2CU-bFw` | Light and Shadow - 10 Minutes To Better Painting - Episode 6 | Marco Bucci | 30 | 75 | onReady OK | PLAYING (30.24s) -> ERROR_5 | 5 | KISMİ / DOĞRULANAMADI (yt_error_5) |
| `LIGHT_SOURCE_01` | `DQ5QF0q4QqQ` | The Shading Lesson That Made My Art Career Possible | Marco Bucci | 100 | 150 | onReady OK | Başlamadı (ERROR_5) | 5 | BAŞARISIZ / DOĞRULANAMADI (yt_error_5) |
| `ONE_POINT_PERSP_01` | `IEcCAQrTiwE` | One-Point Perspective Street Drawing Narrated for Beginners | Circle Line Art School | 50 | 95 | onReady OK | PLAYING (50.27s) -> ERROR_5 | 5 | KISMİ / DOĞRULANAMADI (yt_error_5) |
| `TWO_POINT_PERSP_01` | `ixE0y1kUNzA` | How to Draw Two-Point Perspective Buildings: Step-by-Step | Circle Line Art School | 0 | 45 | onReady OK | PLAYING (0.24s) -> ENDED (44.7s) | Yok | GEÇTİ (Başlangıç ve Bitiş Doğrulandı) |
| `HORIZON_VANISHING_01` | `01Tktv3sJMM` | How to Draw Above and Below Eye Level | Proko | 23 | 73 | onReady OK | PLAYING (23.24s) -> BUFFERING | Yok | KISMİ / DOĞRULANAMADI (end_timeout) |
| `ELLIPSE_CYLINDER_01` | `PdtDtGBu-Dc` | How to Draw Cylinders and Ellipses | Proko | 215 | 265 | onReady OK | Başlamadı (ERROR_5) | 5 | BAŞARISIZ / DOĞRULANAMADI (yt_error_5) |
| `CUBE_FORM_01` | `B9ECTlgMKFY` | Complex Perspective Starts by Drawing a Cube | Proko | 187 | 237 | onReady OK | Başlamadı (ERROR_5) | 5 | BAŞARISIZ / DOĞRULANAMADI (yt_error_5) |
| `GESTURE_FLOW_01` | `-TqKd2XB844` | The basic skill that fixes 90% of gesture problems \| The 3 Levels of Gesture Drawing pt 1 | Love Life Drawing | 395 | 440 | onReady OK | Başlamadı (ERROR_5) | 5 | BAŞARISIZ / DOĞRULANAMADI (yt_error_5) |
| `FORESHORTENING_01` | `aAmB06cjOYk` | HOW TO ACTUALLY DRAW FORESHORTENING (this made it click for me!) \| YTartschool | Marc Brunet | 365 | 410 | onReady OK | Başlamadı (ERROR_5) | 5 | BAŞARISIZ / DOĞRULANAMADI (yt_error_5) |
| `PROPORTION_HEAD_01` | `wAOldLWIDSM` | Quickly Draw Heads with the Loomis Method - Part 1 | Proko | 40 | 95 | onReady OK | PLAYING (40.2s) -> BUFFERING | Yok | KISMİ / DOĞRULANAMADI (end_timeout) |
| `FACIAL_PLANES_01` | `Zs6qlFoPUJs` | LOOMIS vs REILLY vs ASARO: The Best Head Drawing Method | BüskenArt | 160 | 205 | onReady OK | Başlamadı (ERROR_5) | 5 | BAŞARISIZ / DOĞRULANAMADI (yt_error_5) |
| `CONTOUR_DRAWING_01` | `WxXBHG90CRE` | Improve your sketching with BLIND CONTOUR DRAWING! | Sketching Scottie | 54 | 104 | onReady OK | PLAYING (54.31s) -> ERROR_5 | 5 | KISMİ / DOĞRULANAMADI (yt_error_5) |
| `NEGATIVE_SPACE_01` | `ZJJOBWbvHRs` | Draw Tip Tuesday - How To: Negative Spaces | Koosje Koene \| Draw Tip Tuesday | 15 | 60 | onReady OK | PLAYING (15.15s, bitiş yakını 59.68s) -> ERROR_5 | 5 | KISMİ / DOĞRULANAMADI (yt_error_5) |
| `CROSS_HATCHING_01` | `kn_4I6x0Y3I` | How do you choose the right direction? \| Shading with crosshatching Pt 1 | Alphonso Dunn | 346 | 396 | onReady OK | Başlamadı (ERROR_5) | 5 | BAŞARISIZ / DOĞRULANAMADI (yt_error_5) |
| `LINE_WEIGHT_01` | `7m3wGbPMSUY` | How to Draw with Line Weight | Proko | 420 | 465 | onReady OK | Başlamadı (ERROR_5) | 5 | BAŞARISIZ / DOĞRULANAMADI (yt_error_5) |
| `COMPOSITION_THIRDS_01` | `te9Efr1VT9U` | 3 Rules for Better Composition in Your Art | Artwod | 40 | 85 | onReady OK | PLAYING (40.29s) -> ERROR_5 | 5 | KISMİ / DOĞRULANAMADI (yt_error_5) |
| `COLOR_WHEEL_01` | `P0P8iGs2jWI` | Color Theory Basics for Digital Painters | Proko | 20 | 65 | onReady OK | PLAYING (20.1s) -> ERROR_5 | 5 | KISMİ / DOĞRULANAMADI (yt_error_5) |
| `COMPLEMENTARY_COLOR_01` | `VlVmlshIud0` | How Color Theory Transforms Your Art \| Easy Step-By-Step Tutorial | Piper Creates Chaos | 75 | 120 | onReady OK | Başlamadı (ERROR_5) | 5 | BAŞARISIZ / DOĞRULANAMADI (yt_error_5) |
| `WARM_COOL_COLOR_01` | `VoUA8U0xxSY` | The Simple Color Lesson I Use In All My Paintings | Marco Bucci | 640 | 685 | onReady OK | Başlamadı (ERROR_5) | 5 | BAŞARISIZ / DOĞRULANAMADI (yt_error_5) |
| `FALLBACK_01` | `V3WmrWUEIJo` | Shading Light and Form - Basics | Proko | 0 | 30 | onReady OK | PLAYING (0.2s) -> ENDED (29.96s) | Yok | GEÇTİ (Başlangıç ve Bitiş Doğrulandı) |

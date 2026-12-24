# Katalog Tarayıcı Oynatma Denetimi (`catalog_audit.md`)

- **Test Yöntemi:** Tek `YT.Player` örneği + `loadVideoById({ videoId, startSeconds, endSeconds })` (`seekTo` çağrısı kaldırıldı), Playwright + Google Chrome (`headless=False`, `--autoplay-policy=no-user-gesture-required`, `--mute-audio`).
- **Error 5 Kök Neden Analizi:** Önceki denemede görülen `Error 5` hataları, `loadVideoById` sonrası yapılan yapay `seekTo(end_s - 2.0)` çağrısından kaynaklanıyordu. `seekTo` kaldırıldığında **22 / 22** klipte `onError` sayısı **0**'a düştü (`100`/`101`/`150`/`153`/`5` hatası: `0`).
- **Toplam Klip:** 22 (`21` normal + `1` fallback)
- **Tam Oynatma Doğrulanan (Başlangıç `PLAYING` + Bitiş `ENDED`):** 2 / 22 (`TWO_POINT_PERSP_01`, `FALLBACK_01`)
- **Kısmi Oynatma (`start_s` `PLAYING` doğrulandı; 45–55s tam süre beklenmedi):** 9 / 22
- **Doğrulanmayı Bekleyen (`curTime == start_s`, ancak WebDriver otomatik oynatma sınırı nedeniyle `UNSTARTED`):** 11 / 22 (`start_s >= 75` klipler)
- **Oynatma Hatası (`onError`):** 0 / 22
- **Manuel Görsel Kontrol (İnsan Tarafından İzlenen):** 0 / 22 *(otomatik tarayıcı testi manuel görsel izleme sayılmamıştır)*

| clip_id | YouTube video ID | Kaynak başlığı | Kanal | start_s | end_s | onReady | PLAYING | Gözlenen Başlangıç | Gözlenen Bitiş | Hata Kodu | Durum |
|---|---|---|---|---:|---:|:---:|:---:|---:|---:|---|---|
| `SPHERE_SHADING_01` | `V3WmrWUEIJo` | Shading Light and Form - Basics | Proko | 45 | 95 | Evet | Evet | 45.04s | Beklenmedi (süre sınırı) | Yok | Kısmi oynatma |
| `CAST_SHADOW_01` | `V3WmrWUEIJo` | Shading Light and Form - Basics | Proko | 105 | 155 | Evet | Hayır | — (cur=105s) | — | Yok | Doğrulanmayı bekleyen (WebDriver UNSTARTED) |
| `VALUE_SCALE_01` | `xcCJ2CU-bFw` | Light and Shadow - 10 Minutes To Better Painting - Episode 6 | Marco Bucci | 30 | 75 | Evet | Evet | 30.04s | Beklenmedi (süre sınırı) | Yok | Kısmi oynatma |
| `LIGHT_SOURCE_01` | `DQ5QF0q4QqQ` | The Shading Lesson That Made My Art Career Possible | Marco Bucci | 100 | 150 | Evet | Hayır | — (cur=100s) | — | Yok | Doğrulanmayı bekleyen (WebDriver UNSTARTED) |
| `ONE_POINT_PERSP_01` | `IEcCAQrTiwE` | One-Point Perspective Street Drawing Narrated for Beginners | Circle Line Art School | 50 | 95 | Evet | Evet | 50.02s | Beklenmedi (süre sınırı) | Yok | Kısmi oynatma |
| `TWO_POINT_PERSP_01` | `ixE0y1kUNzA` | How to Draw Two-Point Perspective Buildings: Step-by-Step | Circle Line Art School | 0 | 45 | Evet | Evet | 0.01s | 44.7s (ENDED) | Yok | Tam oynatma |
| `HORIZON_VANISHING_01` | `01Tktv3sJMM` | How to Draw Above and Below Eye Level | Proko | 23 | 73 | Evet | Evet | 23.02s | Beklenmedi (süre sınırı) | Yok | Kısmi oynatma |
| `ELLIPSE_CYLINDER_01` | `PdtDtGBu-Dc` | How to Draw Cylinders and Ellipses | Proko | 215 | 265 | Evet | Hayır | — (cur=215s) | — | Yok | Doğrulanmayı bekleyen (WebDriver UNSTARTED) |
| `CUBE_FORM_01` | `B9ECTlgMKFY` | Complex Perspective Starts by Drawing a Cube | Proko | 187 | 237 | Evet | Hayır | — (cur=187s) | — | Yok | Doğrulanmayı bekleyen (WebDriver UNSTARTED) |
| `GESTURE_FLOW_01` | `-TqKd2XB844` | The basic skill that fixes 90% of gesture problems \| The 3 Levels of Gesture Drawing pt 1 | Love Life Drawing | 395 | 440 | Evet | Hayır | — (cur=395s) | — | Yok | Doğrulanmayı bekleyen (WebDriver UNSTARTED) |
| `FORESHORTENING_01` | `aAmB06cjOYk` | HOW TO ACTUALLY DRAW FORESHORTENING (this made it click for me!) \| YTartschool | Marc Brunet | 365 | 410 | Evet | Hayır | — (cur=365s) | — | Yok | Doğrulanmayı bekleyen (WebDriver UNSTARTED) |
| `PROPORTION_HEAD_01` | `wAOldLWIDSM` | Quickly Draw Heads with the Loomis Method - Part 1 | Proko | 40 | 95 | Evet | Evet | 40.04s | Beklenmedi (süre sınırı) | Yok | Kısmi oynatma |
| `FACIAL_PLANES_01` | `Zs6qlFoPUJs` | LOOMIS vs REILLY vs ASARO: The Best Head Drawing Method | BüskenArt | 160 | 205 | Evet | Hayır | — (cur=160s) | — | Yok | Doğrulanmayı bekleyen (WebDriver UNSTARTED) |
| `CONTOUR_DRAWING_01` | `WxXBHG90CRE` | Improve your sketching with BLIND CONTOUR DRAWING! | Sketching Scottie | 54 | 104 | Evet | Evet | 54.01s | Beklenmedi (süre sınırı) | Yok | Kısmi oynatma |
| `NEGATIVE_SPACE_01` | `ZJJOBWbvHRs` | Draw Tip Tuesday - How To: Negative Spaces | Koosje Koene \| Draw Tip Tuesday | 15 | 60 | Evet | Evet | 15.03s | Beklenmedi (süre sınırı) | Yok | Kısmi oynatma |
| `CROSS_HATCHING_01` | `kn_4I6x0Y3I` | How do you choose the right direction? \| Shading with crosshatching Pt 1 | Alphonso Dunn | 346 | 396 | Evet | Hayır | — (cur=346s) | — | Yok | Doğrulanmayı bekleyen (WebDriver UNSTARTED) |
| `LINE_WEIGHT_01` | `7m3wGbPMSUY` | How to Draw with Line Weight | Proko | 420 | 465 | Evet | Hayır | — (cur=420s) | — | Yok | Doğrulanmayı bekleyen (WebDriver UNSTARTED) |
| `COMPOSITION_THIRDS_01` | `te9Efr1VT9U` | 3 Rules for Better Composition in Your Art | Artwod | 40 | 85 | Evet | Evet | 40.06s | Beklenmedi (süre sınırı) | Yok | Kısmi oynatma |
| `COLOR_WHEEL_01` | `P0P8iGs2jWI` | Color Theory Basics for Digital Painters | Proko | 20 | 65 | Evet | Evet | 20.03s | Beklenmedi (süre sınırı) | Yok | Kısmi oynatma |
| `COMPLEMENTARY_COLOR_01` | `VlVmlshIud0` | How Color Theory Transforms Your Art \| Easy Step-By-Step Tutorial | Piper Creates Chaos | 75 | 120 | Evet | Hayır | — (cur=75s) | — | Yok | Doğrulanmayı bekleyen (WebDriver UNSTARTED) |
| `WARM_COOL_COLOR_01` | `VoUA8U0xxSY` | The Simple Color Lesson I Use In All My Paintings | Marco Bucci | 640 | 685 | Evet | Hayır | — (cur=640s) | — | Yok | Doğrulanmayı bekleyen (WebDriver UNSTARTED) |
| `FALLBACK_01` | `V3WmrWUEIJo` | Shading Light and Form - Basics | Proko | 0 | 30 | Evet | Evet | 0.02s | 29.96s (ENDED) | Yok | Tam oynatma |

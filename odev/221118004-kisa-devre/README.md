# WattHappens — "Bunu yaparsam ne olur?"

Elektrikle ilgili "… yaparsam ne olur?" sorusuna cevap yazılmaz; gerçek bir deney
videosunun sonucu gösteren 10–60 saniyesi oynatılır. Sözleşme ve eşikler: [SPEC.md](SPEC.md).

## Kurulum

Node 22 veya üstü yeterlidir, `npm install` gerekmez.

```bash
cd odev/221118004-kisa-devre
cp .env.example .env
npm test
```

## Regresyon: her commit'ten önce tüm takım

`hooks/commit-msg` her commit'ten önce `npm test` ile tüm takımı çalıştırır. Kanca bir kez açılır:

```bash
git config core.hooksPath odev/221118004-kisa-devre/hooks
```

Takım kırmızıysa commit reddedilir. Tek istisna TDD'nin kırmızı adımıdır: mesaj
`Add failing test` ile başlıyorsa ve commit yalnız `tests/` altındaki dosyaları değiştiriyorsa
kabul edilir. Böylece geçmişte her davranış için önce kırmızı test, hemen ardından onu
yeşile çeviren kod commit'i görünür. Kod değiştiren hiçbir commit kırmızı takımla atılamaz.

## AI Ajan Beyanı

Bu bölüm teslimde doldurulacak.

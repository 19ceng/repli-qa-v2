// Testlerde kullanilan kucuk sabit katalog. Gercek catalog.json'dan bagimsizdir.
export const testCatalog = {
  clips: [
    {
      clip_id: "KARGO_SMS_01",
      title: "Sahte kargo SMS'i nasil anlasilir",
      source_url: "https://www.youtube.com/watch?v=exampleKargo",
      start_s: 5,
      end_s: 35,
      transcript: "Kargonuz gumrukte bekliyor diyen linkli SMS'lere tiklamayin, bu bir dolandiricilik.",
      tags: ["kargo", "sms", "link", "takip", "gumruk"],
    },
    {
      clip_id: "BANKA_ARAMA_01",
      title: "Sahte banka musteri hizmetleri aramasi",
      source_url: "https://www.youtube.com/watch?v=exampleBanka",
      start_s: 0,
      end_s: 40,
      transcript: "Banka asla telefonda sifrenizi veya kart bilgilerinizi sormaz.",
      tags: ["banka", "sube", "kart", "sifre", "arama"],
    },
    {
      clip_id: "FALLBACK_GENEL",
      title: "Genel uyari: supheliyse once dogrula",
      source_url: "https://www.youtube.com/watch?v=exampleFallback",
      start_s: 0,
      end_s: 20,
      transcript: "Supheli bir mesaj ya da arama aldiysaniz once resmi hat uzerinden dogrulayin.",
      tags: [],
      is_fallback: true,
    },
  ],
};

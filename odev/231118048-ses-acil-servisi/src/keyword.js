// Yalnızca AÇIK eşleşmeler: şüpheli soru burada zorlanmaz, LLM'e bırakılır.
// Her kural, hepsi birden geçmesi gereken parçalardan oluşur; "|" seçenek ayırır.
// Parçalar sadeleştirilmiş metinde kelime başından eşleşir: "patla", "patlama" ile eşleşir, "patliyor" ile eşleşmez.
const KURALLAR = {
  POP_FILTRE_01: ["pop filtre", "p harf|b harf|p ve b|plosive + patla|patli"],
  PLOSIVE_TEMIZLE_01: ["de plosive", "p patlama|p harf|plosive + temizle|sonradan"],
  MIK_MESAFE_01: ["mikrofon + uzak|mesafe|yakin + ne kadar|kac"],
  GAIN_KAYIT_01: ["gain + ayar + kayd|kayit|vokal"],
  PEAK_KURTARMA_01: ["kirmizi|clip|peak|bozul + kurtar"],
  KENDINI_DUYMA_01: ["kendimi|kendini + duyam + gain|kulaklik"],
  METRONOM_SIZINTI_01: ["metronom"],
  MIK_ACISI_01: ["s harf|c harf + mikrofonu + cevir|aci|tut"],
  DEESSER_EQ_01: ["de esser|deesser|sibilans", "s harf|s ve s|s ses + keskin|kis|tirmal"],
  ODA_YANKISI_01: ["oda + yanki"],
  PANEL_MONTAJ_01: ["panel + monte|montaj|asma|asar|asil"],
  SUNGER_01: ["sunger + yumurta|ucuz|piramit"],
  YALITIM_FARK_01: ["komsu + duy|ses|gurultu", "yalitim + yanki|fark"],
  ODA_MI_MIKROFON_MU_01: ["mikrofon mu + oda"],
  DIP_SES_01: ["audacity|audasiti + dip|gurultu|temizle", "dip ses|dip gurultu + sil|temizle|kaldir"],
  TOPRAKLAMA_01: ["topraklama", "teli |tele |tellere + citirti"],
  DIP_UGULTU_01: ["baglama|saz|gitar + ugul"],
  GECIKME_BUFFER_01: ["latency", "kayit|kayd|kulakli|ses + gec gel|gecik", "buffer + kayit|kayd|gecik"],
  PLUGIN_GECIKME_01: ["plugin|limiter + gecik"],
  CPU_BUFFER_01: ["proje|fl studio|ableton|cubase|logic + takil|kasi|donu|kesil"],
  FAZ_TERS_01: ["ters faz|fazi ters", "trampet|snare + ust + alt"],
  FAZ_KAYMA_01: ["faz kayma"],
  KONDENSER_DINAMIK_01: ["kondenser|condenser + dinamik"],
  PHANTOM_ZARAR_01: ["phantom|fantom + zarar|boz|dinamik"],
  FEEDBACK_NEDEN_01: ["mikrofon|monitor|hoparlor + otuy|oter|otme|ciyak|feedback", "feedback + neden|nedir"],
  FEEDBACK_FREKANS_01: ["mikrofon|monitor|hoparlor|sahne + otuy|oten|otme|feedback + frekans"],
  MIKSER_SIFIR_DB_01: ["mikser + catla|gain|pfl"],
  V_EQ_01: ["v eq|v seklinde|v equalizer"],
  KABLO_BALANS_01: ["rca", "balanssiz"],
  EQ_KOMP_SIRASI_01: ["eq|ekolayzir|equalizer + kompresor|compressor + once|sira"],
  VOKAL_SEVIYE_01: ["vokal + kisik + yuksek"],
  IKI_KOMPRESOR_01: ["iki kompresor|2 kompresor|seri kompresor"],
  SIDECHAIN_01: ["sidechain|side chain", "kick + bas"],
  VOKAL_ONE_01: ["vokal + gomul|one cik|duyulmuyor|arkada kal"],
  AUTOTUNE_01: ["autotune|melodyne", "detone"],
  LUFS_NEDIR_01: ["lufs + ne demek|nedir|kac"],
  LUFS_YUKSELTME_01: ["lufs + yukselt|artir|bozul", "sarki|master + diger + kisik"],
  REVERB_AYAR_01: ["reverb + dry|wet|pre delay|ayar"],
};

const DERLI = Object.entries(KURALLAR).map(([id, kurallar]) => [
  id,
  kurallar.map((k) => k.split(" + ").map((parca) => parca.split("|").map((s) => ` ${s}`))),
]);

/** Tek ve net kazanan varsa { clip_id, eslesen }, yoksa null. Eşitlikte karar verilmez. */
export function anahtarKelime(sade) {
  const metin = ` ${sade} `;
  let enIyi = null;
  let esit = false;
  for (const [clip_id, kurallar] of DERLI) {
    let klip = null;
    for (const parcalar of kurallar) {
      const eslesen = parcalar.map((p) => p.find((s) => metin.includes(s))?.trim());
      if (eslesen.every(Boolean) && eslesen.length > (klip?.length ?? 0)) klip = eslesen;
    }
    if (!klip) continue;
    if (!enIyi || klip.length > enIyi.eslesen.length) {
      enIyi = { clip_id, eslesen: klip };
      esit = false;
    } else if (klip.length === enIyi.eslesen.length) esit = true;
  }
  return esit ? null : enIyi;
}

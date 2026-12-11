// The subject identifies a catalogue entry. The second pattern covers only what its clip shows.
export const topics = {
  buyuk_yetistirme_kabi_tahliye_vanasi: [/\b(?:yetistirme kab|mobil bahce|saksi)/, /\b(?:tahliye vana|drenaj|gider muslu|su cikisi)/],
  buyuk_yetistirme_kabi_filtre_kumasi: [/\b(?:yetistirme kab|mobil bahce|saksi)/, /\b(?:filtre kumas|astar kumas|geotekstil)/],
  yetistirme_kabi_toprak_kompost: [/\b(?:yetistirme kab|mobil bahce|saksi)/, /\b(?:kompost|toprak karisim)/],
  yetistirme_kabi_bitki_araligi: [/\b(?:yetistirme kab|mobil bahce|saksi)/, /\b(?:dikim aralig|bitki yerles|bitkiler aras|ne kadar aralik)/],
  frenk_sogani_fidesi_dikimi: [/\bfrenk sogan/, /\b(?:dik|fide|kok top|topraga yerlestir)/],
  marul_fidesi_cimlenme: [/\bmarul/, /\b(?:cimlen|filiz|tohum|topraktan cik|ilk yaprak)/],
  lithops_ilk_cicek: [/\b(?:lithops|tas bitki|canli tas)/, /\b(?:tomurcuk|ciceg|cicek)/],
  yesil_mercimek_mikrofiliz: [/\bmercime/, /\b(?:mikro\s*filiz|filiz|cimlen|mikro yesillik)/],
  cilek_cicekten_meyveye: [/\bcile(?:k|g)/, /\b(?:meyve|olgunlas|kizar)/],
  fittonia_sulama_sonrasi: [/\b(?:fittonia|fitonya|sinir bitki)/, /\b(?:sula|su ver|su al|sark|boyn\w* buk|dogrul|toparlan)/],
  serissa_bonsai_ciceklenme: [/\b(?:serissa|bin yildiz agac)/, /\b(?:tomurcuk|ciceg|cicek)/],
  feslegen_tirtil_hasari: [/\bfeslegen/, /\b(?:tirtil|yaprak hasar|delik\w* yaprak|yaprak\w* delik)/],
  sabah_sefasi_destek: [/\b(?:sabah sefa|(?:mor )?gunduz sefa)/, /\b(?:ip|saril|sarini|dolan|destek)/],
  epiphyllum_cicek_acilisi: [/\b(?:epiphyllum|orkide kaktus)/, /\b(?:tomurcuk|ciceg|cicek)/],
  bezelye_fidesi_isik: [/\bbezelye/, /\b(?:isi(?:k|g)|aydinl|karanlik|yesillen)/],
  aechmea_ciceklenme: [/\b(?:aechmea|bromelya)/, /\b(?:tomurcuk|ciceg|cicek|yaprak rozet)/],
  feslegen_fide_gelisimi: [/\bfeslegen/, /\b(?:fide|ilk yaprak|filiz|cimlen|topraktan cik)/],
  echinopsis_cicek_acilisi: [/\bechinopsis/, /\b(?:tomurcuk|ciceg|cicek)/],
  egrelti_su_emilimi: [/\b(?:egrelti|pleopeltis)/, /\b(?:su|suyla|susuz|sula|kurudu|canlan|nemlen)\w*\b/],
  bahce_fiskiyeli_sulama: [/\b(?:fiskiye|yagmurlama)/, /\b(?:sula|su|cim|bahce|yagmurlama)/],
};

export const unsupported = /\b(?:gubre\w*|ilac\w*|budama\w*|budan\w*|hastalik\w*|sakla\w*|depol\w*|saksi\w* degis\w*|(?:kac|ne kadar) (?:gram|litre|ml|defa|kez|derece)|(?:siklig\w*|ne siklikla))\b/;
export const visualRequest = /\b(?:video\w*|klip\w*|goruntu\w*|gorsel\w*|izle\w*|goster\w*)\b/;

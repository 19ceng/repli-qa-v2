export const categories = {
  growing: 'Yetiştirme',
  care: 'Sulama ve bakım',
  flowering: 'Çiçeklenme',
  soil: 'Toprak ve saksı',
};

// Clip IDs let the regression test verify the catalogue mapping. The form submits only the question.
export const examples = [
  { category: 'growing', clip_id: 'marul_fidesi_cimlenme', question: 'Marul nasıl filizlenir?' },
  { category: 'care', clip_id: 'fittonia_sulama_sonrasi', question: 'Fittonianın sarkan yaprakları sulanınca nasıl toparlanır?' },
  { category: 'flowering', clip_id: 'lithops_ilk_cicek', question: 'Taş bitkisi çiçek açarken nasıl görünür?' },
  { category: 'soil', clip_id: 'yetistirme_kabi_toprak_kompost', question: 'Yetiştirme kabına toprak ve kompost nasıl eklenir?' },
  { category: 'growing', clip_id: 'frenk_sogani_fidesi_dikimi', question: 'Frenk soğanı fidesi nasıl dikilir?' },
  { category: 'growing', clip_id: 'yesil_mercimek_mikrofiliz', question: 'Yeşil mercimek mikrofilizleri ışık altında nasıl büyür?' },
  { category: 'growing', clip_id: 'cilek_cicekten_meyveye', question: 'Çilek çiçekten meyveye nasıl dönüşür?' },
  { category: 'growing', clip_id: 'bezelye_fidesi_isik', question: 'Bezelye fideleri ışığa çıkınca nasıl değişir?' },
  { category: 'growing', clip_id: 'feslegen_fide_gelisimi', question: 'Fesleğen fidelerinin ilk yaprakları nasıl görünür?' },
  { category: 'care', clip_id: 'feslegen_tirtil_hasari', question: 'Tırtıl fesleğen yaprağını yerken nasıl görünür?' },
  { category: 'care', clip_id: 'sabah_sefasi_destek', question: 'Sabah sefası destek ipine nasıl sarılır?' },
  { category: 'care', clip_id: 'egrelti_su_emilimi', question: 'Susuz kalan eğrelti otu suyla nasıl canlanır?' },
  { category: 'care', clip_id: 'bahce_fiskiyeli_sulama', question: 'Bahçede fıskiye çimleri nasıl sular?' },
  { category: 'flowering', clip_id: 'serissa_bonsai_ciceklenme', question: 'Serissa bonsaisinin tomurcuğu nasıl çiçek açar?' },
  { category: 'flowering', clip_id: 'epiphyllum_cicek_acilisi', question: 'Orkide kaktüsünün çiçeği nasıl açılır?' },
  { category: 'flowering', clip_id: 'aechmea_ciceklenme', question: 'Bromelya çiçeği yaprakların arasından nasıl çıkar?' },
  { category: 'flowering', clip_id: 'echinopsis_cicek_acilisi', question: 'Echinopsis kaktüsü nasıl çiçek açar?' },
  { category: 'soil', clip_id: 'buyuk_yetistirme_kabi_tahliye_vanasi', question: 'Büyük yetiştirme kabına tahliye vanası nasıl takılır?' },
  { category: 'soil', clip_id: 'buyuk_yetistirme_kabi_filtre_kumasi', question: 'Yetiştirme kabına filtre kumaşı nasıl yerleştirilir?' },
  { category: 'soil', clip_id: 'yetistirme_kabi_bitki_araligi', question: 'Yetiştirme kabında bitkiler arasında ne kadar yer bırakılır?' },
];

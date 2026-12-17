// İzleme formu (görüşmeye gönüllü katılımcılar için, yazılı ve kendi kendine doldurulan).
// Kişiye özel bağlantı: gorusme.html?k=<katılımcı kodu>&s=<zemin,duvar,tavan,masa seçim harfleri>&v=<1|2>
//   s örneği: ABCD  (zemin A, duvar B, tavan C, masa D)
//   v = 1: karbon bilgisini aşama 2'de ilk kez gören katılımcı; v = 2: baştan gören katılımcı.
// Önizleme: bağlantının sonuna &onizleme ekleyin (veri gönderilmez). Araştırmacı denemesi: &deneme
(function () {
  "use strict";

  var DATAPIPE_ID = "6tlEWj8YUmYP";   // izleme formunun DataPipe deneyi (asıl deneyden ayrı)

  var A = window.AYARLAR, K = window.KARTLAR, YUZEYLER = K.yuzeyler;
  var url = new URLSearchParams(window.location.search);
  var onizleme = url.has("onizleme");
  var kod = (url.get("k") || "").trim();
  var s = (url.get("s") || "").toUpperCase();
  var v = url.get("v");
  var fmt = new Intl.NumberFormat("tr-TR", { maximumFractionDigits: 2 });

  function hata(mesaj) {
    document.body.innerHTML = '<main class="uyari-ekran"><h1>Bağlantı açılamadı</h1><p>' + mesaj +
      '</p><p>Lütfen size gönderilen bağlantının tamamını kopyaladığınızdan emin olun ya da ' + A.ONAM.eposta + ' adresine yazın.</p></main>';
  }
  if (!onizleme && (!/^[a-z0-9]{10}$/.test(kod) || !/^[ABCD]{4}$/.test(s) || (v !== "1" && v !== "2"))) {
    hata("Bu bağlantı eksik ya da hatalı görünüyor."); return;
  }
  if (onizleme) { if (!kod) kod = "onizleme00"; if (!/^[ABCD]{4}$/.test(s)) s = "ABCD"; if (v !== "1" && v !== "2") v = "1"; }
  var ilkKezGordu = v === "1";
  var secim = {}; YUZEYLER.forEach(function (y, i) { secim[y.id] = s[i]; });

  function yuzey(id) { return YUZEYLER.filter(function (y) { return y.id === id; })[0]; }
  function secenek(yid, k) { return yuzey(yid).secenekler.filter(function (o) { return o.kod === k; })[0]; }
  function esc(t) { return String(t).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/"/g, "&quot;"); }
  function gorsel(o, cls) {
    return o.gorsel ? '<img class="' + (cls || "") + '" src="' + o.gorsel + '" alt="' + esc(o.ad) + ' görseli">' : '<div class="gorsel-yok ' + o.doku + '"></div>';
  }
  function karistir(a) {
    a = a.slice(); var r = new Uint32Array(a.length); window.crypto.getRandomValues(r);
    for (var i = a.length - 1; i > 0; i--) { var j = r[i] % (i + 1), t = a[i]; a[i] = a[j]; a[j] = t; }
    return a;
  }
  function soru(ad, metin, o) {
    o = o || {};
    return '<div class="soru"><p>' + metin + '</p>' + (o.ipucu ? '<p class="ipucu">' + o.ipucu + '</p>' : "") +
      '<textarea name="' + ad + '" maxlength="3000"' + (o.zorunlu === false ? "" : " required") + '></textarea></div>';
  }
  function ekran(baslik, icerik) {
    return '<div class="metin-ekran">' + (onizleme ? '<p class="onizleme-bandi">ÖNİZLEME · veri gönderilmez</p>' : "") +
      (baslik ? "<h1>" + baslik + "</h1>" : "") + icerik + "</div>";
  }

  // ---------- Sıralama listesi (yukarı/aşağı düğmeleri; dokunmatik ekranda da çalışır) ----------
  var SIRALAMA_YUZEYLERI = ["duvar", "masa"];
  var ilkSira = {};
  SIRALAMA_YUZEYLERI.forEach(function (yid) { ilkSira[yid] = karistir(yuzey(yid).secenekler.map(function (o) { return o.kod; })); });

  function siralaHtml(yid, sira, karbonGoster, onek) {
    onek = onek || "";
    var y = yuzey(yid);
    return '<p class="uclar"><span>↑ En çevre dostu</span></p><ul class="sirala" data-alan="' + onek + 'sira_' + yid + '" data-sayac="' + onek + 'tasima_' + yid + '">' +
      sira.map(function (k) {
        var o = secenek(yid, k);
        return '<li data-kod="' + k + '"><span class="no"></span>' + gorsel(o) +
          '<div><div class="ad">' + esc(o.ad) + '</div><div class="alt">' + esc(o.ozellik) + '</div>' +
          (karbonGoster ? '<div class="karbon">Üretim karbonu: ' + fmt.format(o.karbon_m2) + ' kg CO₂e/m² · bu yüzeyde (' + fmt.format(y.alan_m2) + ' m²) ' + fmt.format(Math.round(o.karbon_m2 * y.alan_m2)) + ' kg CO₂e</div>' : "") +
          '</div><div class="oklar"><button type="button" data-yon="-1" aria-label="' + esc(o.ad) + ' yukarı taşı">↑</button>' +
          '<button type="button" data-yon="1" aria-label="' + esc(o.ad) + ' aşağı taşı">↓</button></div></li>';
      }).join("") + '</ul><p class="uclar"><span>↓ En az çevre dostu</span></p>' +
      '<input type="hidden" name="' + onek + 'sira_' + yid + '" value="' + sira.join("") + '">' +
      '<input type="hidden" name="' + onek + 'tasima_' + yid + '" value="0">';
  }
  function siralaBagla() {
    document.querySelectorAll("ul.sirala").forEach(function (ul) {
      var gizli = document.querySelector('input[name="' + ul.getAttribute("data-alan") + '"]');
      var sayac = document.querySelector('input[name="' + ul.getAttribute("data-sayac") + '"]');
      function yenile() {
        var lis = ul.querySelectorAll("li");
        lis.forEach(function (li, i) {
          li.querySelector(".no").textContent = i + 1;
          li.querySelector('[data-yon="-1"]').disabled = i === 0;
          li.querySelector('[data-yon="1"]').disabled = i === lis.length - 1;
        });
        gizli.value = Array.prototype.map.call(lis, function (li) { return li.getAttribute("data-kod"); }).join("");
      }
      ul.addEventListener("click", function (e) {
        var b = e.target.closest("button[data-yon]"); if (!b) return;
        var li = b.closest("li"), yon = Number(b.getAttribute("data-yon"));
        if (yon < 0 && li.previousElementSibling) ul.insertBefore(li, li.previousElementSibling);
        if (yon > 0 && li.nextElementSibling) ul.insertBefore(li.nextElementSibling, li);
        sayac.value = String(Number(sayac.value) + 1);
        yenile(); b.focus();
      });
      yenile();
    });
  }

  // ---------- jsPsych ----------
  var uzantilar = [];
  if (!onizleme) {
    uzantilar.push({
      type: jsPsychExtensionPipe,
      params: {
        experiment_id: DATAPIPE_ID,
        filename: function () { return "izleme_" + kod + (url.has("deneme") ? "_deneme" : "") + ".csv"; },
        wait_message: '<div class="metin-ekran"><p>Yanıtlarınız kaydediliyor. Lütfen sayfayı kapatmayın.</p></div>',
        done_message: '<div class="metin-ekran"><h1>Teşekkürler</h1><p>Yanıtlarınız kaydedildi. Bu sayfayı kapatabilirsiniz.</p></div>',
        on_save: function (sonuc) {
          if (!sonuc.ok) {
            var ayrinti = "HTTP " + sonuc.status + (sonuc.body ? " · " + (typeof sonuc.body === "string" ? sonuc.body : JSON.stringify(sonuc.body)) : "");
            jsPsych.getDisplayElement().innerHTML = '<div class="metin-ekran"><h1>Kayıt sırasında bir sorun oluştu</h1><p>Lütfen sayfayı kapatmadan ' + A.ONAM.eposta + ' adresine yazın.</p>' +
              '<p class="kucuk">Teknik ayrıntı: ' + esc(ayrinti).slice(0, 400) + '</p></div>';
          }
        }
      }
    });
  }
  var jsPsych = initJsPsych({ extensions: uzantilar, on_finish: function () { if (onizleme) onizlemeSonu(); } });
  jsPsych.data.addProperties({ katilimci_id: kod, ilk_kez_gordu: ilkKezGordu, secim_kodu: s, onizleme: onizleme, deneme: url.has("deneme"),
    baslangic_zamani: new Date().toISOString(), ekran_genisligi: window.innerWidth });

  var zaman = [];
  function form(bolum, html, dugme, ek) {
    var t = { type: jsPsychSurveyHtmlForm, data: { bolum: bolum }, html: html, button_label: dugme || "Devam" };
    Object.keys(ek || {}).forEach(function (k) { t[k] = ek[k]; });
    zaman.push(t);
  }

  // 0. Bilgilendirme ve onam
  form("onam", ekran("Malzeme kararlarınız üzerine kısa bir form",
    '<p>Daha önce katıldığınız ofis malzemesi çalışmasının sonunda kısa bir görüşmeye gönüllü olmuştunuz. Teşekkür ederiz. Görüşmeyi sizin için kolay olsun diye bu yazılı forma dönüştürdük.</p>' +
    '<ul><li>Form yaklaşık 15 dakika sürer. Soruların doğru ya da yanlış yanıtı yoktur; sizin düşünceleriniz önemli.</li>' +
    '<li>Lütfen kendi sözlerinizle, aklınıza geldiği gibi yazın. Kısa yanıtlar da olur.</li>' +
    '<li>Sayfalar sırayla ilerler; bir sonraki sayfaya geçtikten sonra geri dönülemez.</li>' +
    '<li>Yanıtlarınız daha önceki yanıtlarınızla aynı kodla eşleştirilir ve gizli tutulur. Yazdıklarınızdan kısa alıntılar adınız ya da kodunuz verilmeden bilimsel yayında kullanılabilir.</li>' +
    '<li>Katılım gönüllüdür; istediğiniz anda sayfayı kapatarak ayrılabilirsiniz.</li>' +
    '<li>Etik onay: ' + A.ONAM.etik_kurul + '. Sorularınız için: ' + A.ONAM.eposta + '</li></ul>' +
    '<label class="onay"><input type="checkbox" name="onam" value="evet" required> Bilgilendirmeyi okudum ve formu doldurmayı kabul ediyorum.</label>'), "Başla");

  // 1. İlk izlenim ve kendi seçimleri
  form("secimler", ekran("Seçimleriniz",
    soru("s1_ilk_bakis", "Çalışmada ofisi tasarlarken ilk neye baktınız?") +
    '<p>Aşağıda çalışmada her yüzey için seçtiğiniz malzemeler var.</p>' +
    YUZEYLER.map(function (y) {
      var o = secenek(y.id, secim[y.id]);
      return '<div class="secim-kart">' + gorsel(o) + '<div><div class="yuzey-adi">' + y.ad + '</div><h3>' + esc(o.ad) + '</h3>' +
        soru("s2_neden_" + y.id, "Bu malzemeyi neden seçtiniz? Diğer seçenekleri neden seçmediniz?") + '</div></div>';
    }).join("") +
    '<div class="soru"><p>Karar verirken en çok zorlandığınız yüzey hangisiydi?</p><select name="s3_zor_yuzey" required class="tam"><option value="">Seçin</option>' +
    YUZEYLER.map(function (y) { return "<option>" + y.ad + "</option>"; }).join("") + '<option>Hiçbiri zor değildi</option></select></div>' +
    soru("s3_zor_neden", "Neden?", { zorunlu: false })));

  // 2. Kartlardaki bilgiler
  form("kart_bilgisi", ekran("Kartlardaki bilgiler",
    soru("s4_bakilan_bilgi", "Malzeme kartlarında hangi bilgilere baktınız, hangilerini atladınız?") +
    soru("s5_zor_bilgi", "Kartlarda size anlamsız gelen ya da yorumlamakta zorlandığınız bir bilgi var mıydı? Varsa hangisi?")));

  // 3. Karbon değeri (ancak önceki sayfalardan sonra sorulur)
  form("karbon", ekran("Karbon değeri",
    '<p>Kartlarda “Üretim karbonu (A1–A3)” başlığıyla <strong>kg CO₂e</strong> cinsinden bir değer gösteriliyordu.</p>' +
    '<fieldset class="secenekler"><legend>Bu değeri seçim yaparken fark etmiş miydiniz?</legend>' +
    ["Evet, fark ettim ve dikkate aldım", "Fark ettim ama dikkate almadım", "Fark etmedim", "Hatırlamıyorum"].map(function (t, i) {
      return '<label><input type="radio" name="s6_fark" value="' + t + '"' + (i === 0 ? " required" : "") + "> " + t + "</label>";
    }).join("") + "</fieldset>" +
    soru("s6_anlam", "Bu sayı sizin için ne anlama geliyordu? Bir değerin yüksek mi düşük mü olduğunu nasıl anladınız?") +
    soru("s7_ikinci_ekran", "Çalışmanın sonunda seçimlerinizi gözden geçirebileceğiniz bir ekran vardı. O ekranda ne yaptınız? Seçimlerinizi değiştirmeyi düşündünüz mü?") +
    (ilkKezGordu ? soru("s8_yeni_bilgi", "O gözden geçirme ekranında daha önce görmediğiniz bir bilgi fark ettiniz mi? Fark ettiyseniz, seçimlerinizi değiştirip değiştirmemeye nasıl karar verdiniz?") : "")));

  // 4. Çevre dostu sıralaması (karbon değerleri gizli)
  SIRALAMA_YUZEYLERI.forEach(function (yid) {
    var y = yuzey(yid);
    form("sira1_" + yid, ekran(y.ad + " seçeneklerini sıralayın",
      '<p>Aşağıdaki dört seçeneği <strong>en çevre dostundan en az çevre dostuna</strong> sıralayın. Sırayı değiştirmek için ↑ ve ↓ düğmelerini kullanın.</p>' +
      siralaHtml(yid, ilkSira[yid], false) +
      soru("s9_gerekce_" + yid, "Sıralarken neye baktınız?")), "Sıralamayı kaydet", { on_load: siralaBagla });
  });
  form("cevre_dostu", ekran("",
    soru("s10_cevre_dostu", "Genel olarak, bir malzemenin “çevre dostu” olduğunu size ne düşündürür?")));

  // 5. Karbon değerleriyle yeniden değerlendirme
  SIRALAMA_YUZEYLERI.forEach(function (yid) {
    var y = yuzey(yid);
    form("sira2_" + yid, ekran(y.ad + ": karbon değerleriyle",
      '<p>Aynı seçenekleri şimdi üretim karbonu değerleriyle görüyorsunuz. Liste sizin az önceki sıralamanızla başlıyor. İsterseniz sırayı değiştirebilir, isterseniz olduğu gibi bırakabilirsiniz.</p>' +
      '<div id="sira2-yer"></div>' +
      soru("s11_degisim_" + yid, "Karbon değerlerini görünce sıralamanız değişti mi? Sizi şaşırtan bir şey oldu mu?")), "Devam", {
      on_load: function () {
        var once = jsPsych.data.get().filter({ bolum: "sira1_" + yid }).values()[0].response["sira_" + yid].split("");
        document.getElementById("sira2-yer").outerHTML = siralaHtml(yid, once, true, "s2_");
        siralaBagla();
      }
    });
  });

  // 6. Bütçe, sunum biçimi, eğitim
  form("son_sorular", ekran("Son birkaç soru",
    soru("s12_butce", "Bütçe seçimlerinizi kısıtladı mı? Bütçe olmasaydı neyi değiştirirdiniz?") +
    soru("s13_sunum", "Karbon bilgisinin malzeme seçiminizi etkilemesi için nasıl gösterilmesi gerekirdi?",
      { ipucu: "Örneğin bir karşılaştırma ölçeği, renk kodu, bir karbon bütçesi, “en düşük seçenek” işareti ya da aklınıza gelen başka bir şey." }) +
    soru("s14_egitim", "Derslerde ya da stüdyoda bu konuda ne öğrenmek isterdiniz?") +
    soru("s15_ek", "Eklemek istediğiniz başka bir şey var mı?", { zorunlu: false })), "Gönder");

  // 7. Açıklama ve özet satırı
  zaman.push({
    type: jsPsychCallFunction, data: { bolum: "ozet" }, func: function () { return null; },
    on_finish: function (d) {
      var o = {};
      jsPsych.data.get().filter({ trial_type: "survey-html-form" }).values().forEach(function (t) {
        Object.keys(t.response || {}).forEach(function (k) { o[k] = t.response[k]; });
      });
      SIRALAMA_YUZEYLERI.forEach(function (yid) { o["ilk_gosterim_" + yid] = ilkSira[yid].join(""); });
      o.toplam_sure_sn = Math.round(jsPsych.getTotalTime() / 1000);
      Object.assign(d, o);
    }
  });
  form("aciklama", ekran("Çalışmanın amacı",
    '<p>Bu çalışmada, malzeme kartlarında üretim karbonu bilgisinin gösterilmesinin ve bu bilginin ne zaman gösterildiğinin iç mimarlık öğrencilerinin malzeme seçimlerini etkileyip etkilemediğini inceliyoruz. ' +
    'Bu formdaki yanıtlarınız, öğrencilerin karbon bilgisini nasıl okuduğunu ve kullandığını anlamamıza yardım edecek.</p>' +
    '<p>Lütfen çalışmanın içeriğini henüz katılmamış arkadaşlarınızla paylaşmayın. Katkınız için çok teşekkür ederiz.</p>'), "Bitir");

  function onizlemeSonu() {
    var oz = jsPsych.data.get().filter({ bolum: "ozet" }).values()[0];
    var satir = Object.keys(oz).filter(function (k) { return ["trial_type", "trial_index", "time_elapsed", "internal_node_id", "value", "rt"].indexOf(k) < 0; })
      .map(function (k) { return "<tr><th>" + k + "</th><td>" + esc(oz[k]) + "</td></tr>"; }).join("");
    jsPsych.getDisplayElement().innerHTML = '<div class="metin-ekran genis"><p class="onizleme-bandi">ÖNİZLEME · veri gönderilmedi</p><h1>Önizleme tamamlandı</h1>' +
      '<p>Gerçek bağlantıda bu satır DataPipe ile Drive klasörünüze kaydedilir.</p><table class="ozet-tablosu"><tbody>' + satir + "</tbody></table></div>";
  }

  jsPsych.run(zaman);
})();

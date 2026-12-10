<p align="center">
  <img src="icons/icon128.png" alt="Bazarla" width="96">
</p>

<h1 align="center">Bazarla</h1>

<p align="center"><b>Turbo.az-da maşın baxırsan? Bazarla hər elanın yanında deyir: bu qiymət ucuzdur, bahadır, yoxsa normaldır.</b></p>

<p align="center">
  <img alt="Chrome, Edge, Brave" src="https://img.shields.io/badge/Chrome%20%C2%B7%20Edge%20%C2%B7%20Brave-Manifest%20V3-1f4fd6?style=for-the-badge">
  <a href="LICENSE"><img alt="CC BY-NC-ND 4.0 lisenziya" src="https://img.shields.io/badge/Lisenziya-CC%20BY--NC--ND%204.0-6b7484?style=for-the-badge"></a>
</p>

<p align="center"><img src="docs/images/listing.png" alt="Axtarış nəticələrində hər elanın yanında Bazarla nişanı" width="100%"></p>

Maşın almaq ən böyük xərclərdən biridir, amma qiymətin düzgün olub-olmadığını hamı gözəyarı yoxlayır: on elan açırsan, ili və yürüşü yadda saxlamağa çalışırsan, "bu bahadır deyəsən" deyirsən. Bazarla bu müqayisəni sənin yerinə edir.

| Bazarla olmadan | Bazarla ilə |
|---|---|
| Onlarla elanı bir-bir açıb müqayisə edirsən | Hər qiymətin yanında hökm hazırdır: `14% ucuz`, `Normal`, `19% baha` |
| İli fərqli olan maşınları necə müqayisə edəcəyini bilmirsən | Hər elan sənin maşının ilinə və yürüşünə "gətirilib" müqayisə olunur |
| Satıcı qiyməti endiribmi, bilmirsən | Qiymət tarixçəsi: nə vaxt, nə qədər endirilib |
| Çox ucuz elana sevinirsən | `40% ucuz ⚠`: şübhəli dərəcədə ucuz elan ayrıca işarələnir |

## Nişanın üstünə gələndə

<p align="center"><img src="docs/images/tooltip.png" alt="Bazar qiyməti aralığı, orta qiymət və neçə elan əsasında hesablandığı" width="100%"></p>

Bazar qiymətinin aralığı, orta qiymət və hesabın neçə oxşar elana əsaslandığı görünür.

## Elan səhifəsində

<p align="center"><img src="docs/images/detail.png" alt="Elan səhifəsində Bazarla paneli" width="100%"></p>

- **Hökm və bazar aralığı:** şkalada bu elanın yeri.
- **Qiymət tarixçəsi:** Bazarla elanı əvvəl görübsə, qiymətin necə dəyişdiyi.
- **Xəbərdarlıqlar:** ilinə görə şübhəli dərəcədə az yürüş, bazardan çox aşağı qiymət, təkrar yerləşdirilmiş elan, uzun müddətdir satılmayan maşın.
- **Daha sərfəli oxşar elanlar:** öz bazar dəyərinə görə bu elandan daha yaxşı təkliflər.

## Necə hesablayır?

1. **Elanları oxuyur.** Açdığın axtarış səhifəsindəki elanların qiymətini, ilini, mühərrikini və yürüşünü götürür. Daha dəqiq hesab üçün eyni axtarışın növbəti 2 səhifəsini də arxa planda oxuyur (ayarlarda dəyişmək olar).
2. **Oxşar maşınları seçir.** Eyni marka və model, il ±1 (az elan varsa ±2), mühərrik ±0.25 L.
3. **Müqayisəni ədalətli edir.** Həmin modelin bütün elanlarından ilin və yürüşün qiymətə təsirini öyrənir (log-xətti reqressiya). Sonra hər oxşar elanın qiymətini sənin baxdığın maşının ilinə və yürüşünə gətirir.
4. **Bazar qiymətini tapır.** Kənar dəyərləri atır, medianı və 25–75% aralığını hesablayır.
5. **Hökm verir.** ±7% daxilində `Normal`, ondan aşağı `ucuz`, yuxarı `baha`, 30%-dən çox ucuzsa `⚠`. Oxşar elan 5-dən azdırsa, hökm vermir və `Az məlumat` yazır.

Dollar və avro ilə qiymətlər Azərbaycan Mərkəzi Bankının (AMB) rəsmi məzənnəsi ilə manata çevrilir.

Bazarla nə qədər çox istifadə olunsa, bir o qədər dəqiq olur: baxdığın hər elan yaddaşa yazılır və növbəti hesablara qatılır.

## Ayarlar

<p align="center"><img src="docs/images/popup.png" alt="Bazarla ayarlar pəncərəsi" width="340"></p>

- Neçə əlavə səhifə oxunsun (0–5)
- "Normal" sayılan fərq (±3–15%)
- Yandır / söndür, yığılmış məlumatı sil

## Quraşdırma

> Chrome Web Store versiyası hazırlanır. Hələlik 1 dəqiqəyə əl ilə quraşdırmaq olar.

1. Bu səhifədə **Code → Download ZIP** düyməsini bas və ZIP-i bir qovluğa çıxar.
2. Chrome-da `chrome://extensions` ünvanını aç (Edge: `edge://extensions`).
3. Sağ yuxarıdakı **Developer mode** (Tərtibatçı rejimi) açarını yandır.
4. **Load unpacked** düyməsini bas və çıxardığın qovluğu seç.
5. Alət panelindəki 🧩 ikonuna bas və Bazarla-nı sancaqla.

Turbo.az-da istənilən axtarışı aç: qiymətlərin yanında nişanlar görünəcək.

## Məxfilik

- **Heç bir şəxsi məlumat toplanmır və heç yerə göndərilmir.** Analitika, izləmə və reklam yoxdur.
- Elanların texniki göstəriciləri (model, il, yürüş, qiymət) yalnız sənin brauzerində saxlanılır. Satıcının adı, telefonu və şəkillər saxlanılmır.
- Kənar sorğular: Turbo.az-ın özü (axtarışın növbəti səhifələri) və məzənnə üçün [cbar.az](https://www.cbar.az).

Ətraflı: [PRIVACY.md](PRIVACY.md)

## Qeydlər

- Nəticə **təxminidir**. Maşının vəziyyəti, rəngi, komplektasiyası, vuruğu və ya rənglənməsi elanda olsa da, hesaba qatılmır. Bazarla danışıq üçün başlanğıc nöqtəsidir, ekspert baxışını əvəz etmir.
- Bazarla Turbo.az ilə əlaqəli deyil və rəsmi məhsul deyil.
- Turbo.az dizaynını dəyişsə, elanlar oxunmaya bilər. Belə olsa, [issue aç](https://github.com/elseververdiyev/Bazarla/issues).
- README-dəki ekran görüntüləri saxta elanlarla hazırlanmış **demo səhifədə** çəkilib.

## Tərtibatçılar üçün

```bash
npm test               # hesablama, analizator və yaddaş testləri (node:test, asılılıq yoxdur)
npm run screenshots    # genişlənməni Chromium-a yükləyib demo səhifələrdə ekran görüntüsü çəkir (Playwright)
npm run icons          # ikonları SVG-dən yenidən yaradır
```

| Fayl | Nə edir |
|---|---|
| `lib/parse.js` | Turbo.az səhifələrindən elanları oxuyur (sinif adları + ehtiyat üsul) |
| `lib/stats.js` | Bazar qiyməti, hökm, xəbərdarlıqlar, alternativlər |
| `lib/store.js` | Yerli yaddaş və qiymət tarixçəsi |
| `content.js` | Nişanlar, izah pəncərəsi, elan paneli |
| `background.js` | AMB məzənnəsi |
| `scripts/demo.js` | Ekran görüntüləri üçün demo səhifələr |

## Müəllif

**Elsevar Verdiyev**

[![GitHub](https://img.shields.io/badge/GitHub-elseververdiyev-181717?style=flat-square&logo=github)](https://github.com/elseververdiyev)
[![LinkedIn](https://img.shields.io/badge/LinkedIn-elseververdiyev-0A66C2?style=flat-square&logo=linkedin)](https://www.linkedin.com/in/elseververdiyev/)

Digər layihələr: [Manatla](https://github.com/elseververdiyev/Manatla): xarici saytlarda qiymətin yanında manatla yekun məbləğ.

## Lisenziya

[CC BY-NC-ND 4.0](LICENSE) © Elsevar Verdiyev

- ✅ Pulsuz istifadə et və dəyişmədən paylaş. Paylaşanda müəllifi göstər.
- ❌ Kodu dəyişib öz versiyanı yaymaq, öz adınla təqdim etmək və satmaq olmaz.

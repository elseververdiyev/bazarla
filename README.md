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
| Nə qədər təklif edəcəyini bilmirsən | "Təklif edə biləcəyin qiymət" və əsaslandırması |
| Bəyəndiyin elanı hər gün yoxlayırsan | ⭐ ilə izlə: qiymət enəndə bildiriş gəlir |

## Nişanın üstünə gələndə

<p align="center"><img src="docs/images/tooltip.png" alt="Bazar qiyməti aralığı, orta qiymət və neçə elan əsasında hesablandığı" width="100%"></p>

Bazar qiymətinin aralığı, orta qiymət və hesabın neçə oxşar elana əsaslandığı görünür.

## Elan səhifəsində

<p align="center"><img src="docs/images/detail.png" alt="Elan səhifəsində Bazarla paneli" width="100%"></p>

- **Hökm və bazar aralığı:** şkalada bu elanın yeri və "oxşar elanların neçə faizindən ucuzdur".
- **Dəyər itirmə:** "Bu model ildə təxminən 8% dəyər itirir: 1 ildən sonra ~22 800 ₼."
- **Qiymət tarixçəsi:** Bazarla elanı əvvəl görübsə, qiymətin necə dəyişdiyi.
- **Qiymət trendi:** bu model üçün son həftələrin median qiyməti (kiçik qrafik) və "Son 8 həftədə −4%".
- **Xəbərdarlıqlar:** ilinə görə şübhəli dərəcədə az yürüş, bazardan çox aşağı qiymət, təkrar yerləşdirilmiş elan, uzun müddətdir satılmayan maşın, Amerika bazarı üçün yığılmış və ya vuruqlu maşın, çox sahib.
- **Daha sərfəli oxşar elanlar:** öz bazar dəyərinə görə bu elandan daha yaxşı təkliflər.
- **⭐ İzlə** və **"Bu hökm səhvdir?"** (aşağıda).

<table>
<tr>
<td width="50%"><img src="docs/images/panel-offer.png" alt="Bazarlıq təklifi, qiymət tarixçəsi və trend"></td>
<td width="50%"><img src="docs/images/panel-warning.png" alt="Amerika bazarı və vuruqlu maşın üçün xəbərdarlıqlar"></td>
</tr>
<tr>
<td>Qiymət normaldır, amma elan 34 gündür satılmır və bir dəfə endirilib: Bazarla nə qədər təklif etməyi məsləhət görür.</td>
<td>Amerika bazarı üçün yığılmış, vuruqlu maşın: oxşar elanlar azdır, Bazarla bunu açıq deyir.</td>
</tr>
</table>

## Yeni funksiyalar

- **Bazarlıq təklifi.** Bazarın aşağı həddindən başlayır; elan çoxdan satılmırsa və ya qiyməti endirilibsə, bir az da aşağı (amma aşağı həddin 93%-dən aşağı yox). Elan onsuz da ucuzdursa, göstərilmir.
- **İzləmə siyahısı (⭐).** Elan panelində və ya kartda ⭐ bas. Bazarla 6 saatdan bir həmin elanları yoxlayır: qiymət enəndə bildiriş göndərir ("Toyota Prius 2016: 24 500 → 22 900 AZN (−7%)"), elan silinibsə "satılıb / silinib" yazır.
- **Axtarışda sıralama.** Siyahının küncündə: "Sırala: Turbo.az / Ən sərfəli" və "Yalnız ucuz və normal". Səhifə yenidən yüklənmir, VIP elanlara toxunulmur, seçim yadda qalır.
- **Qiymət kalkulyatoru.** Popup-da "Qiymət hesabla": marka/model, il, mühərrik, yürüş yaz, bazar aralığını gör. Qiyməti də yazsan, hökm verir.
- **"Bu hökm səhvdir?"** Hökmlə razı deyilsənsə, qeyd et: rəy yalnız sənin brauzerində qalır və modeli yoxlamaq üçün ixraca düşür.
- **Oxşar elanların səhifələrini oxu** (ayarlarda, standart olaraq sönülü): elan səhifəsində ən yaxın 10 elanın vəziyyəti, bazarı və yanacağı da oxunur, müqayisə daha dəqiq olur.
- **Məlumatı ixrac et (JSON):** yığılmış elanlar və rəylər fayl kimi; satıcı məlumatı yoxdur.

## Necə hesablayır?

1. **Elanları oxuyur.** Açdığın axtarış səhifəsindəki elanların qiymətini, ilini, mühərrikini və yürüşünü götürür. Daha dəqiq hesab üçün eyni axtarışın növbəti 2 səhifəsini də arxa planda oxuyur (ayarlarda dəyişmək olar). Elan səhifəsində isə eyni modelin axtarışını il və mühərrik filtrləri ilə oxuyur: müqayisəyə daha çox həqiqətən oxşar maşın düşür.
2. **Təmizləyir.** Eyni maşın bir neçə dəfə yerləşdirilibsə (eyni il, mühərrik, ±1000 km), bir dəfə sayılır. 120 gündən çox görünməyən elanlar müqayisəyə düşmür (təzə elan azdırsa, köhnələr də götürülür və bu, paneldə yazılır).
3. **Oxşar maşınları seçir.** Eyni marka və model, il ±1 (az elan varsa ±2), mühərrik ±0.5 L. Amerika bazarı üçün yığılmış və ya vuruqlu maşın adi maşınla müqayisə olunmur (belə elan azdırsa, xəbərdarlıq göstərilir); bazar, vəziyyət və yanacaq bilinmirsə, elanın çəkisi azalır.
4. **Müqayisəni ədalətli edir.** İlin, yürüşün və mühərrik həcminin qiymətə təsirini öyrənir: həmin modelin elanlarından, kənar dəyərlərə davamlı (Huber) reqressiya ilə. Modelin elanı azdırsa, əmsallar markanın, sonra bütün bazarın əmsallarına tərəf çəkilir. Bazarın, vuruğun, rənglənmənin təsiri də məlumatdan öyrənilir. Sonra hər oxşar elanın qiyməti sənin baxdığın maşına "gətirilir".
5. **Bazar qiymətini tapır.** Kənar dəyərləri atır, çəkili medianı və 25–75% aralığını hesablayır. Bu elanın qiymətinin oxşar elanların neçə faizindən ucuz olduğunu (persentil) da tapır.
6. **Hökm verir.** ±7% daxilində və ya oxşar elanların ortasındadırsa (30–70%) `Normal`, ondan aşağı `ucuz`, yuxarı `baha`, 30%-dən çox ucuzsa `⚠`. Oxşar elan 5-dən azdırsa, hökm vermir və `Az məlumat` yazır.

Modelin dəqiqliyi `npm run eval` ilə ölçülür: ilk versiya ilə müqayisədə median xəta 7.6%-dən 6.4%-ə düşüb, hökm verilən elanların payı 71%-dən 76%-ə qalxıb. Ətraflı: [docs/EVAL.md](docs/EVAL.md).

Dollar və avro ilə qiymətlər Azərbaycan Mərkəzi Bankının (AMB) rəsmi məzənnəsi ilə manata çevrilir.

Bazarla nə qədər çox istifadə olunsa, bir o qədər dəqiq olur: baxdığın hər elan yaddaşa yazılır və növbəti hesablara qatılır.

## Popup: ayarlar, izləmə, kalkulyator

<table>
<tr>
<td><img src="docs/images/popup.png" alt="Bazarla ayarlar pəncərəsi" width="260"></td>
<td><img src="docs/images/popup-watch.png" alt="İzləmə siyahısı" width="260"></td>
<td><img src="docs/images/popup-calc.png" alt="Qiymət kalkulyatoru" width="260"></td>
</tr>
</table>

- Neçə əlavə səhifə oxunsun (0–5), oxşar elanların səhifələri oxunsunmu
- "Normal" sayılan fərq (±3–15%)
- İzləmə siyahısı: qiymət, dəyişiklik, "satılıb / silinib", "Yoxla" düyməsi
- Qiymət kalkulyatoru
- Yandır / söndür, məlumatı ixrac et, yığılmış məlumatı sil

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
- İzləmə siyahısı, rəylər və ayarlar da yalnız sənin brauzerində saxlanılır.
- Kənar sorğular yalnız Turbo.az-ın özünə (axtarışın növbəti səhifələri, elan səhifəsində filtrli axtarış, ayarda yandırılıbsa oxşar elanların səhifələri, izlədiyin elanların arxa planda yoxlanması) və məzənnə üçün [cbar.az](https://www.cbar.az)-a (ehtiyat: open.er-api.com) gedir.
- Turbo.az-a hörmət: sorğular bir-bir, aralarında fasilə ilə gedir, nəticələr yaddaşda saxlanılır.

Ətraflı: [PRIVACY.md](PRIVACY.md)

## Qeydlər

- Nəticə **təxminidir**. Bazar, vuruq, rənglənmə və yanacaq elan səhifəsində yazılıbsa, nəzərə alınır; rəng, komplektasiya və real texniki vəziyyət isə yox. Bazarla danışıq üçün başlanğıc nöqtəsidir, ekspert baxışını əvəz etmir.
- Bazarla Turbo.az ilə əlaqəli deyil və rəsmi məhsul deyil.
- Turbo.az dizaynını dəyişsə, elanlar oxunmaya bilər. Belə olsa, [issue aç](https://github.com/elseververdiyev/Bazarla/issues).
- README-dəki ekran görüntüləri saxta elanlarla hazırlanmış **demo səhifədə** çəkilib.

## Tərtibatçılar üçün

```bash
npm test               # hesablama, analizator və yaddaş testləri (node:test, asılılıq yoxdur)
npm run eval           # modelin dəqiqliyi: sintetik bazarda leave-one-out (MdAPE, əhatə, hökm dəqiqliyi)
node scripts/eval.js bazarla-export-2026-12-10.json --variant=v1,current   # öz ixrac faylınla
npm run screenshots    # genişlənməni Chromium-a yükləyib demo səhifələrdə ekran görüntüsü çəkir (Playwright)
npm run icons          # ikonları SVG-dən yenidən yaradır
```

| Fayl | Nə edir |
|---|---|
| `lib/parse.js` | Turbo.az səhifələrindən elanları və xüsusiyyətləri oxuyur (sinif adları + ehtiyat üsul); DOM-suz yüngül parser |
| `lib/stats.js` | Bazar qiyməti, hökm, persentil, xəbərdarlıqlar, alternativlər, bazarlıq təklifi, trend, dəyər itirmə, kalkulyator |
| `lib/store.js` | Yerli yaddaş, qiymət tarixçəsi, köhnə qeydlərin silinməsi, ixrac |
| `lib/url.js` | Elan səhifəsi üçün il/mühərrik filtrli axtarış ünvanı, filtrin işlədiyinin yoxlanması |
| `lib/watch.js` | İzləmə siyahısı: əlavə/çıxar, yoxlama nəticəsi, bildiriş mətni |
| `content.js` | Nişanlar, izah pəncərəsi, elan paneli, sıralama, ⭐, rəy |
| `background.js` | AMB məzənnəsi, izləmə siyahısının arxa planda yoxlanması və bildirişlər |
| `popup.*` | Ayarlar, izləmə siyahısı, qiymət kalkulyatoru, ixrac |
| `scripts/eval.js` | Modelin dəqiqliyini ölçür (sintetik və ya ixrac edilmiş məlumatda), rəy hesabatı |
| `scripts/demo.js`, `scripts/screenshots.js` | Ekran görüntüləri üçün demo səhifələr və onların çəkilməsi |
| `test/fixtures/synthetic.js` | Sintetik bazar: "həqiqi" qiyməti məlum olan saxta elanlar (eval və testlər üçün) |
| `test/fixtures/minidom.js` | Testlər üçün kiçik DOM (HTML parçalarından parser testləri) |
| `docs/EVAL.md` | Model dəyişikliklərinin ölçülməsi: metodika və nəticələr |

## Müəllif

**Elsevar Verdiyev**

[![GitHub](https://img.shields.io/badge/GitHub-elseververdiyev-181717?style=flat-square&logo=github)](https://github.com/elseververdiyev)
[![LinkedIn](https://img.shields.io/badge/LinkedIn-elseververdiyev-0A66C2?style=flat-square&logo=linkedin)](https://www.linkedin.com/in/elseververdiyev/)

Digər layihələr: [Manatla](https://github.com/elseververdiyev/Manatla): xarici saytlarda qiymətin yanında manatla yekun məbləğ.

## Lisenziya

[CC BY-NC-ND 4.0](LICENSE) © Elsevar Verdiyev

- ✅ Pulsuz istifadə et və dəyişmədən paylaş. Paylaşanda müəllifi göstər.
- ❌ Kodu dəyişib öz versiyanı yaymaq, öz adınla təqdim etmək və satmaq olmaz.

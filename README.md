<p align="center">
  <img src="docs/images/hero.png" alt="Bazarla: Turbo.az-da hər elanın yanında bazar qiyməti və hökm" width="100%">
</p>

<p align="center">
  <a href="https://github.com/elseververdiyev/Bazarla/archive/refs/heads/main.zip"><img alt="Yüklə" src="https://img.shields.io/badge/Y%C3%BCkl%C9%99-ZIP-1f4fd6?style=for-the-badge"></a>
  <img alt="Chrome, Edge, Brave" src="https://img.shields.io/badge/Chrome%20%C2%B7%20Edge%20%C2%B7%20Brave-Manifest%20V3-11297a?style=for-the-badge">
  <img alt="Versiya 2.0.0" src="https://img.shields.io/badge/Versiya-2.0.0-12703c?style=for-the-badge">
  <a href="LICENSE"><img alt="CC BY-NC-ND 4.0 lisenziya" src="https://img.shields.io/badge/Lisenziya-CC%20BY--NC--ND%204.0-6b7484?style=for-the-badge"></a>
</p>

# Bazarla

**Turbo.az-da maşın baxırsan? Bazarla hər elanın yanında deyir: bu qiymət ucuzdur, bahadır, yoxsa normaldır. Oxşar maşınlarla müqayisə artıq hesablanıb.**

Maşın almaq ən böyük xərclərdən biridir, amma qiymətin düzgün olub-olmadığını hamı gözəyarı yoxlayır: on elan açırsan, ili və yürüşü yadda saxlamağa çalışırsan, "bu bahadır deyəsən" deyirsən. Bazarla bu müqayisəni sənin yerinə edir: səhifəni açırsan və hökmü dərhal görürsən.

## Niyə lazımdır?

| Bazarla olmadan | Bazarla ilə |
|---|---|
| Onlarla elanı bir-bir açıb müqayisə edirsən | Hər qiymətin yanında hökm hazırdır: `14% ucuz`, `Normal`, `19% baha` |
| İli fərqli olan maşınları necə müqayisə edəcəyini bilmirsən | Hər elan sənin maşının ilinə və yürüşünə "gətirilib" müqayisə olunur |
| Satıcı qiyməti endiribmi, bilmirsən | Qiymət tarixçəsi: nə vaxt, nə qədər endirilib |
| Çox ucuz elana sevinirsən | `40% ucuz ⚠`: şübhəli dərəcədə ucuz elan ayrıca işarələnir |
| Nə qədər təklif edəcəyini bilmirsən | "Təklif edə biləcəyin qiymət" və əsaslandırması |
| Bəyəndiyin elanı hər gün yoxlayırsan | ⭐ ilə izlə: qiymət enəndə bildiriş gəlir |

## Axtarışda: hər elanın yanında hökm

Axtarış nəticələrində hər qiymətin yanında rəngli nişan çıxır: yaşıl `ucuz`, boz `Normal`, qırmızı `baha`, narıncı `⚠` şübhəli. Hesab üçün kifayət qədər oxşar elan yoxdursa, `Az məlumat` yazılır: səhv hökmdən heç hökm yaxşıdır.

<p align="center"><img src="docs/images/listing.png" alt="Axtarış nəticələrində hər elanın yanında Bazarla nişanı" width="100%"></p>

Siyahının küncündə əlavə idarəetmə var:

- **Sırala: Turbo.az / Ən sərfəli.** Elanları öz bazar dəyərinə görə ən sərfəlidən başlayaraq düzür. Səhifə yenidən yüklənmir, VIP elanlara toxunulmur, seçim yadda qalır.
- **Yalnız ucuz və normal.** Bahalı elanları gizlədir.
- **⭐** hər kartda: elanı izləmə siyahısına at.

### Nişanın üstünə gələndə

<p align="center"><img src="docs/images/tooltip.png" alt="Bazar qiyməti aralığı, orta qiymət və neçə elan əsasında hesablandığı" width="100%"></p>

Bazar qiymətinin aralığı, orta qiymət, bu elanın qiyməti və hesabın neçə oxşar elana əsaslandığı görünür. Hansı düzəlişlərin edildiyi də yazılır (məsələn, "il ±1 · il, yürüş və mühərrikə görə düzəliş edilib").

## Hökm necə verilir?

<p align="center"><img src="docs/images/verdict.png" alt="Hökm şkalası: şübhəli ucuz, ucuz, normal, baha" width="100%"></p>

Bazarla elanın qiymətini bazar ortası ilə müqayisə edir. Amma "bazar ortası" sadə orta deyil: hər oxşar elanın qiyməti əvvəlcə **sənin baxdığın maşının ilinə, yürüşünə və mühərrikinə gətirilir**. Yəni 2017-ci il, 98 000 km-lik Prius 2016-cı il, 145 000 km-lik Prius ilə birbaşa yox, "o maşın 2016 və 145 000 km olsaydı nə qədər olardı" sualı ilə müqayisə olunur.

| Hökm | Şərt | Nə deməkdir |
|---|---|---|
| `● 15% ucuz` | bazardan 7%-dən çox aşağı və oxşar elanların ucuz 30%-ində | Yaxşı təklifdir, tez bax |
| `● Normal` | ±7% daxilində və ya oxşar elanların 30–70%-i arasında | Bazar qiymətidir |
| `● 19% baha` | bazardan 7%-dən çox yuxarı və oxşar elanların baha 30%-ində | Bazarlıq et və ya başqasına bax |
| `● 41% ucuz ⚠` | bazardan 30%-dən çox aşağı | Şübhəlidir: vuruq, sənəd problemi, fırıldaq ola bilər |
| `Az məlumat` | oxşar elan 5-dən azdır | Hökm verilmir |

"Normal" həddi popup-da ±3% ilə ±15% arasında dəyişdirilə bilər.

## Elan səhifəsində: tam analiz

<p align="center"><img src="docs/images/detail.png" alt="Elan səhifəsində Bazarla paneli" width="100%"></p>

Elanı açanda sağ tərəfdə Bazarla paneli çıxır:

- **Hökm və bazar aralığı.** Şkalada bu elanın yeri və "oxşar elanların neçə faizindən ucuzdur".
- **Dəyər itirmə.** "Bu model ildə təxminən 8% dəyər itirir: 1 ildən sonra ~22 800 ₼."
- **Qiymət tarixçəsi.** Bazarla elanı əvvəl görübsə, qiymətin necə dəyişdiyi.
- **Qiymət trendi.** Bu model üçün son həftələrin median qiyməti (kiçik qrafik) və "Son 8 həftədə −4%".
- **Xəbərdarlıqlar.** İlinə görə şübhəli dərəcədə az yürüş, bazardan çox aşağı qiymət, təkrar yerləşdirilmiş elan, uzun müddətdir satılmayan maşın, Amerika bazarı üçün yığılmış və ya vuruqlu maşın, çox sahib.
- **Daha sərfəli oxşar elanlar.** Öz bazar dəyərinə görə bu elandan daha yaxşı təkliflər.
- **⭐ İzlə** və **"Bu hökm səhvdir?"** düymələri.

<table>
<tr>
<td width="50%"><img src="docs/images/panel-offer.png" alt="Bazarlıq təklifi, qiymət tarixçəsi və trend"></td>
<td width="50%"><img src="docs/images/panel-warning.png" alt="Amerika bazarı və vuruqlu maşın üçün xəbərdarlıqlar"></td>
</tr>
<tr>
<td><b>Bazarlıq təklifi.</b> Qiymət normaldır, amma elan 34 gündür satılmır və bir dəfə endirilib: Bazarla nə qədər təklif etməyi məsləhət görür.</td>
<td><b>Xəbərdarlıqlar.</b> Amerika bazarı üçün yığılmış, vuruqlu maşın: oxşar elanlar azdır, Bazarla bunu açıq deyir.</td>
</tr>
</table>

## Bütün funksiyalar

| | Funksiya | Necə işləyir |
|---|---|---|
| 🏷️ | **Hər elanda hökm** | Axtarışda və elan səhifəsində `ucuz / Normal / baha / ⚠` nişanı |
| 💬 | **Bazarlıq təklifi** | Bazarın aşağı həddindən başlayır; elan çoxdan satılmırsa və ya qiyməti endirilibsə, bir az da aşağı (amma aşağı həddin 93%-dən aşağı yox). Elan onsuz da ucuzdursa, göstərilmir |
| ⭐ | **İzləmə siyahısı** | Panel və ya kartda ⭐ bas. Bazarla 6 saatdan bir yoxlayır: qiymət enəndə bildiriş gəlir ("Toyota Prius 2016: 24 500 → 22 900 AZN (−7%)"), elan silinibsə "satılıb / silinib" yazır |
| 📉 | **Qiymət tarixçəsi və trend** | Elanın əvvəlki qiymətləri və modelin son həftələrdəki median qiyməti |
| ↕️ | **Axtarışda sıralama** | "Sırala: Turbo.az / Ən sərfəli" və "Yalnız ucuz və normal" |
| 🧮 | **Qiymət kalkulyatoru** | Popup-da marka/model, il, mühərrik, yürüş yaz, bazar aralığını gör. Qiyməti də yazsan, hökm verir |
| 🙋 | **"Bu hökm səhvdir?"** | Hökmlə razı deyilsənsə, qeyd et: rəy yalnız sənin brauzerində qalır və modeli yoxlamaq üçün ixraca düşür |
| 🔎 | **Oxşar elanların səhifələri** | Ayarlarda, standart olaraq sönülü: ən yaxın 10 elanın vəziyyəti, bazarı və yanacağı da oxunur, müqayisə daha dəqiq olur |
| 💾 | **İxrac (JSON)** | Yığılmış elanlar və rəylər fayl kimi; satıcı məlumatı yoxdur |

## Necə hesablayır?

<p align="center"><img src="docs/images/how.png" alt="Hesablama: elanları oxuyur → təmizləyir → oxşarları seçir → müqayisə edir → bazar qiyməti → hökm" width="100%"></p>

1. **Elanları oxuyur.** Açdığın axtarış səhifəsindəki elanların qiymətini, ilini, mühərrikini və yürüşünü götürür. Daha dəqiq hesab üçün eyni axtarışın növbəti 2 səhifəsini də arxa planda oxuyur (ayarlarda 0–5 arası dəyişmək olar). Elan səhifəsində isə eyni modelin axtarışını il və mühərrik filtrləri ilə oxuyur: müqayisəyə daha çox həqiqətən oxşar maşın düşür.
2. **Təmizləyir.** Eyni maşın bir neçə dəfə yerləşdirilibsə (eyni il, mühərrik, ±1000 km), bir dəfə sayılır. 120 gündən çox görünməyən elanlar müqayisəyə düşmür (təzə elan azdırsa, köhnələr də götürülür və bu, paneldə yazılır).
3. **Oxşar maşınları seçir.** Eyni marka və model, il ±1 (az elan varsa ±2), mühərrik ±0.5 L. Amerika bazarı üçün yığılmış və ya vuruqlu maşın adi maşınla müqayisə olunmur (belə elan azdırsa, xəbərdarlıq göstərilir); bazar, vəziyyət və yanacaq bilinmirsə, elanın çəkisi azalır.
4. **Müqayisəni ədalətli edir.** İlin, yürüşün və mühərrik həcminin qiymətə təsirini öyrənir: həmin modelin elanlarından, kənar dəyərlərə davamlı (Huber) reqressiya ilə. Modelin elanı azdırsa, əmsallar markanın, sonra bütün bazarın əmsallarına tərəf çəkilir. Bazarın, vuruğun, rənglənmənin təsiri də məlumatdan öyrənilir. Sonra hər oxşar elanın qiyməti sənin baxdığın maşına "gətirilir".
5. **Bazar qiymətini tapır.** Kənar dəyərləri atır, çəkili medianı və 25–75% aralığını hesablayır. Bu elanın qiymətinin oxşar elanların neçə faizindən ucuz olduğunu (persentil) da tapır.
6. **Hökm verir.** ±7% daxilində və ya oxşar elanların ortasındadırsa (30–70%) `Normal`, ondan aşağı `ucuz`, yuxarı `baha`, 30%-dən çox ucuzsa `⚠`. Oxşar elan 5-dən azdırsa, hökm vermir və `Az məlumat` yazır.

Dollar və avro ilə qiymətlər Azərbaycan Mərkəzi Bankının (AMB) rəsmi məzənnəsi ilə manata çevrilir.

> 💡 Bazarla nə qədər çox istifadə olunsa, bir o qədər dəqiq olur: baxdığın hər elan yaddaşa yazılır və növbəti hesablara qatılır.

## Nə qədər dəqiqdir?

<p align="center"><img src="docs/images/accuracy.png" alt="Dəqiqlik: v1 ilə v2.0.0 müqayisəsi" width="100%"></p>

Modeldəki hər dəyişiklik `npm run eval` ilə ölçülür: hər elan üçün bazar qiyməti qalan elanlarla hesablanır və elanın öz qiyməti ilə müqayisə olunur (leave-one-out). Dəqiqliyi yaxşılaşdırmayan dəyişikliklər geri qaytarılır, uğursuz cəhdlər də qeyd olunur.

| Metrik | v1 | v2.0.0 |
|---|---|---|
| Median xəta (MdAPE) | 7.56% | **6.38%** |
| Həqiqi dəyərə görə xəta (MdAPE\*) | 4.89% | **3.73%** |
| Hökm verilən elanların payı (əhatə) | 71.0% | **75.7%** |
| Hökm düz / tərs | 80.3% / 6.0% | **84.9% / 5.1%** |

Ölçmə sintetik bazarda aparılıb (10 dəst, 4 645 elan; "həqiqi" qiyməti məlum olan saxta elanlar). Metodika, bütün mərhələlər və real ixracla yoxlama: [docs/EVAL.md](docs/EVAL.md).

## Popup: ayarlar, izləmə, kalkulyator

<table>
<tr>
<td align="center"><img src="docs/images/popup.png" alt="Bazarla ayarlar pəncərəsi" width="260"></td>
<td align="center"><img src="docs/images/popup-watch.png" alt="İzləmə siyahısı" width="260"></td>
<td align="center"><img src="docs/images/popup-calc.png" alt="Qiymət kalkulyatoru" width="260"></td>
</tr>
<tr>
<td align="center"><b>Ayarlar</b></td>
<td align="center"><b>İzləmə siyahısı</b></td>
<td align="center"><b>Qiymət kalkulyatoru</b></td>
</tr>
</table>

- **Əlavə səhifələr.** Neçə əlavə axtarış səhifəsi oxunsun (0–5), oxşar elanların səhifələri oxunsunmu.
- **"Normal" həddi.** Hansı fərq normal sayılsın (±3–15%).
- **İzləmə siyahısı.** Qiymət, dəyişiklik, "satılıb / silinib", "Yoxla" düyməsi.
- **Qiymət kalkulyatoru.** Elan açmadan istənilən maşının bazar qiymətini hesabla.
- **Məlumat.** Yandır / söndür, məlumatı ixrac et, yığılmış məlumatı sil.

## Quraşdırma

> Chrome Web Store versiyası hazırlanır. Hələlik 1 dəqiqəyə əl ilə quraşdırmaq olar.

1. Yuxarıdakı [**Yüklə**](https://github.com/elseververdiyev/Bazarla/archive/refs/heads/main.zip) düyməsini (və ya bu səhifədə **Code → Download ZIP**) bas və ZIP-i bir qovluğa çıxar.
2. Chrome-da `chrome://extensions` ünvanını aç (Edge: `edge://extensions`).
3. Sağ yuxarıdakı **Developer mode** (Tərtibatçı rejimi) açarını yandır.
4. **Load unpacked** düyməsini bas və çıxardığın qovluğu seç (içində `manifest.json` olan qovluğu).
5. Alət panelindəki 🧩 ikonuna bas və Bazarla-nı sancaqla.

Hazırdır. Turbo.az-da istənilən axtarışı aç: qiymətlərin yanında nişanlar görünəcək.

<details>
<summary>Yeniləmək necə olur?</summary>

Yeni versiyanın ZIP-ini yüklə və köhnə qovluğun üzərinə yaz. Sonra `chrome://extensions` səhifəsində Bazarla kartındakı ⟳ düyməsini bas. Ayarların, izləmə siyahın və yığılmış məlumat yerində qalır.
</details>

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
- README-dəki ekran görüntüləri saxta elanlarla hazırlanmış **demo səhifədə** çəkilib; qrafiklərdəki rəqəmlər nümunədir.

## Təklif və xətalar

Hökm səhv çıxdı, yeni funksiya istəyirsən və ya xəta tapdın? [Issue aç](https://github.com/elseververdiyev/Bazarla/issues), birlikdə baxaq. Hökmlə razı deyilsənsə, paneldəki **"Bu hökm səhvdir?"** düyməsi ilə qeyd edib ixrac faylını da əlavə edə bilərsən.

## Tərtibatçılar üçün

```bash
npm test               # hesablama, analizator və yaddaş testləri (node:test, asılılıq yoxdur)
npm run eval           # modelin dəqiqliyi: sintetik bazarda leave-one-out (MdAPE, əhatə, hökm dəqiqliyi)
node scripts/eval.js bazarla-export-2026-12-10.json --variant=v1,current   # öz ixrac faylınla
npm run screenshots    # genişlənməni Chromium-a yükləyib demo səhifələrdə ekran görüntüsü çəkir (Playwright)
npm run readme-art     # README qrafiklərini yaradır: hero, hesablama, hökm şkalası, dəqiqlik (Playwright)
npm run icons          # ikonları SVG-dən yenidən yaradır
```

<details>
<summary>Fayllar və nə etdikləri</summary>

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
| `scripts/readme-art.js` | README qrafikləri (hero, hesablama addımları, hökm şkalası, dəqiqlik) |
| `test/fixtures/synthetic.js` | Sintetik bazar: "həqiqi" qiyməti məlum olan saxta elanlar (eval və testlər üçün) |
| `test/fixtures/minidom.js` | Testlər üçün kiçik DOM (HTML parçalarından parser testləri) |
| `docs/EVAL.md` | Model dəyişikliklərinin ölçülməsi: metodika və nəticələr |
</details>

## Müəllif

**Elsevar Verdiyev**

[![GitHub](https://img.shields.io/badge/GitHub-elseververdiyev-181717?style=flat-square&logo=github)](https://github.com/elseververdiyev)
[![LinkedIn](https://img.shields.io/badge/LinkedIn-elseververdiyev-0A66C2?style=flat-square&logo=linkedin)](https://www.linkedin.com/in/elseververdiyev/)

Digər layihələr: [**Manatla**](https://github.com/elseververdiyev/Manatla): xarici saytlarda qiymətin yanında manatla yekun məbləğ (məzənnə və karqo daxil).

## Lisenziya

[CC BY-NC-ND 4.0](LICENSE) © Elsevar Verdiyev

- ✅ Pulsuz istifadə et və dəyişmədən paylaş. Paylaşanda müəllifi göstər.
- ❌ Kodu dəyişib öz versiyanı yaymaq, öz adınla təqdim etmək və satmaq olmaz.

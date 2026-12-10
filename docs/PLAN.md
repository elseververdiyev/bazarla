# Bazarla v2: dəqiqlik və yeni funksiyalar planı

> **Claude Code üçün başlanğıc əmri** (chat-a yapışdır):
>
> `docs/PLAN.md faylını tam oxu və mərhələləri ardıcıl icra et. Hər mərhələdən sonra npm test işlət, keçirsə commit + push et, sonra növbəti mərhələyə keç.`

Bu sənəd Bazarla genişlənməsinin növbəti versiyası üçün iş planıdır. Mərhələlər prioritet sırası ilə düzülüb: əvvəl **ölçmə**, sonra **dəqiqlik**, ən sonda **yeni funksiyalar**. Hər mərhələ ayrıca commit olmalıdır.

---

## 0. Ümumi qaydalar (bütün mərhələlər üçün)

1. **Əvvəl oxu.** Başlamazdan əvvəl bu faylları tam oxu: `manifest.json`, `background.js`, `content.js`, `popup.html`, `popup.js`, `popup.css`, `content.css`, `lib/parse.js`, `lib/stats.js`, `lib/store.js`, `test/*.test.js`, `scripts/demo.js`, `README.md`, `PRIVACY.md`.
2. **Dil.** İstifadəçiyə görünən bütün mətnlər Azərbaycan dilindədir və mövcud üsluba uyğun olmalıdır. Kod şərhləri də Azərbaycan dilində yazılır, mövcud fayllardakı kimi.
3. **Asılılıq yoxdur.** Genişlənmənin özündə kənar kitabxana olmur. Testlər `node:test` ilə yazılır. `lib/*.js` faylları təmiz funksiyalar olaraq qalır: DOM və `chrome` API-dən asılı olmur, Node-da test oluna bilir.
4. **Məxfilik vədi pozulmur.**
   - Heç bir məlumat Bazarla-ya məxsus serverə göndərilmir. Belə server yoxdur və olmayacaq.
   - Satıcının adı, telefonu, şəkillər saxlanılmır.
   - Yeni kənar sorğu əlavə olunursa (məsələn, izləmə siyahısı üçün arxa planda yoxlama), bu `PRIVACY.md` və `README.md`-də açıq yazılmalıdır.
5. **Turbo.az-a hörmət.** Sorğular arasında ən azı mövcud `FETCH_GAP_MS` qədər fasilə olmalıdır. Keşdən istifadə et, bir səhifə açılışında sorğuların sayını məhdudlaşdır. Paralel sorğu atma.
6. **Yaddaş sxemi.** Qeydlərin formatı dəyişirsə, `chrome.storage.local`-da `schemaVersion` saxla və köhnə məlumatı itirmədən miqrasiya et. Miqrasiya üçün test yaz.
7. **Testlər.** Hər mərhələnin sonunda `npm test` tam keçməlidir. Yeni məntiq üçün test yaz.
8. **Git.**
   - Hər mərhələ ayrıca commit olur. Mesaj Azərbaycan dilində, qısa və konkret yazılır (mövcud commit-lərə bax).
   - Commit-dən sonra `git push` et.
   - Commit mesajına `Co-Authored-By`, "Generated with Claude Code" və ya buna bənzər **heç bir** qeyd yazma.
9. **Qeyri-müəyyən məqam varsa** (məsələn, Turbo.az-ın filtr parametrinin adı), təxmin etmə: real səhifəni yoxla. Yoxlamaq mümkün deyilsə, kodu elə yaz ki, sınmasın, və bunu istifadəçiyə de.

---

## Mərhələ 1. Dəqiqliyi ölçmək (eval)

**Niyə:** Hazırda modelə edilən dəyişikliyin nəticəni yaxşılaşdırıb-yaxşılaşdırmadığını bilmək mümkün deyil. Sonrakı bütün mərhələlər bu ölçü ilə yoxlanılacaq.

### 1.1 Məlumatı ixrac etmək

- `popup.html` / `popup.js`: "Məlumatı ixrac et (JSON)" düyməsi əlavə et. Düymə `listings` açarındakı bütün qeydləri `bazarla-export-YYYY-MM-DD.json` faylı kimi yükləyir.
- Faylda şəxsi məlumat yoxdur (onsuz da saxlanılmır), amma ixrac kodunda da yalnız bilinən sahələri götür (ağ siyahı).

### 1.2 `scripts/eval.js`

```
node scripts/eval.js <export.json> [--variant=baseline]
```

- **Leave-one-out:** hər qeyd üçün `estimate(qeyd, qalan_qeydlər, rates)` çağır, `fair` dəyərini qeydin öz qiyməti ilə müqayisə et.
- **Çıxış metrikləri:**
  - MdAPE (median mütləq faiz xətası),
  - MAPE,
  - əhatə (neçə faiz elana hökm verilə bildi, yəni `ok: true`),
  - hökmlərin paylanması (ucuz / normal / baha / şübhəli).
- Nəticəni model üzrə (top 10 ən çox elanı olan model) və ümumi göstər.
- Məzənnə: ixrac faylında saxlanılan məzənnəni, ya da `--usd=1.7 --eur=…` parametrlərini götür.
- `--variant` parametri ilə `stats.js`-ə fərqli `opts` ötürmək mümkün olsun. Sonrakı mərhələlərdə köhnə və yeni üsulu yan-yana müqayisə etmək üçün lazımdır.

### 1.3 Sintetik məlumat

- `test/fixtures/synthetic.js`: məlum qanunla (məsələn, `log p = a + 0.08·il − 0.012·km/1e4 + səs-küy`) bir neçə model üçün 300–500 qeyd yaradan generator yaz.
- Bu generator həm testlərdə, həm də `eval.js`-in işlədiyini yoxlamaq üçün istifadə olunur. Real ixrac olmadan da metrik hesablanmalıdır.
- `npm run eval` skripti: sintetik məlumatla eval işlədir.

**Qəbul meyarı:** `npm run eval` baseline metrikləri çap edir. Bu rəqəmləri `docs/EVAL.md`-yə yaz: sonrakı mərhələlər onunla müqayisə olunacaq.

---

## Mərhələ 2. Köhnə məlumat və dublikatlar

### 2.1 Köhnə qeydlər

**Problem:** `lib/store.js`-dəki `prune` yalnız say limitinə (6000) baxır. Aylarla əvvəl satılmış maşın hələ də bazar qiymətinə qatılır.

- `stats.js`: müqayisə zamanı `lastSeen` 120 gündən köhnə olan qeydləri atla. Rəqəm `DEFAULTS.maxAgeDays` kimi saxlanılır.
- Atmaqla yanaşı çəki də ver: `w = exp(−yaş_gün / 60)`. Median və kvartillər **çəkili** hesablanır. Bunun üçün `weightedQuantile` funksiyası yaz və test et.
- `store.js` `prune`: 180 gündən köhnə qeydləri sil (izləmə siyahısındakılar istisna, bax Mərhələ 6.1).

### 2.2 Dublikatlar

**Problem:** `flags()` eyni maşının təkrar yerləşdirildiyini tapır, amma `estimate()` onları ayrı-ayrı sayır. Eyni maşın 3 dəfə yerləşdiriləndə median ona tərəf çəkilir.

- `stats.js`-də `dedupe(records)` funksiyası yaz. Eyni `key`, eyni `year`, ±0.1 L `engine`, ±1000 km `km` olan qeydlər bir qrupdur. Qrupdan ən təzə (`lastSeen`) qeyd saxlanılır.
- `km` məlum deyilsə, dublikat sayılmır.
- `estimate()` müqayisədən əvvəl `dedupe` çağırır. Hədəf elanın öz dublikatları da müqayisədən çıxarılır.

**Qəbul meyarı:** testlər əlavə olunub. Eval-da MdAPE pisləşməyib. Nəticə `docs/EVAL.md`-yə yazılıb.

---

## Mərhələ 3. Hədəfli axtarış

**Problem:** elan səhifəsində `content.js` `runDetail()` model linkini açır (bütün illər) və 3 səhifə oxuyur. Bu səhifələrin çoxu uyğun gəlməyən illərdir.

- Turbo.az-ın axtarış filtr parametrlərini **real səhifədən** müəyyən et. Bunun üçün saytda il, mühərrik həcmi və s. ilə filtr seç və URL-dəki `q[...]` parametrlərinə bax. Təxmin etmə.
- Elan səhifəsində model linkinə bu parametrləri əlavə et:
  - il: hədəf ±2,
  - mühərrik həcmi: ±0.2 L (parametr varsa).
- `lib/parse.js`-də (və ya yeni `lib/url.js`-də) təmiz funksiya: `targetedSearchUrl(baseUrl, rec)`. Onun üçün test yaz.
- Hədəfli axtarış nəticəsi 5 elandan azdırsa, mövcud üsula (bütün model) qayıt.
- Siyahı səhifəsində dəyişiklik lazım deyil: istifadəçinin öz filtri qalır.

**Qəbul meyarı:** elan səhifəsində müqayisəyə yararlı elanların sayı artır. Bunu demo və ya real səhifədə yoxla və nəticəni istifadəçiyə de.

---

## Mərhələ 4. Elanın əlavə xüsusiyyətləri

**Niyə:** Azərbaycan bazarında qiymətə ən güclü təsir edən amillərdən bəziləri hazırda heç oxunmur.

### 4.1 Oxumaq (`lib/parse.js`)

`LABELS`-ə əlavə et. Etiket mətnlərini real elan səhifəsindən yoxla:

| Sahə | Etiket (təxmini) | Normallaşdırılmış dəyər |
|---|---|---|
| `market` | Hansı bazar üçün yığılıb | `us`, `eu`, `kr`, `ae` (Dubay), `ru`, `jp`, `cn`, `other` |
| `damaged` | Vəziyyəti (vuruğu var/yoxdur) | `true` / `false` / `null` |
| `painted` | Vəziyyəti (rənglənib) | `true` / `false` / `null` |
| `fuel` | Yanacaq növü və ya Mühərrik sahəsinin içi | `petrol`, `diesel`, `hybrid`, `electric`, `gas`, `plugin` |
| `gearbox` | Sürətlər qutusu | `auto`, `manual`, `robot`, `cvt` |
| `drive` | Ötürücü | `fwd`, `rwd`, `awd` |
| `body` | Ban növü | sərbəst mətn, kiçik hərflə |
| `isNew` | Yeni | `true` / `false` |
| `owners` | Sahiblər | rəqəm |
| `hp` | Mühərrik (məs. "2.0 L/150 a.g./Benzin") | rəqəm |

- Bəzi sahələr bir sətirdə birləşmiş ola bilər. Məsələn, Mühərrik sahəsi: "1.8 L / 99 a.g. / Hibrid". Parser bunu da açmalıdır.
- Hər sahə üçün `test/parse.test.js`-də HTML parçası ilə test yaz.
- `store.js` `mergeRecord`: bu sahələr siyahı kartında yoxdur. Elan səhifəsindən gələn dəyər sonra siyahı kartından gələn boş dəyərlə **silinməməlidir**. Mövcud `['engine','km','city','url']` siyahısını genişləndir.
- Siyahı kartında bunlardan hansısa görünürsə (məsələn, "Yeni" nişanı), oradan da oxu.

### 4.2 Müqayisədə istifadə (`lib/stats.js`)

Problem budur: müqayisə olunan elanların çoxunda bu sahələr **məlum deyil**, çünki onlar yalnız siyahıdan oxunub. Ona görə:

- **Sərt filtr** yalnız hər iki tərəfdə dəyər məlum olanda tətbiq olunur:
  - `isNew` fərqlidirsə: müqayisə etmə.
  - `fuel` fərqlidirsə (hibrid ↔ benzin): müqayisə etmə.
  - `market` biri `us`, digəri deyilsə: müqayisə etmə.
  - `damaged` fərqlidirsə: müqayisə etmə.
- **Bilinməyən dəyər** uyğun sayılır, amma çəkisi azaldılır (məsələn, ×0.7). Bu əmsalı eval ilə seç.
- **Hədəf elanın özü** vuruqlu və ya Amerika bazarı üçündürsə və müqayisə üçün kifayət qədər uyğun elan yoxdursa, hökmü ver, amma aydın xəbərdarlıq göstər: "Bu maşın Amerika bazarı üçündür; bu cür elanlar adətən 20–30% ucuz olur, müqayisədə az belə elan var."
- `flags()`-a yeni xəbərdarlıqlar: `market: us` (vuruqlu ola bilər, VIN yoxla), `damaged: true`, `owners >= 3`.

### 4.3 Komparatorların xüsusiyyətlərini oxumaq (ayar, standart olaraq söndürülü)

- Ayarlarda "Oxşar elanların səhifələrini də oxu (daha dəqiq, daha yavaş)" açarı.
- Yandırılanda elan səhifəsində ən yaxın 10 komparatorun elan səhifəsini ardıcıl oxu (sorğular arası fasilə ≥ `FETCH_GAP_MS`). Nəticələri yaddaşa yaz və keşlə: eyni elanı 7 gün ərzində yenidən oxuma.
- Bir səhifə açılışında 10 sorğudan çox olmasın.

**Qəbul meyarı:** parser testləri keçir. Eval-da (xüsusiyyətləri olan sintetik məlumatla) MdAPE yaxşılaşır. Panel yeni xəbərdarlıqları göstərir.

---

## Mərhələ 5. Statistik modelin gücləndirilməsi

Hər alt bəndi **ayrıca** et və eval ilə yoxla. MdAPE yaxşılaşmırsa, dəyişikliyi geri qaytar və nəticəni `docs/EVAL.md`-yə yaz (uğursuz cəhd də qeyd olunur).

### 5.1 Kənar dəyərlərə davamlı reqressiya
`fitCoefs` hazırda adi OLS-dir. Onu Huber çəkili IRLS ilə əvəz et: 5–10 iterasiya, eyni 3×3 sistemi çəkilərlə. Alternativ: əvvəl ilkin fit, qalıqlarda IQR filtri, sonra təkrar fit.

### 5.2 Kəskin keçid yerinə yumşaq keçid (shrinkage)
Hazırda 8 elan olanda fit olunur, 7 olanda birdən standart dəyərlər götürülür. Bunun yerinə:
`coef = (n·fit + k·default) / (n + k)`, burada `k ≈ 15`. `k`-nı eval ilə seç. Fit yalnız 4 elandan az olanda tamamilə atılır.

### 5.3 İerarxik standart dəyərlər
Model üçün az məlumat varsa, standart əmsal sabit `0.08 / −0.012` deyil, **eyni markanın** bütün modellərindən tapılan əmsal olsun. O da yoxdursa, bütün məlumatdan tapılan. Marka `key`-in birinci sözüdür (məs. "mercedes-benz" kimi çox sözlü markaları nəzərə al).

### 5.4 Mühərrik və qeyri-xətti yürüş
- Reqressiyaya `log(engine)` əlavə et. Sistem 4×4 olur: `solve3`-ü ümumi `solveN`-ə çevir.
- Yürüş üçün `km/1e4` yerinə hissə-hissə xətti model yoxla: 0–100 min km və 100 min+ km ayrı əmsalla. Yaxud `log(1 + km/1e4)`. Hansı yaxşıdırsa, onu saxla.

### 5.5 "Normal" zolağı bazarın səpələnməsinə görə
Sabit ±7% hər model üçün eyni işləmir. Hökm üçün:
- Elanın düzəldilmiş paylanmadakı persentilini hesabla.
- `normal` = 30–70 persentil **və ya** ±`threshold`. Hansı daha genişdirsə, o. Beləcə istifadəçi ayarı hələ də işləyir.
- Tooltip-də göstər: "Bu qiymət oxşar elanların 82%-dən bahadır."

### 5.6 Elan qiyməti və satış qiyməti
- `daysOnMarket = lastSeen − firstSeen`.
- Yoxlanılacaq fərziyyə: tez yox olan elanlar (≤ 10 gün görünüb, sonra 14+ gün görünməyib) real satış qiymətinə daha yaxındır. Onlara bir qədər çox çəki ver (məs. ×1.3).
- Bu siqnal zəifdir, çünki Bazarla elanı yalnız istifadəçi baxanda görür. Yalnız eval yaxşılaşdırırsa saxla.

**Qəbul meyarı:** `docs/EVAL.md`-də hər alt bənd üçün əvvəl/sonra rəqəmləri. Ümumi MdAPE baseline-dan aşağıdır və əhatə azalmayıb.

---

## Mərhələ 6. Yeni funksiyalar

### 6.1 İzləmə siyahısı və qiymət endirimi bildirişi
- Elan panelində və siyahı kartının nişanında ⭐ düyməsi. İzlənən elanlar `watchlist` açarında saxlanılır: id, url, son qiymət, əlavə olunma tarixi.
- `manifest.json`: `alarms` və `notifications` icazələri.
- `background.js`: `chrome.alarms` ilə 6 saatdan bir izlənən elanların səhifələrini ardıcıl oxu (fasilə ilə, maksimum 30 elan). Qiymət düşübsə, bildiriş göndər: "Toyota Prius 2016: 24 500 → 22 900 AZN (−7%)". Bildirişə basanda elan açılır.
- Elan silinibsə (404 və ya "elan aktiv deyil"), izləmə siyahısında "satılıb / silinib" kimi işarələ.
- Popup-da izləmə siyahısı: elan, qiymət, dəyişiklik, sil düyməsi.
- Parse məntiqini `background.js`-də də işlət. Service worker-də `DOMParser` yoxdur: ya offscreen document istifadə et, ya da qiyməti oxumaq üçün DOM-suz (regex) yüngül parser yaz və test et.
- `PRIVACY.md`: arxa plan yoxlamasını yaz. Bu, yalnız istifadəçinin özünün izlədiyi elanlar üçündür və yalnız Turbo.az-a sorğu gedir.

### 6.2 Bazarlıq təklifi
- Panelə "Təklif edə biləcəyin qiymət" bloku əlavə et.
- Başlanğıc nöqtəsi bazarın 25% kvartili (`low`). Elan uzun müddət satılmayıbsa və ya qiyməti endirilibsə, aşağı sürüşdür, amma `low × 0.93`-dən aşağı olmasın. 100 AZN-ə yuvarlaqlaşdır.
- Əsaslandırmanı göstər: "Bazarın aşağı həddi 21 800 AZN, elan 34 gündür satılmır, qiyməti 1 dəfə endirilib."
- Hökm `cheap` və ya `suspicious`-dırsa, bu bloku göstərmə.
- Təmiz funksiya: `stats.js`-də `offer(est, target, now)`. Test yaz.

### 6.3 Axtarışda sıralama
- Siyahı səhifəsində kiçik panel: "Sırala: Turbo.az / Ən sərfəli" və "Yalnız ucuz və normal".
- Sıralama yalnız DOM-da kartların yerini dəyişir, səhifəni yenidən yükləmir. Hökmü olmayan kartlar sona düşür. VIP bölməyə toxunma.
- Seçim yadda saxlanılır.

### 6.4 Model üzrə qiymət trendi
- Elan panelində kiçik SVG qrafik (kitabxana olmadan): həmin model və il aralığı üçün həftəlik median, hədəf maşının ilinə və yürüşünə gətirilmiş.
- Ən azı 4 həftə məlumat və hər həftədə ≥ 3 elan olmalıdır. Yoxdursa, blok göstərilmir.
- Altında bir sətir: "Son 8 həftədə −4%".
- Təmiz funksiya: `stats.js`-də `trend(target, records, rates, now)`.

### 6.5 Dəyər itirmə proqnozu
- `coefs.yearCoef` artıq var. Panelə bir sətir əlavə et: "Bu model ildə təxminən 7% dəyər itirir: 1 ildən sonra ~22 800 AZN." Hesab: `fair × exp(−yearCoef) × yürüş düzəlişi` (ildə 15 000 km fərz et).
- Əmsallar fit olunmayıbsa (`fitted: false`), göstərmə.

### 6.6 Popup-da kalkulyator
- Popup-a "Qiymət hesabla" tabı əlavə et.
- Marka/model sahəsi: yaddaşdakı `key`-lərdən avtomatik tamamlama (`datalist`).
- Digər sahələr: il, mühərrik, yürüş, istəyə görə qiymət və valyuta.
- Nəticə: bazar aralığı, median, elan sayı. Qiymət daxil edilibsə, hökm də göstərilir.
- Eyni `estimate()` funksiyası istifadə olunur. Hədəf saxta qeyddir: `id: 'calc'`.

### 6.7 "Hökm səhvdir" rəyi
- Panelin altına kiçik link əlavə et: "Bu hökm səhvdir?". Basanda seçimlər açılır: "əslində ucuzdur / normaldır / bahadır" və istəyə görə qeyd.
- Rəy yalnız yerli saxlanılır (`feedback` açarı) və heç yerə göndərilmir.
- Rəylər JSON ixracına daxildir. `eval.js` onları ayrıca hesabat kimi göstərir: rəy verilmiş elanlarda model nə dərəcədə səhv edib.

**Qəbul meyarı:** hər funksiya demo səhifədə işləyir, təmiz funksiyalar üçün testlər var.

---

## Mərhələ 7. Sənədlər və buraxılış

1. `scripts/demo.js`: yeni panel bloklarını (bazarlıq təklifi, trend, dəyər itirmə, yeni xəbərdarlıqlar, ⭐) demo səhifələrə əlavə et. `npm run screenshots` ilə ekran görüntülərini yenilə. Popup üçün də yeni görüntü çək: izləmə siyahısı və kalkulyator.
2. `README.md`:
   - "Necə hesablayır?" bölməsini yeni modelə uyğun yenilə: dublikatlar, köhnə qeydlər, bazar mənşəyi, çəkili median, persentil.
   - Yeni funksiyaları qısa və istifadəçi dilində yaz.
   - Fayl cədvəlinə `scripts/eval.js` və yeni faylları əlavə et.
   - "Tərtibatçılar üçün" bölməsinə `npm run eval` əlavə et.
3. `PRIVACY.md`: yeni kənar sorğuları (komparator səhifələri, izləmə siyahısı yoxlaması), yeni icazələri (`alarms`, `notifications`) və ixrac funksiyasını yaz.
4. `manifest.json`: versiyanı `2.0.0` et.
5. `docs/EVAL.md`: son baseline ↔ final müqayisə cədvəli.
6. Sonda istifadəçiyə qısa hesabat ver:
   - nə edildi,
   - MdAPE əvvəl/sonra,
   - eval-da işə yaramayıb geri qaytarılan dəyişikliklər,
   - real Turbo.az-da yoxlanılmalı qalan məqamlar (filtr parametrləri, etiket mətnləri).

---

## Yoxlama siyahısı

- [x] 1. Eval: ixrac, `scripts/eval.js`, sintetik məlumat, `docs/EVAL.md`
- [x] 2. Köhnə qeydlər (çəki + limit) və dublikatlar
- [x] 3. Elan səhifəsində hədəfli axtarış
- [x] 4. Əlavə xüsusiyyətlər: parser, müqayisə, xəbərdarlıqlar, komparator oxuma ayarı
- [x] 5. Model: Huber, shrinkage, ierarxik standart dəyərlər, mühərrik/yürüş, persentil, satış siqnalı
- [x] 6. Funksiyalar: izləmə + bildiriş, bazarlıq təklifi, sıralama, trend, dəyər itirmə, kalkulyator, rəy
- [x] 7. Demo, ekran görüntüləri, README, PRIVACY, versiya 2.0.0

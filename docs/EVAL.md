# Bazarla: dəqiqliyin ölçülməsi

Bu sənəd modeldə edilən hər dəyişikliyin dəqiqliyə təsirini qeyd edir. Uğursuz cəhdlər də yazılır.

## Necə ölçülür

```bash
npm run eval                                         # sintetik məlumat, 10 dəst
node scripts/eval.js --synthetic --variant=v1,current
node scripts/eval.js bazarla-export-2026-12-09.json  # popup-dan ixrac olunmuş real məlumat
```

- **Leave-one-out:** hər elan üçün bazar qiyməti qalan elanlarla hesablanır və elanın öz qiyməti ilə müqayisə olunur.
  Elan "son görüldüyü an"da qiymətləndirilir: müqayisəyə yalnız o vaxta qədər görülmüş elanlar düşür.
- **MdAPE:** median mütləq faiz xətası, `|bazar − qiymət| / qiymət`. Əsas metrikdir.
- **MAPE:** orta mütləq faiz xətası (kənar dəyərlərə həssasdır).
- **Əhatə:** hökm verilə bilən elanların payı.
- **MdAPE\*:** yalnız sintetik məlumatda: həqiqi (səs-küysüz) bazar dəyərinə görə xəta. Elanın öz qiymətində
  ±6% səs-küy və kənar dəyərlər olduğu üçün MdAPE-nin bir "döşəməsi" var; MdAPE\* modelin özünün nə qədər
  səhv etdiyini daha həssas göstərir.

### Sintetik məlumat

`test/fixtures/synthetic.js`, 10 dəst (seed 1–10), hər birində ~460 elan, 8 model, 5 marka. Qanun:

```
log p = a + b·(il − ref) + c·g(km) + 0.45·log(mühərrik) + drift·gün + xüsusiyyətlər + səs-küy
```

- b ≈ 0.06–0.10 (markaya görə), c ≈ −0.008…−0.015 / 10 000 km; 100 min km-dən sonra yürüşün təsiri 60%-ə düşür.
- Bazar zamanla dəyişir (modelə görə gündə −0.05%…+0.03%), elanlar 240 gün ərzində görülüb.
- Xüsusiyyətlər: Amerika bazarı −25%, vuruq −22%, rəng −5%, yeni +8%, hibrid (benzin modelində) +6%.
  Elanların yalnız 35%-ində məlumdur (elan səhifəsi oxunubsa).
- 8% maşın 1–2 dəfə təkrar yerləşdirilib (dublikat), 6% qiymət kənar dəyərdir (±25–55%), 15% elan dollarla.
- Səs-küy: σ = 6%. Ucuz elanlar tez satılır.

**Diqqət:** sintetik nəticələr yalnız bu fərziyyələr daxilində doğrudur. Hər mərhələdən sonra real ixracla da yoxlamaq lazımdır.

## Baseline (v1, Mərhələ 1)

`npm run eval` (10 dəst, 4645 elan):

```
=== Variant: v1 ===
                            n   əhatə   MdAPE    MAPE  MdAPE*       ucuz  normal    baha şübhəli
Ümumi                    4645   71.0%    7.6%   13.3%    4.9%        25%     47%     22%      6%
toyota prius             1130   93.2%    7.6%   14.0%    4.6%        29%     48%     15%      8%
toyota camry              736   70.8%    7.2%   12.8%    5.3%        23%     48%     22%      7%
hyundai elantra           733   69.4%    7.5%   12.4%    4.7%        18%     47%     30%      5%
kia optima                548   61.3%    8.3%   14.6%    4.4%        22%     43%     28%      8%
mercedes-benz e 220       457   74.0%    6.8%   11.8%    4.1%        26%     51%     19%      4%
hyundai sonata            381   43.3%    8.6%   14.5%    5.3%        26%     42%     27%      5%
lada (vaz) 2107           381   57.2%    7.0%   11.5%    5.9%        19%     50%     27%      4%
mercedes-benz c 200       279   57.0%    8.3%   14.5%    5.9%        29%     45%     19%      7%
```

| Metrik | v1 |
|---|---|
| MdAPE | 7.56% |
| MAPE | 13.29% |
| Əhatə | 71.0% |
| MdAPE\* | 4.89% |

Qeyd: əvvəlcə 5 dəstlə ölçülmüşdü (MdAPE 7.58%, əhatə 71.9%). Variantlar arası fərq 0.1–0.2 faiz bəndi
olduqda 5 dəst səs-küyü ayırmağa kifayət etmədi, ona görə `npm run eval` 10 dəstə keçirildi.

## Mərhələ 2: köhnə qeydlər və dublikatlar

`node scripts/eval.js --synthetic --variant=v1,m2-dedupe,m2-age,m2-age-fallback,m2-age60,current`

```
v1                       MdAPE 7.56%  MAPE 13.29%  əhatə 71.0%  MdAPE* 4.89%  │ ortaq: MdAPE 7.44%  MdAPE* 4.80%
m2-dedupe                MdAPE 7.65%  MAPE 13.58%  əhatə 67.9%  MdAPE* 4.68%  │ ortaq: MdAPE 7.58%  MdAPE* 4.59%
m2-age                   MdAPE 7.55%  MAPE 13.18%  əhatə 65.4%  MdAPE* 4.67%  │ ortaq: MdAPE 7.55%  MdAPE* 4.67%
m2-age-fallback          MdAPE 7.61%  MAPE 13.33%  əhatə 70.9%  MdAPE* 4.70%  │ ortaq: MdAPE 7.55%  MdAPE* 4.67%
m2-age60                 MdAPE 7.73%  MAPE 13.37%  əhatə 66.1%  MdAPE* 4.87%  │ ortaq: MdAPE 7.81%  MdAPE* 4.82%
current                  MdAPE 7.61%  MAPE 13.59%  əhatə 67.8%  MdAPE* 4.60%  │ ortaq: MdAPE 7.59%  MdAPE* 4.56%
(ortaq: bütün variantların hökm verdiyi 2862 elan)
```

"Ortaq" sütunu: bütün variantların hökm verə bildiyi elanlar. Əhatə fərqli olanda MdAPE yalnız burada ədalətli müqayisə olunur.

| Dəyişiklik | Nəticə | Qərar |
|---|---|---|
| Dublikatların birləşdirilməsi (`dedupe`) | MdAPE\* 4.89% → 4.68%, əhatə −3 faiz bəndi | **saxlanıldı** |
| 120 gündən köhnə elanları atmaq | MdAPE\* yaxşılaşır, amma əhatə 71.0% → 65.4% | saxlanıldı, ehtiyatla birlikdə |
| Ehtiyat: təzə oxşar elan < 5 olanda köhnələr də götürülür (`staleFallback`) | əhatə 65.4% → 70.9%, ortaq hissədə MdAPE dəyişmir | **saxlanıldı** |
| Yaş çəkisi `w = exp(−yaş/60)` | MdAPE 7.55% → 7.73%, MdAPE\* 4.67% → 4.87% | **söndürüldü** (`ageTau: Infinity`) |
| Yaş çəkisi, τ = 120 / 180 / 240 gün | τ=60-dan az, amma yenə də çəkisizdən pis | söndürüldü |
| Əmsalları yalnız təzə elanlardan tapmaq | MdAPE 7.57% → 7.76% (5 dəst) | geri qaytarıldı |

**Yekun (current):** MdAPE 7.56% → 7.61%, MdAPE\* 4.89% → 4.60%, əhatə 71.0% → 67.8%.

İzah:

- MdAPE (elanın öz qiymətinə görə) 0.05 faiz bəndi artıb, bu səs-küy həddindədir (15 dəstlə yoxlananda fərq
  eyni işarəli deyil). Səbəblərdən biri məlumdur: v1-də hədəf elanın öz dublikatı (eyni maşın, eyni qiymət)
  müqayisəyə düşür və "düzgün" cavabı özü verir. İndi hədəfin dublikatları çıxarılır, ona görə bu "sızma" yoxdur.
  Həqiqi dəyərə görə xəta (MdAPE\*) aydın azalıb.
- Əhatənin azalması əsasən dublikatlardandır: eyni maşın artıq 2–3 elan kimi sayılmır.
- Yaş çəkisi sintetik bazarda kömək etmir, çünki burada bazar yavaş dəyişir (120 gündə ən çox ~6%) və çəki
  effektiv elan sayını azaldır. Real bazarda qiymətlər daha tez dəyişirsə, nəticə fərqli ola bilər:
  real ixracla `--variant=current,current+ageTau=60` ilə yoxlamaq lazımdır.
- `weightedQuantile` (çəkili median və kvartillər) kodda qalır: bərabər çəkilərdə adi kvantillə eyni nəticə verir,
  sonrakı mərhələlərdə (bilinməyən xüsusiyyətlər, satış siqnalı) istifadə olunur.
- Yaddaş: 180 gündən köhnə qeydlər silinir (izləmə siyahısındakılar istisna).

## Mərhələ 4: elanın xüsusiyyətləri

Sintetik məlumatda xüsusiyyətlər elanların 35%-ində məlumdur (elan səhifəsi oxunubsa).
`m2` — Mərhələ 2-nin yekunu (xüsusiyyətlər nəzərə alınmır).

`node scripts/eval.js --synthetic --variant=v1,m2,current+featureAdjust=false,current+unknownWeight=1,current`

```
v1                       MdAPE 7.56%  MAPE 13.29%  əhatə 71.0%  MdAPE* 4.89%  │ ortaq: MdAPE 7.53%  MdAPE* 4.82%
m2                       MdAPE 7.61%  MAPE 13.59%  əhatə 67.8%  MdAPE* 4.60%  │ ortaq: MdAPE 7.60%  MdAPE* 4.58%
current+featureAdjust=false MdAPE 7.55%  MAPE 13.52%  əhatə 67.0%  MdAPE* 4.53%  │ ortaq: MdAPE 7.56%  MdAPE* 4.54%
current+unknownWeight=1  MdAPE 6.89%  MAPE 12.02%  əhatə 66.6%  MdAPE* 3.98%  │ ortaq: MdAPE 6.91%  MdAPE* 4.00%
current                  MdAPE 6.87%  MAPE 12.02%  əhatə 66.8%  MdAPE* 3.99%  │ ortaq: MdAPE 6.88%  MdAPE* 4.00%
(ortaq: bütün variantların hökm verdiyi 3046 elan)
```

"Oxşar elanların səhifələrini də oxu" ayarı yandırılanda daha çox elanın xüsusiyyəti məlum olur. Bunu
`--featureShare=0.8` ilə yoxladıq:

```
v1                       MdAPE 7.56%  MAPE 13.29%  əhatə 71.0%  MdAPE* 4.89%  │ ortaq: MdAPE 7.52%  MdAPE* 4.81%
m2                       MdAPE 7.61%  MAPE 13.59%  əhatə 67.8%  MdAPE* 4.60%  │ ortaq: MdAPE 7.59%  MdAPE* 4.53%
current+featureAdjust=false MdAPE 7.40%  MAPE 13.21%  əhatə 62.7%  MdAPE* 4.32%  │ ortaq: MdAPE 7.41%  MdAPE* 4.34%
current                  MdAPE 6.00%  MAPE 9.27%  əhatə 62.7%  MdAPE* 3.27%  │ ortaq: MdAPE 6.00%  MdAPE* 3.27%
(ortaq: bütün variantların hökm verdiyi 2838 elan)
```

| Dəyişiklik | Nəticə (35% məlum) | Qərar |
|---|---|---|
| Sərt filtr (yeni, yanacaq, Amerika bazarı, vuruq) + bilinməyənə ×0.7 çəki | MdAPE 7.61% → 7.55%, MdAPE\* 4.60% → 4.53%, əhatə −0.8 | saxlanıldı |
| Bilinməyən çəki: 0.3 / 0.5 / 0.7 / 0.85 / 1 | 0.5–1 arasında fərq 0.05 faiz bəndindən azdır | **0.7** (plandakı kimi) |
| Amerika/vuruqlu hədəf üçün uyğun elan azdırsa, filtrsiz hökm + xəbərdarlıq | 80% məlum olanda əhatə 55.8% → 62.5% | saxlanıldı (planın tələbi) |
| Xüsusiyyətin təsirini ayrı-ayrı öyrənib düzəliş (orta pay ilə) | MdAPE 7.50% → 7.43%, amma MdAPE\* 4.44% → 4.92% | geri qaytarıldı |
| Təsirləri birlikdə (reqressiya), bilinməyən = orta pay | MdAPE\* yenə pisləşdi (4.44% → 4.55%) | geri qaytarıldı |
| **Təsirləri birlikdə, bilinməyən = ən çox rast gəlinən hal** (`featureAdjust`) | MdAPE 7.55% → 6.87%, MdAPE\* 4.53% → 3.99%, MAPE 13.5% → 12.0% | **saxlanıldı** |
| Bilinməyən hədəf üçün Amerika/vuruqlu oxşar elanın çəkisini azaltmaq (`atypicalWeight`) | `featureAdjust`-dan əvvəl 0.1–0.2 kömək edirdi, sonra fərq yoxdur | söndürüldü (1) |

**Yekun:** MdAPE 7.61% → **6.87%**, MdAPE\* 4.60% → **3.99%**, əhatə 67.8% → 66.8%.
Elan səhifələri oxunanda (80% məlum): MdAPE **6.00%**, MdAPE\* **3.27%**, amma əhatə 62.7% (yanacaq və "yeni" filtri bəzi elanları müqayisəsiz qoyur).

`featureAdjust` necə işləyir: hər model daxilində il/yürüş düzəlişindən sonrakı qalıqlar Amerika bazarı, vuruq və
rəng göstəricilərinə görə birlikdə reqressiya olunur (Amerika maşınları daha tez-tez vuruqlu olur: ayrı-ayrı
hesablasaq, eyni təsir iki dəfə sayılır). Hər qrupda ən azı 5 məlum elan yoxdursa, təsir 0 sayılır.
Bilinməyən xüsusiyyət "tipik" hal sayılır (Amerika olmayan, vuruqsuz): median metrik üçün tipik maşını düzgün
qiymətləndirmək ortalamadan daha vacibdir.

**Diqqət:** sintetik generatorda bu təsirlər (−25%, −22%, −5%) məlumdur, ona görə nəticə real bazarda bu qədər
yaxşı olmaya bilər. Real ixracda `--variant=current,current+featureAdjust=false` ilə yoxlamaq lazımdır.

## Mərhələ 5: statistik modelin gücləndirilməsi

Hər alt bənd ayrıca, əvvəlkinin üstünə əlavə olunub. Sıra: `m4` (Mərhələ 4-ün yekunu) → 5.1 Huber →
5.3 ierarxik öncül + shrinkage → 5.4a log(mühərrik) → 5.4b mühərrik fərqi ±0.5 L → yürüşün forması → 5.5 persentil → 5.6 satış.

Yeni metrik (yalnız sintetik): **hökm düz** — "ucuz/baha/şübhəli" deyilən elanların neçə faizi həqiqi dəyərə görə də
ucuz/bahadır; **tərs** — əksinə, 5%-dən çox (məs. "ucuz" deyilib, həqiqətən 5%+ bahadır). Persentil zolağını
yalnız bununla ölçmək olar: o, bazar qiymətini dəyişmir, yalnız hökmü.

Elan bol olan model (10 dəst, `npm run eval`):

```
v1                       MdAPE 7.56%  MAPE 13.29%  əhatə 71.0%  MdAPE* 4.89%  │ ortaq: MdAPE 7.54%  MdAPE* 4.84%  │ hökm düz: 80.3%, tərs: 6.0%
m4                       MdAPE 6.87%  MAPE 12.02%  əhatə 66.8%  MdAPE* 3.99%  │ ortaq: MdAPE 6.95%  MdAPE* 4.04%  │ hökm düz: 84.6%, tərs: 4.8%
5.1                      MdAPE 6.50%  MAPE 11.89%  əhatə 66.7%  MdAPE* 3.77%  │ ortaq: MdAPE 6.60%  MdAPE* 3.78%  │ hökm düz: 84.7%, tərs: 4.9%
5.2 (tək)                MdAPE 6.60%  MAPE 11.98%  əhatə 66.8%  MdAPE* 3.71%  │ ortaq: MdAPE 6.62%  MdAPE* 3.72%  │ hökm düz: 85.0%, tərs: 4.7%
5.3                      MdAPE 6.54%  MAPE 11.89%  əhatə 66.6%  MdAPE* 3.68%  │ ortaq: MdAPE 6.61%  MdAPE* 3.70%  │ hökm düz: 84.7%, tərs: 4.9%
5.4a                     MdAPE 6.44%  MAPE 11.81%  əhatə 66.6%  MdAPE* 3.70%  │ ortaq: MdAPE 6.45%  MdAPE* 3.71%  │ hökm düz: 84.9%, tərs: 5.1%
5.4b                     MdAPE 6.38%  MAPE 11.62%  əhatə 75.7%  MdAPE* 3.73%  │ ortaq: MdAPE 6.38%  MdAPE* 3.69%  │ hökm düz: 84.0%, tərs: 5.1%
5.4b+kmMode=piecewise    MdAPE 6.28%  MAPE 11.54%  əhatə 76.0%  MdAPE* 3.67%  │ ortaq: MdAPE 6.36%  MdAPE* 3.59%  │ hökm düz: 83.8%, tərs: 5.1%
5.4b+kmMode=log          MdAPE 6.49%  MAPE 11.62%  əhatə 75.8%  MdAPE* 3.70%  │ ortaq: MdAPE 6.50%  MdAPE* 3.63%  │ hökm düz: 84.0%, tərs: 5.2%
current                  MdAPE 6.38%  MAPE 11.62%  əhatə 75.7%  MdAPE* 3.73%  │ ortaq: MdAPE 6.38%  MdAPE* 3.69%  │ hökm düz: 84.9%, tərs: 5.1%
current+saleWeight=1.3   MdAPE 6.34%  MAPE 11.58%  əhatə 76.3%  MdAPE* 3.70%  │ ortaq: MdAPE 6.35%  MdAPE* 3.64%  │ hökm düz: 85.1%, tərs: 4.9%
(ortaq:                  bütün variantların hökm verdiyi 2998 elan)
```

Az elanlı vəziyyət (`--n=150 --seeds=20`: dəst başına ~165 elan, 8 model; istifadəçi az model gəzəndə belə olur):

```
v1                       MdAPE 8.40%  MAPE 13.83%  əhatə 32.2%  MdAPE* 5.76%  │ ortaq: MdAPE 8.42%  MdAPE* 5.42%  │ hökm düz: 80.3%, tərs: 6.1%
m4                       MdAPE 7.72%  MAPE 13.22%  əhatə 25.3%  MdAPE* 5.07%  │ ortaq: MdAPE 7.72%  MdAPE* 5.08%  │ hökm düz: 81.9%, tərs: 4.9%
5.1                      MdAPE 7.23%  MAPE 12.98%  əhatə 25.4%  MdAPE* 4.96%  │ ortaq: MdAPE 7.23%  MdAPE* 4.96%  │ hökm düz: 83.8%, tərs: 4.6%
5.2 (tək)                MdAPE 7.18%  MAPE 12.82%  əhatə 25.4%  MdAPE* 4.98%  │ ortaq: MdAPE 7.21%  MdAPE* 4.93%  │ hökm düz: 84.0%, tərs: 4.7%
5.3                      MdAPE 7.21%  MAPE 12.79%  əhatə 25.4%  MdAPE* 4.81%  │ ortaq: MdAPE 7.27%  MdAPE* 4.80%  │ hökm düz: 83.9%, tərs: 4.7%
5.4a                     MdAPE 6.96%  MAPE 12.84%  əhatə 25.3%  MdAPE* 4.86%  │ ortaq: MdAPE 7.07%  MdAPE* 4.87%  │ hökm düz: 83.2%, tərs: 4.8%
5.4b                     MdAPE 6.76%  MAPE 11.90%  əhatə 36.4%  MdAPE* 4.59%  │ ortaq: MdAPE 6.98%  MdAPE* 4.86%  │ hökm düz: 82.6%, tərs: 5.3%
5.4b+kmMode=piecewise    MdAPE 6.96%  MAPE 11.98%  əhatə 36.4%  MdAPE* 4.71%  │ ortaq: MdAPE 7.35%  MdAPE* 4.91%  │ hökm düz: 82.5%, tərs: 5.6%
5.4b+kmMode=log          MdAPE 7.01%  MAPE 11.97%  əhatə 36.2%  MdAPE* 4.48%  │ ortaq: MdAPE 7.12%  MdAPE* 4.76%  │ hökm düz: 83.2%, tərs: 5.1%
current                  MdAPE 6.76%  MAPE 11.90%  əhatə 36.4%  MdAPE* 4.59%  │ ortaq: MdAPE 6.98%  MdAPE* 4.86%  │ hökm düz: 84.6%, tərs: 4.6%
current+saleWeight=1.3   MdAPE 6.79%  MAPE 11.96%  əhatə 36.6%  MdAPE* 4.72%  │ ortaq: MdAPE 7.04%  MdAPE* 5.01%  │ hökm düz: 84.3%, tərs: 4.5%
(ortaq:                  bütün variantların hökm verdiyi 819 elan)
```

| Alt bənd | Nəticə | Qərar |
|---|---|---|
| 5.1 Huber IRLS (k = 1.0, 8 iterasiya) | MdAPE 6.87% → 6.50% (az elanda 7.72% → 7.23%); k = 0.7 / 1.345 / 2 daha pis | **saxlanıldı** |
| 5.2 Shrinkage sabit dəyərlərə doğru (tək) | çox elanda MdAPE 6.50% → 6.60% (pis), az elanda 7.23% → 7.18% | tək halda saxlanılmadı |
| 5.3 İerarxik öncül (marka → hamısı) + shrinkage k = 10 | MdAPE dəyişmir (±0.05, səs-küy; 20–40 dəstlə də), MdAPE\* az elanda 4.96% → 4.81%, MAPE azalır | **saxlanıldı**: əsas metrik neytraldır, həqiqi xəta azalır |
| k = 5 / 10 / 15 / 30 | k = 10 MdAPE\*-a görə ən yaxşı | 10 |
| 5.4a Reqressiyada log(mühərrik) | MdAPE 6.54% → 6.44% (az elanda 7.21% → 6.96%) | **saxlanıldı** |
| 5.4b Mühərrik düzəldildiyi üçün oxşar elan ±0.25 → ±0.5 L | əhatə 66.6% → **75.7%**, MdAPE 6.44% → 6.38%; az elanda əhatə 25% → 36%, MdAPE 6.96% → 6.76% | **saxlanıldı** |
| Yürüş: hissə-hissə (0–100 min, 100 min+) | çox elanda 6.38% → 6.28%, az elanda 6.76% → 6.96% | xətti qaldı (qarışıq nəticə) |
| Yürüş: log(1 + km/10 000) | hər ikisində pis | geri qaytarıldı |
| 5.5 "Normal" = ±7% və ya 30–70 persentil | MdAPE dəyişmir; hökm düz 84.0% → 84.9% (az elanda 82.6% → 84.6%), tərs 5.3% → 4.6% | **saxlanıldı** |
| 5.6 Tez yox olan elanlara ×1.3 çəki | 10 dəstdə 6.38% → 6.34%, 20 dəstdə fərq yoxdur (6.43% → 6.43%), az elanda pis | **söndürüldü** (`saleWeight: 1`) |

**Yekun (current), baseline v1 ilə:**

| | v1 | current |
|---|---|---|
| MdAPE | 7.56% | **6.38%** |
| MAPE | 13.29% | **11.62%** |
| Əhatə | 71.0% | **75.7%** |
| MdAPE\* | 4.89% | **3.73%** |
| Hökm düz / tərs | 80.3% / 6.0% | **84.9% / 5.1%** |
| Az elanda: MdAPE / əhatə | 8.40% / 32.2% | **6.76% / 36.4%** |

Qeydlər:
- 5.3-ün faydası əsasən çox az elanlı modellərdədir (sintetik dəstlərdə hər modeldə onlarla elan var, ona görə təsir kiçikdir).
- Huber, ierarxiya və mühərrik əmsalı hesabı ağırlaşdırır (`npm run eval` ~0.2 s → ~15 s). Brauzerdə marka/ümumi fit keşlənir.
- Mühərrik ±0.5 L genişləndikdən sonra əhatə baseline-dan yuxarıdır, yəni Mərhələ 2–4-də itirilən əhatə geri qayıdıb.

Real ixracla ölçmə hələ edilməyib: popup-dakı "Məlumatı ixrac et (JSON)" düyməsi ilə fayl alıb
`node scripts/eval.js <fayl> --variant=v1,current` işlətmək lazımdır.

## Mərhələ 6–7: yekun (v2.0.0)

Mərhələ 6 modelə toxunmur (bazarlıq təklifi, trend, dəyər itirmə və kalkulyator eyni `estimate()` nəticəsindən istifadə edir),
ona görə rəqəmlər Mərhələ 5 ilə eynidir. Yekun ölçmə (`--variant=v1,current`):

| Dəst | Metrik | v1 (baseline) | v2.0.0 |
|---|---|---|---|
| Standart: 10 dəst, xüsusiyyət payı 35% | MdAPE | 7.56% | **6.38%** |
| | MAPE | 13.29% | **11.62%** |
| | Əhatə | 71.0% | **75.7%** |
| | MdAPE\* (həqiqi dəyərə görə) | 4.89% | **3.73%** |
| | Hökm düz / tərs | 80.3% / 6.0% | **84.9% / 5.1%** |
| Az elan: 20 dəst, `--n=150` | MdAPE / əhatə | 8.40% / 32.2% | **6.76% / 36.4%** |
| | MdAPE\* | 5.76% | **4.59%** |
| Xüsusiyyətlər çox bilinir: `--featureShare=0.8` | MdAPE / əhatə | 7.56% / 71.0% | **5.50% / 72.1%** |
| | MdAPE\* | 4.89% | **3.08%** |
| | Hökm düz / tərs | 80.3% / 6.0% | **91.6% / 2.2%** |

Ölçülüb, amma saxlanılmayan dəyişikliklər (ətraflı yuxarıdakı bölmələrdə):
- köhnə qeydlərə yaşa görə azalan çəki (τ = 60 gün) — MdAPE pisləşdi, `ageTau: Infinity`;
- əmsalları yalnız təzə elanlarla fit etmək — pis;
- yalnız shrinkage (ierarxiyasız) — çox elanda pis;
- yürüşün hissə-hissə və loqarifmik forması — qarışıq / pis, xətti qaldı;
- tez yox olan elanlara əlavə çəki (satış siqnalı) — təsiri yoxdur, söndürüldü.

Trend xətti (`trend()`): "Son 8 həftədə" rəqəmi iki həftənin medianları fərqi yox, həftəlik medianlardan keçən
çəkili xəttin meylidir: hər həftəyə fərqli elanlar düşdüyü üçün ayrı-ayrı medianlar ±2–3% səs-küylüdür.

Rəy hesabatı: ixrac faylında "Bu hökm səhvdir?" rəyləri varsa, `node scripts/eval.js <fayl>` paneldə göstərilmiş
hökmün və hazırkı modelin hökmünün istifadəçi rəyi ilə nə qədər üst-üstə düşdüyünü və qarışıqlıq cədvəlini göstərir.

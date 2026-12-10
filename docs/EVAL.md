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

Real ixracla ölçmə hələ edilməyib: popup-dakı "Məlumatı ixrac et (JSON)" düyməsi ilə fayl alıb
`node scripts/eval.js <fayl> --variant=v1,current` işlətmək lazımdır.

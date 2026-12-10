# Bazarla: dəqiqliyin ölçülməsi

Bu sənəd modeldə edilən hər dəyişikliyin dəqiqliyə təsirini qeyd edir. Uğursuz cəhdlər də yazılır.

## Necə ölçülür

```bash
npm run eval                                         # sintetik məlumat, 5 dəst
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

`test/fixtures/synthetic.js`, 5 dəst (seed 1–5), hər birində ~460 elan, 8 model, 5 marka. Qanun:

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

`npm run eval`, 2330 elan:

```
=== Variant: v1 ===
                            n   əhatə   MdAPE    MAPE  MdAPE*       ucuz  normal    baha şübhəli
Ümumi                    2330   71.9%    7.6%   13.7%    4.8%        24%     47%     21%      7%
toyota prius              573   93.5%    7.8%   14.3%    4.6%        29%     47%     15%      9%
toyota camry              369   70.5%    6.5%   12.4%    4.9%        20%     52%     20%      7%
hyundai elantra           368   70.7%    7.9%   13.8%    4.8%        19%     44%     31%      6%
kia optima                277   63.9%    8.9%   14.9%    4.5%        20%     41%     30%      8%
mercedes-benz e 220       227   73.1%    6.4%   11.6%    4.0%        23%     54%     18%      4%
hyundai sonata            190   43.2%    8.6%   15.6%    5.8%        29%     37%     27%      7%
lada (vaz) 2107           183   59.0%    7.1%   11.1%    5.3%        23%     49%     24%      4%
mercedes-benz c 200       143   60.1%    8.5%   16.8%    5.8%        31%     47%     13%      9%
```

| Metrik | v1 |
|---|---|
| MdAPE | 7.6% |
| MAPE | 13.7% |
| Əhatə | 71.9% |
| MdAPE\* | 4.8% |

Real ixracla ölçmə hələ edilməyib: popup-dakı "Məlumatı ixrac et (JSON)" düyməsi ilə fayl alıb
`node scripts/eval.js <fayl> --variant=v1,current` işlətmək lazımdır.

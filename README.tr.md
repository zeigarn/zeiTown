[English](README.md)

# ZeiTown

Aynı masada iki ile sekiz kişi için bir tahta oyunu: Türkiye'nin 21 gerçek kasabası, minyatür olarak. Kasaba alır, ev ev büyütür, gelen misafirden kazanırsın. Oyunu para bitince değil, takvim dolunca bitirirsin. İnsanlar tek ekranı paylaşır, boş yerlere bilgisayar oturur. Türkçe ve İngilizce.

![Masa](docs/stage-2/03-deed-1440x900.jpg)

[Tarayıcıda oyna](https://demirkaan.com/tr/projects/zeitown)

## Çalıştırma

```bash
npm install
npm run dev      # http://localhost:5173
npm run build    # dist/ klasörü, her yerden sunulabilir
npm test         # kurallar, hesap defteri, kayıtlı oyunlar ve adalet için 12.000 oyun
```

## Nasıl oynanır

1. Zarı at, yürü. Bir bardak çay adımı bir artırır ya da bir azaltır.
2. Boş kasaba satılıktır: düğmeyi basılı tutup tapuyu mühürlersin. Başkasının kasabasında ödersin.
3. Aynı aileden iki kasaba ikişer ev taşır. Üçü de seninse üçer ev, sonra simge yapı gelir.
4. Pazar her gün başka bir aileye kurulur ve oranın kirası ikiye katlanır. Bir bardak çay onu yarın için sana davet eder.
5. Limanlarda vapur, garajda otobüs, handa ucuz usta, çay bahçesinde çay var.
6. Paran yetmezse ev satar ya da kasaba rehin verirsin. Ödeyemeyen oyundan çıkar.
7. Son gün bitince en değerli olan kazanır.

Oyun her hamleden sonra tarayıcıda kaydedilir. Kodun anlatımı ve ayrıntılar [İngilizce sayfada](README.md).

## Lisans

PolyForm Noncommercial License 1.0.0: kodu ticari olmayan her amaçla kullanabilir, değiştirebilir ve paylaşabilirsin. Satmak ya da bir işte kullanmak için yazılı izin gerekir. Bağlayıcı metin İngilizce olan [LICENSE](LICENSE) dosyasıdır. Zeigarn yazı tipleri, ad ve simge bu lisansa dahil değildir.

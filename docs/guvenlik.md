# Güvenlik modeli

## İzin profilleri

| Profil | Erişim |
| --- | --- |
| `safe` | Dosya listeleme/okuma, web, git durum/fark, pil ve pano okuma |
| `standard` | `safe` araçları ve çalışma klasöründe yazma/düzenleme; shell, kod, silme ve commit için her çağrıda onay |
| `full` | Dosya yollarında çalışma klasörü sınırı kaldırılır; kritik araçlar yine onay ister |

Her profilde `~/.aera/keys.json` dosyasına yazma engellenir. Çalışma alanı dışındaki symlink hedefleri `safe` ve `standard` profillerinde reddedilir. Yazma, düzenleme ve silme öncesi geri alma checkpoint'i alınır.

`--yes` kritik çağrıları otomatik onaylar ve bu durum terminalde uyarıyla bildirilir. TTY olmayan çalıştırmada `--yes` yoksa kritik çağrı reddedilir.

## Ağ ve sırlar

`web_fetch`, aramadan önce DNS'i çözümler; loopback, özel ağ, link-local ve metadata adreslerini reddeder ve yönlendirme hedeflerini yeniden denetler. Yanıt boyutu ve süre sınırlıdır. Browser aracı isteğe bağlı Playwright yüklemesi ister ve her isteği aynı denetimden geçirir.

Anahtarlar `keys.json` içinde tutulur, terminale basılmaz. Run olaylarına ve araç sonuçlarına yazılmadan önce yaygın API token biçimleri maskelenir. `sync export` varsayılan olarak anahtarları dışarıda bırakır; `--include-keys` yalnızca açıkça istendiğinde ekler.

## Core

Core yalnızca `127.0.0.1` üzerinde dinler. `GET /health` dışında tüm uç noktalar Bearer token ister. CORS yalnızca `config.core.allowedOrigins` listesindeki origin'lere açılır. Token'ı parola gibi saklayın; kaybolursa Core'u durdurup `core.json` dosyasını güvenli biçimde yenileyin.

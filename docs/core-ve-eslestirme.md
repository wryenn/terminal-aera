# Core ve cihaz eşleştirme

`aera core start` arka planda Core'u başlatır. `aera core serve` ön planda, `aera core start --lan` yerel ağ arayüzünde çalıştırır. `stop`, `status` ve `logs` işlemleri sırasıyla durdurur, kontrol eder ve günlüğü gösterir.

Core HTTP API'si `127.0.0.1:7788` adresinde başlar; `--lan` ile `0.0.0.0` üzerinde dinler. `GET /health` dışında her istek `Authorization: Bearer <token>` ister:

- `GET /status`, `/capabilities`, `/runs`
- `POST /runs` (`goal`, isteğe bağlı `model`, `profile`, `cwd`)
- `GET /runs/:id`, `GET /runs/:id/stream` (SSE; önce kayıtlı olaylar, sonra canlı olaylar)
- `POST /runs/:id/approve` (`callId`, `decision`), `/cancel`, `/rollback`

Bilgisayarda `aera device pair` tek seferlik cihaz token'ı üretir. Token'ın özeti saklanır; tam token yalnızca eşleştirme çıktısında gösterilir. `aera device connect <host:port> --token T --name telefon` uzak Core ayarını bu cihazda saklar. `list` ve `revoke` eşlenmiş cihazları yönetir.

Uzak bağlantı seçenekleri:

1. Aynı ağ: Core bilgisayarında `--lan` ve `aera device pair` kullanın, Termux'tan yazdırılan LAN adresine bağlanın.
2. Tailscale: Core bilgisayarının Tailscale IP adresini kullanın.
3. SSH: `ssh -L 7788:127.0.0.1:7788 pc`, sonra Termux'ta `localhost:7788` adresine bağlanın.

İnternet üzerinde açık port yönlendirmesi yerine VPN veya SSH tüneli tercih edin.

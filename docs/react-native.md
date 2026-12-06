# React Native / Expo istemcisi

Core, web/React Native istemcilerinin bağlanabileceği HTTP API sağlar. `src/protocol/client.ts` yalnızca `fetch` kullanır ve Node.js modülü içe aktarmaz; istemci kodunu Expo uygulamasına kopyalayıp uygulama API'sine göre küçük uyarlamalar yapabilirsiniz.

```sh
npx create-expo-app aera-mobile
cd aera-mobile
npx expo install expo-secure-store
npm i react-native-sse
```

Bilgisayarda `aera device pair` ile token üretin ve `aera core start --lan` çalıştırın. Token'ı Expo SecureStore'da tutun; kaynak koda veya loglara yazmayın.

```ts
import EventSource from 'react-native-sse';
import * as SecureStore from 'expo-secure-store';
import { CoreClient } from './src/protocol/client';

const baseUrl = 'http://192.168.1.20:7788';
const token = await SecureStore.getItemAsync('aera-device-token');
const core = new CoreClient(baseUrl, token ?? '');
const runs = await core.runs();
const run = await core.createRun({ goal: 'Proje dosyalarını özetle', profile: 'safe' });

const stream = new EventSource(`${baseUrl}/runs/${run.id}/stream`, {
  headers: { Authorization: `Bearer ${token}` },
});
stream.addEventListener('message', async message => {
  const event = JSON.parse(message.data ?? '');
  if (event.type === 'approval.required') {
    await core.approve(run.id, event.approval.callId, 'approve');
  }
  if (event.type === 'run.done' || event.type === 'run.failed' || event.type === 'run.cancelled') {
    stream.close();
  }
});
```

`runs` ilk liste çağrısının sonucudur. `GET /runs`, `POST /runs` ile görev başlatma, `GET /runs/:id/stream` ile SSE olaylarını izleme ve `approval.required` geldiğinde kullanıcı kararını `POST /runs/:id/approve` ile gönderme temel akıştır. Gerçek uygulamada onay vermeden önce kullanıcıya araç ve argümanları gösterin; örnekteki otomatik onay yerine kullanıcının kararını kullanın.

Android LAN HTTP bağlantısı için cleartext trafiği gerekir (`usesCleartextTraffic`); yalnızca güvenilen LAN'da açın. Tercihen Tailscale veya SSH tüneli kullanın. Geliştirme: `npx expo start`, Android cihazda derleme: `npx expo run:android`.

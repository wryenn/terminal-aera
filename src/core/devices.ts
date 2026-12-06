import { createHash, randomBytes, randomInt, timingSafeEqual } from 'node:crypto';
import { readJson, writeJson } from '../store/files.js';
import { storePaths } from '../store/paths.js';

export interface DeviceRecord {
  name: string;
  tokenHash: string;
  createdAt: string;
}

export async function pairDevice(name: string): Promise<{ code: string; token: string; device: DeviceRecord }> {
  const token = randomBytes(32).toString('base64url');
  const device: DeviceRecord = {
    name,
    tokenHash: createHash('sha256').update(token).digest('hex'),
    createdAt: new Date().toISOString(),
  };
  const devices = await readJson<DeviceRecord[]>(storePaths.devices, []);
  await writeJson(storePaths.devices, [...devices.filter(item => item.name !== name), device]);
  return { code: String(randomInt(0, 1_000_000)).padStart(6, '0'), token, device };
}

export async function listDevices(): Promise<DeviceRecord[]> {
  return readJson(storePaths.devices, []);
}

export async function revokeDevice(name: string): Promise<void> {
  const devices = (await listDevices()).filter(item => item.name !== name);
  await writeJson(storePaths.devices, devices);
}

export async function isDeviceToken(token: string): Promise<boolean> {
  const tokenHash = Buffer.from(createHash('sha256').update(token).digest('hex'));
  const devices = await listDevices();
  return devices.some(device => {
    const stored = Buffer.from(device.tokenHash);
    return stored.length === tokenHash.length && timingSafeEqual(stored, tokenHash);
  });
}

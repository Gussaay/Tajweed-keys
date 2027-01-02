// App updates inside the Android app.
//
// 1. Over-the-air (web layer): CI publishes the built site as a zip with
//    /latest/update.json { version, url, checksum, minNativeBuild }. The app
//    downloads it and switches to it INSTANTLY — the web view reloads into
//    the new version on the spot, like Easy Pedia. No APK download, no
//    waiting for a restart or a background cycle.
//    A bundle is only taken when its minNativeBuild <= the installed APK, so
//    web code never runs on an APK that lacks a plugin it needs.
// 2. New APK: when /native-version.json names a newer versionCode than the
//    installed APK (a native change), the app shows a download prompt.
//
// notifyAppReady() must run on every launch, or Capgo rolls the bundle back.
import { Capacitor, CapacitorHttp } from '@capacitor/core';
import { App as CapApp } from '@capacitor/app';
import { CapacitorUpdater } from '@capgo/capacitor-updater';
import { APP_VERSION, LIVE_UPDATE_URL, NATIVE_VERSION_URL } from '../config';
import { isNewer } from './util';

const isNative = Capacitor.isNativePlatform();
const subs = new Set();
let state = {
  nativeBuild: null, nativeVersion: null, bundle: APP_VERSION,
  liveReady: null, apk: null, checking: false, downloading: null, error: null, checkedAt: null, manifestVersion: null,
};
const emit = (p) => {
  state = { ...state, ...p };
  subs.forEach((l) => l(state));
};
export const updateStatus = {
  get: () => state,
  subscribe(l) {
    subs.add(l);
    return () => subs.delete(l);
  },
};

async function getJson(url) {
  const full = `${url}?t=${Date.now()}`;
  // Inside the APK the page origin is https://localhost, so a plain fetch to
  // the hosting domain is cross-origin and dies with "Failed to fetch" when
  // CORS headers are missing. The native HTTP layer is not bound by CORS;
  // hosting also sends Access-Control-Allow-Origin for older APKs.
  if (isNative) {
    try {
      const res = await CapacitorHttp.get({
        url: full,
        headers: { 'Cache-Control': 'no-cache' },
        connectTimeout: 15000,
        readTimeout: 15000,
      });
      if (res.status < 200 || res.status >= 300) throw new Error(`HTTP ${res.status}`);
      return typeof res.data === 'string' ? JSON.parse(res.data) : res.data;
    } catch (e) {
      if (/^HTTP /.test(e?.message || '')) throw e;
      // fall through to fetch
    }
  }
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), 15000);
  try {
    const res = await fetch(full, { cache: 'no-store', signal: ctrl.signal });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return await res.json();
  } finally {
    clearTimeout(t);
  }
}

let checking = false;
export async function checkForUpdates() {
  if (!isNative || checking || !navigator.onLine) return state;
  checking = true;
  emit({ checking: true, error: null });
  try {
    const info = await CapApp.getInfo().catch(() => ({}));
    const nativeBuild = Number(info.build) || 0;
    emit({ nativeBuild, nativeVersion: info.version || null });

    // A newer APK?
    const nv = await getJson(NATIVE_VERSION_URL).catch(() => null);
    if (nv && Number(nv.versionCode) > nativeBuild) emit({ apk: { version: nv.versionName, code: Number(nv.versionCode), url: nv.url } });

    // A newer web layer that this APK can run?
    const m = await getJson(LIVE_UPDATE_URL);
    emit({ manifestVersion: m?.version || null });
    if (m?.version && m?.url) {
      const { bundle } = await CapacitorUpdater.current();
      const running = bundle?.version && bundle.version !== 'builtin' ? bundle.version : APP_VERSION;
      emit({ bundle: running });
      const fits = !(Number(m.minNativeBuild) > nativeBuild);
      if (fits && isNewer(m.version, running)) {
        const { bundles = [] } = await CapacitorUpdater.list();
        let b = bundles.find((x) => x.version === m.version && (x.status === 'pending' || x.status === 'success'));
        emit({ downloading: m.version });
        if (!b) b = await CapacitorUpdater.download({ url: m.url, version: m.version, checksum: m.checksum });
        emit({ downloading: null });
        // Instant apply: make the new bundle current and reload into it now.
        // After the reload the running version equals the manifest's, so the
        // next check is a no-op — no reload loop.
        await CapacitorUpdater.set({ id: b.id });
        emit({ liveReady: { id: b.id, version: m.version } });
        await CapacitorUpdater.reload().catch(() => window.location.reload());
      }
    }
    emit({ checkedAt: Date.now(), error: null });
  } catch (e) {
    emit({ error: /failed to fetch|network|abort/i.test(e?.message || '') ? 'تعذّر الاتصال بخادم التحديثات. تحقّق من الإنترنت وحاول تاني.' : (e?.message || 'تعذّر التحقق من التحديثات.') });
  } finally {
    checking = false;
    emit({ checking: false });
  }
  return state;
}

/** Restart into the downloaded web layer now (it also applies by itself later). */
export async function applyLiveUpdate() {
  if (state.liveReady) await CapacitorUpdater.set({ id: state.liveReady.id });
}

let started = false;
export function startUpdates() {
  if (!isNative || started) return;
  started = true;
  CapacitorUpdater.notifyAppReady().catch(() => {});
  // Check now, then retry: a user who opens the app while CI is still
  // publishing must still receive the update without restarting.
  [500, 30000, 120000, 300000].forEach((ms) => setTimeout(checkForUpdates, ms));
  CapApp.addListener('appStateChange', ({ isActive }) => {
    if (isActive && Date.now() - (state.checkedAt || 0) > 60 * 1000) checkForUpdates();
  });
}

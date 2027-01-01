// Small banner above the bottom bar when a new APK is out.
import { useState } from 'react';
import { applyLiveUpdate, checkForUpdates, updateStatus } from '../lib/updates';
import { useExternal } from '../lib/useExternal';
import { openExternal } from '../lib/openUrl';
import { APK_URL } from '../config';

function Bar({ children, onClose }) {
  return (
    <div className="fixed inset-x-0 z-30 px-3" style={{ bottom: 'calc(70px + env(safe-area-inset-bottom))' }}>
      <div className="max-w-3xl mx-auto surface rounded-2xl shadow-lg px-3 py-2 flex items-center gap-2 font-ui text-sm">
        <div className="flex-1 min-w-0">{children}</div>
        <button className="btn" onClick={onClose} aria-label="إغلاق">✕</button>
      </div>
    </div>
  );
}

export default function UpdateBanner() {
  const u = useExternal(updateStatus);
  const [hide, setHide] = useState({});
  if (u.downloading) {
    return <Bar onClose={() => {}}><span className="font-bold">جارٍ تنزيل التحديث {u.downloading}…</span></Bar>;
  }
  if (u.liveReady && !hide.live) {
    return (
      <Bar onClose={() => setHide((h) => ({ ...h, live: true }))}>
        <span className="font-bold">التحديث {u.liveReady.version} جاهز.</span>{' '}
        <button className="btn pri mr-1" onClick={applyLiveUpdate}>ثبّت الآن</button>
      </Bar>
    );
  }
  if (u.error && !hide.error) {
    return (
      <Bar onClose={() => setHide((h) => ({ ...h, error: true }))}>
        <span className="font-bold">تعذّر التحقق من التحديثات.</span>{' '}
        <button className="btn pri mr-1" onClick={checkForUpdates}>حاول تاني</button>
      </Bar>
    );
  }
  if (u.apk && !hide.apk) {
    return (
      <Bar onClose={() => setHide((h) => ({ ...h, apk: true }))}>
        <span className="font-bold">إصدار جديد من التطبيق {u.apk.version || ''}.</span>{' '}
        <button className="btn pri mr-1" onClick={() => openExternal(u.apk.url || APK_URL)}>تحميل</button>
      </Bar>
    );
  }
  return null;
}

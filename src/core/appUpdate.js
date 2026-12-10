import {VERSION} from '../data/version.js';

// Google Play in-app update (flexible): checks once after launch in the Android app only.
// Play shows its own prompt; the download runs in the background and installs on the next launch,
// so a run in progress is never interrupted.
// Talks to the plugin through Capacitor's native bridge (nativePromise / addListener): the game does not
// bundle @capacitor/core, so Capacitor.registerPlugin does not exist inside the app.
const CHECK_DELAY=4000;
const AVAILABLE=2;
const DOWNLOADED=11;
const PLUGIN='AppUpdate';

export function nativeApp() {
    const cap=window.Capacitor;
    return !!(cap&&cap.isNativePlatform&&cap.isNativePlatform());
}

export async function latestWebVersion() {
    if (nativeApp()||location.protocol==='file:') {
        return null;
    }
    try {
        const url=new URL('../data/version.js',import.meta.url).href+'?t='+Date.now();
        const res=await fetch(url,{cache:'no-store'});
        if (!res.ok) {
            return null;
        }
        const m=(await res.text()).match(/number:'([^']+)'/);
        return m&&m[1]!==VERSION.number?m[1]:null;
    }
    catch (e) {
        return null;
    }
}

export async function applyWebUpdate() {
    const here=location.origin;
    const urls=new Set(performance.getEntriesByType('resource').map(e=>e.name).filter(u=>u.startsWith(here)&&/\.(js|css|json|woff2)(\?|$)/.test(u)));
    urls.add(location.href.split('#')[0]);
    await Promise.all([...urls].map(u=>fetch(u,{cache:'reload'}).catch(()=>null)));
    location.reload();
}

export function checkForUpdate(notify) {
    const cap=window.Capacitor;
    if (!cap||!cap.isNativePlatform||!cap.isNativePlatform()||!cap.nativePromise||!cap.addListener) {
        return;
    }
    setTimeout(async()=>{
        try {
            const info=await cap.nativePromise(PLUGIN,'getAppUpdateInfo',{});
            if (info.updateAvailability!==AVAILABLE||!info.flexibleUpdateAllowed) {
                return;
            }
            cap.addListener(PLUGIN,'onFlexibleUpdateStateChange',state=>{
                if (state&&state.installStatus===DOWNLOADED) {
                    notify('update.ready',()=>cap.nativePromise(PLUGIN,'completeFlexibleUpdate',{}).catch(()=>{}));
                }
            });
            await cap.nativePromise(PLUGIN,'startFlexibleUpdate',{});
        }
        catch (e) {
            console.warn('AppUpdate:',(e&&e.message)||e);
        }
    },CHECK_DELAY);
}

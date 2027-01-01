import { archiveBytes, fetchVoiceArchive, forgetVoiceArchive, modelUrl, readVoiceArchive, saveVoiceArchive, verifyVoiceArchive } from "./voice-archive.js?v=e3f5e04ca2ea";

const engineUrl = new URL("./assets/voice/vosk.js", import.meta.url);
engineUrl.search = new URL(import.meta.url).search;
const listeners = new Set();
let status = { phase: "idle", loaded: 0, total: archiveBytes, saved: false, cached: false, message: "" };
let modelPromise;
let libraryPromise;
let cacheProbe;
let askedForRetention = false;

export const voiceModelStatus = () => status;
export const inWeChat = /MicroMessenger/i.test(globalThis.navigator?.userAgent ?? "");

export function onVoiceModelStatus(listener) {
  listeners.add(listener);
}

function publish(patch) {
  status = { ...status, ...patch };
  for (const listener of listeners) listener(status);
}

function loadVosk() {
  libraryPromise ??= new Promise((resolve, reject) => {
    const script = document.createElement("script");
    script.src = engineUrl.href;
    const fail = message => {
      script.remove();
      reject(new Error(message));
    };
    script.onload = () => {
      if (window.Vosk?.Model) resolve(window.Vosk);
      else fail("无法启动语音识别组件。");
    };
    script.onerror = () => fail("语音组件加载失败，请检查网络后重试。");
    document.head.append(script);
  }).catch(error => {
    libraryPromise = undefined;
    throw error;
  });
  return libraryPromise;
}

function initializeModel(Vosk, options = {}) {
  return new Promise((resolve, reject) => {
    const model = new Vosk.Model(modelUrl.href, -1, options);
    let timer;
    let finished = false;
    function watchInactivity() {
      clearTimeout(timer);
      timer = setTimeout(() => fail("语音模型加载超时，可以重试。"), 90000);
    }
    function fail(message) {
      if (finished) return;
      finished = true;
      clearTimeout(timer);
      model.terminate();
      reject(new Error(message));
    }
    model.on("modelprogress", event => {
      if (finished) return;
      watchInactivity();
      if (event.phase === "downloading") {
        publish({ phase: event.phase, loaded: event.loaded, total: event.total || archiveBytes });
      } else if (event.phase === "complete") {
        if (!options.archive) publish({ saved: event.saved, cached: event.cached });
      } else {
        publish({ phase: event.phase, cached: Boolean(options.fromCache || event.cached) });
      }
    });
    model.on("load", event => {
      if (finished) return;
      if (!event.result) {
        fail("语音模型未能启动，请重试。");
        return;
      }
      finished = true;
      clearTimeout(timer);
      resolve(model);
    });
    model.on("error", () => {
      const message = status.phase === "downloading" ? "模型下载未完成，请检查网络后重试。" : "语音模型加载失败，请重试。";
      fail(message);
    });
    watchInactivity();
  });
}

function keepVoiceStorage() {
  if (askedForRetention || !navigator.storage?.persist) return;
  askedForRetention = true;
  const key = "pawlingo.voice-retention-requested";
  try {
    if (localStorage.getItem(key)) return;
    localStorage.setItem(key, "1");
  } catch {
    // Storage permissions are optional; keep preparing the model.
  }
  try {
    navigator.storage.persist().catch(() => {});
  } catch {
    // The browser can decline persistent storage without blocking the recording.
  }
}

async function loadArchive(Vosk, archive, fromCache) {
  const model = await initializeModel(Vosk, { archive, fromCache });
  if (fromCache) {
    publish({ saved: true });
  } else {
    publish({ phase: "saving" });
    publish({ saved: await saveVoiceArchive(archive) });
  }
  return model;
}

async function initializeWeChatModel(Vosk, allowDownload, file) {
  if (file) {
    publish({ phase: "importing" });
    await verifyVoiceArchive(file);
    return loadArchive(Vosk, file, false);
  }
  const archive = await readVoiceArchive();
  if (archive) {
    try {
      return await loadArchive(Vosk, archive, true);
    } catch {
      await forgetVoiceArchive();
    }
  }
  if (await hasStoredModel()) {
    try {
      return await initializeModel(Vosk, { cachedOnly: true });
    } catch {
      // A WebView can see the legacy marker but be unable to load its worker storage.
    }
  }
  if (!allowDownload) throw new Error("微信里的模型读取失败。请重试，或选择模型文件。");
  publish({ phase: "downloading", loaded: 0, total: archiveBytes, cached: false });
  const downloaded = await fetchVoiceArchive((loaded, total) => publish({ loaded, total }));
  return loadArchive(Vosk, downloaded, false);
}

function initializeWithLock(run) {
  if (!navigator.locks?.request) return run();
  let entered = false;
  return navigator.locks.request("pawlingo:voice:" + modelUrl.pathname, () => {
    entered = true;
    return run();
  }).catch(error => {
    if (entered) throw error;
    return run();
  });
}

export function prepareVoiceModel(userInitiated = false, file) {
  if (userInitiated) keepVoiceStorage();
  if (modelPromise) return modelPromise;
  publish({ phase: "checking", loaded: 0, total: archiveBytes, saved: false, cached: false, message: "" });
  const initialize = async () => {
    const Vosk = await loadVosk();
    return inWeChat ? initializeWeChatModel(Vosk, userInitiated, file) : initializeModel(Vosk);
  };
  modelPromise = Promise.resolve().then(() => initializeWithLock(initialize)).then(model => {
    publish({ phase: "ready" });
    return model;
  }).catch(error => {
    modelPromise = undefined;
    publish({ phase: "error", message: error.message || "语音模型暂时不可用，可以重试。" });
    throw error;
  });
  return modelPromise;
}

// Match the cache key used by the pinned Vosk 0.0.8 worker.
function hasStoredModel() {
  return new Promise(resolve => {
    let request;
    try {
      request = indexedDB.open("/vosk");
    } catch {
      return resolve(false);
    }
    const timer = setTimeout(() => finish(false), 1500);
    let settled = false;
    function finish(found) {
      clearTimeout(timer);
      if (settled) return;
      settled = true;
      resolve(found);
    }
    request.onupgradeneeded = () => {
      request.transaction.abort();
      finish(false);
    };
    request.onerror = () => finish(false);
    request.onsuccess = () => {
      const database = request.result;
      try {
        if (settled || !database.objectStoreNames.contains("FILE_DATA")) {
          finish(false);
          return;
        }
        const store = database.transaction("FILE_DATA").objectStore("FILE_DATA");
        const marker = "/vosk/" + modelUrl.href.replace(/[\W]/g, "_") + "/extracted.ok";
        const count = store.count(marker);
        count.onsuccess = () => finish(count.result > 0);
        count.onerror = () => finish(false);
      } catch {
        finish(false);
      } finally {
        database.close();
      }
    };
  });
}

export function resumeStoredVoiceModel() {
  if (status.phase !== "idle" || cacheProbe) return;
  cacheProbe = Promise.all([hasStoredModel(), inWeChat ? readVoiceArchive() : undefined]).then(([legacy, archive]) => {
    if ((legacy || archive) && status.phase === "idle") return prepareVoiceModel();
  }).catch(() => {});
}

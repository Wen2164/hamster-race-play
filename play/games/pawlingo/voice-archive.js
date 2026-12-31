export const modelUrl = new URL("./assets/voice/model.tar.gz", import.meta.url);
export const archiveBytes = 41184862;
const archiveHash = "f0b24bb92a48ca575b6a96500d6b543f0f079c573dfe85bbe16001fc0404e1d8";
const archiveStore = "pawlingo-voice-archives";
const archiveKey = modelUrl.href + "?archive=" + archiveHash;

function accessArchive(mode, operation) {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(archiveStore, 1);
    let transaction;
    let expired = false;
    const timer = setTimeout(() => {
      expired = true;
      reject(new Error("Voice archive storage timed out"));
      transaction?.abort();
    }, mode === "readonly" ? 2500 : 15000);
    request.onupgradeneeded = () => request.result.createObjectStore("archives");
    request.onerror = () => {
      clearTimeout(timer);
      reject(request.error);
    };
    request.onsuccess = () => {
      const database = request.result;
      try {
        if (expired) return;
        transaction = database.transaction("archives", mode);
        const result = operation(transaction.objectStore("archives"), archiveKey);
        transaction.oncomplete = () => {
          clearTimeout(timer);
          resolve(result.result);
        };
        transaction.onabort = () => {
          clearTimeout(timer);
          reject(transaction.error);
        };
      } catch (error) {
        clearTimeout(timer);
        reject(error);
      } finally {
        database.close();
      }
    };
  });
}

function validArchive(blob) {
  return blob instanceof Blob && blob.size === archiveBytes;
}

export async function readVoiceArchive() {
  const local = await accessArchive("readonly", (store, key) => store.get(key)).catch(() => undefined);
  if (validArchive(local)) return local;
  try {
    const response = await caches.match(archiveKey, { cacheName: archiveStore });
    const blob = await response?.blob();
    if (validArchive(blob)) return blob;
  } catch {
    // Some embedded browsers disable Cache Storage.
  }
}

export async function saveVoiceArchive(blob) {
  try {
    await accessArchive("readwrite", (store, key) => store.put(blob, key));
    return true;
  } catch {
    try {
      const cache = await caches.open(archiveStore);
      await cache.put(archiveKey, new Response(blob));
      return true;
    } catch {
      return false;
    }
  }
}

export async function forgetVoiceArchive() {
  await accessArchive("readwrite", (store, key) => store.delete(key)).catch(() => {});
  try {
    if (await caches.has(archiveStore)) {
      const cache = await caches.open(archiveStore);
      await cache.delete(archiveKey);
    }
  } catch {
    // Storage can be unavailable.
  }
}

export async function verifyVoiceArchive(blob) {
  const error = "这个文件与爪爪英语的语音模型不匹配，请选择下载的原始模型文件。";
  if (!validArchive(blob)) throw new Error(error);
  if (!globalThis.crypto?.subtle) throw new Error("当前微信版本无法核对模型文件，请更新微信或点「提前加载」。");
  const digest = await crypto.subtle.digest("SHA-256", await new Response(blob).arrayBuffer());
  const hex = Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, "0")).join("");
  if (hex !== archiveHash) throw new Error(error);
}

export function fetchVoiceArchive(onProgress) {
  return new Promise((resolve, reject) => {
    const request = new XMLHttpRequest();
    let timer;
    function watchInactivity() {
      clearTimeout(timer);
      timer = setTimeout(() => request.abort(), 90000);
    }
    function fail() {
      clearTimeout(timer);
      reject(new Error("模型下载未完成，请检查网络后重试。"));
    }
    request.open("GET", modelUrl.href);
    request.responseType = "blob";
    request.onprogress = event => {
      watchInactivity();
      onProgress(event.loaded, event.total || archiveBytes);
    };
    request.onload = () => {
      clearTimeout(timer);
      if (request.status !== 200 || !validArchive(request.response)) {
        fail();
        return;
      }
      onProgress(archiveBytes, archiveBytes);
      resolve(request.response);
    };
    request.onerror = fail;
    request.onabort = fail;
    watchInactivity();
    request.send();
  });
}

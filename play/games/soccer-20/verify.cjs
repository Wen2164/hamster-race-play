// Browser smoke test: node verify.cjs (uses the installed Microsoft Edge).
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { spawn } = require("node:child_process");
const { pathToFileURL } = require("node:url");

const edge = "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe";
const mobile = Boolean(process.env.SOCCER20_MOBILE);
const page = process.env.SOCCER20_PAGE ? path.resolve(process.env.SOCCER20_PAGE) : path.join(__dirname, "index.html");
const profile = fs.mkdtempSync(path.join(os.tmpdir(), "soccer20-edge-"));
const browser = spawn(edge, ["--headless=new", "--disable-gpu", "--no-first-run", "--remote-debugging-port=0", `--user-data-dir=${profile}`, pathToFileURL(page).href], { windowsHide: true, stdio: "ignore" });
let socket;
let nextId = 1;
const pending = new Map();

async function pause(ms) { return new Promise(resolve => setTimeout(resolve, ms)); }
async function until(fn, timeout = 10000) {
  const start = Date.now();
  while (Date.now() - start < timeout) {
    const result = await fn();
    if (result) return result;
    await pause(80);
  }
  throw new Error("Browser check timed out");
}
function send(method, params = {}) {
  const id = nextId++;
  return new Promise((resolve, reject) => {
    pending.set(id, { resolve, reject });
    socket.send(JSON.stringify({ id, method, params }));
  });
}
async function evaluate(expression) {
  const reply = await send("Runtime.evaluate", { expression, returnByValue: true });
  if (reply.exceptionDetails) throw new Error(reply.exceptionDetails.text);
  return reply.result.value;
}
async function click(id) { await evaluate(`document.getElementById(${JSON.stringify(id)}).click()`); }
async function choose(index) {
  await evaluate(`document.querySelectorAll('#option-list button')[${index}].click()`);
  await until(() => evaluate("!document.getElementById('feedback').hidden"));
}

(async () => {
  if (!fs.existsSync(edge)) throw new Error("Microsoft Edge was not found");
  const portFile = path.join(profile, "DevToolsActivePort");
  const port = await until(() => fs.existsSync(portFile) && fs.readFileSync(portFile, "utf8").split("\n")[0]);
  const pages = await until(async () => {
    const response = await fetch(`http://127.0.0.1:${port}/json`);
    const list = await response.json();
    return list.find(tab => tab.type === "page" && tab.url.includes("soccer-20"));
  });
  socket = new WebSocket(pages.webSocketDebuggerUrl);
  await new Promise((resolve, reject) => { socket.onopen = resolve; socket.onerror = reject; });
  socket.onmessage = event => {
    const message = JSON.parse(event.data);
    const task = pending.get(message.id);
    if (!task) return;
    pending.delete(message.id);
    if (message.error) task.reject(new Error(message.error.message)); else task.resolve(message.result);
  };
  await send("Runtime.enable");
  if (mobile) await send("Emulation.setDeviceMetricsOverride", { width: 390, height: 844, deviceScaleFactor: 1, mobile: true });
  await until(() => evaluate("document.readyState === 'complete'"));
  if (process.env.SOCCER20_SCREENSHOT) {
    await send("Page.enable");
    if (!mobile) await send("Emulation.setDeviceMetricsOverride", { width: 1280, height: 900, deviceScaleFactor: 1, mobile: false });
    const cover = await send("Page.captureScreenshot", { format: "png" });
    fs.writeFileSync(process.env.SOCCER20_SCREENSHOT.replace(/\.png$/, "-cover.png"), Buffer.from(cover.data, "base64"));
  }
  await click("start-button");
  if (!(await evaluate("document.getElementById('view-first').getAttribute('aria-pressed') === 'true'"))) throw new Error("First-person view missing");
  await click("view-global");
  if (!(await evaluate("document.getElementById('view-global').getAttribute('aria-pressed') === 'true' && document.getElementById('pitch').getAttribute('aria-label').includes('全局')"))) throw new Error("Manual panorama switch failed");
  await click("view-first");
  if (!(await evaluate("document.getElementById('view-first').getAttribute('aria-pressed') === 'true'"))) throw new Error("Manual first-person switch failed");
  if (process.env.SOCCER20_SCREENSHOT) {
    const shot = await send("Page.captureScreenshot", { format: "png" });
    fs.writeFileSync(process.env.SOCCER20_SCREENSHOT, Buffer.from(shot.data, "base64"));
  }
  if (await evaluate("document.getElementById('round-title').textContent") !== "要跑，还是先等？") throw new Error("Opening round missing");
  await click("look-right");
  if (!(await evaluate("document.querySelectorAll('#pitch .target').length === 3"))) throw new Error("Camera turn lost choices");
  await choose(1);
  if (await evaluate("document.getElementById('feedback-title').textContent") !== "再观察一下") throw new Error("Retry feedback missing");
  if (!(await evaluate("document.getElementById('view-global').getAttribute('aria-pressed') === 'true' && !document.getElementById('pitch-note').hidden"))) throw new Error("Wrong answer did not switch to overhead view");
  await click("view-first");
  await click("view-global");
  if (!(await evaluate("document.getElementById('view-global').getAttribute('aria-pressed') === 'true' && !document.getElementById('pitch-note').hidden"))) throw new Error("Review view toggle lost feedback");
  if (process.env.SOCCER20_SCREENSHOT) {
    const shot = await send("Page.captureScreenshot", { format: "png" });
    fs.writeFileSync(process.env.SOCCER20_SCREENSHOT.replace(/\.png$/, "-global.png"), Buffer.from(shot.data, "base64"));
  }
  await click("retry-button");
  if (!(await evaluate("document.getElementById('view-global').getAttribute('aria-pressed') === 'true'"))) throw new Error("Retry should stay in overhead view");
  await choose(0);
  if (await evaluate("document.getElementById('score').textContent") !== "1 / 6") throw new Error("Staying in place should be correct");
  await click("view-first");
  await click("view-global");
  if (!(await evaluate("document.getElementById('pitch').innerHTML.includes('#c2ff91') && !document.getElementById('pitch-note').hidden"))) throw new Error("View toggle lost correct route feedback");
  if (process.env.SOCCER20_SCREENSHOT) {
    const shot = await send("Page.captureScreenshot", { format: "png" });
    fs.writeFileSync(process.env.SOCCER20_SCREENSHOT.replace(/\.png$/, "-success.png"), Buffer.from(shot.data, "base64"));
  }
  await click("next-button");
  if (!(await evaluate("document.getElementById('view-first').getAttribute('aria-pressed') === 'true'"))) throw new Error("Next round should start in first-person view");
  await choose(2);
  await click("next-button");
  await choose(0);
  await click("next-button");
  if (await evaluate("document.getElementById('round-title').textContent") !== "别占队友的接应点") throw new Error("Eight-a-side scene missing");
  await choose(1);
  if (!(await evaluate("document.getElementById('view-global').getAttribute('aria-pressed') === 'true'"))) throw new Error("Eight-a-side overlap error was not explained");
  if (process.env.SOCCER20_SCREENSHOT) {
    const shot = await send("Page.captureScreenshot", { format: "png" });
    fs.writeFileSync(process.env.SOCCER20_SCREENSHOT.replace(/\.png$/, "-round4.png"), Buffer.from(shot.data, "base64"));
  }
  await click("retry-button");
  await until(() => evaluate("window.scrollY === 0"));
  await pause(150);
  if (mobile) {
    await choose(2);
  } else {
  const positions = await evaluate(`(() => {
    const actor = document.querySelector('.actor').getBoundingClientRect();
    const target = document.getElementById('pitch').createSVGPoint();
    target.x = 515; target.y = 465;
    const end = target.matrixTransform(document.getElementById('pitch').getScreenCTM());
    return { start: { x: actor.x + actor.width / 2, y: actor.y + actor.height / 2 }, end: { x: end.x, y: end.y } };
  })()`);
  await send("Input.dispatchMouseEvent", { type: "mousePressed", x: positions.start.x, y: positions.start.y, button: "left", clickCount: 1 });
  await send("Input.dispatchMouseEvent", { type: "mouseMoved", x: positions.end.x, y: positions.end.y, button: "left" });
  await send("Input.dispatchMouseEvent", { type: "mouseReleased", x: positions.end.x, y: positions.end.y, button: "left", clickCount: 1 });
  await until(() => evaluate("!document.getElementById('feedback').hidden"));
  }
  if (await evaluate("document.getElementById('score').textContent") !== "4 / 6") throw new Error("Drag interaction failed");
  await click("next-button");
  for (const [step, answer] of [2, 0].entries()) {
    const round = step + 4;
    await choose(answer);
    if (await evaluate("document.getElementById('feedback-title').textContent") !== "好选择！") throw new Error(`Success feedback missing at round ${round + 1}`);
    if (await evaluate("document.getElementById('score').textContent") !== `${round + 1} / 6`) throw new Error(`Score incorrect at round ${round + 1}`);
    await click("next-button");
  }
  if (!(await evaluate("!document.getElementById('finish-screen').hidden && document.getElementById('final-score').textContent === '6'"))) throw new Error("Finish screen missing");
  console.log(`PASS: ${mobile ? "mobile" : "desktop"} manual view toggle, FPS controls, tactical feedback, overhead retry, six rounds`);
})().catch(error => { console.error(error); process.exitCode = 1; }).finally(async () => {
  if (socket) socket.close();
  browser.kill();
  await pause(350);
  if (profile.startsWith(os.tmpdir() + path.sep)) fs.rmSync(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
});

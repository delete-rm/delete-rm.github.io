const dropzone = document.getElementById("dropzone");
const fileInput = document.getElementById("file-input");
const queue = document.getElementById("queue");
const startBtn = document.getElementById("start-btn");
const startLabel = startBtn.querySelector("span");
const retryBtn = document.getElementById("retry-btn");
const ring = document.getElementById("ncm-ring");
const ringPercent = document.getElementById("ring-percent");
const ringState = document.getElementById("ring-state");
const batchPercent = document.getElementById("batch-percent");
const statProcessed = document.getElementById("stat-processed");
const statQueue = document.getElementById("stat-queue");
const statSuccess = document.getElementById("stat-success");
const statFail = document.getElementById("stat-fail");
const queueCaption = document.getElementById("queue-caption");
const logLines = document.getElementById("log-lines");
const ncmToast = document.getElementById("ncm-toast");
const outputCaption = document.getElementById("output-caption");
const deleteSource = document.getElementById("delete-source");

const defaultFiles = [
  { name: "夜航星", size: "8.4 MB" },
  { name: "雨巷", size: "11.2 MB" },
  { name: "晚风", size: "6.8 MB" }
];

let converting = false;
let queueItems = [];
let toastTimer;

function notify(text) {
  ncmToast.textContent = text;
  ncmToast.dataset.show = "true";
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    ncmToast.dataset.show = "false";
  }, 2450);
}

function stamp() {
  return new Intl.DateTimeFormat("en-GB", { hour: "2-digit", minute: "2-digit", second: "2-digit", hour12: false }).format(new Date());
}

function log(text, state = "") {
  const line = document.createElement("div");
  line.className = `ncm-log-line ${state}`;
  line.innerHTML = `<b>${stamp()}</b>${text}`;
  logLines.appendChild(line);
  logLines.scrollTop = logLines.scrollHeight;
}

function fileIcon() {
  return `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><path d="M9 18V5l10-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="16" cy="16" r="3"/></svg>`;
}

function buildRow(name, size = "7.1 MB", state = "ready") {
  const row = document.createElement("div");
  row.className = "ncm-row";
  row.dataset.state = state;
  row.dataset.name = `${name}.ncm`;
  row.innerHTML = `
    <span class="ncm-file-icon">${fileIcon()}</span>
    <span class="ncm-file-name"><strong>${name}.ncm</strong><span>${size} · 网易云音乐</span></span>
    <span class="ncm-row-bar"><span></span></span>
    <span class="ncm-row-status">${state === "ready" ? "READY" : "PENDING"}</span>`;
  return row;
}

function addFiles(files) {
  if (converting) {
    notify("正在转换 · 完成后再添加文件");
    return;
  }
  const names = [];
  files.forEach((file) => {
    const name = file.name.replace(/\.ncm$/i, "");
    names.push(name);
    queue.appendChild(buildRow(name, `${(file.size / 1048576).toFixed(1)} MB`));
  });
  if (!files.length) {
    ["山雾", "浮光"].forEach((name, index) => {
      queue.appendChild(buildRow(name, ["9.1 MB", "12.0 MB"][index]));
      names.push(name);
    });
  }
  syncQueue();
  log(`+ 已加入 ${names.length} 个文件 · ${names.slice(0, 2).join(" / ")}${names.length > 2 ? " …" : ""}`, "ok");
  notify(`已加入 ${names.length} 个文件 · 只在本机处理`);
}

function syncQueue() {
  queueItems = [...queue.querySelectorAll(".ncm-row")];
  statQueue.textContent = String(queueItems.length);
  queueCaption.textContent = `${String(queueItems.length).padStart(2, "0")} FILES / READY`;
  startBtn.disabled = queueItems.length === 0;
  if (!queueItems.length) {
    queue.innerHTML = '<div class="ncm-empty">队列为空 · 拖入 .ncm 文件开始</div>';
  }
}

function updateSummary(processed, success, fail) {
  const total = Math.max(1, queueItems.length);
  const percent = Math.round((processed / total) * 100);
  ring.style.setProperty("--percent", percent);
  ringPercent.textContent = String(percent).padStart(2, "0");
  batchPercent.textContent = `${percent}%`;
  statProcessed.textContent = String(processed);
  statSuccess.textContent = String(success);
  statFail.textContent = String(fail);
  retryBtn.textContent = `重试失败 (${fail})`;
  retryBtn.disabled = fail === 0 || converting;
  if (percent === 100) {
    ringState.textContent = fail ? "COMPLETED WITH ERRORS" : "ALL COMPLETE";
    outputCaption.textContent = `${success} 首已转换 · 可播放`;
  } else if (percent > 0) {
    ringState.textContent = "CONVERTING";
  } else {
    ringState.textContent = "READY TO START";
  }
}

async function convertItem(row, index) {
  row.dataset.state = "active";
  row.querySelector(".ncm-row-status").textContent = "DECRYPT";
  log(`→ 解析 ${row.dataset.name} · 校验 NCM 头`, "warn");
  const bar = row.querySelector(".ncm-row-bar span");
  for (let pct = 0; pct <= 100; pct += 10) {
    bar.style.width = `${pct}%`;
    await new Promise((r) => setTimeout(r, 45));
  }
  const fails = index === 2 && queueItems.length === 3 && !row.dataset.retried;
  if (fails) {
    row.dataset.state = "fail";
    row.querySelector(".ncm-row-status").textContent = "FAILED";
    log(`× ${row.dataset.name} · 未找到有效音频流`, "dim");
    return { success: false };
  }
  row.dataset.state = "done";
  row.querySelector(".ncm-row-status").innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="m5 12 4 4L19 6"/></svg>DONE';
  log(`✓ 输出 ${row.dataset.name.replace(/\.ncm$/, ".mp3")}`, "ok");
  return { success: true };
}

async function startConversion() {
  if (converting) return;
  if (!queueItems.length) {
    notify("队列为空 · 先加入文件");
    return;
  }
  converting = true;
  startBtn.disabled = true;
  retryBtn.disabled = true;
  startLabel.textContent = "转换中…";
  log("开始转换 · 内核 ncmdump 1.5.0", "warn");
  let success = 0;
  let fail = 0;
  for (let i = 0; i < queueItems.length; i += 1) {
    const row = queueItems[i];
    if (row.dataset.state === "done") {
      success += 1;
      continue;
    }
    const result = await convertItem(row, i);
    if (result.success) success += 1;
    else fail += 1;
    updateSummary(success + fail, success, fail);
  }
  converting = false;
  startBtn.disabled = false;
  startLabel.textContent = "重新开始";
  updateSummary(queueItems.length, success, fail);
  if (deleteSource.checked && success > 0) {
    log(`✓ 已安全删除 ${success} 个源文件 · 均已确认输出`, "ok");
  } else if (deleteSource.checked) {
    log("— 未删除任何源文件 · 无成功输出", "dim");
  }
  notify(fail ? `${success} 首成功，${fail} 个失败可重试` : `${success} 首转换完成 · 文件只在本机`);
}

startBtn.addEventListener("click", startConversion);

retryBtn.addEventListener("click", async () => {
  const failed = queueItems.filter((row) => row.dataset.state === "fail");
  if (!failed.length) return;
  converting = true;
  retryBtn.disabled = true;
  startBtn.disabled = true;
  startLabel.textContent = "重试中…";
  log(`↻ 重试失败队列 · ${failed.length} 个`, "warn");
  let recovered = 0;
  for (const row of failed) {
    row.dataset.retried = "true";
    const bar = row.querySelector(".ncm-row-bar span");
    bar.style.width = "0%";
    row.dataset.state = "active";
    row.querySelector(".ncm-row-status").textContent = "RETRY";
    await new Promise((r) => setTimeout(r, 480));
    bar.style.width = "100%";
    await new Promise((r) => setTimeout(r, 220));
    row.dataset.state = "done";
    row.querySelector(".ncm-row-status").innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="m5 12 4 4L19 6"/></svg>DONE';
    log(`✓ 重试成功 · ${row.dataset.name.replace(/\.ncm$/, ".flac")}`, "ok");
    recovered += 1;
  }
  converting = false;
  startBtn.disabled = false;
  startLabel.textContent = "重新开始";
  const success = queueItems.filter((row) => row.dataset.state === "done").length;
  updateSummary(queueItems.length, success, 0);
  notify(`${recovered} 个文件重试成功`);
});

dropzone.addEventListener("dragover", (event) => {
  event.preventDefault();
  dropzone.dataset.dragging = "true";
});

dropzone.addEventListener("dragleave", () => {
  dropzone.dataset.dragging = "false";
});

dropzone.addEventListener("drop", (event) => {
  event.preventDefault();
  dropzone.dataset.dragging = "false";
  addFiles([...event.dataTransfer.files]);
});

fileInput.addEventListener("change", () => {
  addFiles([...fileInput.files]);
  fileInput.value = "";
});

dropzone.addEventListener("click", (event) => {
  if (event.target !== fileInput) {
    fileInput.click();
  }
});

deleteSource.addEventListener("change", () => {
  if (deleteSource.checked) {
    notify("已启用安全删源 · 仅在确认输出后删除");
    log("⚠ 已启用删除源文件 · 仅成功输出后生效", "warn");
  }
});

document.querySelector("[data-ncm-settings]").addEventListener("click", () => {
  notify("设置：输出目录 / 子目录结构 / 重试次数");
});

document.querySelector("[data-ncm-help]").addEventListener("click", () => {
  notify("帮助：拖入文件即可；成功与否以新音频文件为准");
});

syncQueue();
updateSummary(0, 0, 0);

const routePath = document.getElementById("route-path");
const routeGlow = document.getElementById("route-glow");
const routeProgress = document.getElementById("route-progress");
const marker = document.getElementById("map-pin");
const markerLabel = document.getElementById("map-pin-label");
const coordsLabel = document.getElementById("map-coordinates");
const latInput = document.getElementById("lat-input");
const lngInput = document.getElementById("lng-input");
const paceRange = document.getElementById("pace-range");
const paceOutput = document.getElementById("pace-output");
const playBtn = document.getElementById("play-btn");
const playIcon = document.getElementById("play-icon");
const hudState = document.getElementById("hud-state");
const hudTime = document.getElementById("hud-time");
const hudBar = document.getElementById("hud-bar");
const hudDistance = document.getElementById("hud-distance");
const hudPace = document.getElementById("hud-pace");
const hudSpeed = document.getElementById("hud-speed");
const locatorToast = document.getElementById("locator-toast");
const mapStatus = document.getElementById("map-status-text");
const deviceSession = document.getElementById("device-session");
const deviceState = document.getElementById("device-state");
const mapStage = document.getElementById("map-stage");
const mapCanvas = document.getElementById("map-canvas");
const teleportBtn = document.getElementById("teleport-btn");
const teleportLabel = document.getElementById("teleport-label");
const clearBtn = document.getElementById("clear-btn");
const routeShape = document.getElementById("route-shape");
const presetZone = document.getElementById("preset-zone");

const presets = {
  qilin: {
    name: "启林南操场",
    lat: "23.161409",
    lng: "113.363423",
    x: 58,
    y: 51,
    d: "M152 380 C217 326 222 279 294 259 S406 282 451 330 S540 382 598 328 S641 222 733 203",
    glow: "M152 380 C217 326 222 279 294 259 S406 282 451 330 S540 382 598 328 S641 222 733 203",
    distance: "2.40",
    duration: 522
  },
  chengxi: {
    name: "城西校区",
    lat: "19.984208",
    lng: "110.330758",
    x: 37,
    y: 45,
    d: "M171 322 C222 249 312 248 354 301 S421 400 493 373 S579 268 660 252 S724 305 755 374",
    glow: "M171 322 C222 249 312 248 354 301 S421 400 493 373 S579 268 660 252 S724 305 755 374",
    distance: "2.00",
    duration: 438
  },
  custom: {
    name: "自定义坐标",
    lat: "23.154112",
    lng: "113.347902",
    x: 68,
    y: 62,
    d: "M238 452 C294 391 349 350 403 364 S489 443 554 423 S617 327 690 315 S747 361 768 423",
    glow: "M238 452 C294 391 349 350 403 364 S489 443 554 423 S617 327 690 315 S747 361 768 423",
    distance: "1.60",
    duration: 352
  }
};

let activePreset = "qilin";
let activeDuration = 522;
let playing = false;
let teleported = false;
let progress = 0;
let lastFrame = 0;
let animationFrame;
let toastTimer;
let customPoint = false;
const totalDistance = 2.4;

function notify(text) {
  locatorToast.textContent = text;
  locatorToast.dataset.show = "true";
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    locatorToast.dataset.show = "false";
  }, 2400);
}

function formatTime(seconds) {
  const m = Math.floor(seconds / 60);
  const s = Math.floor(seconds % 60);
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

function paceLabel(seconds) {
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return `${m}'${String(s).padStart(2, "0")}"`;
}

function setMarker(x, y) {
  marker.style.left = `${x}%`;
  marker.style.top = `${y}%`;
  markerLabel.style.left = `calc(${x}% + 24px)`;
  markerLabel.style.top = `calc(${y}% + 37px)`;
}

function setRoute(preset) {
  routePath.setAttribute("d", preset.d);
  routeGlow.setAttribute("d", preset.glow);
  routeProgress.setAttribute("d", "");
  progress = 0;
  activeDuration = preset.duration;
  setMarker(preset.x, preset.y);
  markerLabel.textContent = `${preset.name} · ${preset.lat}, ${preset.lng}`;
  coordsLabel.textContent = `${preset.lat}° N · ${preset.lng}° E`;
  latInput.value = preset.lat;
  lngInput.value = preset.lng;
  hudBar.style.width = "0%";
  hudTime.textContent = `00:00 / ${formatTime(preset.duration)}`;
  hudDistance.textContent = `0.00 / ${preset.distance} km`;
  hudState.textContent = "轨迹就绪 · 尚未开始";
  hudPace.textContent = paceLabel(Number(paceRange.value));
  hudSpeed.textContent = (60 / (Number(paceRange.value) / 60)).toFixed(1);
  updatePlayIcon(false);
}

function updatePlayIcon(isPlaying) {
  playIcon.innerHTML = isPlaying
    ? '<path d="M8 5h3v14H8zM14 5h3v14h-3z"/>'
    : '<path d="M8 5v14l11-7L8 5Z"/>';
  playBtn.setAttribute("aria-label", isPlaying ? "暂停路线" : "播放路线");
}

function routeLength() {
  return routePath.getTotalLength();
}

function setProgress(percent) {
  const length = routeLength();
  const point = routePath.getPointAtLength(length * (percent / 100));
  const box = routePath.getBBox();
  const x = (point.x / 900) * 100;
  const y = (point.y / 560) * 100;
  setMarker(x, y);
  routeProgress.setAttribute(
    "d",
    routePath.getAttribute("d")
  );
  routeProgress.style.strokeDasharray = `${length * (percent / 100)} ${length}`;
  routeProgress.style.strokeDashoffset = "0";
  const preset = presets[activePreset];
  hudBar.style.width = `${percent}%`;
  hudTime.textContent = `${formatTime((activeDuration * percent) / 100)} / ${formatTime(activeDuration)}`;
  hudDistance.textContent = `${((Number(preset.distance) * percent) / 100).toFixed(2)} / ${preset.distance} km`;
  if (percent > 0 && percent < 100) hudState.textContent = "轨迹播放中 · 1 Hz 采样";
  if (percent >= 100) hudState.textContent = "轨迹完成 · 可清除模拟";
}

function frame(timestamp) {
  if (!playing) return;
  if (!lastFrame) lastFrame = timestamp;
  const delta = timestamp - lastFrame;
  lastFrame = timestamp;
  progress = Math.min(100, progress + (delta / (activeDuration * 1000)) * 100);
  setProgress(progress);
  if (progress >= 100) {
    playing = false;
    updatePlayIcon(false);
    mapStatus.innerHTML = "SIMULATION <strong>ARRIVED</strong>";
    notify("轨迹播放完成 · 模拟定位停在终点");
    return;
  }
  animationFrame = requestAnimationFrame(frame);
}

function startRoute() {
  if (progress >= 100) {
    progress = 0;
    setProgress(0);
  }
  playing = true;
  lastFrame = 0;
  updatePlayIcon(true);
  mapStatus.innerHTML = "SIMULATION <strong>PLAYING</strong>";
  hudState.textContent = "建立 DVT 会话 · 开始回放";
  notify("DVT 会话已建立 · 按真实配速回放");
  cancelAnimationFrame(animationFrame);
  animationFrame = requestAnimationFrame(frame);
}

function pauseRoute() {
  playing = false;
  updatePlayIcon(false);
  cancelAnimationFrame(animationFrame);
  mapStatus.innerHTML = "SIMULATION <strong>PAUSED</strong>";
  hudState.textContent = "已暂停 · 位置保持在当前点";
}

function teleport() {
  cancelAnimationFrame(animationFrame);
  playing = false;
  updatePlayIcon(false);
  progress = 0;
  setProgress(0);
  teleported = true;
  teleportLabel.textContent = "已传送到此位置";
  teleportBtn.classList.add("is-sent");
  setTimeout(() => {
    teleportLabel.textContent = "重新传送到此位置";
    teleportBtn.classList.remove("is-sent");
  }, 2300);
  mapStatus.innerHTML = "SIMULATION <strong>ACTIVE</strong>";
  hudState.textContent = "位置已下发 · 会话常驻";
  deviceSession.textContent = "DVT-" + Math.random().toString(16).slice(2, 6).toUpperCase();
  deviceState.textContent = "iPhone 15 · 模拟定位生效中";
  notify("已下发定位 · 原版设备不受影响");
}

function clearSimulation() {
  cancelAnimationFrame(animationFrame);
  playing = false;
  updatePlayIcon(false);
  progress = 0;
  setProgress(0);
  teleported = false;
  teleportLabel.textContent = "传送到此位置";
  mapStatus.innerHTML = "SIMULATION <strong>IDLE</strong>";
  hudState.textContent = "模拟已清除 · 回到真实定位";
  deviceSession.textContent = "—";
  deviceState.textContent = "iPhone 15 · 无活动会话";
  notify("已结束会话 · 设备回到真实定位");
}

function setPreset(key) {
  activePreset = key;
  customPoint = false;
  const preset = presets[key];
  document.querySelectorAll(".place-option").forEach((option) => {
    option.dataset.active = String(option.dataset.place === key);
  });
  presetZone.textContent = "WGS-84";
  setRoute(preset);
  mapStatus.innerHTML = "SIMULATION <strong>IDLE</strong>";
  deviceState.textContent = "iPhone 15 · 会话就绪";
  document.querySelectorAll(".mode-switch button").forEach((button) => {
    button.dataset.active = String(button.dataset.mode === "teleport");
    button.setAttribute("aria-selected", String(button.dataset.mode === "teleport"));
  });
}

document.getElementById("place-options").addEventListener("click", (event) => {
  const option = event.target.closest(".place-option");
  if (!option) return;
  setPreset(option.dataset.place);
  notify(`已切换到 ${presets[option.dataset.place].name}`);
});

document.querySelectorAll(".mode-switch button").forEach((button) => {
  button.addEventListener("click", () => {
    document.querySelectorAll(".mode-switch button").forEach((item) => {
      item.dataset.active = String(item === button);
      item.setAttribute("aria-selected", String(item === button));
    });
    const mode = button.dataset.mode;
    if (mode === "teleport") {
      hudState.textContent = "定点传送 · 单点会话";
      teleportLabel.textContent = "传送到此位置";
    } else if (mode === "campus") {
      hudState.textContent = "校园跑 · 按真实配速";
      teleportLabel.textContent = "开始校园跑";
      if (activePreset === "custom") setPreset("qilin");
    } else {
      hudState.textContent = "路线模拟 · 连点路径点";
      teleportLabel.textContent = "生成路线并开始";
    }
  });
});

teleportBtn.addEventListener("click", teleport);
clearBtn.addEventListener("click", clearSimulation);

playBtn.addEventListener("click", () => {
  if (playing) {
    pauseRoute();
  } else {
    startRoute();
  }
});

paceRange.addEventListener("input", () => {
  const seconds = Number(paceRange.value);
  paceOutput.textContent = `${paceLabel(seconds)} / km`;
  hudPace.textContent = paceLabel(seconds);
  hudSpeed.textContent = (60 / (seconds / 60)).toFixed(1);
});

routeShape.addEventListener("change", () => {
  const preset = { ...presets[activePreset] };
  if (routeShape.value === "track") {
    preset.d = "M203 243 C291 223 374 212 447 254 S577 341 660 319 S745 262 751 338 S680 445 565 440 S394 415 302 444 S190 369 203 243";
    preset.duration = 468;
    preset.distance = "2.10";
  } else if (routeShape.value === "points") {
    preset.d = "M171 334 L284 274 L346 341 L459 288 L536 361 L654 311 L734 379";
    preset.duration = 386;
    preset.distance = "1.70";
  }
  routePath.setAttribute("d", preset.d);
  routeGlow.setAttribute("d", preset.d);
  activeDuration = preset.duration;
  progress = 0;
  setProgress(0);
  hudTime.textContent = `00:00 / ${formatTime(preset.duration)}`;
  hudDistance.textContent = `0.00 / ${preset.distance} km`;
  hudState.textContent = "路线已重排 · 等待开始";
  notify("路线形状已更新");
});

[latInput, lngInput].forEach((field) => {
  field.addEventListener("change", () => {
    const lat = Number(latInput.value);
    const lng = Number(lngInput.value);
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) {
      notify("经纬度格式无效");
      return;
    }
    coordsLabel.textContent = `${lat.toFixed(6)}° N · ${lng.toFixed(6)}° E`;
    markerLabel.textContent = `自定义坐标 · ${lat.toFixed(6)}, ${lng.toFixed(6)}`;
    document.querySelectorAll(".place-option").forEach((option) => {
      option.dataset.active = String(option.dataset.place === "custom");
    });
    activePreset = "custom";
    customPoint = true;
    presetZone.textContent = "WGS-84";
    notify("坐标已更新 · 点击传送下发");
  });
});

mapCanvas.addEventListener("click", (event) => {
  if (event.target.closest(".device-card, .route-hud, .map-top, .map-status")) return;
  const rect = mapCanvas.getBoundingClientRect();
  const x = Math.min(88, Math.max(12, ((event.clientX - rect.left) / rect.width) * 100));
  const y = Math.min(82, Math.max(18, ((event.clientY - rect.top) / rect.height) * 100));
  const preset = presets[activePreset];
  setMarker(x, y);
  markerLabel.textContent = `拾取点 · ${x.toFixed(0)}%, ${y.toFixed(0)}%`;
  document.querySelectorAll(".place-option").forEach((option) => {
    option.dataset.active = "false";
  });
  customPoint = true;
  presetZone.textContent = "PICKED";
  notify("已拾取地图点 · 可传送到此位置");
});

document.querySelectorAll(".map-layers button").forEach((button) => {
  button.addEventListener("click", () => {
    document.querySelectorAll(".map-layers button").forEach((item) => {
      item.dataset.active = String(item === button);
    });
    mapCanvas.dataset.layer = button.dataset.layer;
    notify(button.dataset.layer === "satellite" ? "卫星图层 · 仅视觉演示" : "地图图层 · WGS-84");
  });
});

setRoute(presets.qilin);
setProgress(0);

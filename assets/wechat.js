const thread = document.getElementById("thread");
const composer = document.getElementById("composer");
const input = document.getElementById("wx-input");
const toastNode = document.getElementById("wx-toast");
const pipeline = document.getElementById("pipeline");
const pipeCaption = document.getElementById("pipe-caption");
const memoryCount = document.getElementById("memory-count");
const headName = document.getElementById("head-name");
const avatarPhoto = "../assets/avatar-small.jpg";
const ocrPhoto = "../assets/wechat-ocr-photo.jpg";

const headAvatar = document.getElementById("head-avatar");

const chatProfiles = {
  lin: {
    name: "林芸",
    avatar: "林",
    seed: "在线 · 私聊",
    reply: [
      "记得。你上次说在准备那门要写很多推导的课，今天进度怎么样？",
      "这句话我先存进长期记忆。下次不用再从头解释一遍。",
      "可以。我会先看具体内容，再决定要不要调用图片或语音理解。"
    ]
  },
  group: {
    name: "实验室摸鱼群",
    avatar: "群",
    seed: "在线 · 群聊",
    reply: [
      "群里有人问关灯时间，我只在被 @ 的时候接话，不刷屏。",
      "按今天的值班表，22:30。需要我私聊提醒值班的人吗？",
      "这个玩笑我记下了，但不会自动复述给其他人。"
    ]
  },
  chen: {
    name: "陈屿",
    avatar: "陈",
    seed: "在线 · 私聊",
    reply: [
      "语音我本地转写完了：他在问明天几点出发。",
      "我把刚才那条 14 秒的语音转成了文字，没有上传音频。",
      "这条我只需要一句话回复，不用再带上下文。"
    ]
  },
  memes: {
    name: "表情包词典",
    avatar: "梗",
    seed: "本地词库 · 248 张",
    reply: [
      "这张新表情第一次出现，我会先描述并存入词典；再出现时只发文字，省 token。",
      "已记住这张图的语义：假装镇定。相似场景我会优先用它。",
      "表情包不是图片理解，而是带语境的小词典。"
    ]
  },
  night: {
    name: "夜间模式",
    avatar: "夜",
    seed: "定时任务 · 23:30",
    reply: [
      "晚安任务已配置：23:30 发送，过点不补发。",
      "定时消息只发给指定的人，不会在群里广播。",
      "如果今天已经发过，我不会重复打扰。"
    ]
  }
};

let activeChat = "lin";
let replyIndex = 0;
let messageCount = 0;
let toastTimer;
let typingNode;

function showToast(text) {
  toastNode.textContent = text;
  toastNode.dataset.show = "true";
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    toastNode.dataset.show = "false";
  }, 2400);
}

function nowLabel() {
  return new Intl.DateTimeFormat("en-GB", { hour: "2-digit", minute: "2-digit", hour12: false }).format(new Date());
}

function scrollThread() {
  thread.scrollTop = thread.scrollHeight;
}

function updatePipeline(live = false) {
  const stages = pipeline.querySelectorAll(".wx-pipe-step");
  stages.forEach((stage, index) => {
    const status = stage.querySelector(".wx-pipe-status");
    if (live) {
      stage.dataset.state = index === 0 ? "live" : "";
      status.textContent = index === 0 ? "RUNNING" : "QUEUED";
    } else {
      stage.dataset.state = "done";
      status.textContent = "DONE";
    }
  });
}

function addMessage({ out = false, avatar, avatarColor, html, meta, attachment }) {
  const node = document.createElement("div");
  node.className = "wx-message";
  if (out) node.dataset.out = "true";

  const avatarNode = document.createElement("span");
  avatarNode.className = "wx-avatar";
  if (avatarColor) avatarNode.dataset.color = avatarColor;
  if (avatar === "D") {
    const photo = document.createElement("img");
    photo.src = avatarPhoto;
    photo.alt = "Delete 的头像";
    photo.width = 460;
    photo.height = 460;
    avatarNode.appendChild(photo);
  } else {
    avatarNode.textContent = avatar;
  }

  const body = document.createElement("div");
  body.className = "wx-message-body";

  if (attachment) {
    const box = document.createElement("div");
    box.className = "wx-bubble-attachment";
    box.innerHTML = attachment;
    body.appendChild(box);
  }
  if (html) {
    const bubble = document.createElement("div");
    bubble.className = "wx-bubble";
    bubble.innerHTML = html;
    body.appendChild(bubble);
  }

  const metaNode = document.createElement("div");
  metaNode.className = "wx-message-meta";
  metaNode.textContent = meta || nowLabel();
  body.appendChild(metaNode);

  node.append(avatarNode, body);
  thread.appendChild(node);
  messageCount += 1;
  scrollThread();
  return node;
}

function showTyping() {
  typingNode = document.createElement("div");
  typingNode.className = "wx-message";
  typingNode.innerHTML = `
    <span class="wx-avatar" data-color="mint">AI</span>
    <div class="wx-message-body">
      <div class="wx-bubble wx-typing-bubble"><i></i><i></i><i></i></div>
    </div>`;
  thread.appendChild(typingNode);
  scrollThread();
}

function finishTyping() {
  if (!typingNode) return;
  typingNode.remove();
  typingNode = null;
}

function reply(text) {
  updatePipeline(true);
  pipeCaption.textContent = "TURN " + String(messageCount + 1).padStart(2, "0") + " · THINKING";
  showTyping();
  setTimeout(() => {
    finishTyping();
    addMessage({
      avatar: "AI",
      avatarColor: "mint",
      html: `<span class="tag">LOCAL AI</span><br>${text}`,
      meta: nowLabel() + " · 1.3s"
    });
    updatePipeline(false);
    pipeCaption.textContent = "LAST TURN · 1.3s";
    const count = Number(memoryCount.textContent.match(/\d+/)?.[0] || 8) + 1;
    memoryCount.textContent = `长期摘要 ${String(count).padStart(2, "0")}`;
    showToast("已写入本地记忆 · 不上传云端");
  }, 1150);
}

function setChat(key) {
  activeChat = key;
  const profile = chatProfiles[key];
  replyIndex = 0;
  headName.textContent = profile.name;
  headAvatar.textContent = profile.avatar;
  document.querySelectorAll(".wx-chat-item").forEach((item) => {
    item.dataset.selected = String(item.dataset.chat === key);
    if (item.dataset.chat === key) item.dataset.unread = "false";
  });
  document.querySelectorAll(".wx-mobile-chat").forEach((item) => {
    item.setAttribute("aria-pressed", String(item.dataset.mobileChat === key));
  });
  document.getElementById("head-status").textContent = profile.seed;
  thread.innerHTML = `<div class="wx-day">今天 · 本地会话 / ${profile.name}</div>`;
  addMessage({
    avatar: "AI",
    avatarColor: "mint",
    html: `<span class="tag">CONTEXT</span><br>已切到「${profile.name}」。这里只保留这个会话的上下文，不混用其他人的记忆。`,
    meta: nowLabel()
  });
  showToast("切换上下文 · 记忆按会话隔离");
}

document.getElementById("chat-list").addEventListener("click", (event) => {
  const item = event.target.closest(".wx-chat-item");
  if (!item) return;
  setChat(item.dataset.chat);
});

document.querySelectorAll(".wx-mobile-chat").forEach((button) => {
  button.addEventListener("click", () => setChat(button.dataset.mobileChat));
});

document.querySelectorAll(".wx-nav button").forEach((button) => {
  button.addEventListener("click", () => {
    showToast(button.textContent.trim() + " · 演示中为示意状态");
  });
});

document.querySelectorAll("[data-open-logs]").forEach((button) => {
  button.addEventListener("click", () => showToast("日志面板：每条真实命令与输出都在这里"));
});

function sendText(text) {
  const trimmed = text.trim();
  if (!trimmed) return;
  addMessage({ out: true, avatar: "D", avatarColor: "mint", html: trimmed });
  input.value = "";
  const profile = chatProfiles[activeChat];
  const answer = profile.reply[replyIndex % profile.reply.length];
  replyIndex += 1;
  reply(answer);
}

function sendAttachment(kind) {
  if (kind === "image") {
    addMessage({
      out: true,
      avatar: "D",
      avatarColor: "mint",
      attachment: `<div class="wx-image-preview"><img src="${ocrPhoto}" alt="戴蓝色棒球帽的白色毛绒玩偶趴在摊开的书上" width="720" height="720"><span>IMG_2841.HEIC</span></div>
        <div class="wx-attachment-info">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true"><path d="M4 5h16v14H4zM4 15l5-5 4 4 3-3 4 4"/></svg>
          原图 · 4032 × 3024 · OCR 完成
        </div>`,
      meta: nowLabel() + " · 已解密"
    });
    reply("这次先走原图与 OCR：识别到书页上的手写公式和旁边的笔，没有再额外调用联网。");
  } else if (kind === "voice") {
    addMessage({
      out: true,
      avatar: "D",
      avatarColor: "mint",
      meta: nowLabel() + " · 0:06",
      html: `<span class="tag">VOICE</span><br>▷ 0:06 · “明天九点在南门见，别又迟到。”</span>`
    });
    reply("语音已在本地用 sherpa-onnx 转写：明天九点，南门。需要我把这句话放进明天的提醒吗？");
  } else if (kind === "meme") {
    addMessage({
      out: true,
      avatar: "D",
      avatarColor: "mint",
      html: `<span class="tag">STICKER</span><br>［一只把书盖在脸上的白色玩偶］<br><span style="opacity:.55">假装复习完成</span>`,
      meta: nowLabel()
    });
    reply("第一次见这张表情，我已经描述并存入词典。下次同义场景就只发文字，不再重复理解图片。");
  } else {
    reply("我记得这件事。已经把它和“最近在忙的那门课”放在同一条长期记忆里，不混进其他会话。");
  }
}

composer.addEventListener("submit", (event) => {
  event.preventDefault();
  sendText(input.value);
});

document.querySelectorAll("[data-suggest]").forEach((button) => {
  button.addEventListener("click", () => {
    const kind = button.dataset.suggest;
    if (kind === "image" || kind === "voice" || kind === "meme") {
      sendAttachment(kind);
    } else {
      input.value = button.textContent;
      input.focus();
    }
  });
});

input.addEventListener("keydown", (event) => {
  if (event.key === "Enter" && !event.shiftKey) {
    event.preventDefault();
    sendText(input.value);
  }
});

thread.scrollTop = 0;

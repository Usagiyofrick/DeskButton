const result = document.getElementById("result");
let currentMission = null;

function escapeHtml(text) {
  return String(text)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;");
}

async function getAction(kind) {
  result.innerHTML = `<p class="muted">Выбираю миссию...</p>`;

  const res = await fetch(`/api/action/${kind}`);
  const data = await res.json();

  if (!res.ok) {
    result.innerHTML = `<p class="bad">Ошибка: ${escapeHtml(data.error || "unknown")}</p>`;
    return;
  }

  currentMission = data;

  result.innerHTML = `
    <p class="eyebrow">${escapeHtml(data.kind)} · ${escapeHtml(data.time)} · ${escapeHtml(data.difficulty)}</p>
    <h2>${escapeHtml(data.title)}</h2>
    <p>${escapeHtml(data.task)}</p>

    <div class="mission-actions">
      <button onclick="completeMission('done')">✅ Сделал</button>
      <button onclick="getAction('${escapeHtml(data.kind)}')">🔁 Другое</button>
      <button onclick="completeMission('skip')">🗑 Не хочу</button>
    </div>
  `;
}

async function completeMission(resultValue) {
  if (!currentMission) return;

  const payload = {
    id: currentMission.id,
    kind: currentMission.kind,
    title: currentMission.title,
    text: currentMission.task,
    result: resultValue,
  };

  const res = await fetch("/api/complete", {
    method: "POST",
    headers: {"Content-Type": "application/json"},
    body: JSON.stringify(payload),
  });

  const data = await res.json();

  if (!res.ok || !data.ok) {
    result.innerHTML = `<p class="bad">Не удалось сохранить.</p>`;
    return;
  }

  const label = resultValue === "done" ? "завершена" : "пропущена";

  result.innerHTML = `
    <h2>Миссия ${label}</h2>
    <p class="muted">${escapeHtml(currentMission.title)}</p>
    <div class="mission-actions">
      <button onclick="getAction('${escapeHtml(currentMission.kind)}')">Ещё одну такую</button>
      <button onclick="loadHistory()">История</button>
    </div>
  `;

  currentMission = null;
}

async function wake(device) {
  result.innerHTML = `<p class="muted">Отправляю Wake-on-LAN на ${device}...</p>`;

  const res = await fetch(`/api/wol/${device}`, { method: "POST" });
  const data = await res.json();

  result.innerHTML = `
    <h2>${data.ok ? "✅ WOL отправлен" : "❌ Ошибка WOL"}</h2>
    <pre>${escapeHtml(data.output)}</pre>
  `;
}

async function loadStatus() {
  result.innerHTML = `<p class="muted">Проверяю состояние...</p>`;

  const res = await fetch("/api/status");
  const data = await res.json();

  const text = data.checks
    .map(x => `$ ${x.cmd}\n${x.output}`)
    .join("\n\n");

  result.innerHTML = `
    <h2>📡 Статус</h2>
    <pre>${escapeHtml(text)}</pre>
  `;
}

async function loadHistory() {
  result.innerHTML = `<p class="muted">Загружаю историю...</p>`;

  const res = await fetch("/api/history");
  const data = await res.json();

  if (!data.items.length) {
    result.innerHTML = `<h2>История пуста</h2><p class="muted">Сделай или пропусти первую миссию.</p>`;
    return;
  }

  const html = data.items.map(item => {
    const icon = item.result === "done" ? "✅" : "🗑";
    return `
      <div class="history-item">
        <strong>${icon} ${escapeHtml(item.title)}</strong>
        <span>${escapeHtml(item.ts)} · ${escapeHtml(item.kind)}</span>
      </div>
    `;
  }).join("");

  result.innerHTML = `
    <h2>📜 История</h2>
    <div class="history">${html}</div>
  `;
}

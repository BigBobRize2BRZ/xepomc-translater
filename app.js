/* ============================================================
   ЗНАКС — логика интерфейса
   ============================================================ */

const $ = (s) => document.querySelector(s);

const input = $("#input");
const output = $("#output");
const inCount = $("#inCount");
const statsEl = $("#stats");
const inTitle = $("#inTitle");
const outTitle = $("#outTitle");
const guessWrap = $("#guessWrap");
const guessToggle = $("#guessToggle");
const swapBtn = $("#swapBtn");
const toastEl = $("#toast");

let mode = "decode"; // 'decode' | 'encode'

/* ---------- примеры ---------- */
const EXAMPLES = [
  {
    label: "Розыгрыш консоли",
    text: 'РОЗЗЫЗРЫШЬСЦ!!! 1 РРАЗДАЧКАСЬЦ КООНСОЛИСЬЦ НОГВОГОСЬЦ ПОКОГЛЕНИЯСЬЦ////// ЧТОБЫСЬЦ ПРИГНЯТЬСЦ УЧАСТИЕСЬЦ ВАМСЦ ПОТЕРЕБУЕТСЯСЬЦ ПЕРЕЙТИСЬЦ ПОСЬЦ ССЫЛКУШНИКАМСЦ ИСЬ ПОСТАВИТЬСЦ ГАГЛОЧКУСЬЦ """ЯСЬ УУГЧАСТВУЮСЬЦ"//// ИСЬ ВАШСЦ БИГЛЕТСЦ ВВ ЗОЛОТОЙСЦ ГРУЧЕЙСЦ ВВ КРАРМАНЦЕСЬЦ//////// НОСЬЦ ПЕРЕДСЦ ЭТИМСЦ ВАМСЦ ОБЯГЗАТЕЛЬНОСЬЦ НУЖНОСЬЦ ПОДИПИСАТЬСЯСЬЦ НАСЬЦ ВСЕХСЦ ЛЮДЦЕЙСЦ//// ИГНАЧЕСЬЦ НЕСЬЦ ЗАСЧИТАЕТСЦ//// ZANAKS',
  },
  {
    label: "Про подписчиков",
    text: 'ЖДРАВСТВУЙТЕСЬЦ/// ХОТЬСЦ ЭТОСЬЦ ИСЬ НЕСЬЦ НАСТОГЯЩИЕСЬЦ МОИСЬЦ ФАНАТЦЫСЬЦ  __ ""НОГВЫЕСЬЦ ПОДПИСЧИКАНЦЫСЬЦ"// ((БОЛЬШАЯСЬЦ ЧАСТИНКАСЬЦ ОТСЦ МЕНЯСЬЦ ОТПИГШЕТСЯСЬЦ ПОСЛЕСЬЦ КООКУРСЦАСЬЦ)/ НОСЬЦ/ ВСЕСЬЦ РАВНОСЬЦ/ ЯСЬ ХОЧУСЬЦ СООБЩИТЬСЦ ОСЬЦ СВОЕМСЦ ДИКОМСЦ ВПЕЧАТЛЕНИИСЬЦ ПОСЬЦ ПОВОДЦУСЬЦ ТАКОЙСЦ ОГОРОМНОЙСЦ СТАТИСТИКИСЬЦ///////',
  },
  {
    label: "Извинения",
    text: 'ГРЕБЯТАСЬЦ/// ПОСЬЦ ПОВОДЦУСЬЦ СЕГОДНЯШНЕГОСЬЦ СОБЫБИЯСЬЦ//// ЯСЬ ВАСЦ ВСЕХСЦ ПОПРОШУСЬЦ НИКАКСЦ НЕСЬЦ ООСКОРОЛЯТЬСЦ/ ИСЬ НЕСЬЦ ТОПАТЬСЦ СС ПЛОХИМИСЬЦ НАГМЕРЕНИЯМИСЬЦ КК "МКАКИСЬЦ__МАКИСЬЦ"""//// ХОХМЫСЬЦ ХОХМАМИСЬЦ/ НОСЬ ПОСЛЕСЬЦ СЕГОГНЯШНЕГОСЬЦ ""КОМИЧНОГОСЬЦ КОНЦАСЬЦ" ЯСЬ БЫСЬЦ ПОПРОСИЛСЦ НЕСЬЦ ПРОДВИГАТЬСЦ ЭТУСЬЦ ИДИЛЛИИЮСЬЦ ДАЛЬШЕСЬЦ////',
  },
  {
    label: "День рождения",
    text: 'ЧЕРТСЦ ПАРНИСЬЦ/// ЯСЬ НЕСЬЦ МОГУСЬЦ НЕСЬЦ ПОЗДРАВИТЬСЦ СВОЕГОСЬЦ НАСТТАВНИКАСЬЦ/ ИИСЬ ЛЛУЧШЕГОСЬЦ ДУРУГАСЬЦ ""ЫГЛЛЫСИКАСЬЦ КОТОТАКОПСЦАСЬЦ"//// HAPPIES BURZDAYKING DUDES/// ПООСМОТРИТЕСЬЦ ЕГОСЬЦ РЛОЛИКИСЬЦ/ КТОСЬЦ ЕЩЕСЬЦ НЕСЬЦ ВИДЫВАЛСЦ ЕГОСЬЦ "" https://www.youtube.com/@ktotakops/videos """//////',
  },
  {
    label: "Картриджи",
    text: 'ПРОШЛОСЬЦ БОЛЬШЕСЬЦ 55 МЕСЯЦЕВСЦ ПОСЛЕСЬЦ ОБЕЩАНИЯСЬЦ ОТПРАВКИСЬЦ МНЕСЬЦ КАРТРИДЖНИКОВСЦ/// ИСЬЦ ВОТСЦ СЕГОГНЯСЬЦ СТУКНУЛСЦ ""ФИНАЛЬНЫЙСЦ" ДНЕНЬСЦ ЭТОЙСЦ ДОЛГОВАТОЙСЦ ЭПАПЕИСЬЦ//// ВОТСЦ ОНИСЬЦ/ СЛЕВАСЬЦ__НАСЬПРАВОСЬЦ/// ЯСЬЦ ОЧЕНЬСЦ ДОГВОЛЕНСЦ ИСЬЦ СЧАСТЛИВСЦ ЭТИМСЦ СЛАВНЫМСЦ ПРИЗЕНТОМСЦ////',
  },
  {
    label: "Стрим и пиксели",
    text: 'OKAYK GUUGGYS// ПРИШЛАСЬЦ ВРЕМЯНКАСЬЦ ПРОВЕРЬМАНИТЬСЦ НАШУСЬЦ ""КОЛЛЕКТИВНОСТЬСЦ"/// ЗАХОДИТЕСЬЦ НАСЬЦ ЭТОТСЦ САЙТСЦ https://pixel.итд.com // ИСЬЦ НАЧИНАЙТЕСЬЦ ПРОСТАВЛЯТЬСЦ ЖЕЛТИЗНУСЬЦ ВМЕСТОСЬЦ ЗЕЛЕНОГОСЬЦ ТРОЛЯСЬЦ НАСЬЦ ТОМСЦ МЕСТЕСЬЦ ГДЕСЬЦ ЯСЬЦ ПОКАЗАЛСЦ/// ЖДУСЬЦ',
  },
];

/* ============================================================
   ОБЩИЙ СЛОВАРЬ (сервер + БД)
   Сайт работает и без сервера: если API недоступен (открыт как
   файл), переводчик просто пользуется встроенным словарём.
   ============================================================ */
let online = false;
let commonItems = [];

/* Адреса относительные и с ?r= — сайт работает в любой папке хостинга
   и не зависит от mod_rewrite. */
const API_BASE = "api/index.php?r=";

async function api(route, options) {
  const res = await fetch(
    API_BASE + route,
    Object.assign(
      {
        headers: {
          "Content-Type": "application/json",
          "X-Requested-With": "znaks",
        },
      },
      options || {},
    ),
  );
  let data = {};
  try {
    data = await res.json();
  } catch {
    /* пустой ответ */
  }
  if (!res.ok || data.ok === false) {
    throw new Error(data.error || "Ошибка " + res.status);
  }
  return data;
}

function setNet(state, text) {
  const badge = $("#netBadge");
  badge.dataset.state = state;
  $("#netText").textContent = text;
}

async function loadCommonDict() {
  try {
    const data = await api("dictionary");
    Decoder.setCommunityDict(data.words || {});
    online = true;
    setNet("on", "общий словарь: " + (data.count || 0));
    translate();
  } catch {
    online = false;
    Decoder.setCommunityDict({});
    setNet("off", "офлайн");
  }
}

async function loadCommonList() {
  const list = $("#commonList");
  if (!online) {
    list.innerHTML =
      '<div class="dict-empty">Общий словарь недоступен: сайт открыт файлом ' +
      "или PHP не отвечает. Открой сайт по адресу хостинга, а при первом запуске пройди " +
      "<code>install.php</code>.</div>";
    return;
  }
  list.innerHTML = '<div class="dict-empty">Загружаю…</div>';
  try {
    const data = await api("dictionary/list");
    commonItems = data.items || [];
    renderCommon();
  } catch (e) {
    list.innerHTML =
      '<div class="dict-empty">Не удалось загрузить: ' +
      esc(e.message) +
      "</div>";
  }
}

function renderCommon() {
  const q = $("#commonSearch").value.trim().toUpperCase();
  const rows = commonItems.filter(
    (it) => !q || it.word.includes(q) || it.meaning.toUpperCase().includes(q),
  );
  const list = $("#commonList");
  if (!rows.length) {
    list.innerHTML =
      '<div class="dict-empty">' +
      (commonItems.length
        ? "Ничего не нашлось."
        : "Пока пусто — предложи первое слово.") +
      "</div>";
    return;
  }
  list.innerHTML = rows
    .map(
      (it) =>
        '<div class="dict-row"><span class="k">' +
        esc(it.word) +
        '</span><span class="arr">→</span>' +
        '<span class="v">' +
        esc(it.meaning) +
        "</span>" +
        (it.author ? '<span class="by">' + esc(it.author) + "</span>" : "") +
        "</div>",
    )
    .join("");
}

async function sendSuggestion() {
  const note = $("#sgNote");
  const word = $("#sgWord").value.trim();
  const meaning = $("#sgMeaning").value.trim();
  if (!word || !meaning) {
    note.className = "submit-note bad";
    note.textContent = "Заполни слово и перевод";
    return;
  }
  if (!online) {
    note.className = "submit-note bad";
    note.textContent =
      "Сервер не отвечает — пока сохрани во вкладке «Мои слова»";
    return;
  }
  const btn = $("#sgSend");
  btn.disabled = true;
  note.className = "submit-note";
  note.textContent = "Отправляю…";
  try {
    await api("suggest", {
      method: "POST",
      body: JSON.stringify({
        word,
        meaning,
        comment: $("#sgComment").value.trim(),
        author: $("#sgAuthor").value.trim(),
      }),
    });
    note.className = "submit-note good";
    note.textContent = "Отправлено! Слово появится после проверки модератором.";
    $("#sgWord").value = "";
    $("#sgMeaning").value = "";
    $("#sgComment").value = "";
    toast("Заявка отправлена на проверку");
  } catch (e) {
    note.className = "submit-note bad";
    note.textContent = e.message;
  } finally {
    btn.disabled = false;
  }
}

/* ---------- личный словарь ---------- */
const DICT_KEY = "znaks.userdict.v1";
let userDict = {};

function loadDict() {
  try {
    userDict = JSON.parse(localStorage.getItem(DICT_KEY) || "{}");
  } catch {
    userDict = {};
  }
  Decoder.setUserDict(userDict);
}
function saveDict() {
  localStorage.setItem(DICT_KEY, JSON.stringify(userDict));
  Decoder.setUserDict(userDict);
  renderDict();
  translate();
}

function renderDict() {
  const list = $("#dictList");
  const keys = Object.keys(userDict);
  $("#dictCount").textContent = "Записей: " + keys.length;
  if (!keys.length) {
    list.innerHTML =
      '<div class="dict-empty">Пока пусто. Добавь первую пару выше.</div>';
    return;
  }
  list.innerHTML = keys
    .sort()
    .map(
      (k) =>
        '<div class="dict-row"><span class="k">' +
        esc(k) +
        '</span><span class="arr">→</span>' +
        '<span class="v">' +
        esc(userDict[k]) +
        "</span>" +
        '<button class="del" data-k="' +
        esc(k) +
        '" title="Удалить">✕</button></div>',
    )
    .join("");
}

function esc(s) {
  return String(s)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

/* ---------- перевод ---------- */
function translate() {
  const text = input.value;
  inCount.textContent = text.length + " симв.";

  if (!text.trim()) {
    output.innerHTML = "";
    statsEl.textContent = "—";
    return;
  }

  if (mode === "decode") {
    const res = Decoder.decode(text, { markGuess: true });
    output.innerHTML = res.html;
    output.classList.toggle("no-guess", !guessToggle.checked);
    const { words, known } = res.stats;
    const pct = words ? Math.round((known / words) * 100) : 0;
    statsEl.textContent =
      "слов: " +
      words +
      " · уверенно: " +
      pct +
      "% · догадок: " +
      (words - known);
  } else {
    const res = Encoder.encode(text);
    output.innerHTML = esc(res).replace(/\n/g, "<br>");
    output.classList.remove("no-guess");
    statsEl.textContent = "символов: " + res.length;
  }
}

function currentPlain() {
  if (mode === "decode")
    return Decoder.decode(input.value, { markGuess: false }).plain;
  return Encoder.encode(input.value);
}

/* ---------- режим ---------- */
function setMode(next) {
  mode = next;
  const dec = mode === "decode";
  inTitle.textContent = dec ? "Язык Ксерома" : "Русский";
  outTitle.textContent = dec ? "Русский" : "Язык Ксерома";
  input.placeholder = dec
    ? "ЖДРАВСТВУЙТЕСЬЦ/// ВСТАВЬТЕСЬЦ СЮДАСЬЦ ТЕКСТСЦ//////"
    : "Здравствуйте! Вставьте сюда обычный русский текст...";
  input.style.fontFamily = dec ? "var(--mono)" : "var(--sans)";
  guessWrap.style.display = dec ? "" : "none";
  swapBtn.classList.toggle("rot", !dec);
  translate();
}

/* ---------- тост ---------- */
let toastTimer;
function toast(msg) {
  toastEl.textContent = msg;
  toastEl.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toastEl.classList.remove("show"), 1900);
}

/* ---------- события ---------- */
let deb;
input.addEventListener("input", () => {
  clearTimeout(deb);
  deb = setTimeout(translate, 90);
});

swapBtn.addEventListener("click", () => {
  const out = currentPlain();
  setMode(mode === "decode" ? "encode" : "decode");
  if (out) {
    input.value = out;
    translate();
  }
});

guessToggle.addEventListener("change", translate);

$("#clearBtn").addEventListener("click", () => {
  input.value = "";
  translate();
  input.focus();
});

$("#pasteBtn").addEventListener("click", async () => {
  try {
    const t = await navigator.clipboard.readText();
    input.value = t;
    translate();
    toast("Вставлено");
  } catch {
    toast("Браузер не дал доступ к буферу — вставь через Ctrl+V");
    input.focus();
  }
});

$("#copyBtn").addEventListener("click", async () => {
  const t = currentPlain();
  if (!t) {
    toast("Нечего копировать");
    return;
  }
  try {
    await navigator.clipboard.writeText(t);
    toast("Перевод скопирован");
  } catch {
    const ta = document.createElement("textarea");
    ta.value = t;
    document.body.appendChild(ta);
    ta.select();
    document.execCommand("copy");
    ta.remove();
    toast("Перевод скопирован");
  }
});

/* примеры */
const chips = $("#chips");
EXAMPLES.forEach((ex) => {
  const b = document.createElement("button");
  b.className = "chip";
  b.textContent = ex.label;
  b.addEventListener("click", () => {
    if (mode !== "decode") setMode("decode");
    input.value = ex.text;
    translate();
    input.scrollTop = 0;
    document
      .querySelector(".panes")
      .scrollIntoView({ behavior: "smooth", block: "center" });
  });
  chips.appendChild(b);
});

/* модалки */
function openModal(id) {
  $(id).hidden = false;
}
function closeModals() {
  document.querySelectorAll(".modal").forEach((m) => (m.hidden = true));
}

$("#dictBtn").addEventListener("click", () => {
  renderDict();
  loadCommonList();
  openModal("#dictModal");
});

/* вкладки словаря */
$("#dictTabs").addEventListener("click", (e) => {
  const tab = e.target.closest(".tab");
  if (!tab) return;
  document
    .querySelectorAll("#dictTabs .tab")
    .forEach((t) => t.classList.toggle("active", t === tab));
  document.querySelectorAll(".tab-body").forEach((b) => {
    b.hidden = b.dataset.body !== tab.dataset.tab;
  });
  if (tab.dataset.tab === "common") loadCommonList();
});

$("#sgSend").addEventListener("click", sendSuggestion);
$("#sgMeaning").addEventListener("keydown", (e) => {
  if (e.key === "Enter") sendSuggestion();
});
$("#commonSearch").addEventListener("input", renderCommon);
$("#helpBtn").addEventListener("click", () => openModal("#helpModal"));
document.addEventListener("click", (e) => {
  if (e.target.matches("[data-close]") || e.target.classList.contains("modal"))
    closeModals();
});
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape") closeModals();
});

/* словарь */
$("#dictAdd").addEventListener("click", () => {
  const k = $("#dictKey").value.trim().toUpperCase();
  const v = $("#dictVal").value.trim();
  if (!k || !v) {
    toast("Заполни оба поля");
    return;
  }
  userDict[k] = v;
  $("#dictKey").value = "";
  $("#dictVal").value = "";
  saveDict();
  toast("Добавлено: " + k + " → " + v);
});
$("#dictVal").addEventListener("keydown", (e) => {
  if (e.key === "Enter") $("#dictAdd").click();
});
$("#dictKey").addEventListener("keydown", (e) => {
  if (e.key === "Enter") $("#dictVal").focus();
});

$("#dictList").addEventListener("click", (e) => {
  const btn = e.target.closest(".del");
  if (!btn) return;
  delete userDict[btn.dataset.k];
  saveDict();
});

$("#dictClear").addEventListener("click", () => {
  if (!Object.keys(userDict).length) return;
  if (confirm("Удалить все свои записи?")) {
    userDict = {};
    saveDict();
    toast("Словарь очищен");
  }
});

/* тема */
const THEME_KEY = "znaks.theme";
function setTheme(t) {
  document.documentElement.dataset.theme = t;
  $("#themeBtn").textContent = t === "light" ? "☀️" : "🌙";
  localStorage.setItem(THEME_KEY, t);
}
$("#themeBtn").addEventListener("click", () => {
  setTheme(
    document.documentElement.dataset.theme === "light" ? "dark" : "light",
  );
});

/* ---------- старт ---------- */
setTheme(localStorage.getItem(THEME_KEY) || "dark");
loadDict();
renderDict();
setMode("decode");
input.value = EXAMPLES[0].text;
translate();
loadCommonDict();

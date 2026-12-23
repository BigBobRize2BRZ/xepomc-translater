/* ============================================================
   ДЕКОДЕР: язык Ксерома  →  нормальный русский
   ============================================================
   Пайплайн:
     1. прячем ссылки под служебные метки
     2. фразовые замены (латиница и устойчивые связки)
     3. пословный разбор:
          глоссарий → снятие хвостов → схлопывание повторов
          → удаление вставной «Г» → удаление вставной «Ц»
          → повторная сверка со словарём
     4. нормализация пунктуации
     5. расстановка регистра
   ============================================================ */

const Decoder = (() => {
  /* служебные метки (никогда не встречаются во вводе) */
  const L0 = "\u0001",
    L1 = "\u0002"; // ссылка
  const G0 = "\u0003",
    G1 = "\u0004",
    G2 = "\u0005"; // догадка

  const isVowel = (ch) => !!ch && VOWELS.includes(ch);
  const isCons = (ch) => !!ch && CONSONANTS.includes(ch);

  /* ---------- хвосты-паразиты ---------- */
  /* Снимаем по одному хвосту за шаг и запоминаем каждую промежуточную
     форму: «ВАСЦ» → «ВАС» (нужное) → «ВА» (перебор). Правильную выберет
     сверка со словарём.                                                  */
  /* SUFFIXES — «безопасные» хвосты (для отката, когда слова нет в словаре);
     ALL_TAILS — плюс одиночная «Ц», её режем только при сверке со словарём */
  const ALL_TAILS = SUFFIXES.concat(["Ц"]);

  function stripOnce(w) {
    for (const s of SUFFIXES) {
      if (w.endsWith(s) && w.length - s.length >= 1)
        return w.slice(0, -s.length);
    }
    return null;
  }

  function stripTails(w) {
    let cur = w,
      next;
    while ((next = stripOnce(cur))) {
      if (next.length < 3 && !lookup(next)) break;
      cur = next;
    }
    return cur;
  }

  /* мягкий знак после гласной — тоже мусор: ДОДУМАТЬСЯЬ → ДОДУМАТЬСЯ */
  function fixSoft(w) {
    return w.replace(/([АЕЁИОУЫЭЮЯ])Ь+$/, "$1");
  }

  /* ---------- схлопывание повторов букв ---------- */
  function collapseDoubles(w) {
    let out = w.replace(/(.)\1+/g, "$1");
    if (out === w) return out; // ничего не схлопнули — чинить нечего
    for (const bad in DOUBLES) {
      if (out.startsWith(bad)) {
        out = DOUBLES[bad] + out.slice(bad.length);
        break;
      }
      if (out.includes(bad)) {
        out = out.replace(bad, DOUBLES[bad]);
        break;
      }
    }
    return out;
  }

  function isProtected(w, set) {
    if (set.has(w)) return true;
    for (const p of set) if (p.length >= 4 && w.startsWith(p)) return true;
    return false;
  }

  /* ---------- вставная «Г» ---------- */
  const RARE_AFTER_G = "БВЗМЧСШЩЖФЦПХТ";
  const COMMON_AFTER_G = "ДЛРНК";
  function dropG(w) {
    if (isProtected(w, PROTECTED_G)) return w;
    let out = "",
      dropped = false;
    for (let i = 0; i < w.length; i++) {
      const ch = w[i],
        prev = w[i - 1],
        next = w[i + 1];
      if (ch === "Г" && i > 0 && isVowel(prev) && isCons(next)) {
        if (RARE_AFTER_G.includes(next) || COMMON_AFTER_G.includes(next)) {
          dropped = true;
          continue;
        }
      }
      out += ch;
    }
    return dropped ? out : w;
  }

  /* ---------- вставная «Ц» ---------- */
  function dropC(w) {
    if (isProtected(w, PROTECTED_C)) return w;
    let out = "",
      dropped = false;
    for (let i = 0; i < w.length; i++) {
      const ch = w[i],
        prev = w[i - 1],
        next = w[i + 1];
      if (
        ch === "Ц" &&
        i > 0 &&
        (isCons(prev) || prev === "Ь") &&
        isVowel(next) &&
        prev !== "Ц"
      ) {
        dropped = true;
        continue;
      }
      out += ch;
    }
    return dropped ? out : w;
  }

  /* ---------- словари ----------
     Приоритет: личный словарь браузера → общий (одобренный админом,
     приходит с сервера) → встроенный глоссарий.                     */
  let userDict = {};
  let communityDict = {};
  const has = (o, k) => Object.prototype.hasOwnProperty.call(o, k);

  function setUserDict(d) {
    userDict = d || {};
  }
  function setCommunityDict(d) {
    communityDict = d || {};
  }
  function getCommunityDict() {
    return communityDict;
  }

  function lookup(key) {
    if (has(userDict, key)) return userDict[key];
    if (has(communityDict, key)) return communityDict[key];
    if (has(GLOSSARY, key)) return GLOSSARY[key];
    return null;
  }

  /* ---------- разбор одного слова ---------- */
  function decodeWord(raw) {
    const upper = raw.toUpperCase();

    if (/^\d+$/.test(raw)) {
      if (/^(\d)\1$/.test(raw)) return { text: raw[0], sure: true };
      return { text: raw, sure: true };
    }

    if (/^[A-Za-z']+$/.test(raw)) {
      const hit = lookup(upper) || LATIN[upper];
      if (hit) return { text: hit, sure: true };
      return { text: raw, sure: false };
    }

    /* 1) полный перебор форм: снимаем хвосты всеми способами */
    for (const cand of candidateForms(upper)) {
      for (const v of variantsOf(cand)) {
        const hit = lookup(v);
        if (hit) return { text: hit, sure: true };
      }
    }

    /* 2) словаря нет — чиним по правилам осторожно (без агрессивных хвостов) */
    const forms = variantsOf(stripTails(upper));
    const fallback = forms[forms.length - 1];
    return { text: fallback.toLowerCase(), sure: fallback === upper };
  }

  /* Все правдоподобные формы слова: обход в ширину по хвостам,
     стартуя и от исходного слова, и от схлопнутого.                */
  function candidateForms(upper) {
    const seen = new Set();
    const out = [];
    const queue = [];
    const push = (w) => {
      if (!w || seen.has(w)) return;
      seen.add(w);
      out.push(w);
      queue.push(w);
    };

    push(upper);
    push(collapseDoubles(fixSoft(upper)));

    while (queue.length) {
      const w = queue.shift();
      for (const s of ALL_TAILS) {
        if (!w.endsWith(s) || w.length - s.length < 1) continue;
        const n = w.slice(0, -s.length);
        if (n.length < 3 && !lookup(n)) continue; // не режем до огрызка
        push(n);
      }
    }
    return out;
  }

  /* ступени очистки одной формы слова */
  function variantsOf(c) {
    const out = [];
    const add = (v) => {
      if (v && out.indexOf(v) === -1) out.push(v);
    };
    add(c);
    const soft = fixSoft(c);
    add(soft);
    const col = collapseDoubles(soft);
    add(col);
    const g = dropG(col);
    add(g);
    add(dropC(g));
    return out;
  }

  /* ---------- пунктуация ---------- */
  function fixPunctuation(t) {
    t = t.replace(/_{2,}/g, "-");
    t = t.replace(/\/+\s*\?+/g, "?");
    t = t.replace(/\/+\s*!+/g, "!");
    t = t.replace(/\/{4,}/g, "...");
    t = t.replace(/\/{2,3}/g, ".");
    t = t.replace(/\//g, ",");
    t = t.replace(/@+/g, "»");
    t = t.replace(/\({2,}/g, "(").replace(/\){2,}/g, ")");

    /* кавычки: чередуем « и » */
    let open = true;
    t = t.replace(/"+/g, () => {
      open = !open;
      return open ? "»" : "«";
    });

    t = t.replace(/[ \t]+([,.!?;:»])/g, "$1");
    t = t.replace(/([«(])[ \t]+/g, "$1");
    t = t.replace(/,{2,}/g, ",");
    t = t.replace(/\.{4,}/g, "...");
    t = t.replace(/(^|[ \t])[,;]+/gm, "$1");
    t = t.replace(/,[ \t]*\./g, ".");
    t = t.replace(/([,.!?])(?=[«(A-Za-zА-Яа-яЁё0-9])/g, "$1 ");
    t = t.replace(/[ \t]{2,}/g, " ");
    t = t.replace(/[ \t]+$/gm, "");
    return t;
  }

  /* ---------- регистр ---------- */
  function restoreCase(t) {
    return t.replace(
      /(^|[.!?…]["»)\]]?[ \t]+|\n[ \t]*)([а-яёa-z])/g,
      (m, pre, ch) => pre + ch.toUpperCase(),
    );
  }

  const esc = (s) =>
    s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

  /* ---------- основной вход ---------- */
  function decode(text, opts) {
    opts = opts || {};
    const markGuess = opts.markGuess !== false;
    if (!text || !text.trim()) {
      return { html: "", plain: "", stats: { words: 0, known: 0 } };
    }

    /* 1. прячем ссылки */
    const links = [];
    let t = text.replace(/(https?:\/\/\S+|t\.me\/\S+|www\.\S+)/gi, (m) => {
      links.push(m);
      return L0 + (links.length - 1) + L1;
    });

    /* 2. фразы */
    for (const [re, rep] of PHRASES) t = t.replace(re, rep);

    /* 3. слова */
    let words = 0,
      known = 0;
    const WORD_RE = /[A-Za-zА-Яа-яЁё0-9']+/g;
    t = t.replace(WORD_RE, (m, idx, whole) => {
      // не трогаем номер спрятанной ссылки
      if (whole[idx - 1] === L0) return m;
      if (/^\d+$/.test(m)) {
        words++;
        known++;
        return /^(\d)\1$/.test(m) ? m[0] : m;
      }
      words++;
      const r = decodeWord(m);
      if (r.sure) {
        known++;
        return r.text;
      }
      return markGuess ? G0 + r.text + G1 + m + G2 : r.text;
    });

    /* 4-5. пунктуация и регистр */
    t = fixPunctuation(t);
    t = restoreCase(t);

    /* plain-версия (без меток) */
    const plain = t
      .replace(
        new RegExp(G0 + "([^" + G1 + "]*)" + G1 + "[^" + G2 + "]*" + G2, "g"),
        "$1",
      )
      .replace(new RegExp(L0 + "(\\d+)" + L1, "g"), (_, i) => links[+i])
      .trim();

    /* html-версия (с подсветкой догадок и кликабельными ссылками) */
    const html = esc(t)
      .replace(
        new RegExp(G0 + "([^" + G1 + "]*)" + G1 + "([^" + G2 + "]*)" + G2, "g"),
        (_, word, orig) =>
          '<span class="guess" data-orig="' +
          orig +
          '" title="в оригинале: ' +
          orig +
          '">' +
          word +
          "</span>",
      )
      .replace(new RegExp(L0 + "(\\d+)" + L1, "g"), (_, i) => {
        const url = links[+i];
        const href = url.startsWith("http") ? url : "https://" + url;
        return (
          '<a href="' +
          esc(href) +
          '" target="_blank" rel="noopener">' +
          esc(url) +
          "</a>"
        );
      })
      .replace(/\n/g, "<br>");

    return { html, plain, stats: { words, known } };
  }

  return {
    decode,
    decodeWord,
    setUserDict,
    setCommunityDict,
    getCommunityDict,
    stripTails,
    collapseDoubles,
    dropG,
    dropC,
  };
})();

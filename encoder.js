/* ============================================================
   КОДИРОВЩИК: нормальный русский  →  язык Ксерома
   ============================================================
   Правила (выведены из корпуса сообщений):
     • всё капсом
     • слово на гласную   → +СЬЦ      (НУЖНОСЬЦ)
       слово на согласную → +СЦ       (ВАМСЦ)
       односложные «я, и, в, с, по» → +СЬ / удвоение (ЯСЬ, ИСЬ, ВВ, СС)
     • вставка «Г» после гласной перед согласной (~ каждый 3-й случай)
     • удвоение первой буквы, растягивание гласных
     • «Ц» перед окончанием на гласную
     • пунктуация: . → ///   , → /   ! → //!!   ? → //?   « » → ""   - → __
   Случайность детерминированная (зависит от самого слова),
   поэтому один и тот же текст всегда кодируется одинаково.
   ============================================================ */

const Encoder = (() => {
  const VOW = "АЕЁИОУЫЭЮЯ";
  const CON = "БВГДЖЗЙКЛМНПРСТФХЦЧШЩ";

  /* детерминированный «рандом» из строки */
  function hash(s, salt) {
    let h = 2166136261 ^ salt;
    for (let i = 0; i < s.length; i++) {
      h ^= s.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return ((h >>> 0) % 1000) / 1000;
  }

  const SHORT = {
    Я: "ЯСЬ",
    И: "ИСЬ",
    В: "ВВ",
    С: "СС",
    А: "АСЬ",
    ПО: "ПОСЬЦ",
    НА: "НАСЬЦ",
    НЕ: "НЕСЬЦ",
    НО: "НОСЬЦ",
    ИЗ: "ИЗЗЕЦСЦ",
    РАЗ: "РАЗЗЕЦСЦ",
    ЗА: "ЗАСЬЦ",
    ДО: "ДОСЬЦ",
    ЕЩЕ: "ЕЩЕСЬЦ",
    ЁЩЕ: "ЕЩЕСЬЦ",
    ВСЕ: "ВСЕСЬЦ",
    ГДЕ: "ГДЕСЬЦ",
    ЧТО: "ЧТОСЬЦ",
    ЭТО: "ЭТОСЬЦ",
    ОЧЕНЬ: "ОГЧЕНЬСЦ",
    ПРИВЕТ: "HELLOUSES",
    ПОКА: "ZNAKS",
    СПАСИБО: "СПАСИБОСЬЦ",
    ОКЕЙ: "OKAYK",
    ДА: "ДАСЬЦ",
    НЕТ: "НЕТСЦ",
    РЕБЯТА: "ГРЕБЯТАСЬЦ",
  };

  function tail(w) {
    const last = w[w.length - 1];
    if (VOW.includes(last)) return "СЬЦ";
    return "СЦ";
  }

  function encodeWord(raw) {
    const upper = raw.toUpperCase();
    if (/^[A-Z0-9']+$/i.test(raw) || /^\d+$/.test(raw)) return upper;
    if (SHORT[upper]) return SHORT[upper];

    let w = upper;
    const r1 = hash(upper, 1),
      r2 = hash(upper, 7),
      r3 = hash(upper, 13);

    /* вставная «Г» после гласной перед согласной */
    if (w.length > 3) {
      const spots = [];
      for (let i = 1; i < w.length - 1; i++) {
        if (VOW.includes(w[i - 1]) && CON.includes(w[i]) && w[i] !== "Г")
          spots.push(i);
      }
      if (spots.length && r1 < 0.75) {
        const pos = spots[Math.floor(r1 * spots.length * 1.33) % spots.length];
        w = w.slice(0, pos) + "Г" + w.slice(pos);
      }
    }

    /* удвоение буквы */
    if (r2 < 0.35 && w.length > 2) {
      const pos = r2 < 0.18 ? 0 : 1;
      w = w.slice(0, pos + 1) + w[pos] + w.slice(pos + 1);
    }

    /* вставная «Ц» перед последней гласной-окончанием */
    if (r3 < 0.22 && w.length > 4) {
      const last = w[w.length - 1];
      if (VOW.includes(last) && CON.includes(w[w.length - 2])) {
        w = w.slice(0, -1) + "Ц" + last;
      }
    }

    return w + tail(w);
  }

  function encode(text) {
    if (!text || !text.trim()) return "";

    const links = [];
    let t = text.replace(/(https?:\/\/\S+|t\.me\/\S+|www\.\S+)/gi, (m) => {
      links.push(m);
      return "" + (links.length - 1) + "";
    });

    t = t.replace(/[A-Za-zА-Яа-яЁё0-9']+/g, (m, idx, whole) => {
      if (whole[idx - 1] === "") return m;
      return encodeWord(m);
    });

    /* пунктуация */
    t = t.replace(/\.{3,}/g, "////");
    t = t.replace(/!+/g, "//!!");
    t = t.replace(/\?+/g, "//?");
    t = t.replace(/[.:;]/g, "///");
    t = t.replace(/,/g, "/");
    t = t.replace(/[«»"“”]/g, '"');
    t = t.replace(/[—–-]/g, "__");
    t = t.replace(/(\d+)/g, (_, i) => links[+i]);
    t = t.replace(/[ \t]{2,}/g, " ");

    return t;
  }

  return { encode, encodeWord };
})();

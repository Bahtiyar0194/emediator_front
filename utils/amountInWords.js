// Сумма прописью — как в PDF договора (перенос numStr() из app/Helpers/helpers.php бэкенда).
// Нужна для предпросмотра в форме: «50 000 (пятьдесят тысяч) тенге».

const WORDS = {
  ru: {
    zero: "ноль",
    // [мужской род, женский род] — «один миллион», но «одна тысяча»
    ten: [
      ["", "один", "два", "три", "четыре", "пять", "шесть", "семь", "восемь", "девять"],
      ["", "одна", "две", "три", "четыре", "пять", "шесть", "семь", "восемь", "девять"],
    ],
    a20: ["десять", "одиннадцать", "двенадцать", "тринадцать", "четырнадцать", "пятнадцать", "шестнадцать", "семнадцать", "восемнадцать", "девятнадцать"],
    tens: ["", "", "двадцать", "тридцать", "сорок", "пятьдесят", "шестьдесят", "семьдесят", "восемьдесят", "девяносто"],
    hundred: ["", "сто", "двести", "триста", "четыреста", "пятьсот", "шестьсот", "семьсот", "восемьсот", "девятьсот"],
    // Разряды от старшего: [одна, две, пять, род]
    units: [
      ["миллиард", "миллиарда", "миллиардов", 0],
      ["миллион", "миллиона", "миллионов", 0],
      ["тысяча", "тысячи", "тысяч", 1],
      null,
    ],
    currency: "тенге",
  },
  kk: {
    zero: "нөл",
    ten: [
      ["", "бір", "екі", "үш", "төрт", "бес", "алты", "жеті", "сегіз", "тоғыз"],
      ["", "бір", "екі", "үш", "төрт", "бес", "алты", "жеті", "сегіз", "тоғыз"],
    ],
    a20: ["он", "он бір", "он екі", "он үш", "он төрт", "он бес", "он алты", "он жеті", "он сегіз", "он тоғыз"],
    tens: ["", "", "жиырма", "отыз", "қырық", "елу", "алпыс", "жетпіс", "сексен", "тоқсан"],
    hundred: ["", "жүз", "екі жүз", "үш жүз", "төрт жүз", "бес жүз", "алты жүз", "жеті жүз", "сегіз жүз", "тоғыз жүз"],
    units: [
      ["миллиард", "миллиард", "миллиард", 0],
      ["миллион", "миллион", "миллион", 0],
      ["мың", "мың", "мың", 1],
      null,
    ],
    currency: "теңге",
  },
};

// Максимум — 12 цифр (до миллиардов), как и на сервере
export const MAX_AMOUNT_DIGITS = 12;

const morph = (n, f1, f2, f5) => {
  n = Math.abs(n) % 100;
  if (n > 10 && n < 20) return f5;
  n %= 10;
  if (n > 1 && n < 5) return f2;
  if (n === 1) return f1;
  return f5;
};

const digitsOf = (value) => String(value ?? "").replace(/\D/g, "");

// Прописью без валюты: «пятьдесят тысяч»
export const amountInWords = (value, lang = "ru") => {
  const d = WORDS[lang] || WORDS.ru;
  const digits = digitsOf(value).replace(/^0+/, "");

  if (!digits) return d.zero;
  if (digits.length > MAX_AMOUNT_DIGITS) return "";

  const groups = digits.padStart(MAX_AMOUNT_DIGITS, "0").match(/\d{3}/g);
  const out = [];

  groups.forEach((group, index) => {
    const v = Number(group);
    if (!v) return;

    const unit = d.units[index];
    const gender = unit ? unit[3] : 0;
    const [i1, i2, i3] = group.split("").map(Number);

    out.push(d.hundred[i1]);
    if (i2 > 1) out.push(`${d.tens[i2]} ${d.ten[gender][i3]}`);
    else out.push(i2 > 0 ? d.a20[i3] : d.ten[gender][i3]);
    if (unit) out.push(morph(v, unit[0], unit[1], unit[2]));
  });

  return out.join(" ").replace(/\s{2,}/g, " ").trim();
};

// Как в договоре: «50 000 (пятьдесят тысяч) тенге»
export const amountForContract = (value, lang = "ru") => {
  const d = WORDS[lang] || WORDS.ru;
  const digits = digitsOf(value).replace(/^0+/, "") || "0";
  const words = amountInWords(digits, lang);

  if (!words) return "";

  const number = digits.replace(/\B(?=(\d{3})+(?!\d))/g, " ");

  return `${number} (${words}) ${d.currency}`;
};

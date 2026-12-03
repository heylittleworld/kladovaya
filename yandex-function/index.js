/* Кладовая — ИИ-помощник. Функция для Yandex Cloud Functions (Node.js).
   Точка входа: index.handler
   Переменные окружения:
     FOLDER_ID     — ID каталога Yandex Cloud
     SUPABASE_URL  — адрес Supabase-проекта «Кладовой»
     SUPABASE_KEY  — его Publishable key
     MODEL         — необязательно, по умолчанию yandexgpt/latest (можно yandexgpt-lite/latest — дешевле)
   У функции должен быть сервисный аккаунт с ролями ai.languageModels.user и ai.vision.user (для фото). */

const LLM_URL = "https://llm.api.cloud.yandex.net/foundationModels/v1/completion";
const OCR_URL = "https://ocr.api.cloud.yandex.net/ocr/v1/recognizeText";
const CORS = {
  "Access-Control-Allow-Origin": process.env.ALLOWED_ORIGIN || "*",
  "Access-Control-Allow-Headers": "Content-Type, Authorization, X-Supabase-Authorization",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Max-Age": "86400"
};
const reply = (code, obj) => ({ statusCode: code, headers: Object.assign({ "Content-Type": "application/json; charset=utf-8" }, CORS), body: JSON.stringify(obj) });
const str = (v, n) => String(v == null ? "" : v).slice(0, n);

module.exports.handler = async function (event, context) {
  if (event.httpMethod === "OPTIONS") return { statusCode: 204, headers: CORS, body: "" };
  if (event.httpMethod !== "POST") return reply(405, { error: "Нужен POST-запрос" });

  // 1. Отвечаем только тем, кто вошёл в «Кладовую»
  const headers = {};
  Object.keys(event.headers || {}).forEach((k) => { headers[k.toLowerCase()] = event.headers[k]; });
  const auth = headers["x-supabase-authorization"] || headers.authorization || "";
  if (!/^Bearer\s+\S+/.test(auth)) return reply(401, { error: "Нужно войти в приложении (☁︎)" });
  if (!process.env.SUPABASE_URL || !process.env.SUPABASE_KEY || !process.env.FOLDER_ID) return reply(500, { error: "В функции не заданы переменные FOLDER_ID, SUPABASE_URL, SUPABASE_KEY" });
  try {
    const r = await fetch(process.env.SUPABASE_URL.replace(/\/$/, "") + "/auth/v1/user", { headers: { apikey: process.env.SUPABASE_KEY, Authorization: auth } });
    if (!r.ok) return reply(401, { error: "Вход устарел — выйди и войди снова в ☁︎" });
  } catch (e) {
    return reply(502, { error: "Не удалось проверить вход: " + e.message });
  }

  // 2. Разбираем запрос
  let body;
  try {
    const raw = event.isBase64Encoded ? Buffer.from(event.body || "", "base64").toString("utf8") : event.body;
    body = JSON.parse(raw || "{}");
  } catch (e) {
    return reply(400, { error: "Некорректный запрос" });
  }
  const iam0 = context && context.token && context.token.access_token;
  let messages, temperature, maxTokens = "3000";
  if (body.task === "photo") {
    // Фото: сначала читаем надписи (Vision OCR), потом YandexGPT разбирает, что за продукты
    const img = String(body.image || "");
    if (!img || img.length > 5000000) return reply(400, { error: "Фото не пришло или слишком большое" });
    if (!iam0) return reply(500, { error: "У функции не указан сервисный аккаунт" });
    let ocrText = "";
    try {
      const o = await fetch(OCR_URL, { method: "POST", headers: { Authorization: "Bearer " + iam0, "x-folder-id": process.env.FOLDER_ID, "Content-Type": "application/json" }, body: JSON.stringify({ mimeType: "JPEG", languageCodes: ["ru", "en"], model: "page", content: img }) });
      const oj = await o.json().catch(() => null);
      if (!o.ok) return reply(502, { error: "Распознавание текста: " + ((oj && (oj.message || (oj.error && oj.error.message))) || o.status) + (o.status === 403 ? " — добавь сервисному аккаунту роль ai.vision.user" : "") });
      ocrText = (oj && oj.result && oj.result.textAnnotation && oj.result.textAnnotation.fullText) || "";
    } catch (e) { return reply(502, { error: "Распознавание текста недоступно: " + e.message }); }
    if (!ocrText.trim()) return reply(200, { ok: true, data: { items: [] }, note: "На фото не нашлось надписей" });
    messages = photoPrompt(body, ocrText); temperature = 0.2;
  }
  else if (body.task === "product") { messages = productPrompt(body); temperature = 0.2; }
  else if (body.task === "recipe") { messages = recipePrompt(body); temperature = 0.6; }
  else if (body.task === "plan") { messages = planPrompt(body); temperature = 0.7; maxTokens = "6000"; }
  else if (body.task === "swap") { messages = swapPrompt(body); temperature = 0.8; }
  else if (body.task === "chat") { messages = chatPrompt(body); temperature = 0.6; }
  else if (body.task === "now") { messages = nowPrompt(body); temperature = 0.8; }
  else return reply(400, { error: "Неизвестная задача" });

  // 3. Спрашиваем YandexGPT от имени сервисного аккаунта функции
  const iam = iam0;
  if (!iam) return reply(500, { error: "У функции не указан сервисный аккаунт" });
  const model = process.env.MODEL || "yandexgpt/latest";
  let res, j;
  try {
    res = await fetch(LLM_URL, {
      method: "POST",
      headers: { Authorization: "Bearer " + iam, "x-folder-id": process.env.FOLDER_ID, "Content-Type": "application/json" },
      body: JSON.stringify({ modelUri: "gpt://" + process.env.FOLDER_ID + "/" + model, completionOptions: { stream: false, temperature: temperature, maxTokens: maxTokens }, messages: messages })
    });
    j = await res.json().catch(() => null);
  } catch (e) {
    return reply(502, { error: "YandexGPT недоступен: " + e.message });
  }
  if (!res.ok) return reply(502, { error: "YandexGPT: " + ((j && j.error && (j.error.message || j.error.details)) || (j && j.message) || res.status) });
  const text = j && j.result && j.result.alternatives && j.result.alternatives[0] && j.result.alternatives[0].message && j.result.alternatives[0].message.text;
  let data = extractJSON(text || "");
  if (!data && body.task === "chat" && text) data = { reply: String(text).replace(/[*#`]/g, "").trim(), recipe: null };
  if (!data) return reply(502, { error: "ИИ ответил не в том формате, попробуй ещё раз", raw: str(text, 400) });
  return reply(200, { ok: true, data: data, usage: j.result.usage || null });
};

function extractJSON(t) {
  t = t.replace(/```(?:json)?/gi, "").trim();
  const a = t.indexOf("{"), b = t.lastIndexOf("}");
  if (a < 0 || b <= a) return null;
  try { return JSON.parse(t.slice(a, b + 1)); } catch (e) { return null; }
}

function productPrompt(b) {
  const known = (Array.isArray(b.known) ? b.known : []).slice(0, 200).map((k) => str(k[0], 30) + " — " + str(k[1], 60)).join("\n");
  return [
    { role: "system", text: "Ты помощник кухонного приложения. Отвечаешь ТОЛЬКО одним JSON-объектом, без пояснений и без markdown." },
    { role: "user", text:
      "Продукт, который пользователь положил в холодильник или кладовку: «" + str(b.name, 80) + "».\n\n" +
      "Если это по сути то же самое, что один из продуктов справочника ниже (например, «куриный бульон» ≈ «Бульон», «сливки 20%» ≈ «Сливки 10%»), укажи его код в поле same. Иначе same = null.\n\n" +
      "Справочник (код — название):\n" + known + "\n\n" +
      "Верни JSON строго такого вида:\n" +
      "{\"same\": \"код или null\", \"n\": \"короткое название с большой буквы\", " +
      "\"t\": \"тара: jar | bottle | carton | pot | tub | bag | block | can | count\", " +
      "\"cell\": \"если t=count — форма штуки: round | stick | egg | tub\", \"n0\": \"сколько штук обычно в покупке, число\", " +
      "\"place\": \"где хранить: fridge | door | freezer | pantry\", \"s\": \"сколько дней хранится там, число\", " +
      "\"cat\": \"отдел магазина: veg | dairy | protein | grocery | nuts | sauce | frozen | other\", \"c\": \"цвет продукта #RRGGBB\", " +
      "\"k\": ккал, \"p\": белок, \"f\": жиры, \"cb\": углеводы — на 100 г в готовом к еде виде, числа, " +
      "\"slot\": \"роль в салате или боуле: base | greens | protein | veg | crunch | sauce | accent | null\", \"g\": типичная порция в граммах, " +
      "\"ts\": {\"salt\": 0-2, \"sour\": 0-2, \"sweet\": 0-2, \"umami\": 0-2, \"fat\": 0-2, \"crunch\": 0-2}, " +
      "\"prep\": {\"order\": 1-5 (1 — готовится дольше всего), \"text\": \"как подготовить, с G вместо граммов, или пусто\", \"device\": \"например «Аэрогриль · 190 °C · 15 мин» или пусто\", \"tip\": \"короткий совет или пусто\"}, " +
      "\"note\": \"одно короткое предложение о хранении\"}\n" +
      "Тара: jar — банка, bottle — бутылка, carton — тетрапак, pot — кастрюля, tub — контейнер, bag — пакет, block — брусок (масло, сыр, тофу, рыба), can — консервы, count — поштучно." }
  ];
}

function photoPrompt(b, text) {
  const known = (Array.isArray(b.known) ? b.known : []).slice(0, 220).map((k) => str(k[0], 30) + " — " + str(k[1], 60)).join("\n");
  if (b.receipt) return receiptPrompt(text, known);
  return [
    { role: "system", text: "Ты помощник кухонного приложения. Отвечаешь ТОЛЬКО одним JSON-объектом, без пояснений и без markdown." },
    { role: "user", text:
      "Ниже текст, распознанный с фотографии продуктов (одна упаковка или целая полка). Текст может быть с ошибками и перемешан.\n---\n" + str(text, 6000) + "\n---\n" +
      "Найди все продукты питания. Не выдумывай то, чего нет в тексте; рекламные слова и составы не считаются продуктами. Если одинаковых упаковок несколько, укажи count. " +
      "Если на упаковке видна дата «годен до» или «употребить до» — переведи её в формат ГГГГ-ММ-ДД; если видна только дата изготовления и срок хранения — посчитай. Иначе exp = null.\n\n" +
      "Справочник (код — название), для поля same:\n" + known + "\n\n" +
      "Верни JSON: {\"items\": [{\"name\": \"короткое понятное название, например «Творог 5%» или «Молоко 2,5%»\", \"same\": \"код похожего продукта из справочника или null\", " +
      "\"count\": число упаковок, \"pk\": вес или объём одной упаковки числом или null, \"u\": \"г | мл | шт\", \"exp\": \"ГГГГ-ММ-ДД или null\", " +
      "\"t\": \"jar | bottle | carton | pot | tub | bag | block | can | count\", \"place\": \"fridge | door | freezer | pantry\", \"s\": дней хранения числом, " +
      "\"cat\": \"veg | dairy | protein | grocery | nuts | sauce | frozen | other\", \"c\": \"#RRGGBB\", \"k\": ккал, \"p\": белок, \"f\": жиры, \"cb\": углеводы на 100 г, " +
      "\"slot\": \"base | greens | protein | veg | crunch | sauce | accent | null\", \"g\": типичная порция в граммах}]}" }
  ];
}

function recipePrompt(b) {
  const stock = (Array.isArray(b.stock) ? b.stock : []).slice(0, 150).map((s) => "- " + (s[0] ? "[" + str(s[0], 30) + "] " : "") + str(s[1], 60) + " (" + ({ fresh: "свежее", soon: "съесть за 2–3 дня", urgent: "пора доесть", unknown: "срок не указан" }[s[2]] || "") + "; осталось " + str(s[3], 20) + "; " + str(s[4], 10) + ")").join("\n");
  const codes = (Array.isArray(b.codes) ? b.codes : []).slice(0, 200).map((c) => str(c[0], 30) + " — " + str(c[1], 60)).join("; ");
  const list = (a) => (Array.isArray(a) ? a : []).slice(0, 20).map((x) => str(x, 90)).join("; ") || "—";
  const ideas = b.mode === "ideas";
  return [
    { role: "system", text: "Ты шеф-повар домашней кухни и помощник по питанию. Придумываешь вкусные блюда ресторанного уровня из обычных продуктов. Пишешь по-русски, конкретно, с граммами, температурами и временем. Отвечаешь ТОЛЬКО одним JSON-объектом, без пояснений и без markdown." },
    { role: "user", text:
      "Предпочтения и ограничения (соблюдай строго):\n" + str(b.prefs, 2000) + "\n\n" +
      "Что сейчас есть дома (в квадратных скобках — код продукта):\n" + (stock || "— ничего не отмечено") + "\n\n" +
      "Соль, сахар, растительное и оливковое масло, кукурузный крахмал, вода, сушёный чеснок и обычные специи БЕЗ перца считай всегда доступными.\n" +
      (ideas ? "Можно добавить 1–3 продукта, которых нет дома, если они сильно улучшат блюдо.\n" : "Используй ТОЛЬКО то, что есть дома, и всегда доступные продукты. Ничего не докупать.\n") +
      "В первую очередь используй продукты с пометкой «пора доесть» и «съесть за 2–3 дня».\n" +
      "Недавно ела (не повторяй): " + list(b.recent) + ".\nОчень понравилось: " + list(b.loved) + ".\nНе понравилось: " + list(b.disliked) + ".\nНе предлагай снова: " + list(b.avoid) + ".\n" +
      "Пожелание: " + (str(b.wish, 300) || "нет") + ".\n\n" +
      (b.him ? "Это ужин на двоих: гарнир, овощи и соус — на 2 порции (мужу порция больше). Мне белок — " + str(b.her, 80) + ", мужу — " + str(b.him, 80) + " (" + (str(b.prefs2, 300) || "ест всё") + "). Распиши обе части так, чтобы готовились параллельно; в ингредиентах пометь «(Мише)» то, что только для мужа. kcal и p — только для моей порции.\nДуховки нет: аэрогриль, мультиварка, плита, блендер.\n\n" : "Духовки нет: аэрогриль, мультиварка, плита, блендер.\n\n") +
      "Сделай блюдо сбалансированным: соль, кислинка, сладость, жирность, умами и контраст текстур (мягкое + хрустящее). Для аэрогриля указывай температуру, время, нужно ли переворачивать и готовить партиями.\n\n" +
      "Коды справочника для поля d: " + codes + "\n\n" +
      "Верни JSON строго такого вида:\n" +
      "{\"name\": \"название\", \"time\": минуты числом, \"serv\": \"1 порция\", \"kcal\": ккал на порцию числом, \"p\": белок на порцию в граммах числом, " +
      "\"note\": \"1–2 предложения: почему это вкусно, какой баланс вкусов\", " +
      "\"ings\": [{\"n\": \"ингредиент\", \"q\": \"количество для человека, например 150 г или 1 ст. л.\", \"d\": \"код из справочника или null\", \"g\": граммы числом или null}], " +
      "\"steps\": [{\"text\": \"шаг\", \"device\": \"например «Аэрогриль · 190 °C · 20 мин · встряхнуть» или пусто\", \"tip\": \"короткий совет: как добиться хруста, почему так, или пусто\"}]}" }
  ];
}

/* ---------- чек из магазина ---------- */
function receiptPrompt(text, known) {
  return [
    { role: "system", text: "Ты помощник кухонного приложения. Отвечаешь ТОЛЬКО одним JSON-объектом, без пояснений и без markdown." },
    { role: "user", text:
      "Ниже текст, распознанный с фотографии кассового чека продуктового магазина. Названия в чеке сокращены (например «ТВОР ПРОСТ 5% 180Г», «ОГУРЦЫ СРЕДНЕПЛ»), текст может быть с ошибками.\n---\n" + str(text, 7000) + "\n---\n" +
      "Найди строки с продуктами питания. Пропусти пакеты, скидки, бонусы, итоги, НДС, а также непродукты: бытовую химию, корм для животных, косметику, сигареты. " +
      "Количество бери из чека: «2 × 89,90» — count 2. Весовой товар (например 0,62 кг) — count 1 и pk 620, u «г». Если в названии указан вес или объём упаковки (180Г, 1Л, 0.9Л) — это pk. " +
      "Дату годности в чеке не ищи: exp = null.\n\n" +
      "Справочник (код — название), для поля same:\n" + known + "\n\n" +
      "Верни JSON: {\"items\": [{\"raw\": \"строка из чека как есть\", \"name\": \"понятное название, например «Творог 5%» или «Огурцы»\", \"same\": \"код похожего продукта из справочника или null\", " +
      "\"count\": число, \"pk\": вес или объём одной упаковки числом или null, \"u\": \"г | мл | шт\", \"exp\": null, " +
      "\"t\": \"jar | bottle | carton | pot | tub | bag | block | can | count\", \"place\": \"fridge | door | freezer | pantry\", \"s\": дней хранения числом, " +
      "\"cat\": \"veg | dairy | protein | grocery | nuts | sauce | frozen | other\", \"c\": \"#RRGGBB\", \"k\": ккал, \"p\": белок, \"f\": жиры, \"cb\": углеводы на 100 г, " +
      "\"slot\": \"base | greens | protein | veg | crunch | sauce | accent | null\", \"g\": типичная порция в граммах}]}" }
  ];
}

/* ---------- меню на несколько дней ---------- */
function stockLines(b) {
  return (Array.isArray(b.stock) ? b.stock : []).slice(0, 150).map((s) => "- " + str(s[1], 60) + " (" + ({ fresh: "свежее", soon: "съесть за 2–3 дня", urgent: "пора доесть", unknown: "срок не указан" }[s[2]] || "") + "; осталось " + str(s[3], 20) + ")").join("\n") || "— ничего не отмечено";
}
const lst = (a, n) => (Array.isArray(a) ? a : []).slice(0, n || 20).map((x) => str(x, 90)).join("; ") || "—";
function familyRules(b) {
  return "Обо мне (соблюдай строго):\n" + str(b.prefs, 2000) + "\n\n" +
    "О муже: " + (str(b.prefs2, 600) || "ест всё, включая мясо и курицу") + "\n\n" +
    "Техника: аэрогриль, мультиварка, индукционная плита, блендер. ДУХОВКИ НЕТ — не предлагай запекание в духовке.\n" +
    "Соль, сахар, растительное и оливковое масло, кукурузный крахмал, вода, сушёный чеснок и специи БЕЗ перца есть всегда.\n" +
    "Завтрак — только для меня, 5–15 минут, 300–450 ккал, белка от 20 г.\n" +
    "Обед — только для меня, простой, 15–35 минут, 400–550 ккал, белка от 20 г.\n" +
    "Ужин — на двоих и лёгкий для меня: 300–450 ккал, белка от 20 г. Гарнир, овощи и соус общие; белок разный: мне — то, что я ем (рыба, тофу, яйца, бобовые, сыр понемногу), мужу — мясо или курица. Обе части готовятся параллельно, без лишней посуды.\n";
}
const MEAL_JSON = "{\"name\": \"название общей части блюда\", \"her\": \"мой белок или пусто для обеда\", \"him\": \"белок мужа или пусто для обеда\", \"time\": минуты, \"kcal\": ккал моей порции, \"p\": белок моей порции в граммах, \"uses\": [\"продукты из дома, которые пойдут в блюдо\"]}";
const PLAN_MEAL_JSON = "одно из трёх: " +
  "{\"kind\": \"cook\", \"name\": \"блюдо, которое готовлю\", \"her\": \"мой белок или пусто\", \"him\": \"белок мужа или пусто\", \"time\": минуты, \"kcal\": ккал моей порции, \"p\": белок моей порции, \"uses\": [\"продукты из дома\"], \"portions\": на сколько приёмов пищи хватит (1–3), \"eaters\": \"two\" если едим вдвоём или \"me\" если только я} " +
  "или {\"kind\": \"left\", \"from\": \"код блюда, которое доедаю, например 1d\"} " +
  "или {\"kind\": \"simple\", \"name\": \"что собрать\", \"items\": \"коротко из чего, например: отварить макароны, огурец, кусочек сыра\", \"time\": минуты, \"kcal\": ккал, \"p\": белок}";
function rhythmRules(r) {
  r = String(r || "2");
  const common = "- Блюдо на несколько раз (portions 2–3): его остатки ставь как kind left на ближайшие следующие приёмы пищи — того же или следующего дня. Хорошо хранятся 2–3 дня: супы, рагу, плов, крупы с овощами, котлеты, запеканки. Рыбу, салаты и яйца на потом не оставляй.\n" +
    "- Для ужина eaters = two (на двоих), если не просили иначе; завтраки и обеды — me. Количество продуктов в покупках считай на все portions и всех едоков.\n" +
    "- kind simple — когда готовить не хочется: собрать за 5–15 минут из того, что есть, без рецепта (например: отварить макароны + огурец + сыр; йогурт с орехами; бутерброд с яйцом).\n";
  if (r === "1") return "Ритм: готовлю каждый день. В основном kind cook на 1 раз; остатки (left) — только если блюдо само просится на два раза; simple — изредка.\n" + common;
  if (r === "3") return "Ритм: готовлю редко — 2–3 раза в неделю. Каждое kind cook — на 3 раза; остальное — left и simple. Готовить по-настоящему не чаще раза в 2–3 дня.\n" + common;
  return "Ритм: готовлю примерно раз в 2 дня. В день, когда готовлю, — одно kind cook на 2–3 раза; в остальные приёмы пищи — его остатки (left) или simple. Не ставь два cook в один день.\n" + common;
}
const BUY_JSON = "{\"n\": \"продукт\", \"q\": \"сколько купить всего, например 600 г или 2 шт\", \"cat\": \"veg | dairy | protein | grocery | nuts | sauce | frozen | other\", \"fresh\": true если портится за неделю (овощи, зелень, рыба, мясо, молочное) или false если это база (крупы, макароны, консервы, соусы, заморозка, орехи), \"for\": [\"коды блюд, например 1d\"]}";
function mealsText(m) {
  m = String(m || "ld"); const n = [];
  if (m.indexOf("b") >= 0) n.push("завтраки"); if (m.indexOf("l") >= 0) n.push("обеды"); if (m.indexOf("d") >= 0) n.push("ужины");
  return (n.length < 3 && n.length ? "только " : "") + (n.length ? n.join(" и ").replace(" и ", n.length === 3 ? ", " : " и ") : "обеды и ужины");
}
function planPrompt(b) {
  const days = (Array.isArray(b.days) ? b.days : []).slice(0, 7).map((d, i) => (i + 1) + " — " + str(d, 30)).join("\n");
  return [
    { role: "system", text: "Ты шеф-повар домашней кухни и помощник по питанию. Составляешь простое и вкусное меню, чтобы человеку не нужно было думать, что приготовить и что купить. Пишешь по-русски. Отвечаешь ТОЛЬКО одним JSON-объектом, без пояснений и без markdown." },
    { role: "user", text:
      familyRules(b) + "\nЧто сейчас есть дома:\n" + stockLines(b) + "\n\n" +
      "Составь " + mealsText(b.meals) + " на эти дни:\n" + days + "\n" +
      "Код блюда: номер дня и буква: b — завтрак, l — обед, d — ужин (например 1b, 1l, 1d, 2l).\n\n" +
      "Правила:\n" +
      "- В первые дни используй то, что «пора доесть» и «съесть за 2–3 дня».\n" +
      "- Переиспользуй продукты между днями, чтобы покупать меньше и ничего не выбрасывать: одна тыква, один пучок зелени — на несколько блюд.\n" +
      "- Не повторяй одно и то же блюдо, чередуй крупы и белки.\n" +
      "- Скоропортящееся (рыба, зелень, огурцы) ставь в первые 2–3 дня после покупки.\n" +
      rhythmRules(b.rhythm) +
      "- Недавно ела (не повторяй): " + lst(b.recent) + ". Очень понравилось: " + lst(b.loved, 10) + ". Не понравилось: " + lst(b.disliked, 10) + ".\n" +
      "- Пожелание: " + (str(b.wish, 300) || "нет") + ".\n\n" +
      "Список покупок: только то, чего нет дома, количество сразу на все дни, с учётом порций мужа.\n" +
      "Заготовки: одно короткое предложение, что приготовить заранее одним заходом, или пусто.\n\n" +
      "Верни JSON строго такого вида:\n" +
      "{\"days\": [{\"b\": БЛЮДО, \"l\": БЛЮДО, \"d\": БЛЮДО}], \"prep\": \"заготовки\", \"buy\": [" + BUY_JSON + "]}\n" +
      "Где БЛЮДО — " + PLAN_MEAL_JSON + ".\nВ days ровно столько элементов, сколько дней. В каждом дне ключи b, l, d; для приёма пищи, который не нужен, — null. Для завтрака и обеда her и him — пустые строки." }
  ];
}
function swapPrompt(b) {
  const isD = b.slot === "d", slotRu = { b: "завтрак", l: "обед", d: "ужин" }[b.slot] || "обед";
  return [
    { role: "system", text: "Ты шеф-повар домашней кухни. Пишешь по-русски. Отвечаешь ТОЛЬКО одним JSON-объектом, без пояснений и без markdown." },
    { role: "user", text:
      familyRules(b) + "\nЧто сейчас есть дома:\n" + stockLines(b) + "\n\n" +
      "В меню на " + str(b.day, 30) + " стоит " + slotRu + " «" + str(b.old, 120) + "». Мне не хочется — предложи другое блюдо, заметно отличающееся.\n" +
      "Остальные блюда меню (не повторяй): " + lst(b.others, 20) + ".\n" +
      "Уже в списке покупок (можно использовать): " + lst(b.shop, 40) + ".\n" +
      "Пожелание: " + (str(b.wish, 300) || "нет") + ".\n" +
      "Лучше обойтись тем, что есть дома и в списке покупок; если без покупки никак — максимум 1–3 продукта.\n\n" +
      "Верни JSON: {\"meal\": " + MEAL_JSON + ", \"buy\": [" + BUY_JSON.replace("коды блюд, например 1d", "пусто") + "]}" + (isD ? "" : "\nЭто " + slotRu + " только для меня: her и him — пустые строки.") }
  ];
}
function nowPrompt(b) {
  return [
    { role: "system", text: "Ты шеф-повар домашней кухни. Пишешь по-русски. Отвечаешь ТОЛЬКО одним JSON-объектом, без пояснений и без markdown." },
    { role: "user", text:
      "Обо мне (соблюдай строго):\n" + str(b.prefs, 2000) + "\n\n" +
      "Техника: аэрогриль, мультиварка, индукционная плита, блендер. Духовки нет.\n" +
      "Что сейчас есть дома:\n" + stockLines(b) + "\n" +
      "Соль, сахар, масло, кукурузный крахмал, специи без перца есть всегда.\n\n" +
      "Я голодная прямо сейчас (" + (str(b.meal, 20) || "обед") + "). Предложи 3 разных блюда ТОЛЬКО из того, что есть дома, быстрее 25 минут, белка от 15 г. Сначала то, что пора доесть. Не повторяй: " + lst(b.recent) + ".\n\n" +
      "Верни JSON: {\"options\": [{\"name\": \"название\", \"time\": минуты, \"kcal\": ккал, \"p\": белок в граммах, \"why\": \"из чего, коротко\"}]}" }
  ];
}

/* ---------- посоветоваться (свободный разговор) ---------- */
function chatPrompt(b) {
  const msgs = (Array.isArray(b.msgs) ? b.msgs : []).slice(-10).map((m) => ({ role: m.r === "a" ? "assistant" : "user", text: str(m.t, 1500) })).filter((m) => m.text);
  const codes = (Array.isArray(b.codes) ? b.codes : []).slice(0, 250).map((c) => str(c[0], 30) + " — " + str(c[1], 50)).join("; ");
  const sys =
    "Ты дружелюбный шеф-повар и помощник на домашней кухне. Человек советуется, что и как приготовить. Пишешь по-русски, просто и коротко, как подруга-повар: без воды и без markdown-разметки (без звёздочек и решёток).\n\n" +
    familyRules(b) + "\nЧто сейчас есть дома:\n" + stockLines(b) + "\n\n" +
    "Как отвечать:\n" +
    "- Отвечай на то, что спросили. Если просят «и что-нибудь ещё к этому» — предложи 2–3 конкретных варианта.\n" +
    "- Если блюдо понятно и человек хочет его готовить (или просит рецепт) — дай рецепт в поле recipe, а в reply напиши 1–3 предложения: главный совет и чем дополнить.\n" +
    "- Если в рецепте несколько блюд (например паста и салат) — объедини их в один рецепт с общими шагами по порядку, чтобы всё было готово одновременно.\n" +
    "- Если предлагаешь несколько вариантов блюд — перечисли их коротко в reply и продублируй короткие названия в options (2–4 штуки), recipe = null. Если вариантов нет — options = [].\n" +
    "- Если вопрос простой (сколько варить, чем заменить) — ответь в reply, recipe = null.\n" +
    "- Если для блюда чего-то нет дома — скажи, чем заменить из того, что есть, или что докупить.\n\n" +
    "Коды справочника для поля d: " + codes + "\n\n" +
    "Отвечай ТОЛЬКО одним JSON-объектом:\n" +
    "{\"reply\": \"текст ответа\", \"options\": [\"короткое название варианта\"], \"recipe\": null или {\"name\": \"название\", \"time\": минуты, \"serv\": \"1 порция\", \"kcal\": ккал на мою порцию, \"p\": белок на мою порцию, \"note\": \"1 предложение\", " +
    "\"ings\": [{\"n\": \"ингредиент\", \"q\": \"количество\", \"d\": \"код или null\", \"g\": граммы или null}], \"steps\": [{\"text\": \"шаг\", \"device\": \"например «Плита · 8 мин» или пусто\", \"tip\": \"совет или пусто\"}]}}";
  return [{ role: "system", text: sys }].concat(msgs.length ? msgs : [{ role: "user", text: "Что мне приготовить?" }]);
}

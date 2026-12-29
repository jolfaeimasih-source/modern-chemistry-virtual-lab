const SEGMENT_TERMS = {
  laboratories: ["laboratory", "lab", "آزمایشگاه"],
  universities: ["university", "research center", "دانشگاه", "مرکز پژوهشی"],
  industrial_qc: ["quality control", "qc", "factory", "کنترل کیفیت", "کارخانه"],
  schools: ["school", "education", "مدرسه", "آموزش"],
  medical_labs: ["medical laboratory", "diagnostic", "تشخیص طبی", "آزمایشگاه پزشکی"],
  all: ["laboratory", "lab", "research", "آزمایشگاه", "پژوهش"],
};

export function allowedHttpsUrl(candidate, allowedHosts) {
  try {
    const url = new URL(candidate);
    if (url.protocol !== "https:" || url.username || url.password) return null;
    const host = url.hostname.toLowerCase();
    const allowed = allowedHosts.some((item) => {
      const domain = String(item).toLowerCase().replace(/^\.+|\.+$/g, "");
      return domain && (host === domain || host.endsWith("." + domain));
    });
    return allowed ? url.toString() : null;
  } catch {
    return null;
  }
}

export function sourceHost(baseUrl) {
  try {
    const url = new URL(baseUrl);
    return url.protocol === "https:" ? url.hostname.toLowerCase() : null;
  } catch {
    return null;
  }
}

function normalizedText(value) {
  return String(value ?? "").toLocaleLowerCase("fa").normalize("NFKC").replace(/[\u064B-\u065F\u0670]/g, " ").replace(/\s+/g, " ").trim();
}

export function scoreSearchEvidence({ title, snippet, keywords = [], productCategories = [], segment = "all", trustWeight = 0.5 }) {
  const haystack = normalizedText([title, snippet].join(" "));
  const matchedKeywords = [...new Set(keywords.map(normalizedText).filter((term) => term.length > 1 && haystack.includes(term)))];
  const matchedCategories = [...new Set(productCategories.map(normalizedText).filter((term) => term.length > 1 && haystack.includes(term)))];
  const segmentTerms = SEGMENT_TERMS[segment] ?? SEGMENT_TERMS.all;
  const matchedSegmentTerms = segmentTerms.filter((term) => haystack.includes(normalizedText(term)));
  const keywordScore = Math.min(0.36, matchedKeywords.length * 0.12);
  const categoryScore = matchedCategories.length ? 0.2 : 0;
  const segmentScore = matchedSegmentTerms.length ? 0.15 : 0;
  const trustScore = Math.max(0, Math.min(1, Number(trustWeight) || 0)) * 0.15;
  const confidence = Math.min(0.95, Math.round((0.2 + keywordScore + categoryScore + segmentScore + trustScore) * 1000) / 1000);
  const reasons = [];
  if (matchedKeywords.length) reasons.push("کلیدواژه‌های مأموریت در عنوان یا خلاصه منبع دیده شده‌اند.");
  if (matchedCategories.length) reasons.push("دسته محصول در شواهد منبع تطبیق دارد.");
  if (matchedSegmentTerms.length) reasons.push("نشانه‌ای مرتبط با بخش هدف بازار پیدا شده است.");
  reasons.push("وزن اعتماد منبع در امتیاز لحاظ شده؛ این امتیاز تأیید هویت یا نیاز خرید نیست.");

  const fitLevel = confidence >= 0.75 ? "high" : confidence >= 0.55 ? "medium" : "low";
  const potentialNeeds = productCategories.filter((term) => {
    const normalized = normalizedText(term);
    return normalized.length > 1 && haystack.includes(normalized);
  });
  const recommendedNextStep = fitLevel === "high"
    ? "هویت و اطلاعات سازمان را با یک منبع مستقل دیگر تطبیق دهید؛ سپس نیاز فنی و گروه محصول مرتبط را بررسی و پیش‌نویس پیشنهاد فروش تهیه کنید."
    : fitLevel === "medium"
      ? "نام مجموعه، حوزه فعالیت و منطقه را با یک منبع معتبر دیگر راستی‌آزمایی کنید و شواهد بیشتری درباره نیاز احتمالی جمع‌آوری کنید."
      : "فعلاً سرنخ را وارد CRM نکنید؛ ابتدا جست‌وجوی تکمیلی و شواهد مستقل برای تناسب مجموعه با محصولات انجام دهید.";

  return {
    confidence,
    fitLevel,
    potentialNeeds,
    recommendedNextStep,
    matchedKeywords,
    matchedCategories,
    matchedSegmentTerms,
    reasons,
    verificationStatus: "unverified",
  };
}

export function buildDiscoveryQueries({ keywords = [], productCategories = [], region = "", segment = "all" }) {
  const terms = [...new Set([...keywords, ...productCategories].map((x) => String(x).trim().slice(0, 100)).filter(Boolean))].slice(0, 8);
  const segmentTerm = ({
    laboratories: "آزمایشگاه",
    universities: "دانشگاه مرکز پژوهشی",
    industrial_qc: "کارخانه کنترل کیفیت",
    schools: "مدرسه مرکز آموزشی",
    medical_labs: "آزمایشگاه تشخیص طبی",
    all: "آزمایشگاه دانشگاه کارخانه",
  })[segment] ?? "آزمایشگاه";
  const query = [segmentTerm, ...terms, String(region).slice(0, 100)].filter(Boolean).join(" ").replace(/\s+/g, " ").trim().slice(0, 600);
  return query ? [query] : [];
}


export function buildSearxngSearchUrl(baseUrl, query, countryCode = "IR") {
  let base;
  try {
    base = new URL(baseUrl);
  } catch {
    throw new Error("searxng_base_url_invalid");
  }
  if (
    base.protocol !== "https:" ||
    !base.hostname ||
    base.username ||
    base.password ||
    base.search ||
    base.hash
  ) {
    throw new Error("searxng_base_url_invalid");
  }
  const prefix = base.pathname.replace(/\\/+$/g, "");
  const endpoint = new URL(`${prefix}/search`, base.origin);
  endpoint.searchParams.set("q", String(query).slice(0, 600));
  endpoint.searchParams.set("format", "json");
  endpoint.searchParams.set("language", countryCode === "IR" ? "fa-IR" : "en-US");
  endpoint.searchParams.set("safesearch", "1");
  return endpoint;
}

export function normalizeSearxngResults(payload) {
  if (!Array.isArray(payload?.results)) return [];
  return payload.results.map((item) => ({
    url: typeof item?.url === "string" ? item.url : "",
    title: typeof item?.title === "string" ? item.title : "",
    description: typeof item?.content === "string"
      ? item.content
      : typeof item?.description === "string"
        ? item.description
        : "",
  }));
}

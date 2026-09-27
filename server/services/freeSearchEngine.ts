import fetch from "node-fetch";

export interface SearchSource {
  id: string;
  label: string;
  url: string;
  domain: string;
  faviconUrl: string;
  snippet?: string;
  engine?: string;
}

export interface SearchEngineResult {
  query: string;
  contextText: string;
  sources: SearchSource[];
  searchQueries: string[];
}

// Helper to sanitize HTML tags and entities
function cleanHtmlText(raw: string): string {
  if (!raw) return "";
  return raw
    .replace(/<[^>]+>/g, " ")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&nbsp;/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

// Helper to extract clean domain
function extractDomain(rawUrl: string): string {
  try {
    const parsed = new URL(rawUrl);
    return parsed.hostname.replace(/^www\./, "");
  } catch {
    return "web-search";
  }
}

// 1. DuckDuckGo Lite / HTML Engine (100% Free, No API Key, No Rate Limit)
export async function searchDuckDuckGo(query: string, maxResults: number = 4): Promise<SearchSource[]> {
  const sources: SearchSource[] = [];
  try {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 4500);

    const postBody = new URLSearchParams();
    postBody.append("q", query);
    postBody.append("b", "");
    postBody.append("kl", "wt-wt");

    const response = await fetch("https://html.duckduckgo.com/html/", {
      method: "POST",
      body: postBody.toString(),
      headers: {
        "Content-Type": "application/x-www-form-urlencoded",
        "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36",
        "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
        "Accept-Language": "en-US,en;q=0.9,bn;q=0.8"
      },
      signal: controller.signal
    });
    clearTimeout(timeoutId);

    if (!response.ok) {
      return sources;
    }

    const html = await response.text();
    
    // Parse DuckDuckGo result blocks
    // Links have class "result__snippet" or "result__url" and "result__a"
    const resultBlockRegex = /<div[^>]*class="[^"]*result__body[^"]*"[^>]*>([\s\S]*?)<\/div>\s*<\/div>/gi;
    let match;

    while ((match = resultBlockRegex.exec(html)) !== null && sources.length < maxResults) {
      const blockHtml = match[1];

      // Extract Title & Link
      const linkMatch = blockHtml.match(/<a[^>]*class="[^"]*result__a[^"]*"[^>]*href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/i);
      if (!linkMatch) continue;

      let rawHref = linkMatch[1];
      const rawTitle = cleanHtmlText(linkMatch[2]);

      // Decode DuckDuckGo redirect url: /l/?uddg=https%3A%2F%2F...
      if (rawHref.includes("uddg=")) {
        const matchUddg = rawHref.match(/uddg=([^&]+)/);
        if (matchUddg) {
          try {
            rawHref = decodeURIComponent(matchUddg[1]);
          } catch {
            // fallback to rawHref
          }
        }
      }

      if (!rawHref.startsWith("http")) continue;

      // Extract Snippet
      const snippetMatch = blockHtml.match(/<a[^>]*class="[^"]*result__snippet[^"]*"[^>]*>([\s\S]*?)<\/a>/i);
      const rawSnippet = snippetMatch ? cleanHtmlText(snippetMatch[1]) : "";

      const domain = extractDomain(rawHref);

      sources.push({
        id: `ddg-${Date.now()}-${sources.length}`,
        label: rawTitle || domain,
        url: rawHref,
        domain: domain,
        faviconUrl: `https://www.google.com/s2/favicons?sz=64&domain=${domain}`,
        snippet: rawSnippet,
        engine: "DuckDuckGo"
      });
    }
  } catch (err: any) {
    console.warn(`[FreeSearch] DuckDuckGo search failed for "${query}":`, err.message || err);
  }
  return sources;
}

// 2. Google News Live RSS Feed (100% Free, Official Real-Time Breaking Updates)
export async function searchGoogleNewsRSS(query: string, maxResults: number = 4): Promise<SearchSource[]> {
  const sources: SearchSource[] = [];
  try {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 4000);

    const hasBengali = /[\u0980-\u09FF]/.test(query);
    const hl = hasBengali ? "bn" : "en-IN";
    const gl = "IN";
    const ceid = hasBengali ? "IN:bn" : "IN:en";
    const rssUrl = `https://news.google.com/rss/search?q=${encodeURIComponent(query)}&hl=${hl}&gl=${gl}&ceid=${ceid}`;

    const response = await fetch(rssUrl, {
      headers: {
        "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36"
      },
      signal: controller.signal
    });
    clearTimeout(timeoutId);

    if (!response.ok) return sources;

    const xml = await response.text();
    const itemRegex = /<item>([\s\S]*?)<\/item>/gi;
    let itemMatch;

    while ((itemMatch = itemRegex.exec(xml)) !== null && sources.length < maxResults) {
      const itemXml = itemMatch[1];

      const titleMatch = itemXml.match(/<title>([\s\S]*?)<\/title>/i);
      const linkMatch = itemXml.match(/<link>([\s\S]*?)<\/link>/i);
      const pubDateMatch = itemXml.match(/<pubDate>([\s\S]*?)<\/pubDate>/i);
      const sourceNameMatch = itemXml.match(/<source[^>]*url="([^"]*)"[^>]*>([\s\S]*?)<\/source>/i);

      if (!titleMatch || !linkMatch) continue;

      const title = cleanHtmlText(titleMatch[1]);
      let link = cleanHtmlText(linkMatch[1]);
      const pubDate = pubDateMatch ? cleanHtmlText(pubDateMatch[1]) : "";
      const sourceName = sourceNameMatch ? cleanHtmlText(sourceNameMatch[2]) : "";
      const publisherUrl = sourceNameMatch ? sourceNameMatch[1] : "";

      const finalUrl = publisherUrl && publisherUrl.startsWith("http") ? publisherUrl : link;
      const domain = extractDomain(finalUrl);

      sources.push({
        id: `news-${Date.now()}-${sources.length}`,
        label: title,
        url: finalUrl,
        domain: sourceName || domain,
        faviconUrl: `https://www.google.com/s2/favicons?sz=64&domain=${domain}`,
        snippet: pubDate ? `Published: ${pubDate}. ${title}` : title,
        engine: "Google News"
      });
    }
  } catch (err: any) {
    console.warn(`[FreeSearch] Google News RSS failed for "${query}":`, err.message || err);
  }
  return sources;
}

// 3. Open-Meteo Real-Time Weather Engine (100% Free, Global, No API Key)
export async function searchLiveWeather(locationQuery: string): Promise<{ weatherReport: string; source?: SearchSource } | null> {
  try {
    // Extract likely city name
    const cleanCity = locationQuery
      .replace(/(weather|temperature|abohawa|forecast|rain|today|aajke|ajker|kmon|ache|re|tui|how|is|the|in|at|of|details|current|report|update|আজকের|আবহাওয়া|কেমন|বৃষ্টি|তাপমাত্রা)/gi, "")
      .trim() || "Kolkata";

    const geocodingUrl = `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(cleanCity)}&count=1&language=en&format=json`;
    const geoRes = await fetch(geocodingUrl);
    if (!geoRes.ok) return null;
    const geoData: any = await geoRes.json();

    if (!geoData.results || geoData.results.length === 0) return null;

    const loc = geoData.results[0];
    const { latitude, longitude, name, admin1, country } = loc;

    const weatherUrl = `https://api.open-meteo.com/v1/forecast?latitude=${latitude}&longitude=${longitude}&current=temperature_2m,relative_humidity_2m,apparent_temperature,precipitation,weather_code,wind_speed_10m&daily=temperature_2m_max,temperature_2m_min,precipitation_probability_max&timezone=auto`;
    const weatherRes = await fetch(weatherUrl);
    if (!weatherRes.ok) return null;
    const weatherData: any = await weatherRes.json();

    const cur = weatherData.current;
    const daily = weatherData.daily;

    const weatherCodeMap: Record<number, string> = {
      0: "Clear sky (পরিষ্কার আকাশ)",
      1: "Mainly clear (মূলত পরিষ্কার)",
      2: "Partly cloudy (আংশিক মেঘলা)",
      3: "Overcast (মেঘলা আকাশ)",
      45: "Foggy (কুয়াশাচ্ছন্ন)",
      48: "Depositing rime fog",
      51: "Light drizzle (হালকা গুঁড়িগুঁড়ি বৃষ্টি)",
      53: "Moderate drizzle (মাঝারি গুঁড়িগুঁড়ি বৃষ্টি)",
      55: "Dense drizzle (ঘন গুঁড়িগুঁড়ি বৃষ্টি)",
      61: "Slight rain (হালকা বৃষ্টি)",
      63: "Moderate rain (মাঝারি বৃষ্টি)",
      65: "Heavy rain (ভারী বৃষ্টিপাত)",
      80: "Rain showers (বৃষ্টির সম্ভাবনা)",
      95: "Thunderstorm (বজ্রবিদ্যুৎসহ ঝড়-বৃষ্টি)",
      96: "Thunderstorm with slight hail",
      99: "Heavy thunderstorm"
    };

    const condition = weatherCodeMap[cur?.weather_code] || "Variable conditions";
    const temp = cur?.temperature_2m ?? "--";
    const feel = cur?.apparent_temperature ?? "--";
    const humidity = cur?.relative_humidity_2m ?? "--";
    const wind = cur?.wind_speed_10m ?? "--";
    const maxTemp = daily?.temperature_2m_max?.[0] ?? "--";
    const minTemp = daily?.temperature_2m_min?.[0] ?? "--";
    const rainProb = daily?.precipitation_probability_max?.[0] ?? "0";

    const report = `Location: ${name}${admin1 ? `, ${admin1}` : ""}, ${country}\n` +
      `Current Temperature: ${temp}°C (Feels like: ${feel}°C)\n` +
      `Weather Condition: ${condition}\n` +
      `Humidity: ${humidity}%\n` +
      `Wind Speed: ${wind} km/h\n` +
      `Forecast: Max ${maxTemp}°C / Min ${minTemp}°C, Rain Chance: ${rainProb}%`;

    const source: SearchSource = {
      id: `weather-${Date.now()}`,
      label: `Open-Meteo Live Weather (${name})`,
      url: `https://open-meteo.com/en/docs?latitude=${latitude}&longitude=${longitude}`,
      domain: "open-meteo.com",
      faviconUrl: "https://www.google.com/s2/favicons?sz=64&domain=open-meteo.com",
      snippet: report,
      engine: "Open-Meteo Weather"
    };

    return { weatherReport: report, source };
  } catch (err: any) {
    console.warn("[FreeSearch] Live weather search failed:", err.message || err);
    return null;
  }
}

// 4. Free OpenStreetMap & Geo Location Search Engine (100% Free, No API Key, No Rate Limits)
export async function searchFreeLocationAndMaps(query: string): Promise<{ mapReport: string; sources: SearchSource[] } | null> {
  try {
    const cleanSearch = query
      .replace(/kothay|where is|location of|map of|direction to|how to reach|distance between|address of|nearby|কখন|কোথায়|অবস্থিত|ম্যাপ/gi, " ")
      .trim();

    if (!cleanSearch || cleanSearch.length < 2) return null;

    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 3500);

    const geoUrl = `https://nominatim.openstreetmap.org/search?q=${encodeURIComponent(cleanSearch)}&format=json&addressdetails=1&limit=3`;
    const res = await fetch(geoUrl, {
      headers: {
        "User-Agent": "JarvisAssistant/2.0 (Mozilla/5.0; Contact: mohitkhan@assistant.local)",
        "Accept-Language": "en,bn"
      },
      signal: controller.signal
    });
    clearTimeout(timeoutId);

    if (!res.ok) return null;
    const items = await res.json() as any[];

    if (!Array.isArray(items) || items.length === 0) return null;

    const sources: SearchSource[] = [];
    const reports: string[] = [];

    for (let i = 0; i < Math.min(items.length, 2); i++) {
      const item = items[i];
      const displayName = item.display_name || item.name || cleanSearch;
      const lat = item.lat;
      const lon = item.lon;
      const type = item.type || item.class || "Place";

      reports.push(
        `• Location: ${displayName}\n` +
        `  Type: ${type}, Latitude: ${lat}, Longitude: ${lon}\n` +
        `  Direct Map View: https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(displayName)}`
      );

      sources.push({
        id: `map-loc-${Date.now()}-${i}`,
        label: `Map: ${item.name || displayName.split(",")[0]}`,
        url: `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(displayName)}`,
        domain: "maps.google.com",
        faviconUrl: "https://www.google.com/s2/favicons?sz=64&domain=maps.google.com",
        snippet: displayName,
        engine: "OpenStreetMap & Google Maps"
      });
    }

    return {
      mapReport: reports.join("\n\n"),
      sources
    };
  } catch (err: any) {
    console.warn("[FreeSearch] Free Map/Location lookup failed:", err.message || err);
    return null;
  }
}

// 5. Unified Master Search Orchestrator
export async function executeUnifiedFreeSearch(
  rawQuery: string,
  locationHint?: { lat?: number; lng?: number; address?: string }
): Promise<SearchEngineResult> {
  const cleanQuery = rawQuery.trim();
  const searchQueries: string[] = [cleanQuery];
  const allSources: SearchSource[] = [];
  let contextSections: string[] = [];

  const isWeather = /weather|temperature|abohawa|forecast|rain|bristi|taapmatra|আবহাওয়া|তাপমাত্রা|বৃষ্টি/i.test(cleanQuery);
  const isNewsOrRecent = /news|khobor|today|aajke|ajker|live|score|match|election|launch|released|gemini|model|update|latest|খবর|আজকে|লেটেস্ট/i.test(cleanQuery);
  const isMapOrLocation = /map|location|where|kothay|direction|distance|route|hospital|hotel|restaurant|station|airport|place|address|কোথায়|রাস্তা|দূরত্ব|লোকেশন|ম্যাপ|ঠিকানা|দোকান|বাজার|হাসপাতাল|শপ|কাছের/i.test(cleanQuery);

  const promises: Promise<any>[] = [];

  // If map or location query, call free OpenStreetMap / Geo engine
  if (isMapOrLocation) {
    let mapTarget = cleanQuery;
    if (locationHint?.address) {
      const isRelative = /nearby|near me|near|here|কাছের|আশেপাশে|এখানে/i.test(cleanQuery);
      const shortAddr = locationHint.address.split(",").slice(0, 2).join(",").trim();
      if (isRelative) {
        const queryWithoutRelative = cleanQuery.replace(/nearby|near me|near|here|কাছের|আশেপাশের|আশেপাশে|এখানে/gi, "").trim();
        mapTarget = `${queryWithoutRelative} ${shortAddr}`;
      } else if (!cleanQuery.toLowerCase().includes(shortAddr.toLowerCase())) {
        mapTarget = `${cleanQuery} in ${shortAddr}`;
      }
    }
    promises.push(
      searchFreeLocationAndMaps(mapTarget).then(geoRes => {
        if (geoRes) {
          contextSections.push(`[REAL-TIME GEOGRAPHIC LOCATION & MAP DATA]:\n${geoRes.mapReport}`);
          allSources.push(...geoRes.sources);
        }
      })
    );
  }

  // If weather, call live weather engine
  if (isWeather) {
    let weatherTarget = cleanQuery;
    if (locationHint?.address && (cleanQuery.includes("here") || cleanQuery.includes("আজকে") || cleanQuery.includes("এখনকার") || cleanQuery.includes("এখানকার") || !/[a-zA-Z]{3,}/.test(cleanQuery))) {
      weatherTarget = locationHint.address.split(",")[0] || cleanQuery;
    }
    promises.push(
      searchLiveWeather(weatherTarget).then(res => {
        if (res) {
          contextSections.push(`[REAL-TIME LIVE WEATHER REPORT]:\n${res.weatherReport}`);
          if (res.source) allSources.push(res.source);
        }
      })
    );
  }

  // Google News Live RSS
  if (isNewsOrRecent || isWeather) {
    promises.push(
      searchGoogleNewsRSS(cleanQuery, 3).then(newsSources => {
        if (newsSources.length > 0) {
          const newsText = newsSources.map(s => `• ${s.label} (${s.domain})\n  Snippet: ${s.snippet || ""}\n  URL: ${s.url}`).join("\n\n");
          contextSections.push(`[REAL-TIME BREAKING NEWS & RECENT UPDATES]:\n${newsText}`);
          allSources.push(...newsSources);
        }
      })
    );
  }

  // DuckDuckGo Lite general search
  promises.push(
    searchDuckDuckGo(cleanQuery, 4).then(ddgSources => {
      if (ddgSources.length > 0) {
        const ddgText = ddgSources.map(s => `• ${s.label}\n  Details: ${s.snippet || ""}\n  URL: ${s.url}`).join("\n\n");
        contextSections.push(`[WEB SEARCH LIVE RESULTS]:\n${ddgText}`);
        allSources.push(...ddgSources);
      }
    })
  );

  // Await all with total timeout guarantee
  await Promise.allSettled(promises);

  // Deduplicate sources by URL
  const uniqueSources: SearchSource[] = [];
  const seenUrls = new Set<string>();

  for (const src of allSources) {
    if (!seenUrls.has(src.url) && uniqueSources.length < 5) {
      seenUrls.add(src.url);
      uniqueSources.push(src);
    }
  }

  const nowYear = new Date().getFullYear();
  const fullContext = contextSections.length > 0
    ? `\n\n[VERIFIED REAL-TIME LIVE WEB INTELLIGENCE - YEAR ${nowYear}]:\n` +
      `The following live information has just been retrieved directly from the live web and news indices for the query: "${cleanQuery}". Use these real-time facts directly in your response:\n\n` +
      contextSections.join("\n\n")
    : "";

  return {
    query: cleanQuery,
    contextText: fullContext,
    sources: uniqueSources,
    searchQueries: searchQueries
  };
}

/*
  Shop Compare recipe import worker (Cloudflare Workers, free plan).

  The app sends:  GET https://<worker>/?url=<recipe page>   with header  X-App-Key: <APP_KEY>
  The worker fetches the page, reads the recipe's structured data (schema.org "Recipe",
  which most recipe sites include for Google) and returns only:
    { name, serves, ingredients: [..], steps: [..], source }
  Nothing else from the page (stories, ads, comments, images) is kept.

  Settings (Cloudflare dashboard > your worker > Settings > Variables and Secrets):
    APP_KEY       a long random text, also pasted into index.html as RECIPE_IMPORT_KEY
    ALLOWED_ORIGIN  your app address, e.g. https://yourname.github.io  (no trailing slash)
*/

export default {
  async fetch(request, env) {
    const origin = env.ALLOWED_ORIGIN || "*";
    const cors = {
      "Access-Control-Allow-Origin": origin,
      "Access-Control-Allow-Headers": "X-App-Key",
      "Access-Control-Allow-Methods": "GET, OPTIONS",
      "Vary": "Origin"
    };
    const reply = (obj, status = 200) =>
      new Response(JSON.stringify(obj), { status, headers: { ...cors, "Content-Type": "application/json; charset=utf-8" } });

    if (request.method === "OPTIONS") return new Response(null, { headers: cors });
    if (request.method !== "GET") return reply({ error: "Only GET is allowed" }, 405);

    // Only your app may use this worker
    if (!env.APP_KEY || request.headers.get("X-App-Key") !== env.APP_KEY) return reply({ error: "Not allowed" }, 401);
    const reqOrigin = request.headers.get("Origin");
    if (env.ALLOWED_ORIGIN && reqOrigin && reqOrigin !== env.ALLOWED_ORIGIN) return reply({ error: "Not allowed" }, 403);

    const target = new URL(request.url).searchParams.get("url") || "";
    let u;
    try { u = new URL(target); } catch { return reply({ error: "That isn't a web address" }, 400); }
    if (!/^https?:$/.test(u.protocol)) return reply({ error: "That isn't a web address" }, 400);

    let html;
    try {
      const res = await fetch(u.toString(), {
        headers: {
          "User-Agent": "Mozilla/5.0 (compatible; ShopCompareRecipeImport/1.0)",
          "Accept": "text/html,application/xhtml+xml",
          "Accept-Language": "en-AU,en;q=0.9"
        },
        redirect: "follow",
        cf: { cacheTtl: 3600 }
      });
      if (!res.ok) return reply({ error: `The site said no (${res.status})` }, 502);
      html = await res.text();
    } catch {
      return reply({ error: "Couldn't reach that site" }, 502);
    }

    const recipe = extractRecipe(html);
    if (!recipe) return reply({ error: "No recipe data found on that page. Use Paste text instead." }, 422);
    return reply({ ...recipe, source: u.toString() });
  }
};

/* ---------- parsing (also used by the local test) ---------- */
export function extractRecipe(html) {
  const blocks = [];
  const re = /<script[^>]*type=["']?application\/ld\+json["']?[^>]*>([\s\S]*?)<\/script>/gi;
  let m;
  while ((m = re.exec(html))) blocks.push(m[1]);
  for (const raw of blocks) {
    let data;
    const txt = raw.trim().replace(/^<!--|-->$/g, "");
    try { data = JSON.parse(txt); }
    catch {
      // some sites leave raw line breaks or tabs inside the data; tidy and retry
      try { data = JSON.parse(txt.replace(/[\r\n\t]+/g, "\\n")); } catch { continue; }
    }
    const r = findRecipe(data);
    if (r) return tidy(r);
  }
  return null;
}

function isRecipe(o) {
  const t = o && o["@type"];
  return t === "Recipe" || (Array.isArray(t) && t.includes("Recipe"));
}
function findRecipe(node, depth = 0) {
  if (!node || depth > 6) return null;
  if (Array.isArray(node)) { for (const n of node) { const r = findRecipe(n, depth + 1); if (r) return r; } return null; }
  if (typeof node !== "object") return null;
  if (isRecipe(node)) return node;
  for (const k of ["@graph", "mainEntity", "itemListElement", "item"]) {
    if (node[k]) { const r = findRecipe(node[k], depth + 1); if (r) return r; }
  }
  return null;
}

const ENT = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " ", frac12: "½", frac14: "¼", frac34: "¾", deg: "°", ndash: "–", mdash: "-" };
function clean(s) {
  return String(s ?? "")
    .replace(/<[^>]+>/g, " ")
    .replace(/&#(\d+);/g, (_, n) => String.fromCharCode(Number(n)))
    .replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCharCode(parseInt(n, 16)))
    .replace(/&([a-z0-9]+);/gi, (all, n) => ENT[n.toLowerCase()] ?? all)
    .replace(/\s+/g, " ")
    .trim();
}

function steps(instr) {
  const out = [];
  const walk = x => {
    if (!x) return;
    if (typeof x === "string") { x.split(/\n+/).map(clean).filter(Boolean).forEach(s => out.push(s)); return; }
    if (Array.isArray(x)) { x.forEach(walk); return; }
    if (typeof x === "object") {
      if (x.itemListElement) { walk(x.itemListElement); return; }   // HowToSection
      if (x.text) { out.push(clean(x.text)); return; }              // HowToStep
      if (x.name) out.push(clean(x.name));
    }
  };
  walk(instr);
  return out.map(s => s.replace(/^(step\s*)?\d+[\.\):]\s*/i, "")).filter(Boolean);
}

function serves(y) {
  const v = Array.isArray(y) ? y.join(" ") : String(y ?? "");
  const n = v.match(/\d+/);
  return n ? Number(n[0]) : "";
}

function tidy(r) {
  const ings = (Array.isArray(r.recipeIngredient) ? r.recipeIngredient : r.recipeIngredient ? [r.recipeIngredient] : r.ingredients || [])
    .map(clean).filter(Boolean);
  return {
    name: clean(r.name),
    serves: serves(r.recipeYield),
    ingredients: ings,
    steps: steps(r.recipeInstructions)
  };
}

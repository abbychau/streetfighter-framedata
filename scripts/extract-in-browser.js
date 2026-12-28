/**
 * SF6 官方 frame data 抽取程式（在瀏覽器 console 執行）
 *
 * streetfighter.com 會拒絕非瀏覽器的用戶端（curl 等會收到 403），因此本程式
 * 設計為在你自己的瀏覽器內執行：
 *   1. 開啟 https://www.streetfighter.com/6/character/ryu/frame
 *   2. 開啟 DevTools console，貼上整個檔案，按 Enter
 *   3. 等待下載 frame-data.json 和 frame-data-modern.json，放入 data/raw/（覆蓋同名檔案）
 *      瀏覽器可能會詢問是否容許下載多個檔案；期間頁面會自動逐個角色切換，請勿操作
 *   4. npm run data:build
 */
(async () => {
  const DELAY_MS = 1000;
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

  // 保留 <br> / <li> 換行的純文字
  const text = (el) => {
    if (!el) return "";
    const c = el.cloneNode(true);
    c.querySelectorAll('[class*="frame_ex__"]').forEach((n) => n.remove());
    c.querySelectorAll("br").forEach((n) => n.replaceWith("\n"));
    c.querySelectorAll("li").forEach((n) => n.append("\n"));
    return c.textContent
      .replace(/％/g, "%")
      .split("\n")
      .map((s) => s.replace(/\s+/g, " ").trim())
      .filter(Boolean)
      .join("\n");
  };

  // 指令：圖示變成 token（檔名去掉 .png），圖示之間的文字保留為 "t:xxx"
  const command = (el) => {
    const out = [];
    const walk = (n) => {
      if (n.nodeType === 3) {
        const s = n.textContent.replace(/\s+/g, " ").trim();
        if (s) out.push("t:" + s);
      } else if (n.nodeName === "IMG") {
        out.push(n.getAttribute("src").split("/").pop().replace(/\.\w+$/, ""));
      } else n.childNodes.forEach(walk);
    };
    if (el) walk(el);
    return out;
  };

  const FIELDS = {
    startup: "startup_frame",
    active: "active_frame",
    recovery: "recovery_frame",
    onHit: "hit_frame",
    onBlock: "block_frame",
    cancel: "cancel",
    damage: "damage",
    scaling: "combo_correct",
    driveGainHit: "drive_gauge_gain_hit",
    driveLoseBlock: "drive_gauge_lose_dguard",
    driveLosePunish: "drive_gauge_lose_punish",
    saGain: "sa_gauge_gain",
    properties: "attribute",
    notes: "note",
  };

  const parse = (doc) => {
    const moves = [];
    let section = "";
    for (const tr of doc.querySelectorAll("table tbody tr")) {
      if (tr.cells.length === 1) {
        section = text(tr.cells[0]);
        continue;
      }
      const m = {
        section,
        name: text(tr.querySelector('[class*="frame_arts__"]')),
        command: command(tr.querySelector('[class*="frame_classic__"]')),
      };
      const details = {};
      for (const [key, cls] of Object.entries(FIELDS)) {
        const td = tr.querySelector(`td[class*="frame_${cls}__"]`);
        if (!td) throw new Error(`${m.name}: missing cell ${key}`);
        m[key] = text(td);
        const tip = td.querySelector('[class*="frame_inner__"]');
        if (tip) details[key] = text(tip);
      }
      if (Object.keys(details).length) m.details = details;
      moves.push(m);
    }
    return moves;
  };

  const index = new DOMParser().parseFromString(
    await (await fetch("/6/character")).text(),
    "text/html",
  );
  const slugs = [
    ...new Set(
      [...index.querySelectorAll("a[href]")]
        .map((a) => a.getAttribute("href").match(/^\/6\/character\/([a-z0-9_]+)$/)?.[1])
        .filter(Boolean),
    ),
  ];

  const characters = [];
  for (const slug of slugs) {
    const sourceUrl = `https://www.streetfighter.com/6/character/${slug}/frame`;
    const res = await fetch(`/6/character/${slug}/frame`);
    const doc = new DOMParser().parseFromString(await res.text(), "text/html");
    characters.push({
      slug,
      name: doc.title.replace(/ FRAME DATA.*$/, ""),
      vitality: Number(doc.querySelector('[class*="frame_attention__"] span')?.textContent) || null,
      sourceUrl,
      status: res.status,
      moves: parse(doc),
    });
    console.log(slug, characters.at(-1).moves.length);
    await sleep(DELAY_MS);
  }

  // MODERN 分頁不在伺服器傳回的 HTML 內，要在頁面上切換才會出現。只有指令和傷害與 CLASSIC 不同
  const openTab = (name) =>
    [...document.querySelectorAll('[class*="frame_movelist_tabs__"] li')].find((li) => li.innerHTML.includes(`logo-${name}`))?.click();
  const modern = [];
  for (const { slug, moves } of characters) {
    await window.next.router.push("/character/[name]/frame", `/character/${slug}/frame`);
    await sleep(DELAY_MS);
    openTab("modern");
    await sleep(400);
    const rows = [];
    let section = "";
    for (const tr of document.querySelectorAll("table tbody tr")) {
      if (tr.cells.length === 1) section = text(tr.cells[0]);
      else {
        const cell = tr.querySelector('[class*="frame_modern__"]');
        if (!cell) throw new Error(`${slug}: MODERN tab did not open`);
        rows.push({
          section,
          name: text(tr.querySelector('[class*="frame_arts__"]')),
          command: command(cell),
          damage: text(tr.querySelector('td[class*="frame_damage__"]')),
        });
      }
    }
    if (rows.length && rows.filter((r) => moves.some((m) => m.name === r.name)).length < rows.length / 2)
      throw new Error(`${slug}: page did not change`);
    modern.push({ slug, moves: rows });
    console.log(slug, "modern", rows.length);
  }

  const scrapedAt = new Date().toISOString();
  const files = { "frame-data.json": { scrapedAt, characters }, "frame-data-modern.json": { scrapedAt, characters: modern } };
  window.__sf6 = files;
  if (!window.__sf6NoDownload) {
    for (const [name, data] of Object.entries(files)) {
      const a = document.createElement("a");
      a.href = URL.createObjectURL(new Blob([JSON.stringify(data, null, 1)], { type: "application/json" }));
      a.download = name;
      a.click();
      await sleep(500);
    }
  }
})();

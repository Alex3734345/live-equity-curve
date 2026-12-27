/* 实盘记录：本地导入与重置。文件只在浏览器内解析，不上传。 */
(() => {
  const API = window.RealLog, $ = (id) => document.getElementById(id);
  const MAP_KEY = "liveEquity.real.mapping", VIEW_KEY = "liveEquity.real.view";
  const XLSX_URL = "https://cdn.sheetjs.com/xlsx-0.20.3/package/dist/xlsx.full.min.js";
  const MAX = 10000;
  const L = {
    en: { imp: "Import file", tpl: "Template", priv: "Processed locally, never uploaded", reset: "Reset",
      title: "Import trades", cols: "Column settings", headRow: "Header row", mode: "Calculate from", m1: "Net P&L column", m2: "Buy/sell records (average cost per symbol)",
      date: "Date / time", pnl: "Net P&L", fee: "Fees / tax (optional)", side: "Side (buy/sell)", qty: "Quantity", price: "Price", amount: "Cash amount (or use price)",
      sym: "Symbol (optional)", note: "Note (optional)", cap: "Initial capital", how: "Existing records", rep: "Replace", app: "Append",
      ok: "Import", capCash: (n) => `Balance at the start of the report.${n ? ` ${n} deposits/withdrawals are applied on their dates.` : ""} You can overwrite it.`, capEdited: "Using your figure. The ending balance may differ from your account.", capBalance: "Estimate: closing balance minus total P&L, so deposits, withdrawals, bonuses and adjustments are all in it. You can overwrite it.", capDeposit: "Estimate from deposits in the file. You can overwrite it.", capManual: "No capital found in the file. Enter your actual capital.", cancel: "Cancel", found: (n, s) => `${n} trades ready` + (s ? `, ${s} rows skipped` : ""),
      resetQ: "Clear all real trades and saved settings?", pick: "Choose the required columns.",
      empty: "The file is empty.", format: "Cannot read this file. Use CSV, HTML, XLSX or XLS.", none: "No valid trades found. Check the columns and number format.",
      lib: "Could not load the file parser. Check your connection.", many: "Too many trades (limit 10,000).", capErr: "Initial capital must be at least 1.", save: "The browser could not save the data." },
    zh: { imp: "导入文件", tpl: "下载模板", priv: "本地处理，不上传服务器", reset: "重置",
      title: "导入交易记录", cols: "列设置", headRow: "表头所在行", mode: "计算方式", m1: "单笔净盈亏列", m2: "买卖流水（按品种平均成本配对）",
      date: "日期/时间", pnl: "净盈亏", fee: "手续费/税费（可选）", side: "买卖方向", qty: "数量", price: "价格", amount: "成交/发生金额（或用价格）",
      sym: "品种/代码（可选）", note: "备注（可选）", cap: "初始本金", how: "现有记录", rep: "覆盖", app: "追加",
      ok: "导入", capCash: (n) => `报表起始余额；${n ? `${n} 笔出入金按时间计入曲线。` : ""}可直接改写。`, capEdited: "按你填写的本金计算，期末资金可能与账户结余不同。", capBalance: "估算值：期末结余减总盈亏，中途出入金、赠金、调账都算在里面。可直接改写。", capDeposit: "按文件里的入金估算，可直接改写。", capManual: "文件里没有本金信息，请填写实际本金", cancel: "取消", found: (n, s) => `可导入 ${n} 笔` + (s ? `，跳过 ${s} 行` : ""),
      resetQ: "清空全部实盘记录和本地设置？", pick: "请选择必填列。",
      empty: "文件是空的。", format: "无法读取该文件。请使用 CSV、HTML、XLSX 或 XLS。", none: "没有找到有效交易。请检查列设置和数字格式。",
      lib: "解析组件加载失败，请检查网络。", many: "交易笔数过多（上限 10,000）。", capErr: "初始本金不能小于 1。", save: "浏览器无法保存数据。" },
  };
  const t = () => L[API.get().lang];
  const store = {
    get(k) { try { return JSON.parse(localStorage.getItem(k)) || {}; } catch { return {}; } },
    set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} },
  };
  const norm = (s) => String(s ?? "").toLowerCase().replace(/\(.*?\)|（.*?）/g, "").replace(/[\s_\-.]/g, "").replace(/(usdt|usd|cny|eur|元)$/, "");
  const ALIAS = {
    date: ["closetime", "closingtime", "exittime", "平仓时间", "时间", "date/time", "datetime", "date&time", "dateandtime", "date", "tradedate", "time", "成交日期", "交割日期", "发生日期", "日期", "成交时间"],
    pnl: ["netp&l", "netpnl", "netprofit", "netp/l", "净盈亏", "realizedp/l", "realizedp&l", "realizedpnl", "realizedprofit", "fifopnlrealized", "closedp&l", "closedpnl", "profit", "p&l", "pnl", "平仓盈亏", "盈亏", "盈利"],
    fee: ["手续费", "fee", "fees", "commission", "comm/fee", "佣金"],
    side: ["side", "action", "buy/sell", "direction", "买卖标志", "买卖方向", "操作", "业务名称", "委托类别", "type"],
    qty: ["quantity", "qty", "filled", "executed", "成交数量", "数量"],
    price: ["averagefilledprice", "avgprice", "price", "成交价格", "成交均价", "价格"],
    amount: ["发生金额", "清算金额", "amount", "total", "成交金额", "proceeds"],
    sym: ["symbol", "item", "instrument", "pair", "market", "证券代码", "交易品种", "品种", "代码", "证券名称"],
    note: ["comment", "note", "notes", "备注", "摘要"],
  };
  const guess = (head, key) => {
    const h = head.map(norm);
    for (const a of ALIAS[key]) {
      const i = key === "date" ? h.lastIndexOf(a) : h.indexOf(a);
      if (i >= 0) return i;
    }
    return -1;
  };
  const num = (v) => {
    if (typeof v === "number") return Number.isFinite(v) ? v : NaN;
    let s = String(v ?? "").trim().replace(/−/g, "-").replace(/[\s$¥￥€£]|usdt?$|cny$/gi, "");
    if (/^\(.*\)$/.test(s)) s = "-" + s.slice(1, -1);
    return /^[+-]?(\d{1,3}(,\d{3})+|\d+)?(\.\d+)?(e[+-]?\d+)?$/i.test(s) && /\d/.test(s) ? Number(s.replace(/,/g, "")) : NaN;
  };
  const day = (v) => {
    const s = v instanceof Date ? v.toLocaleString("sv") : String(v ?? "").trim();
    let m = s.match(/^(\d{4})[-./年]?(\d{1,2})[-./月]?(\d{1,2})日?[,T\s]*(.*)$/);
    if (!m) {
      const d = new Date(s);
      return /\d{4}|\d\/\d/.test(s) && !isNaN(d) ? day(d) : null;
    }
    const [, y, mo, d, time] = m;
    if (+mo < 1 || +mo > 12 || +d < 1 || +d > 31) return null;
    const date = `${y}-${mo.padStart(2, "0")}-${d.padStart(2, "0")}`;
    const tm = time.match(/(\d{1,2}):(\d\d)(?::(\d\d))?\s*([ap]m)?/i);
    let hour = tm ? Number(tm[1]) : 0;
    if (tm?.[4]) hour = (hour % 12) + (/pm/i.test(tm[4]) ? 12 : 0);
    const clock = tm ? `${String(hour).padStart(2, "0")}:${tm[2]}:${tm[3] || "00"}` : "00:00:00";
    return { date, key: `${date} ${clock}` };
  };
  const fail = (k) => { throw Object.assign(new Error(k), { code: k }); };

  const loadXLSX = () => window.XLSX ? Promise.resolve() : new Promise((res, rej) => {
    const s = document.createElement("script");
    s.src = XLSX_URL; s.onload = res;
    s.onerror = () => { s.remove(); rej(Object.assign(new Error(), { code: "lib" })); };
    document.head.appendChild(s);
  });
  function decode(bytes) {
    if (bytes[0] === 0xff && bytes[1] === 0xfe) return new TextDecoder("utf-16le").decode(bytes);
    try { return new TextDecoder("utf-8", { fatal: true }).decode(bytes); }
    catch { return new TextDecoder("gbk").decode(bytes); }
  }
  async function readRows(file) {
    const bytes = new Uint8Array(await file.arrayBuffer());
    if (!bytes.length) fail("empty");
    const binary = (bytes[0] === 0x50 && bytes[1] === 0x4b) || (bytes[0] === 0xd0 && bytes[1] === 0xcf);
    const text = binary ? "" : decode(bytes);
    if (/^\s*</.test(text)) {
      const doc = new DOMParser().parseFromString(text, "text/html");
      return [...doc.querySelectorAll("tr")].map((tr) => [...tr.cells].filter((c) => !c.classList.contains("hidden"))
        .flatMap((c) => [c.textContent.trim(), ...Array(c.colSpan - 1).fill("")]));
    }
    await loadXLSX();
    const wb = binary ? XLSX.read(bytes, { type: "array", cellDates: true }) : XLSX.read(text, { type: "string", raw: true });
    // 逐个工作表找成交明细；去掉 A 股软件常见的 ="000001" 包装
    const sheets = wb.SheetNames.map((n) => XLSX.utils.sheet_to_json(wb.Sheets[n], { header: 1, raw: true, defval: "" })
      .map((r) => r.map((c) => (typeof c === "string" ? c.replace(/^="(.*)"$/, "$1") : c))));
    return sheets.find((rows) => {
      try { const f = findTable(rows).head; return guess(f, "date") >= 0 && (guess(f, "pnl") >= 0 || guess(f, "side") >= 0); } catch { return false; }
    }) || sheets[0];
  }
  function findTable(rows, at) {
    // 盈透活动报表：只取 Trades 段
    const ib = rows.filter((r) => r[0] === "Trades" && (r[1] === "Header" || (r[1] === "Data" && r[2] === "Order")));
    if (ib.length > 1) rows = ib.filter((r, i) => i === 0 || r[1] === "Data");
    let best = -1, score = 1;
    rows.slice(0, 60).forEach((r, i) => {
      const s = Object.keys(ALIAS).filter((k) => guess(r, k) >= 0).length;
      if (s > score) { best = i; score = s; }
    });
    if (at >= 0) best = at;
    const found = best >= 0;
    if (!found) best = rows.findIndex((r) => r.filter((c) => c !== "").length > 1);
    if (best < 0) fail("none");
    const body = [];
    for (const r of rows.slice(best + 1)) {
      if (/^(orders|deals|open trades|open positions|working orders|订单|成交)\s*:?$/i.test(String(r[0]).trim())) break;
      if (r.some((c) => c !== "")) body.push(r);
    }
    // 初始本金 = 文件里全部出入金之和（MT5 取成交表的“盈利”列，MT4 取行末金额）
    const money = rows.find((r) => r.some((c) => ["结余", "balance"].includes(norm(c))) && r.some((c) => ["盈利", "profit"].includes(norm(c))));
    const col = money ? money.findIndex((c) => ["盈利", "profit"].includes(norm(c))) : -1;
    const sum = rows.filter((r) => r.some((c) => norm(c) === "balance") && r.some((c) => day(c)))
      .reduce((a, r) => a + (num(col >= 0 ? r[col] : [...r].reverse().find((c) => c !== "")) || 0), 0);
    const capital = sum >= 1 ? Math.round(sum * 100) / 100 : NaN;
    // 报表汇总里的期末结余（如“结余: 6.66”），用来倒推本金
    const line = rows.find((r) => r.some((c) => /^(结余|balance)\s*[:：]$/i.test(String(c).trim())));
    const at0 = line ? line.findIndex((c) => /^(结余|balance)\s*[:：]$/i.test(String(c).trim())) : -1;
    const balance = line ? num(line.slice(at0 + 1).find((c) => c !== "")) : NaN;
    return { head: rows[best].map(String), body, capital, balance, rows, at: best, found };
  }

  // MT4/MT5 资金记录：出入金、赠金、调账等；信用额度不计入结余
  function cashFlows(rows) {
    const is = (c, re) => re.test(String(c).trim());
    const h = rows.findIndex((r) => r.some((c) => is(c, /^(结余|balance)$/i)) && r.some((c) => is(c, /^(盈利|profit)$/i)));
    const flows = [];
    let start = 0;
    if (h >= 0) { // MT5 成交明细
      const head = rows[h].map(norm);
      const col = (...n) => head.findIndex((x) => n.includes(x));
      const bal = col("结余", "balance");
      const parts = ["手续费", "commission", "费用", "fee", "库存费", "swap", "盈利", "profit"].map((n) => col(n)).filter((i) => i >= 0);
      let first = true;
      for (const r of rows.slice(h + 1)) {
        const d = day(r[0]);
        if (!d) continue;
        const type = String(r[col("类型", "type")]).trim().toLowerCase();
        const value = Math.round(parts.reduce((a, i) => a + (num(r[i]) || 0), 0) * 100) / 100;
        const balance = num(r[bal]);
        if (first && Number.isFinite(balance)) { start = Math.round((balance - value) * 100) / 100; first = false; }
        if (type && !/^(buy|sell|credit)/.test(type) && value) flows.push({ d, value, type });
      }
    } else { // MT4：balance 行，金额在末列
      for (const r of rows) {
        const d = r.map(day).find(Boolean);
        if (!d || !r.some((c) => is(c, /^balance$/i))) continue;
        const value = num([...r].reverse().find((c) => c !== ""));
        if (value) flows.push({ d, value, type: "balance" });
      }
    }
    if (!flows.length) return null;
    flows.sort((a, b) => a.d.key.localeCompare(b.d.key));
    if (start < 1 && flows[0].value >= 1) start = flows.shift().value; // 空账户：首笔入金即本金
    return { start, flows };
  }

  function compute({ head, body }, m) {
    const need = m.mode === "pnl" ? ["date", "pnl"] : ["date", "side", "qty"];
    if (need.some((k) => m[k] < 0) || (m.mode === "pair" && m.amount < 0 && m.price < 0)) return { error: "pick" };
    const cell = (r, k) => (m[k] >= 0 ? r[m[k]] : "");
    const h = head.map(norm), mt = h.includes("swap") || h.includes("库存费"), typeCol = h.indexOf("type");
    const extra = ["commission", "swap", "taxes", "手续费", "库存费", "税费"].map((n) => h.indexOf(n)).filter((i) => i >= 0);
    const hasExit = typeCol >= 0 && body.some((r) => /^exit|^出场/i.test(r[typeCol]));
    const rows = [];
    let skipped = 0;
    for (const r of body) {
      const d = day(cell(r, "date"));
      if (!d || r.some((c) => /cancel|已撤|废单/i.test(c)) || (hasExit && !/^exit|^出场/i.test(r[typeCol]))) { skipped++; continue; }
      rows.push({ r, d });
    }
    // 倒序导出的文件先翻正，保证同一时刻内的先后顺序
    if (rows.length > 1 && rows[0].d.key > rows[rows.length - 1].d.key) rows.reverse();
    rows.sort((a, b) => a.d.key.localeCompare(b.d.key));
    const pos = new Map(), trades = [];
    for (const { r, d } of rows) {
      const sym = String(cell(r, "sym")).trim();
      const fee = Math.abs(num(cell(r, "fee")) || 0);
      let value;
      if (m.mode === "pnl") {
        value = num(cell(r, "pnl"));
        if (mt) value += extra.reduce((s, i) => s + (num(r[i]) || 0), 0);
        else if (!/^net|净/.test(h[m.pnl]) && !/realizedp|fifo|平仓/.test(h[m.pnl])) value -= fee;
      } else {
        const side = String(cell(r, "side"));
        const dir = /buy|买|^b$|^bot$/i.test(side) ? 1 : /sell|卖|^s$|^sld$/i.test(side) ? -1 : 0;
        const q = Math.abs(num(cell(r, "qty")));
        const amt = Math.abs(num(cell(r, "amount"))), price = num(cell(r, "price"));
        if (!dir || !(q > 0) || !(amt > 0 || price > 0)) { skipped++; continue; }
        // “发生金额”已含费用；成交价或成交额需另扣费用
        const net = /发生|清算/.test(head[m.amount] || "");
        const unit = (amt > 0 ? amt + (net ? 0 : dir * fee) : price * q + dir * fee) / q;
        const p = pos.get(sym) || { q: 0, avg: 0 };
        const close = p.q * dir < 0 ? Math.min(q, Math.abs(p.q)) : 0;
        value = close ? close * (unit - p.avg) * -dir : 0;
        const next = p.q + dir * q;
        if (!close) p.avg = (Math.abs(p.q) * p.avg + q * unit) / (Math.abs(p.q) + q);
        else if (q > close) p.avg = unit;
        p.q = Math.abs(next) < 1e-9 ? 0 : next;
        pos.set(sym, p);
        if (!close) continue;
      }
      if (!Number.isFinite(value) || Math.abs(value) > 1e12) { skipped++; continue; }
      value = Math.round(value * 100) / 100;
      if (value === 0) continue; // 开仓行等零盈亏不计入胜率
      trades.push({ key: d.key, type: "fixed", value, note: [d.date, sym, cell(r, "note")].filter(Boolean).join(" ").slice(0, 40) });
    }
    if (!trades.length) return { error: "none" };
    return trades.length > MAX ? { error: "many" } : { trades, skipped };
  }

  // ---------- 弹窗 ----------
  const dlg = document.createElement("dialog");
  dlg.className = "imp-dialog";
  document.body.appendChild(dlg);
  function modal(html, okText, onOk) {
    dlg.innerHTML = `${html}<div class="imp-actions"><button type="button" class="text-btn" data-x>${t().cancel}</button>${onOk ? `<button type="button" class="imp-ok" data-ok>${okText}</button>` : ""}</div>`;
    dlg.querySelector("[data-x]").onclick = () => dlg.close();
    if (onOk) dlg.querySelector("[data-ok]").onclick = onOk;
    if (!dlg.open) dlg.showModal();
  }
  const message = (k) => modal(`<p role="alert">${t()[k] || t().format}</p>`);

  function review(table) {
    const x = t(), saved = store.get(MAP_KEY), sig = table.head.map(norm).join("|");
    const m = saved.sig === sig ? { ...saved.map } : Object.fromEntries(Object.keys(ALIAS).map((k) => [k, guess(table.head, k)]));
    m.mode ||= m.pnl < 0 && m.side >= 0 && m.qty >= 0 ? "pair" : "pnl";
    const cap = table.capital >= 1 ? table.capital : API.get().capital;
    const opts = (sel) => `<option value="-1">—</option>` + table.head.map((h, i) => {
      const o = document.createElement("option");
      const eg = table.body.find((r) => String(r[i] ?? "") !== "")?.[i];
      const shown = eg instanceof Date ? eg.toLocaleDateString("sv") : String(eg ?? "");
      o.value = i; o.textContent = (h || `#${i + 1}`) + (shown ? ` · ${shown.slice(0, 16)}` : ""); o.toggleAttribute("selected", i === sel);
      return o.outerHTML;
    }).join("");
    const field = (k, cls = "") => `<label class="${cls}">${x[k]}<select data-k="${k}">${opts(m[k])}</select></label>`;
    let result;
    modal(`<h3>${x.title}</h3><p data-sum aria-live="polite"></p>
      <details><summary>${x.cols}</summary>
        <label>${x.headRow}<select data-head></select></label>
        <label>${x.mode}<select data-k="mode"><option value="pnl">${x.m1}</option><option value="pair">${x.m2}</option></select></label>
        ${field("date")}${field("pnl", "p1")}${["side", "qty", "price", "amount"].map((k) => field(k, "p2")).join("")}${["fee", "sym", "note"].map((k) => field(k)).join("")}
      </details>
      <label>${x.cap}<input data-cap type="number" min="1" step="any" value="${cap}"></label>
      <small class="imp-cap-hint" data-cap-hint></small>
      <label>${x.how}<select data-how><option value="rep">${x.rep}</option><option value="app">${x.app}</option></select></label>`, x.ok, () => {
      const capital = Number(dlg.querySelector("[data-cap]").value);
      if (!(capital >= 1 && capital <= 1e12)) { dlg.querySelector("[data-sum]").textContent = x.capErr; return; }
      const cash = table.cash ? table.cash.flows.map((f) => ({ key: f.d.key, type: "cash", value: f.value, note: `${f.d.date} ${f.type}`.slice(0, 40) })) : [];
      const merged = result.trades.concat(cash).sort((a, b) => a.key.localeCompare(b.key)).map(({ key, ...rest }) => ({ ...rest, time: key }));
      const old = dlg.querySelector("[data-how]").value === "app" ? API.get().trades : [];
      const stamp = Date.now().toString(36);
      const all = old.concat(merged.map((tr, i) => ({ id: `f-${stamp}-${i}`, ...tr })));
      if (all.length > MAX) { dlg.querySelector("[data-sum]").textContent = x.many; return; }
      store.set(MAP_KEY, { sig, map: m });
      if (API.set(capital, all)) dlg.close(); else message("save");
    });
    dlg.querySelector("[data-cap]").oninput = (e) => { e.target.dataset.edited = "1"; dlg.querySelector("[data-cap-hint]").textContent = t().capEdited;
      dlg.querySelector("[data-ok]").disabled = !!result.error || !(Number(e.target.value) >= 1); };
    dlg.querySelector("[data-how]").onchange = () => update();
    const headRow = dlg.querySelector("[data-head]");
    table.rows.slice(0, 60).forEach((r, i) => {
      const text = r.filter((c) => c !== "").slice(0, 4).join(" | ").slice(0, 40);
      if (text) headRow.add(new Option(`${i + 1}: ${text}`, i, false, i === table.at));
    });
    headRow.onchange = () => { review({ ...findTable(table.rows, Number(headRow.value)), cash: table.cash }); dlg.querySelector("details").open = true; };
    if (!table.found) dlg.querySelector("details").open = true;
    const mode = dlg.querySelector('[data-k="mode"]');
    mode.value = m.mode;
    const update = () => {
      dlg.querySelectorAll("[data-k]").forEach((s) => { m[s.dataset.k] = s.dataset.k === "mode" ? s.value : Number(s.value); });
      dlg.querySelectorAll(".p1").forEach((e) => { e.hidden = m.mode !== "pnl"; });
      dlg.querySelectorAll(".p2").forEach((e) => { e.hidden = m.mode !== "pair"; });
      result = compute(table, m);
      const capInput = dlg.querySelector("[data-cap]");
      const appending = dlg.querySelector("[data-how]").value === "app" && API.get().trades.length > 0;
      if (appending && !capInput.dataset.edited) {
        capInput.value = API.get().capital;
        dlg.querySelector("[data-cap-hint]").textContent = "";
      } else if (!result.error && !capInput.dataset.edited) {
        if (table.cash && table.cash.start >= 1) {
          capInput.value = table.cash.start;
          dlg.querySelector("[data-cap-hint]").textContent = x.capCash(table.cash.flows.length);
        } else {
        const back = Math.round((table.balance - result.trades.reduce((a, r) => a + r.value, 0)) * 100) / 100;
        capInput.value = back >= 1 ? back : table.capital >= 1 ? table.capital : "";
        dlg.querySelector("[data-cap-hint]").textContent = back >= 1 ? x.capBalance : table.capital >= 1 ? x.capDeposit : x.capManual;
        }
      }
      dlg.querySelector("[data-sum]").textContent = result.error ? x[result.error] : x.found(result.trades.length, result.skipped);
      dlg.querySelector("[data-ok]").disabled = !!result.error || !(Number(capInput.value) >= 1);
      if (result.error || m.mode === "pair") dlg.querySelector("details").open = true;
    };
    dlg.querySelectorAll("[data-k]").forEach((s) => { s.onchange = update; });
    update();
  }

  const input = $("real-file");
  input.onchange = async () => {
    const file = input.files[0];
    input.value = "";
    if (!file) return;
    try {
      if (/\.json$/i.test(file.name)) {
        const d = JSON.parse(await file.text());
        const ok = d && d.initialCapital >= 1 && Array.isArray(d.trades) && d.trades.length <= MAX &&
          d.trades.every((r) => r && Number.isFinite(r.value) && Math.abs(r.value) <= 1e12 && ["fixed", "pct_current", "pct_initial", "cash"].includes(r.type));
        if (!ok) fail("format");
        const trades = d.trades.map((r, i) => ({ id: `b-${i}`, type: r.type, value: r.value, note: String(r.note || "").slice(0, 40), time: r.time }));
        modal(`<p>${t().found(trades.length, 0)} · ${t().rep}</p>`, t().ok, () => { API.set(Number(d.initialCapital), trades); dlg.close(); });
      } else if (/\.(csv|txt|html?|xlsx?)$/i.test(file.name)) {
        const rows = await readRows(file);
        review({ ...findTable(rows), cash: cashFlows(rows) });
      } else fail("format");
    } catch (e) { message(e.code || "format"); }
  };
  $("real-file-btn").onclick = () => input.click();
  $("real-reset-btn").onclick = () => modal(`<p>${t().resetQ}</p>`, t().reset, () => {
    try { localStorage.removeItem(MAP_KEY); localStorage.removeItem(VIEW_KEY); } catch {}
    API.set(10000, []);
    dlg.close();
  });
  $("real-template").onclick = (e) => {
    e.preventDefault();
    const csv = API.get().lang === "zh" ? "日期,品种,净盈亏\n2026-01-05,600519,350\n2026-01-06,EURUSD,-180\n" : "Date,Symbol,Net PnL\n2026-01-05,AAPL,350\n2026-01-06,EURUSD,-180\n";
    const url = URL.createObjectURL(new Blob(["\ufeff" + csv], { type: "text/csv" }));
    const a = Object.assign(document.createElement("a"), { href: url, download: "trade-template.csv" });
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  // ---------- 文案与视图记忆 ----------
  const label = () => {
    const x = t();
    $("real-file-btn").textContent = x.imp; $("real-template").textContent = x.tpl;
    $("real-priv").textContent = x.priv; $("real-reset-btn").textContent = x.reset;
  };
  const view = store.get(VIEW_KEY);
  if (view.lang === "zh") $("lang-zh-btn").click();
  if (view.tab === "real") $("tab-real").click();
  label();
  ["lang-en-btn", "lang-zh-btn", "tab-sim", "tab-real"].forEach((id) => $(id).addEventListener("click", () => {
    label();
    store.set(VIEW_KEY, { lang: API.get().lang, tab: $("tab-real").classList.contains("is-active") ? "real" : "sim" });
  }));
})();

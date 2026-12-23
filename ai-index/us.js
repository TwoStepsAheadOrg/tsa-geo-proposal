const topicLabel = (t) => (t === "지역별 미용 피부과" ? "지역별 피부과" : t);
const el = (id) => document.getElementById(id),
  main = el("main"),
  dialog = el("modal");
const html = (v) =>
  String(v).replace(
    /[&<>"']/g,
    (k) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        k
      ],
  );
const rate = (n, total) => (total ? ((100 * n) / total).toFixed(1) + "%" : "—");
const track = (n, t) =>
  '<span class="track"><i style="width:' +
  (t ? (100 * n) / t : 0) +
  '%"></i></span>';
const btn = (text, action, cls = "primary") =>
  '<button class="' +
  cls +
  '" data-action="' +
  action +
  '">' +
  text +
  "</button>";
function modal(title, body, submit, label) {
  dialog.innerHTML = `<div class="row"><h2 id="heading">${title}</h2>${btn("×", "close", "close")}</div><form>${body}<p class="error" role="alert"></p>${label ? '<button class="primary">' + label + "</button>" : ""}</form>`;
  if (!dialog.open) dialog.showModal();
  dialog.querySelector("form").onsubmit = async (e) => {
    e.preventDefault();
    const form = e.currentTarget,
      button = form.querySelector(".primary");
    if (!button || button.disabled || !submit) return;
    button.disabled = true;
    try {
      await submit(new FormData(form));
    } catch (err) {
      form.querySelector(".error").textContent = err.message;
    } finally {
      button.disabled = false;
    }
  };
}
const screenIcon =
  '<svg width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.6" viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="5" width="18" height="14" rx="3"/><path d="m4 16 5-5 4 4 2-2 5 5"/><circle cx="16" cy="9" r="1"/></svg>';
const data = {
  topics: [
    "병원 선택 기준",
    "리프팅·탄력",
    "스킨부스터·피부결",
    "여드름·흉터·모공",
    "기미·잡티·홍조",
    "보톡스·필러",
    "제모",
  ],
};
const cacheShots = new Map(),
  topicId = () => -1;
const key = (k) => new URL(location.href).searchParams.get(k) || "";
let feed,
  view,
  serial = 0,
  shotSeq = 0,
  active,
  authResume;
const diagnosis =
  '<a class="primary" href="/tracker/chatgpt-tracker#diagnosis">우리 병원 무료 진단 신청 ↗</a>';
const closeBtn =
  '<button class="close" aria-label="닫기" data-action="close">×</button>';
const norm = (s) =>
  s
    .normalize("NFKC")
    .toLowerCase()
    .replace(/[\s.·-]/g, "");
async function api(path, body) {
  const res = await fetch(
    "/clinic-api/" + path,
    body
      ? {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            ...body,
            sid: indexSession,
            ...(path === "join"
              ? { source: ("us-index/" + entrySource).slice(0, 100) }
              : {}),
          }),
        }
      : { cache: "no-store" },
  );
  const obj = await res.json().catch(() => ({}));
  if (!res.ok) throw Error(obj.error || "잠시 후 다시 시도해 주세요.");
  return obj;
}
function url(changes) {
  const u = new URL(location.href);
  for (const [k, v] of Object.entries(changes))
    if (v) u.searchParams.set(k, v);
    else u.searchParams.delete(k);
  return u.href;
}
const filters = ["topic", "area", "model", "date"];
function request(mode, extra = {}) {
  return api(
    "us-index?" +
      new URLSearchParams({
        mode,
        ...Object.fromEntries(filters.map((k) => [k, key(k)])),
        date: feed.date,
        clinic: key("clinic"),
        ...extra,
      }),
  );
}
const sum = (values) => values.reduce((a, b) => a + b, 0);
function compute() {
  const { engines, topics, areas, groups, rows } = feed;
  const match = (i) =>
    (!key("area") || areas[i % areas.length] === key("area")) &&
    (!key("topic") || topics[Math.floor(i / areas.length)] === key("topic"));
  const model = engines.indexOf(key("model"));
  const questions = groups.filter(match).length;
  const table = rows
    .map((r) => {
      const counts = engines.map(() => 0),
        labels = topics.map(() => 0);
      for (const [k, c] of Object.entries(r.cells))
        if (match(+k)) {
          c.forEach((n, i) => (counts[i] += n));
          labels[Math.floor(k / areas.length)] += model < 0 ? sum(c) : c[model];
        }
      return {
        ...r,
        counts,
        count: sum(labels),
        labels: topics
          .filter((_, i) => labels[i])
          .sort(
            (a, b) => labels[topics.indexOf(b)] - labels[topics.indexOf(a)],
          ),
      };
    })
    .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name, "ko"));
  let rank = 0;
  table.forEach((r, i) => {
    if (!i || r.count !== table[i - 1].count) rank = i + 1;
    r.rank = rank;
  });
  return {
    table,
    questions,
    model,
    total: questions * (model < 0 ? engines.length : 1),
  };
}
const pick = (k, label, options, empty = true) =>
  `<select data-filter="${k}" aria-label="${label}">${(empty ? ["", ...options] : options).map((v) => `<option value="${html(v)}" ${key(k) === v ? "selected" : ""}>${html(v || label)}</option>`).join("")}</select>`;
function controls(detail = false) {
  return `<div class="controls">${detail ? pick("topic", "전체 주제", feed.topics) : pick("district", "전체 소재지", [...new Set(feed.rows.map((x) => x.area.split(" · ")[0]))].sort())}${pick("area", "전체 질문 지역", feed.areas)}${pick("model", "전체 AI", feed.engines)}${pick("date", "수집일", feed.days, false)}<button data-reset>초기화</button></div>`;
}
function home() {
  main.innerHTML = `<div class="directory ranking"><section class="indexIntro"><div class="rankTitle"><small>해외 AI 검색 지수　/　미국 · 영어</small><h1>서울 피부과 AI 언급 순위</h1><p>병원 <b>${feed.rows.length}곳</b>　·　영어 질문 <b>${feed.groups.length}개</b>　·　AI 답변 <b>${feed.groups.length * feed.engines.length}건</b></p></div>
 <form class="search" id="search"><input type="search" maxlength="60" list="names" placeholder="한글 또는 영문 병원명 검색" aria-label="병원명" value="${html(key("search"))}"><datalist id="names">${feed.rows.map((x) => `<option value="${html(x.name)}">${html(x.english)}</option>`).join("")}</datalist><button class="primary">검색</button></form></section>
 <div class="topicLine">${["", ...feed.topics].map((t) => `<button data-filter="topic" value="${html(t)}" aria-pressed="${key("topic") === t}">${html(t || "전체 항목")}</button>`).join("")}</div>
 <div class="row tools"><div><h2 id="matches"></h2><small>영어 질문 ${view.questions}개 · 답변 ${view.total}건 기준</small></div>${controls()}</div><div id="results"></div>
 <details class="method"><summary>순위와 언급 횟수는 어떻게 집계하나요?</summary><p>미국에서 서울 전체 60개와 강남권 40개의 영어 질문을 AI 6곳에 보냈습니다. 모든 답변이 수집된 날짜만 표시합니다. 질문 지역은 질문에 적힌 지역이며, 소재지는 병원 위치입니다.</p><p>한 답변에 같은 병원이 여러 번 나와도 한 번만 셉니다. 지점이 불분명한 경우 해당 지점 실적에서 제외합니다. 동률은 공동 순위이며 병원명과 소재지로 검색해도 순위는 유지됩니다. 진료 수준이나 환자 만족도를 나타내는 지표가 아닙니다.</p></details></div>`;
  const input = el("search").querySelector("input");
  input.oninput = () => {
    history.replaceState(
      history.state,
      "",
      url({ search: input.value, page: null }),
    );
    rows();
  };
  el("search").onsubmit = (e) => {
    e.preventDefault();
    input.oninput();
    if (el("results").querySelectorAll(".entity").length === 1)
      el("results").querySelector(".entity").click();
  };
  rows();
}
function rows() {
  const q = norm(key("search")),
    district = key("district");
  const list = view.table.filter(
    (r) =>
      r.count &&
      (!district || r.area.split(" · ")[0] === district) &&
      norm(r.name + r.english).includes(q),
  );
  const last = Math.ceil(list.length / 12),
    page = Math.min(last, Math.max(1, parseInt(key("page")) || 1)),
    first = Math.max(1, Math.min(last - 4, page - 2));
  const pager = (i, t) =>
    `<button data-page="${i}" ${page === i ? 'aria-current="page"' : ""} ${i < 1 || i > last ? "disabled" : ""}>${t}</button>`;
  el("matches").textContent = "언급된 병원 " + list.length + "곳";
  const engines = feed.engines
    .map((e, i) => ({ e, i }))
    .filter((x) => view.model < 0 || view.model === x.i);
  el("results").innerHTML = list.length
    ? `<div class="standings ${view.model < 0 ? "" : "single"}"><div class="standing legend"><span>순위</span><span>병원명</span><span>주요 언급 항목</span><span>AI 언급 ↓</span><div class="aiCells">${engines.map(({ e, i }) => `<span title="${html(e)}">${["GPT", "Gemini", "개요", "Mode", "Claude", "PPLX"][i]}</span>`).join("")}</div><span>답변 원본</span></div>${list
        .slice((page - 1) * 12, page * 12)
        .map(
          (r) =>
            `<div class="standing"><strong class="placeNo">${r.rank}</strong><a class="entity" data-clinic="${html(r.english)}" href="${html(url({ clinic: r.english }))}"><strong>${html(r.name)} ›</strong><small>${html(r.area)} · ${html(r.english)}</small></a><div class="themes">${r.labels
              .slice(0, 2)
              .map((t) => `<span>${html(t)}</span>`)
              .join(
                "",
              )}</div><button class="volume" data-preview="${html(r.english)}"><strong>${r.count}회</strong>${track(r.count, view.table[0].count)}</button><div class="aiCells">${engines.map(({ e, i }) => `<span title="${html(e)}" class="${r.counts[i] ? "" : "dim"}"><small>${["GPT", "Gemini", "개요", "Mode", "Claude", "PPLX"][i]}</small>${r.counts[i] || "–"}</span>`).join("")}</div><button class="proof" data-preview="${html(r.english)}">${screenIcon}캡처<span> 보기</span></button></div>`,
        )
        .join("")}</div>
 <div class="pages">${pager(page - 1, "‹")}${Array.from({ length: Math.min(5, last) }, (_, i) => pager(first + i, first + i)).join("")}${pager(page + 1, "›")}</div>`
    : `<section class="panel"><h2>이 조건에 맞는 병원이 없습니다.</h2><p>지점이나 영문 표기가 다를 수 있어요. 전체 조건으로 다시 검색하거나 무료 진단을 신청하세요.</p><button class="ghost" data-reset>전체 순위 보기</button> ${diagnosis}<div id="directory"></div></section>`;
  lookup();
}

let timer;
function lookup() {
  clearTimeout(timer);
  const box = el("directory"),
    query = key("search").trim();
  if (!box || query.length < 2 || !/[가-힣]/.test(query)) return;
  timer = setTimeout(async () => {
    try {
      const { items } = await api(
        "directory?q=" + encodeURIComponent(query.slice(0, 60)),
      );
      if (!box.isConnected || !items.length) return;
      box.innerHTML = "<h3>전국 병원명 검색 결과</h3>";
      for (const item of items.slice(0, 5)) {
        const row = feed.rows.find(
          (r) =>
            norm(r.name) === norm(item.name) &&
            item.address?.includes(r.area.split(" · ")[0]),
        );
        const b = document.createElement("button");
        b.innerHTML =
          "<span>" +
          html(item.name) +
          "<small>" +
          html(item.address || item.area) +
          "</small></span><span>" +
          (row ? "해외 분석 보기" : "무료 진단 신청") +
          " ↗</span>";
        b.onclick = () =>
          row
            ? navigate({
                clinic: row.english,
                topic: null,
                area: null,
                model: null,
                district: null,
              })
            : location.assign("/tracker/chatgpt-tracker#diagnosis");
        box.appendChild(b);
      }
    } catch {}
  }, 300);
}
const unlock = () =>
  `<button class="primary" data-join>무료 가입하고 전체 보기</button><button class="switch" data-login>이미 회원이신가요? 로그인</button>`;
const proof = (q) =>
  `<button class="proof" data-preview="${html(active.english)}" data-q="${q}">캡처 보기</button>`;
function section(title, items, render) {
  const lines = items.map(render);
  return `<section class="panel"><h2>${title}</h2>${lines.slice(0, 4).join("") || "<p>이 조건에 해당하는 기록이 없습니다.</p>"}${lines.length > 4 ? `<details><summary>나머지 ${lines.length - 4}건 보기</summary>${lines.slice(4).join("")}</details>` : ""}</section>`;
}
function mentionedPanel(d, renderQuestion) {
  const visible = d.groups.filter((g) => g.count);
  const remaining = d.mentioned - visible.length;
  const title = "언급된 질문 " + d.mentioned + "개";
  if (d.member) return section(title, visible, renderQuestion);
  const mask = '<div class="maskedRow"><i></i><i></i><i></i></div>';
  return `<section class="panel" id="mentioned"><h2>${title}</h2>
 ${visible.map(renderQuestion).join("") || "<p>이 조건에서 언급된 질문이 없습니다.</p>"}
 ${
   remaining > 0
     ? `<div class="questionLock">
 <div aria-hidden="true">${mask.repeat(Math.min(remaining, 2))}</div>
 <div class="questionPrompt">
 <button class="primary" data-join>나머지 ${remaining}개 질문 무료로 확인하기</button>
 <button class="switch" data-login>이미 회원이신가요? <u>로그인</u></button>
 </div></div>`
     : ""
 }</section>`;
}
function detail(r, d) {
  const missing = d.groups.filter((g) => !g.count && g.other);
  const qs = (g) =>
    `<div class="usLine"><div><small>${html(g.topic)} · ${html(g.title)}</small><strong>${html(g.ko)}</strong><small lang="en">${html(g.en)}</small></div>${proof(g.id)}</div>`;
  const best = d.ranks.slice().sort((a, b) => b.count - a.count)[0];
  const source = d.sites[0];
  return `<div class="stats">${[
    ["AI 언급", r.count + "회"],
    ["언급된 질문", d.mentioned + "개"],
    ["다른 병원만 나온 질문", d.missed + "개"],
    ["인용 도메인", d.siteCount + "개"],
  ]
    .map(([label, v]) => `<div><small>${label}</small><b>${v}</b></div>`)
    .join("")}</div>
 <p class="rankNote">영어 질문 ${view.questions}개 · AI 답변 ${view.total}건 중 ${rate(r.count, view.total)}에서 언급됐습니다. 인용 도메인은 병원이 나온 답변 전체를 기준으로 셉니다.</p>
 <div class="usGrid"><section class="panel"><h2>AI별 언급 횟수</h2>${feed.engines.map((e, i) => (view.model < 0 || i === view.model ? `<div class="statRow"><span>${html(e)}</span>${track(r.counts[i], view.questions)}<b>${r.counts[i]} / ${view.questions}건</b></div>` : "")).join("")}</section>
 <section class="panel"><h2>주제별 순위</h2>${d.ranks
   .sort((a, b) => b.count - a.count)
   .map(
     (t) =>
       `<button class="statRow" data-filter="topic" value="${html(t.topic)}"><span>${html(t.topic)}</span><b>${t.rank ? t.rank + "위" : "–"}</b><span>${t.count} / ${t.total}건</span></button>`,
   )
   .join("")}</section></div>
 ${mentionedPanel(d, qs)}
 ${
   !d.member
     ? d.mentioned > d.groups.length
       ? ""
       : `<section class="panel usGate"><h2>다른 병원은 어떤 질문에서 언급됐을까요?</h2><p>무료 가입하면 경쟁 병원과 질문별 캡처, 감성 분석, 인용 출처를 확인할 수 있어요.</p>${unlock()}</section>`
     : `
 ${section("경쟁 병원 분석", d.rivals, (x) => `<div class="usLine"><div><a data-clinic="${html(x.english)}" href="${html(url({ clinic: x.english }))}">${html(x.name)} ›</a><small>같이 언급된 답변 ${x.shared}건 · 우리 병원 없이 언급된 질문 ${x.lost}개</small></div>${x.example ? proof(x.example) : ""}</div>`)}
 ${section("다른 병원만 언급된 질문", missing, qs)}
 <section class="panel"><h2>감성 분석</h2><p>DeepSeek가 답변 문맥에서 이 병원에 대한 평가를 분석합니다. 실제 환자 후기를 집계한 수치와는 다릅니다.</p><div id="sentiment"></div>${r.count ? '<button class="ghost" data-analyze="0">답변별 감성 분석 시작</button>' : ""}</section>
 ${section("언급된 답변의 인용 출처", d.sites, ([site, count]) => `<div class="usLine">${html(site)}<b>답변 ${count}건</b></div>`)}
 <section class="panel"><h2>이번 주 점검할 일</h2>${missing.length ? `<p>‘${html(missing[0].ko)}’에 대한 경쟁 병원의 답변과 출처를 확인하고, 같은 질문에 답할 수 있는 영문 안내가 우리 홈페이지에도 있는지 살펴보세요.</p>` : ""}
 ${best?.count ? `<p>‘${html(best.topic)}’에서 ${best.count}회 언급됐습니다. 캡처에 나온 영문 병원명과 지점, 시술 설명을 공식 안내와 대조해 보세요.</p>` : ""}
 ${source ? `<p>${html(source[0])} 도메인이 답변 ${source[1]}건에 인용됐습니다. 답변별 출처를 열어 어떤 내용을 참고했는지 확인하세요.</p>` : ""}${diagnosis}</section>`
 }
 `;
}
async function render() {
  const id = ++serial;
  view = compute();
  active = view.table.find((x) => x.english === key("clinic"));
  if (!active) {
    home();
    return;
  }
  const r = active;
  main.innerHTML = `<div class="directory ranking"><button data-back>← 병원 목록</button><div class="row tools"><div><h1>${html(r.name)}</h1></div>${controls(true)}</div><div class="row"><div>${html(r.english)} · ${html(r.area)}<small>미국 · 영어　/　${feed.date}</small></div>${r.count ? proof("") : ""}</div><div id="profile" aria-live="polite">병원별 답변을 분석하고 있습니다…</div></div>`;
  try {
    const d = await request("detail");
    if (serial === id) {
      const box = el("profile");
      box.innerHTML = detail(r, d);
      if (d.member) {
        const panels = [...box.querySelectorAll(".panel")];
        const nav = document.createElement("nav");
        nav.className = "usNav";
        panels.forEach((panel) => {
          const b = document.createElement("button");
          b.textContent = panel.querySelector("h2").textContent;
          b.onclick = () => panel.scrollIntoView({ behavior: "smooth" });
          nav.appendChild(b);
        });
        box.querySelector(".usGrid").before(nav);
      }
    }
  } catch {
    if (serial === id)
      el("profile").innerHTML =
        "<p>분석을 불러오지 못했습니다.</p><button data-retry>다시 시도</button>";
  }
}
async function load() {
  const id = ++serial;
  main.setAttribute("aria-busy", "true");
  try {
    const next = await api(
      "us-index?mode=list&date=" + encodeURIComponent(key("date")),
    );
    if (id !== serial) return;
    feed = next;
    el("account").textContent = feed.member ? "내 계정" : "로그인";
    main.setAttribute("aria-busy", "false");
    await render();
  } catch {
    if (id === serial) {
      main.setAttribute("aria-busy", "false");
      main.innerHTML =
        '<p>수집 자료를 불러오지 못했습니다.</p><button class="ghost" data-reset>최근 수집일로 다시 시도</button>';
    }
  }
}
function navigate(change, replace = false) {
  const fromList = change.clinic && !active;
  history[replace ? "replaceState" : "pushState"](
    {
      fromList:
        fromList ||
        !!(history.state?.fromList && key("clinic") && !change.clinic),
    },
    "",
    url(change),
  );
  if (
    !feed ||
    ("date" in change && (change.date || feed.days[0]) !== feed.date)
  )
    load();
  else render();
  if ("clinic" in change || change.page) scrollTo(0, 0);
}

async function capture(r, q = "") {
  const id = ++shotSeq;
  authResume = () => capture(r, q);
  dialog.className = "viewer compare usView";
  dialog.innerHTML = `<div class="row"><h2 id="heading">${html(r.name)} · AI 답변 비교</h2>${closeBtn}</div><div id="evidence">AI 6곳의 캡처를 불러오는 중입니다…</div>`;
  if (!dialog.open) dialog.showModal();
  dialog.scrollTop = 0;
  try {
    const d = await request("capture", { clinic: r.english, q });
    if (id !== shotSeq || !el("evidence")) return;

    const cards = d.cards
      .map(
        (
          c,
          i,
        ) => `<article><div class="row"><b>${html(feed.engines[i])}</b>${d.member ? `<small>${c.mentioned ? "언급됨" : "언급 없음"}</small>` : ""}</div>
 ${c.url ? `<button class="pic" ${d.member ? "data-zoom" : "disabled"}><img alt="${html(feed.engines[i])} 캡처" src="${html(c.url)}">${d.member ? "<span>원본 확대 ↗</span>" : ""}</button>` : '<div class="pic">캡처를 불러올 수 없습니다.</div>'}
 ${d.member ? `<small>${html(new Date(c.time).toLocaleString("ko-KR", { timeZone: "Asia/Seoul" }))} KST</small><details><summary>답변 원문 · 인용 출처 ${c.sources.length}개</summary><p lang="en">${html(c.content)}</p>${c.sources.map((s) => `<a href="${html(s.url)}" target="_blank" rel="noreferrer">${html(s.label)} ↗</a>`).join("")}</details>` : ""}</article>`,
      )
      .join("");
    el("evidence").innerHTML =
      `<h3>${html(d.q.ko)}</h3><p lang="en">${html(d.q.en)}</p><div class="${d.member ? "" : "locked"}"><div class="usCards">${cards}</div>${d.member ? "" : `<section class="gate"><h2>AI가 어떤 병원을 함께 언급했을까요?</h2><p>무료 회원은 AI 6곳의 원본과 출처를 볼 수 있어요.</p>${unlock()}</section>`}</div>`;
  } catch {
    if (id === shotSeq && el("evidence"))
      el("evidence").innerHTML =
        "<p>캡처를 불러오지 못했습니다.</p><button data-resume>다시 시도</button>";
  }
}
function auth(join) {
  const resume = authResume;
  const clinic =
    dialog.querySelector("#heading")?.textContent.split(" · AI 답변 비교")[0] ||
    active?.name ||
    "";
  dialog.className = "";
  leadAuth(join, resume, clinic, resume || active ? "capture" : "account");
  dialog.scrollTop = 0;
}
dialog.onclose = () => {
  authResume = null;
  dialog.className = "";
  shotSeq++;
  dialog.replaceChildren();
};
el("account").onclick = () =>
  feed?.member
    ? modal(
        "내 계정",
        '<a href="/ai-index/?mine=1">국내 지수 · 내 병원</a><a class="switch" href="/ai-index/?mine=plans">국내 지수 · 유료 서비스 신청 내역</a><button type="button" class="switch" data-logout>로그아웃</button>',
      )
    : auth(false);
window.onpopstate = () => {
  dialog.close();
  if (
    !feed ||
    (key("date") !== feed.date && !!key("date")) ||
    (!key("date") && feed.days[0] !== feed.date)
  )
    load();
  else render();
};
window.addEventListener("pageshow", (e) => {
  if (e.persisted) location.reload();
});
document.onchange = (e) => {
  if (e.target.matches("select[data-filter]"))
    navigate({ [e.target.dataset.filter]: e.target.value, page: null }, true);
};
document.addEventListener("click", async (e) => {
  const b = e.target.closest("button,a");
  if (!b) return;
  const x = b.dataset;
  if (x.action === "close") return b.closest("dialog").close();
  if ("filter" in x) return navigate({ [x.filter]: b.value, page: null }, true);
  if ("page" in x) return navigate({ page: x.page });
  if ("reset" in x)
    return navigate(
      {
        topic: null,
        model: null,
        area: null,
        district: null,
        search: null,
        page: null,
        date: null,
      },
      true,
    );
  if ("retry" in x) return load();
  if ("back" in x)
    return history.state?.fromList
      ? history.back()
      : navigate({ clinic: null });
  if (x.clinic && !e.metaKey && !e.ctrlKey && !e.shiftKey) {
    e.preventDefault();
    return navigate({ clinic: x.clinic });
  }
  if (x.preview)
    return capture(
      view.table.find((r) => r.english === x.preview),
      x.q,
    );
  if ("join" in x || "login" in x) {
    if (b.closest(".questionLock")) {
      authResume = () => {
        const section = el("profile")?.querySelector(".usGrid + .panel");
        if (!section) return;
        const more = section.querySelector("details");
        if (more) more.open = true;
        section.scrollIntoView({ block: "start" });
      };
    }
    return auth("join" in x);
  }
  if ("resume" in x) return authResume();
  if ("logout" in x) {
    try {
      await api("logout", {});
      location.reload();
    } catch {
      b.textContent = "로그아웃 다시 시도";
    }
    return;
  }
  if ("zoom" in x) {
    const z = el("zoom");
    z.innerHTML = closeBtn;
    z.append(b.querySelector("img").cloneNode());
    z.showModal();
    z.scrollTop = 0;
    return;
  }
  if ("analyze" in x) {
    const page = +x.analyze;
    b.disabled = true;
    b.textContent = "AI가 답변 문맥을 분석하고 있습니다…";
    try {
      const d = await request("sentiment", { page });
      if (!b.isConnected) return;
      el("sentiment").insertAdjacentHTML(
        "beforeend",
        d.items
          .map(
            (a) =>
              `<div class="usLine"><div><strong>${html(feed.engines[a.model])} · ${html(a.label)}</strong><p>${html(a.reason)}</p></div>${proof(a.q)}</div>`,
          )
          .join(""),
      );
      const n = el("sentiment").children.length;
      b.dataset.analyze = page + 1;
      b.textContent = `다음 답변 분석 (${n} / ${active.count})`;
      if (n >= active.count) b.remove();
    } catch {
      b.textContent = "분석을 완료하지 못했습니다. 다시 시도";
    } finally {
      b.disabled = false;
    }
  }
});
load();

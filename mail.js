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
const code = location.pathname.split("/").pop(),
  local = ["localhost", "127.0.0.1"].includes(location.hostname);
const sid = crypto.randomUUID();
let report,
  selection = 0,
  counted = false;
async function post(path, body) {
  const res = await fetch(path, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
    cache: "no-store",
  });
  const obj = await res.json().catch(() => ({}));
  if (!res.ok) throw Error(obj.error || "잠시 후 다시 시도해 주세요.");
  return obj;
}
function api(path, body = {}) {
  return post("/clinic-api/" + path, {
    ...body,
    sid,
    mailCode: code,
    ...(path === "join" ? { source: "mail-" + report.id } : {}),
  });
}
function eventMail(action) {
  if (local) api("traffic", { action }).catch(() => {});
  else window.plVisitor?.(action, { mailCode: code });
}
function example() {
  const c = report.cases[selection];
  return `<div class="caseTabs">${report.cases.map((_, i) => `<button data-case="${i}" aria-pressed="${selection === i}">${i ? "미국 · 영어" : "국내 · 한국어"}</button>`).join("")}</div>
 <div class="caseBody"><div class="mailPrompt"><span>Q</span>${html(c.question)}</div>${c.english ? `<p class="translation" lang="en">${html(c.english)}</p>` : ""}
 <div class="mailEvidence">${c.proof.map(([ai, img, source], i) => `<button data-shot="${i}"><b>${html(ai)}<em>캡처 확대 ↗</em></b><div class="clip"><img src="${img}" alt="${html(ai)} 답변 발췌"></div><small>${html(source)}</small></button>`).join("")}</div>
 <div class="takeaway"><strong>${html(c.headline || "AI 답변에 등장한 병원")}</strong><p>${selection ? (report.us === null ? "미국 검색 사례입니다. 영문명을 확인한 뒤 우리 병원의 노출 여부를 비교할 수 있습니다." : c.headline.includes("등장") ? "위 캡처는 얀의원에 대한 답변을 발췌한 화면입니다." : html(report.name) + "에 대한 언급은 없었습니다.") : html(c.others.slice(0, 3).join(" · ")) + " 등은 언급됐지만 " + html(report.name) + "에 대한 언급은 없었습니다."}</p></div></div>`;
}
function metric(title, count, total, href) {
  return `<div><b>${title}</b>${count === null ? "<p>영문명 확인 필요</p>" : `<strong>${count}</strong><i>건</i><small>/ 답변 ${total}건</small>`}<a href="https://www.plurank.com/ai-index/${href}" target="_blank" rel="noreferrer">${count === null ? "미국 지수 보기" : "최신 지수 보기"} ↗</a></div>`;
}
async function load() {
  const r = (report = await api("mail", { code }));
  document.title = r.name + " AI 검색 리포트 | Plurank";
  el("account").textContent = r.member ? "로그아웃" : "로그인";
  main.innerHTML = `<div class="kicker">우편 리포트 <span>${local ? "로컬 미리보기 · " : ""}국내 80개 질문 · 미국 100개 질문</span></div>
 <h1>${html(r.name)} AI 검색 결과</h1>
 <div class="metrics">${metric("국내 AI 언급", r.kr, 226, "?clinic=" + encodeURIComponent(r.name))}${metric("미국 AI 언급", r.us, 600, "us" + (r.english ? "?clinic=" + encodeURIComponent(r.english) : ""))}</div>
 <p class="introNote">우편물 집계 기준 · 병원명이 나온 답변을 한 건씩 셌습니다.</p>
 <h2>AI는 어떤 병원을 소개했을까요?</h2>
 <section class="casePanel" id="cases">${example()}</section>
 <h2 id="comparison">시술별로 어느 병원이 자주 언급됐을까요?</h2>
 <p>국내 검색에서 다른 병원만 언급된 질문이 <b>${r.missed}개</b> 있었습니다.</p>
 <section class="scores"><div class="score"><span>시술·주제</span><span>${html(r.name)}</span><span>다른 병원 중 최다 언급</span></div>
 ${(r.private?.rows || r.public).map(([t, n, h, v]) => `<div class="score"><span>${html(t)}</span><b>${n}건</b><span>${html(h)}　${v}건</span></div>`).join("")}
 ${r.member ? `<details><summary>다른 병원만 언급된 질문 ${r.missed}개 보기</summary>${r.private.questions.map((q) => `<div class="miss">${html(q.question)}<small>${html(q.others.join(" · "))}</small></div>`).join("")}</details>` : `<div class="gateBox">${btn("무료 가입하고 질문 " + r.missed + "개 보기", "join")}${btn("이미 회원이신가요? 로그인", "login", "switch")}</div>`}</section>
 <h2 class="end">우리 병원은 어떤 질문부터 살펴볼까요?</h2><p>집중하고 싶은 시술을 알려주세요. 플루랭크가 질문 10개를 선정해 AI 답변과 인용된 페이지를 확인해 드립니다.</p>`;
  el("request").disabled = false;
  if (!counted) {
    eventMail("mail_view");
    counted = true;
  }
}
function auth(join) {
  const resume = () => el("comparison").scrollIntoView({ block: "start" });
  if (!local) return leadAuth(join, resume, report.name, "compare-detail");
  modal(
    join ? "무료 가입 미리보기" : "로그인 미리보기",
    "<p>실제 계정 생성 없이 회원 전용 분석을 확인합니다.</p>",
    async () => {
      await api(join ? "join" : "login");
      dialog.close();
      await load();
      resume();
    },
    "회원 화면 체험",
  );
}
el("account").onclick = async () => {
  if (!report) return;
  if (!report.member) return auth(false);
  await api("logout");
  await load();
};
main.onclick = (e) => {
  const b = e.target.closest("button");
  if (!b) return;
  if (b.dataset.case != null) {
    selection = Number(b.dataset.case);
    el("cases").innerHTML = example();
    el("cases")
      .querySelector("[aria-pressed=true]")
      .focus({ preventScroll: true });
  }
  if (b.dataset.shot != null) {
    const c = report.cases[selection],
      [ai, img, source] = c.proof[b.dataset.shot];
    dialog.classList.add("enlarge");
    modal(
      html(ai) + " 답변 발췌",
      `<p>${html(c.english || c.question)}</p><img src="${img}" alt="${html(ai)} 캡처"><p>${html(source)}</p>`,
    );
    eventMail("mail_capture");
  }
  if (b.dataset.action) auth(b.dataset.action === "join");
};
dialog.onclick = (e) => {
  if (e.target.closest("[data-action=close]")) {
    e.preventDefault();
    dialog.close();
  }
};
dialog.onclose = () => dialog.classList.remove("enlarge");
el("request").onclick = () => {
  const r = report;
  modal(
    "무료 진단 신청",
    `<div class="leadForm"><p>${local ? "로컬 테스트용입니다. 실제로 전송되지 않습니다." : "진단할 시술과 질문을 정하기 위해 담당자가 연락드립니다."}</p>
 <label>병원명<input name="company" required value="${html(r.name)}"></label>
 <label>홈페이지 <small>선택</small><input name="url" value="${html(r.website || "")}" placeholder="clinic.co.kr"></label>
 <div class="pair"><label>담당자명<input required maxlength="60" name="name" autocomplete="name" value="${local ? "테스트" : ""}"></label>
 <label>연락처<input type="tel" name="phone" required pattern="[0-9 +\\-]{8,20}" value="${local ? "01000000000" : ""}"></label></div>
 <label>이메일<input type="email" required name="email" value="${local ? "preview@example.com" : ""}"></label>
 <label class="consent"><input type="checkbox" required><span>진단과 상담을 위한 개인정보 수집·이용에 동의합니다. <a href="https://www.plurank.com/privacy" target="_blank" rel="noreferrer">처리방침</a></span></label></div>`,
    async (fd) => {
      await post(
        "/api/contact",
        local
          ? { mailCode: code }
          : {
              ...Object.fromEntries(fd),
              type: "diagnostic",
              source: "plurank-landing-hero-gate",
              utm_source: "direct_mail",
              utm_medium: "qr",
              utm_campaign: "kr_us_print",
              utm_content: r.id,
              pageUrl: "https://www.plurank.com/r/",
              mailCode: code,
            },
      );
      modal(
        local ? "신청 테스트 완료" : "무료 진단 신청 완료",
        local
          ? "<p>실제 신청이나 연락처 전송 없이 테스트 통계만 반영했습니다.</p>"
          : "<p>입력하신 연락처로 담당자가 연락드립니다.</p>",
      );
    },
    local ? "테스트 신청" : "무료 진단 신청",
  );
};
load().catch(() => {
  main.innerHTML =
    "<h2>리포트를 열지 못했습니다.</h2><p>우편물의 QR을 다시 확인하거나 플루랭크에 문의해 주세요.</p>";
  el("account").hidden = true;
});

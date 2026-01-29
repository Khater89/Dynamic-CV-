let DATA = window.CV_DATA;
let activeTabId = "data";
let activeBranchId = null;
let jdTokens = new Set();
let searchTerm = "";

function $(id){ return document.getElementById(id); }
function escapeHtml(s){
  return String(s ?? '').replace(/[&<>"']/g, (c)=>({ '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;' }[c]));
}
function norm(s){
  return String(s||"").toLowerCase().replace(/[^a-z0-9\s]+/g," ").replace(/\s+/g," ").trim();
}
function tokenize(text){
  const t = norm(text);
  const words = t.split(" ").filter(w=>w.length>=3);
  const bigrams=[];
  for(let i=0;i<words.length-1;i++) bigrams.push(words[i]+" "+words[i+1]);
  return new Set([...words, ...bigrams]);
}

function getBranching(tabId){
  return (DATA.branching && DATA.branching[tabId]) ? DATA.branching[tabId] : null;
}
function getProfile(){
  const b = getBranching(activeTabId);
  const titleEl = $("branchTitle");
  if(titleEl){ const tab = tabMeta(activeTabId); titleEl.textContent = `${tab.label} Branches`; }
  if(b){
    const bid = activeBranchId || (b ? b.default : null);
    const prof = DATA.curated_branches?.[activeTabId]?.[bid];
    if(prof) return prof;
  }
  return (DATA.curated?.[activeTabId]) || {};
}
function getHighlights(){
  const b = getBranching(activeTabId);
  const titleEl = $("branchTitle");
  if(titleEl){ const tab = tabMeta(activeTabId); titleEl.textContent = `${tab.label} Branches`; }
  if(b){
    const bid = activeBranchId || (b ? b.default : null);
    const h = DATA.auto_bullets_branches?.[activeTabId]?.[bid];
    if(h && h.length) return h;
  }
  return DATA.auto_bullets?.[activeTabId] || [];
}

function tabMeta(id){
  return (DATA.tabs||[]).find(t=>t.id===id) || (DATA.tabs||[])[0];
}
function scoreText(text){
  if(searchTerm && !norm(text).includes(searchTerm)) return -9999;
  if(jdTokens.size===0) return 0;
  const n = norm(text);
  let score = 0;
  for(const tok of jdTokens){
    if(n.includes(tok)) score++;
  }
  return score;
}

function renderDocStatus(){
  const total = (DATA.docs||[]).length;
  const ok = (DATA.docs||[]).filter(d=>d.text_available).length;
  const limited = total - ok;
  $("docStatus").textContent = `${ok}/${total} PDFs extracted as text • ${limited} limited (likely scanned).`;
}

function renderTabs(){
  const wrap = $("tabs");
  wrap.innerHTML = "";
  (DATA.tabs||[]).forEach(t=>{
    const b = document.createElement("button");
    b.className = "tabBtn" + (t.id===activeTabId ? " active":"");
    b.innerHTML = `<div>
      <div style="font-weight:900">${escapeHtml(t.label)}</div>
      <div class="muted">${escapeHtml(t.subtitle||"")}</div>
    </div>
    <span class="badge">${escapeHtml(t.id)}</span>`;
    b.onclick = ()=>{ 
      activeTabId = t.id; 
      activeBranchId = null; 
      renderTabs(); 
      renderBranches(); 
      renderAll(); 
    };
    wrap.appendChild(b);
  });
}


function renderBranches(){
  const card = $("branchesCard");
  const wrap = $("branches");
  if(!card || !wrap) return;

  const b = getBranching(activeTabId);
  const titleEl = $("branchTitle");
  if(titleEl){ const tab = tabMeta(activeTabId); titleEl.textContent = `${tab.label} Branches`; }
  if(!b){
    card.style.display="none";
    return;
  }

  card.style.display="block";
  if(!activeBranchId) activeBranchId = b.default || (b.branches?.[0]?.id) || null;

  wrap.innerHTML = "";
  (b.branches||[]).forEach(br=>{
    const btn = document.createElement("button");
    btn.className = "branchBtn" + (br.id===activeBranchId ? " active":"");
    btn.innerHTML = `<div><div>${escapeHtml(br.label)}</div><div class="muted">${escapeHtml(br.subtitle||"")}</div></div><span class="badge">${escapeHtml(br.id)}</span>`;
    btn.onclick = ()=>{ activeBranchId = br.id; renderBranches(); renderAll(); };
    wrap.appendChild(btn);
  });
}

function renderHeader(){
  const tab = tabMeta(activeTabId);
  $("name").textContent = DATA.person?.name || "Candidate";
  $("tabSubtitle").textContent = tab.subtitle || "";
  const bits = [DATA.person?.location || "", DATA.person?.email || "", DATA.person?.phone || ""].filter(Boolean);
  $("contact").textContent = bits.join(" • ");

  const b = getBranching(activeTabId);
  const titleEl = $("branchTitle");
  if(titleEl){ const tab = tabMeta(activeTabId); titleEl.textContent = `${tab.label} Branches`; }
  if(b){
    if(!activeBranchId) activeBranchId = b.default || (b.branches?.[0]?.id) || null;
    const br = (b.branches||[]).find(x=>x.id===activeBranchId);
    const brLabel = br ? br.label : (activeBranchId || "");
    $("pill").textContent = `Focused CV: ${tab.label} • ${brLabel}`;
  } else {
    $("pill").textContent = `Focused CV: ${tab.label}`;
  }
}
function renderSummary(){
  $("summary").textContent = (getProfile().summary) || "—";
}

function renderHighlights(){
  const wrap = $("highlights");
  wrap.innerHTML = "";
  const clean = (s)=> (s||"").replace(/:/g,"").replace(/\s+/g," ").trim();
  const items = (getHighlights() || [])
    .map(x=>({ text: clean(x.text), baseScore:(x.score||0), jd: scoreText(clean(x.text))}))
    .filter(x=>x.text && x.jd>-9999)
    .sort((a,b)=>(b.jd - a.jd) || (b.baseScore - a.baseScore))
    .slice(0, 12);

  if(!items.length){
    wrap.innerHTML = `<div class="muted">No highlights available yet for this tab (some PDFs may be scanned).</div>`;
    return;
  }
  items.forEach(x=>{
    const div = document.createElement("div");
    div.className = "line" + ((x.jd||0)>0 ? " relevant":"");
    div.innerHTML = `<div>${escapeHtml(x.text)}</div>`;
    wrap.appendChild(div);
  });
}

function renderExperience(){
  const wrap = $("experience");
  wrap.innerHTML = "";
  const exp = (getProfile().experience) || [];
  if(!exp.length){
    wrap.innerHTML = `<div class="muted">No curated experience blocks for this tab yet.</div>`;
    return;
  }
  const scored = exp.map(e=>{
    const blob = [e.title,e.company,e.location,(e.bullets||[]).join(" "), (e.keywords||[]).join(" ")].join(" ");
    return { e, jd: scoreText(blob) };
  }).sort((a,b)=>b.jd-a.jd);

  scored.forEach(({e})=>{
    if(searchTerm){
      const blob = norm([e.title,e.company,(e.bullets||[]).join(" "), (e.keywords||[]).join(" ")].join(" "));
      if(!blob.includes(searchTerm)) return;
    }
    const box = document.createElement("div");
    box.className = "item";
    box.innerHTML = `
      <div class="itemHead">
        <div>
          <div class="itemTitle">${escapeHtml(e.title||"")}</div>
          <div class="itemMeta">${escapeHtml(e.company||"")} • ${escapeHtml(e.location||"")}</div>
        </div>
        <div class="itemMeta">${escapeHtml(e.dates||"")}</div>
      </div>
      <ul>${(e.bullets||[]).map(b=>`<li>${escapeHtml(b)}</li>`).join("")}</ul>
    `;
    wrap.appendChild(box);
  });
}


function renderLinks(){
  const card = $("linksCard");
  const wrap = $("links");
  if(!card || !wrap) return;
  wrap.innerHTML = "";
  const links = (getProfile().links) || [];
  if(!links.length){ card.style.display="none"; return; }
  card.style.display="block";
  links.forEach(l=>{
    const div = document.createElement("div");
    div.className = "line";
    const label = l.label || l.url || "Link";
    div.innerHTML = `<a href="${escapeHtml(l.url||"#")}" target="_blank" rel="noopener">${escapeHtml(label)}</a>`;
    wrap.appendChild(div);
  });
}

function renderProjects(){
  const card = $("projectsCard");
  const wrap = $("projects");
  wrap.innerHTML = "";

  const hasBranches = !!getBranching(activeTabId);
  const projs = (DATA.projects||[]).filter(p => 
    (p.tab_ids||[]).includes(activeTabId) && (
      !hasBranches || !p.branch_ids || !p.branch_ids.length || p.branch_ids.includes(activeBranchId)
    )
  );

  if(!projs.length){ card.style.display="none"; return; }
  card.style.display="block";

  const scored = projs.map(p=>{
    const blob = [p.name,p.summary,(p.bullets||[]).join(" "),(p.keywords||[]).join(" ")].join(" ");
    return { p, jd: scoreText(blob) };
  }).sort((a,b)=>b.jd-a.jd);

  scored.forEach(({p})=>{
    if(searchTerm){
      const blob = norm([p.name,p.summary,(p.bullets||[]).join(" "), (p.keywords||[]).join(" ")].join(" "));
      if(!blob.includes(searchTerm)) return;
    }
    const box = document.createElement("div");
    box.className = "item";
    const link = p.url ? `<div class="muted"><a href="${escapeHtml(p.url)}" target="_blank" rel="noopener">Open link</a></div>` : "";
    box.innerHTML = `
      <div class="itemTitle">${escapeHtml(p.name||"")}</div>
      <div class="itemMeta">${escapeHtml(p.summary||"")}</div>
      ${link}
      <ul>${(p.bullets||[]).map(b=>`<li>${escapeHtml(b)}</li>`).join("")}</ul>
    `;
    wrap.appendChild(box);
  });
}

function renderSkills(){
  const wrap = $("skills");
  wrap.innerHTML = "";
  const skills = (getProfile().skills) || [];
  const filtered = skills.filter(s=>!searchTerm || norm(s).includes(searchTerm));
  filtered.forEach(s=>{
    const chip = document.createElement("span");
    chip.textContent = s;
    wrap.appendChild(chip);
  });
}

function renderCerts(){
  const card = $("certsCard");
  const wrap = $("certs");
  wrap.innerHTML = "";
  const certs = (getProfile().certs) || [];
  if(!certs.length){ card.style.display="none"; return; }
  card.style.display="block";

  certs.forEach(c=>{
    const blob = norm((c.name||"")+" "+(c.issuer||""));
    if(searchTerm && !blob.includes(searchTerm)) return;
    const div = document.createElement("div");
    div.className = "line";
    const meta = [c.issuer||"", c.date||"", c.hours||""].filter(Boolean).join(" • ");
    div.innerHTML = `<b>${escapeHtml(c.name||"")}</b>` + (meta ? `<div class="muted">${escapeHtml(meta)}</div>` : "");
    wrap.appendChild(div);
  });
}

function renderEducation(){
  const wrap = $("education");
  wrap.innerHTML = "";
  (DATA.education||[]).forEach(ed=>{
    const div = document.createElement("div");
    div.className = "line";
    div.innerHTML = `<b>${escapeHtml(ed.school||"")}</b>
      <div class="muted">${escapeHtml(ed.degree||"")} — ${escapeHtml(ed.major||"")} (${escapeHtml(ed.year||"")})</div>
      ${ed.note ? `<div class="muted">${escapeHtml(ed.note)}</div>` : ""}`;
    wrap.appendChild(div);
  });
}


function renderCertGallery(){
  const card = $("certGalleryCard");
  const wrap = $("certGallery");
  if(!card || !wrap) return;
  const imgs = (getProfile().cert_images) || [];
  if(!imgs.length){ card.style.display="none"; return; }
  card.style.display="block";
  wrap.innerHTML = "";
  imgs.forEach(it=>{
    const d = document.createElement("div");
    d.className = "gItem";
    d.innerHTML = `<img src="${escapeHtml(it.src)}" alt="cert"/><div class="cap">${escapeHtml(it.title||"")}</div>`;
    wrap.appendChild(d);
  });
}

function renderAll(){
  renderHeader();
  renderSummary();
  renderHighlights();
  renderExperience();
  renderProjects();
  renderLinks();
  renderSkills();
  renderCerts();
  renderCertGallery();
  renderEducation();
}

function init(){
  if(!(DATA.tabs||[]).some(t=>t.id===activeTabId)) activeTabId = DATA.tabs?.[0]?.id || "electrical";
  renderDocStatus();
  renderTabs();
  renderBranches();
  renderAll();

  $("btnTailor").onclick = ()=>{ jdTokens = tokenize($("jd").value||""); renderAll(); };
  $("btnClear").onclick = ()=>{ $("jd").value=""; jdTokens=new Set(); renderAll(); };
  $("search").addEventListener("input",(e)=>{ searchTerm = norm(e.target.value); renderAll(); });
  $("btnPrint").onclick = ()=>{ window.print(); };
}
init();
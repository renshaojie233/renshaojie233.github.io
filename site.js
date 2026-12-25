const root = document.documentElement;
const byId = (id) => document.getElementById(id);
const viewer = byId("viewer");
const player = byId("player");
const citation = byId("citation");
const previews = [...document.querySelectorAll(".preview video")];
const media = [...document.querySelectorAll("[data-video]")];
const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
let zh = false;
let resetLabel;
const tr = (en, cn) => zh ? cn : en;

function setLanguage(chinese) {
  zh = chinese;
  root.lang = zh ? "zh-CN" : "en";
  document.title = tr('Shaojie Ren · 任少杰', '任少杰 · Shaojie Ren');
  byId('copy-email').ariaLabel = byId('copy-email').title = tr('Copy email address', '复制邮箱');
  byId('mail-result').textContent = '';
  document.querySelectorAll('.view-figure, .analysis-figure').forEach(link => {
    link.ariaLabel = tr('View figure: ' + link.dataset.title, '查看论文图：' + link.dataset.zh);
  });
  byId("language").ariaLabel = tr("切换到中文", "Switch to English");
  byId("close-viewer").ariaLabel = tr("Close", "关闭");
  media.forEach(btn => {
    btn.ariaLabel = tr("Watch: " + btn.dataset.title, "播放：" + btn.dataset.zh);
  });
}
byId("language").addEventListener("click", () => {
  setLanguage(!zh);
  try {localStorage.setItem('rsj.lang',zh ? 'zh' : 'en')} catch {}
  try {
    const url = new URL(location.href);
    url.searchParams.set('lang', zh ? 'zh' : 'en');
    history.replaceState(null, '', url);
  } catch {}
});

const findings = byId("findings");
const toggleFindings = byId("toggle-findings");
toggleFindings.hidden = false;
toggleFindings.addEventListener("click", () => {
  findings.hidden = !findings.hidden;
  toggleFindings.setAttribute("aria-expanded", String(!findings.hidden));
});

let initial = new URL(location.href).searchParams.get('lang');
try { initial = initial || localStorage.getItem('rsj.lang'); } catch {}
setLanguage(initial === 'zh');

// Pointer entry starts one preview at a time. The figure stays visible until playback begins.
const hoverCapable = matchMedia('(any-hover: hover)');
let hoveredPaper = null;
function syncVideos() {
  const enabled = hoverCapable.matches && !reduced.matches && !viewer.open && !document.hidden;
  for (const video of previews) {
    const paper = video.closest('.publication');
    if (enabled && paper === hoveredPaper && paper.matches(':hover')) {
      if (video.paused) video.play().catch(() => {});
    } else {
      video.parentElement.classList.remove('is-playing');
      if (!video.paused) video.pause();
      if (video.currentTime > 0) video.currentTime = 0;
    }
  }
}
for (const video of previews) {
  const paper = video.closest('.publication');
  paper.addEventListener('pointerenter', event => {
    if (event.pointerType !== 'mouse') return;
    hoveredPaper = paper;
    syncVideos();
  });
  function leave() {
    if (hoveredPaper !== paper) return;
    hoveredPaper = null;
    syncVideos();
  }
  paper.addEventListener('pointerleave', leave);
  paper.addEventListener('pointercancel', leave);
  video.addEventListener('playing', () => {
    if (!video.paused && paper === hoveredPaper) video.parentElement.classList.add('is-playing');
  });
  video.addEventListener('error', () => video.parentElement.classList.remove('is-playing'));
}
hoverCapable.addEventListener('change', syncVideos);
reduced.addEventListener('change', syncVideos);
document.addEventListener('visibilitychange', syncVideos);

function openViewer(title, video) {
  byId("dialog-title").textContent = title;
  player.hidden = !video;
  byId('browse').hidden = !video;
  if(!video) delete viewer.dataset.current;
  citation.hidden = video;
  byId('paper-figure').hidden = true;
  delete viewer.dataset.figure;
  viewer.showModal();
  syncVideos();
}
let group = [], current = 0;
function playMovie(idx) {
  current = (idx + group.length) % group.length;
  const btn = group[current];
  const path = 'assets/videos/' + btn.dataset.video;
  viewer.dataset.current = btn.dataset.video;
  player.poster = path + '.jpg';
  player.src = path + '.mp4';
  const name = tr(btn.dataset.title,btn.dataset.zh);
  byId('clip-no').textContent = (current + 1) + ' / ' + group.length;
  if (!viewer.open) openViewer(name, true);
  else byId('dialog-title').textContent = name;
  player.play().catch(()=>{});
}
media.forEach(btn=>{
  btn.setAttribute('aria-haspopup', 'dialog');
  btn.onclick = () => {
    group = media.filter(v=>v.closest('section') === btn.closest('section'));
    playMovie(group.indexOf(btn));
  };
});
byId('before').onclick = () => playMovie(current - 1);
byId('after').onclick = () => playMovie(current + 1);
viewer.addEventListener('keydown', event=>{
  if (player.hidden || event.target===player) return;
  if (['ArrowLeft','ArrowRight'].includes(event.key)){
    event.preventDefault();
    playMovie(current+(event.key==='ArrowRight'?1:-1));
  }
});

const code = citation.querySelector("code");
const copy = byId("copy-citation");
const label = copy.querySelector("span");
document.querySelectorAll("[data-cite]").forEach(btn => {
  btn.onclick = () => {
    const article = byId(btn.dataset.cite);
    code.textContent = article.querySelector("template").content.textContent.trim();
    label.textContent = tr("Copy BibTeX", "复制引用");
    openViewer(article.querySelector("h3").textContent.split(":")[0] + " · BibTeX", false);
  };
});
copy.onclick = async () => {
  let done = false;
  try {
    await navigator.clipboard.writeText(code.textContent);
    done = true;
  } catch {
    // A local file may not have permission to use the asynchronous clipboard.
    const selection = window.getSelection();
    selection.selectAllChildren(code);
    try { done = document.execCommand("copy"); } catch {}
    if (done) selection.removeAllRanges();
  }
  label.textContent = done ? tr("Copied", "已复制") : tr("Text selected. Copy manually.", "已选中，请手动复制");
  clearTimeout(resetLabel);
  resetLabel = setTimeout(() => label.textContent = tr("Copy BibTeX", "复制引用"), 2300);
};
byId("close-viewer").onclick = () => viewer.close();
viewer.addEventListener("click", event => {
  if (event.target !== viewer) return;
  const {left,top,right,bottom} = viewer.getBoundingClientRect();
  if (event.clientX < left || event.clientX > right || event.clientY < top || event.clientY > bottom) viewer.close();
});
viewer.addEventListener("close", () => {
  clearTimeout(resetLabel);
  if (!byId("paper-figure").hidden) {
    byId("paper-figure").hidden = true;
    delete viewer.dataset.figure;
    byId("diagram").removeAttribute("src");
  }
  if (player.hasAttribute("src")) {
    player.pause();
    player.removeAttribute("src");
    player.load();
  }
  syncVideos();
});

const paperFigure = byId("paper-figure");
const diagram = byId("diagram");
const frame = paperFigure.querySelector(".diagram-frame");
const zoom = byId("zoom");
const fit = byId("fit");
function setMagnification(large, fractionX=.5, fractionY=.5) {
  zoom.setAttribute('aria-pressed', String(large));
  fit.textContent = zoom.ariaLabel = large ? tr('Fit to window','适应窗口') : tr('Zoom in','放大查看');
  frame.scrollLeft = large ? fractionX*frame.scrollWidth - frame.clientWidth/2 : 0;
  frame.scrollTop = large ? fractionY*frame.scrollHeight - frame.clientHeight/2 : 0;
}
zoom.onclick = event => {
  const rect = diagram.getBoundingClientRect();
  const large = zoom.getAttribute('aria-pressed')!=='true';
  if(event.detail===0) setMagnification(large);
  else setMagnification(large,(event.clientX-rect.left)/rect.width,(event.clientY-rect.top)/rect.height);
};
fit.onclick = () => setMagnification(zoom.getAttribute('aria-pressed')!=='true');
document.querySelectorAll('.view-figure, .analysis-figure').forEach(link => {
  link.setAttribute('aria-haspopup','dialog');
  link.onclick = event => {
    if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
    event.preventDefault();
    const title=tr(link.dataset.title,link.dataset.zh);
    viewer.dataset.figure = link.closest('article').id;
    delete viewer.dataset.current;
    byId("dialog-title").textContent=title;
    byId("browse").hidden = player.hidden = citation.hidden = true;
    diagram.alt = title;
    diagram.src = byId('open-image').href = link.href;
    paperFigure.hidden=false;
    setMagnification(false);
    viewer.showModal();
    syncVideos();
  };
});

let mailTimeout;
byId('copy-email').onclick = async () => {
  const address = byId('address');
  const result = byId('mail-result');
  let ok = false;
  try {
    await navigator.clipboard.writeText(address.textContent.trim());
    ok=true;
  } catch {
    const selection=window.getSelection();
    selection.selectAllChildren(address);
    try {ok=document.execCommand('copy')} catch {}
    if(ok) selection.removeAllRanges();
  }
  result.textContent = ok ? tr('Copied', '已复制') : tr('Select and copy', '请手动复制');
  clearTimeout(mailTimeout);
  mailTimeout=setTimeout(()=>{result.textContent=''},1700);
};

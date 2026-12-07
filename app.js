/* AI Resume Pro - Frontend. No API secret belongs in this file. */
const API_URL = "https://YOUR-WORKER.YOUR-SUBDOMAIN.workers.dev"; // Replace after deploying Cloudflare Worker.
const STORAGE_KEY = "ai-resume-pro-v1";
const state = { resume: "", job: "", results: {} };
const $ = (id) => document.getElementById(id);
const escapeHTML = (s="") => String(s).replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
function toast(message){const el=$("toast");el.textContent=message;el.classList.add("show");setTimeout(()=>el.classList.remove("show"),2600)}
function save(){state.resume=$("resumeText").value;state.job=$("jobDescription").value;try{localStorage.setItem(STORAGE_KEY,JSON.stringify(state));}catch(e){} updateProgress()}
function restore(){try{const d=JSON.parse(localStorage.getItem(STORAGE_KEY)||"{}");Object.assign(state,d);$("resumeText").value=state.resume||"";$("jobDescription").value=state.job||"";if(d.results){Object.entries(d.results).forEach(([k,v])=>{if($(k))renderResult(k,v)})}}catch(e){}updateProgress()}
function updateProgress(){const fields=[$("resumeText").value.trim(),$("jobDescription").value.trim(),$("cvName").value.trim(),$("cvExperience").value.trim()];const pct=Math.round(fields.filter(Boolean).length/4*100);$("profileProgress").style.width=pct+"%";$("profileProgressText").textContent=pct+"%"}
function showView(name){document.querySelectorAll(".view").forEach(v=>v.classList.toggle("active",v.id==="view-"+name));document.querySelectorAll(".nav-item[data-view]").forEach(b=>b.classList.toggle("active",b.dataset.view===name));const labels={overview:"總覽",check:"履歷健檢",writer:"AI 履歷撰寫",match:"職缺匹配",translate:"經歷轉譯",builder:"履歷產生器",interview:"AI 面試教練"};$("pageCrumb").textContent=labels[name]||"總覽";$("sidebar").classList.remove("open");window.scrollTo({top:0,behavior:"smooth"})}
document.querySelectorAll("[data-view]").forEach(b=>b.addEventListener("click",()=>showView(b.dataset.view)));
document.querySelectorAll("[data-go]").forEach(b=>b.addEventListener("click",()=>showView(b.dataset.go)));
$("mobileMenu").addEventListener("click",()=>$("sidebar").classList.toggle("open"));
$("clearData").addEventListener("click",()=>{if(confirm("確定清除這個瀏覽器中 AI Resume Pro 儲存的資料嗎？")){localStorage.removeItem(STORAGE_KEY);location.reload()}});
$("resumeText").addEventListener("input",save);$("jobDescription").addEventListener("input",save);
document.querySelectorAll("[data-copy]").forEach(b=>b.addEventListener("click",async()=>{const el=$(b.dataset.copy);const text=el?.innerText||"";if(!text){toast("目前沒有可複製的內容");return}try{await navigator.clipboard.writeText(text);toast("已複製到剪貼簿")}catch(e){toast("瀏覽器不允許複製，請手動選取")}}));
function renderResult(id, content){const el=$(id);if(!el)return;el.classList.remove("empty-state");el.classList.add("result-content");el.innerHTML=markdownLite(content)}
function markdownLite(text){let s=escapeHTML(text);s=s.replace(/^### (.*)$/gm,"<h3>$1</h3>").replace(/^## (.*)$/gm,"<h2>$1</h2>").replace(/\*\*(.*?)\*\*/g,"<strong>$1</strong>").replace(/^\s*[-•] (.*)$/gm,"<li>$1</li>").replace(/(<li>.*<\/li>\n?)+/gs,m=>"<ul>"+m+"</ul>").replace(/\n\n/g,"</p><p>").replace(/\n/g,"<br>");return "<p>"+s+"</p>"}
function getResume(){return $("resumeText").value.trim()||state.resume||""}
async function askAI(action,payload,resultId){
  const resume=getResume();if(action!=="interview"&&!resume){toast("請先在「履歷健檢」貼上或匯入履歷內容");showView("check");return}
  if(!API_URL.startsWith("https://")||API_URL.includes("YOUR-WORKER")){toast("請先設定 Cloudflare Worker API 網址，詳見 README");return}
  $("loadingOverlay").classList.add("show");
  try{
    const response=await fetch(API_URL,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({action,resume,...payload})});
    const data=await response.json();if(!response.ok)throw new Error(data.error||"AI 服務暫時無法使用");
    const output=data.output||"沒有取得分析結果";renderResult(resultId,output);state.results[resultId]=output;save();toast("AI 分析完成");
  }catch(err){toast(err.message||"連線失敗，請稍後再試");}
  finally{$("loadingOverlay").classList.remove("show")}
}
document.querySelectorAll("[data-action]").forEach(b=>b.addEventListener("click",()=>{
 const a=b.dataset.action;
 if(a==="review")askAI(a,{}, "reviewResult");
 if(a==="write"){const role=$("writerRole").value.trim(),content=$("writerInput").value.trim();if(!content){toast("請輸入原始工作內容");return}askAI(a,{role,content,focus:$("writerFocus").value},"writerResult")}
 if(a==="match"){const job=$("jobDescription").value.trim();if(!job){toast("請貼上目標職缺描述");return}askAI(a,{jobTitle:$("jobTitle").value,jobDescription:job},"matchResult")}
 if(a==="translate"){const content=$("translateInput").value.trim();if(!content){toast("請輸入工作經歷");return}askAI(a,{content,targetRole:$("translateTarget").value,context:$("translateContext").value},"translateResult")}
 if(a==="interview"){const question=$("interviewQuestion").value.trim(),answer=$("interviewAnswer").value.trim();if(!question){toast("請輸入面試題目");return}askAI(a,{role:$("interviewRole").value,question,answer},"interviewResult")}
}));
$("resumeFile").addEventListener("change",async(e)=>{const file=e.target.files[0];if(!file)return;$("fileStatus").textContent="正在讀取："+file.name;try{let text="";
 if(file.name.toLowerCase().endsWith(".txt"))text=await file.text();
 else if(file.name.toLowerCase().endsWith(".docx")){if(!window.mammoth)throw new Error("DOCX 解析元件載入失敗");const result=await mammoth.extractRawText({arrayBuffer:await file.arrayBuffer()});text=result.value}
 else if(file.name.toLowerCase().endsWith(".pdf")){const pdfjs=await import("https://cdnjs.cloudflare.com/ajax/libs/pdf.js/4.4.168/pdf.min.mjs");pdfjs.GlobalWorkerOptions.workerSrc="https://cdnjs.cloudflare.com/ajax/libs/pdf.js/4.4.168/pdf.worker.min.mjs";const pdf=await pdfjs.getDocument({data:await file.arrayBuffer()}).promise;let pages=[];for(let i=1;i<=pdf.numPages;i++){const page=await pdf.getPage(i);const c=await page.getTextContent();pages.push(c.items.map(x=>x.str).join(" "))}text=pages.join("\n")}
 else throw new Error("目前僅支援 PDF、DOCX、TXT");
 $("resumeText").value=text;save();$("fileStatus").textContent=`已匯入 ${file.name}（${text.length.toLocaleString()} 字元）`;toast("履歷檔案匯入成功");
 }catch(err){$("fileStatus").textContent=err.message;toast(err.message)}});
$("updatePreview").addEventListener("click",()=>{const name=$("cvName").value.trim()||"姓名尚未填寫";const title=$("cvTitle").value.trim();const contact=$("cvContact").value.trim();const summary=$("cvSummary").value.trim();const exp=$("cvExperience").value.trim();const skills=$("cvSkills").value.trim();const edu=$("cvEducation").value.trim();$("resumePaper").innerHTML=`<h1>${escapeHTML(name)}</h1><div class="resume-subtitle">${escapeHTML(title)}</div><div class="resume-contact">${escapeHTML(contact)}</div>${section("專業摘要",summary)}${section("工作經歷",exp)}${section("專業技能",skills)}${section("學歷與證照",edu)}`;updateProgress();toast("履歷預覽已更新")});
function section(title,text){return text?`<h2>${title}</h2><p>${escapeHTML(text)}</p>`:""}
$("printResume").addEventListener("click",()=>{if(!$("resumePaper").querySelector("h1"))$("updatePreview").click();window.print()});
["cvName","cvExperience","cvTitle"].forEach(id=>$(id).addEventListener("input",updateProgress));
restore();

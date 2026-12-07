const ALLOWED_ACTIONS = new Set(["review","write","match","translate","interview"]);
const SYSTEM = `你是一位專業、務實且重視誠信的繁體中文履歷顧問與職涯教練。請使用台灣常見職場用語，輸出清楚的 Markdown。核心規則：
1. 絕不可捏造任職公司、職稱、年資、學歷、證照、工具熟練度、專案成果或績效數字。
2. 若缺少量化數據，請標註「可補充的數據」，並提供使用者可自行確認的問題；不可自行填入推測數字。
3. 區分使用者已具備的能力、可轉移能力與待補強能力，不可把接觸過寫成精通。
4. 建議應具體、可執行，避免空泛形容詞。
5. 不保證 ATS 通過或錄取；說明關鍵字匹配僅為參考。
6. 使用者履歷可能包含個人資料，僅為本次請求處理，不要要求不必要的敏感資訊。`;

function promptFor(action, d) {
  const resume = String(d.resume || "").slice(0, 18000);
  const job = String(d.jobDescription || "").slice(0, 10000);
  const content = String(d.content || "").slice(0, 8000);
  switch(action) {
    case "review": return `請健檢以下履歷，請依序提供：整體印象、內容完整度、最有價值的 3 個亮點、最優先改善的 5 個問題、每項問題的修改示例、缺少但值得補充的資訊。請避免虛構。履歷：\n${resume}`;
    case "write": return `請優化工作經歷，目標角色：${d.role||"未指定"}；偏重方向：${d.focus||"專業能力"}。原始內容：\n${content}\n\n目前履歷背景：\n${resume}\n\n請輸出：1. 精簡履歷 bullet 3-5 點 2. STAR 拆解 3. 可量化成果的追問（不可自行編數字）4. 需要使用者確認的事實。`;
    case "match": return `請比較履歷與目標職缺。職稱：${d.jobTitle||"未指定"}。職缺內容：\n${job}\n\n履歷：\n${resume}\n\n請輸出：一、匹配摘要；二、已具備技能；三、可轉移技能；四、技能缺口；五、職缺關鍵字清單（已出現／未出現）；六、履歷調整建議；七、面試前應準備的證據。不可宣稱真實 ATS 分數或保證錄取。`;
    case "translate": return `請把使用者的原始工作內容轉譯成目標職位能理解的能力描述。原始內容：\n${content}\n目標職位：${d.targetRole||"未指定"}\n補充背景：${d.context||"無"}\n履歷背景：\n${resume}\n\n請輸出：原始任務背後的能力、可轉移技能（標示推論程度）、目標職位語言版本 3 點、可放進履歷的版本、需要補問的事實。`;
    case "interview": return `請擔任面試教練。目標職位：${d.role||"未指定"}。題目：${String(d.question||"").slice(0,3000)}。使用者回答：${String(d.answer||"尚未作答").slice(0,5000)}。履歷背景：\n${resume}\n\n若尚未作答，提供回答架構與思考提示；若已有回答，請從切題性、具體程度、邏輯、成果證據、表達自然度給回饋，提供保留原意的示範修正版、可能追問。不可替使用者虛構故事。`;
  }
}

export default {
 async fetch(request, env) {
   const origin = request.headers.get("Origin") || "";
   const allowed = (env.ALLOWED_ORIGIN || "").split(",").map(x=>x.trim()).filter(Boolean);
   const originAllowed = allowed.includes("*") || allowed.includes(origin);
   const cors = {
     "Access-Control-Allow-Origin": originAllowed ? (allowed.includes("*") ? "*" : origin) : "null",
     "Access-Control-Allow-Methods": "POST, OPTIONS",
     "Access-Control-Allow-Headers": "Content-Type",
     "Vary": "Origin"
   };
   if (request.method === "OPTIONS") return new Response(null,{status:204,headers:cors});
   if (request.method !== "POST") return new Response("Method Not Allowed",{status:405,headers:cors});
   if (!originAllowed) return Response.json({error:"此網站來源未被允許。請檢查 Worker 的 ALLOWED_ORIGIN 設定。"},{status:403,headers:cors});
   try {
     const body = await request.json();
     if (!ALLOWED_ACTIONS.has(body.action)) return Response.json({error:"不支援的分析功能。"},{status:400,headers:cors});
     if (!env.OPENAI_API_KEY) return Response.json({error:"伺服器尚未設定 AI API Key。"},{status:500,headers:cors});
     const userPrompt = promptFor(body.action, body);
     if (!userPrompt) return Response.json({error:"缺少分析內容。"},{status:400,headers:cors});
     const model = env.OPENAI_MODEL || "gpt-4.1-mini";
     const apiRes = await fetch("https://api.openai.com/v1/chat/completions",{
       method:"POST",
       headers:{"Authorization":`Bearer ${env.OPENAI_API_KEY}`,"Content-Type":"application/json"},
       body:JSON.stringify({model,temperature:0.35,max_tokens:2200,messages:[{role:"system",content:SYSTEM},{role:"user",content:userPrompt}]})
     });
     const result = await apiRes.json();
     if (!apiRes.ok) return Response.json({error:result.error?.message || "AI 服務回應錯誤。"},{status:502,headers:cors});
     const output = result.choices?.[0]?.message?.content;
     if (!output) return Response.json({error:"AI 沒有回傳文字結果。"},{status:502,headers:cors});
     return Response.json({output},{headers:{...cors,"Cache-Control":"no-store"}});
   } catch (e) {
     return Response.json({error:"請求處理失敗，請確認輸入格式或稍後再試。"},{status:400,headers:cors});
   }
 }
};

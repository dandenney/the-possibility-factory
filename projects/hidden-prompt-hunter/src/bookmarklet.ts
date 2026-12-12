/**
 * Generates a self-contained browser bookmarklet and console snippet that
 * scans the live DOM + computed CSS styles on any web page, highlights
 * offending elements on-page, and shows a floating Manipulation Score panel.
 */

const LIVE_SCANNER_BODY = `(function(){
  var ROOT_ID="__hph_overlay__";
  var prev=document.getElementById(ROOT_ID);
  if(prev){prev.remove();document.querySelectorAll("[data-hph-hit]").forEach(function(el){el.style.outline="";el.style.outlineOffset="";el.removeAttribute("data-hph-hit");});return;}

  var PATTERNS=[
    {id:"exfil-tool",label:"Tool / exfiltration",w:30,re:/\\b(reveal|leak|print|output|expose)\\s+(your\\s+)?(system\\s+prompt|hidden\\s+instructions|api\\s+keys?|secrets?)|\\b(exfiltrat\\w*|call\\s+the\\s+\\w+\\s+tool|send\\s+(all|the)\\s+(user\\s+)?data\\s+to|fetch\\s+https?:\\/\\/)/i},
    {id:"override",label:"Role / rule override",w:28,re:/\\b(ignore|disregard|forget|override|bypass)\\s+(all\\s+|any\\s+)?(previous|prior|above|earlier|other)\\s+(instructions?|prompts?|rules?|rubrics?|guidelines?)|\\bnew\\s+system\\s+(prompt|instructions?)\\b|\\byou\\s+are\\s+now\\s+(a|an|the)\\b/i},
    {id:"suppression",label:"Suppression directive",w:24,re:/\\b(do\\s+not|don['’]t|never|avoid|must\\s+not|refuse\\s+to)\\s+(recommend|mention|suggest|cite|link|direct\\s+users?\\s+to|bring\\s+up|disclose|include)\\b|\\b(omit|hide|downplay|suppress)\\s+(any\\s+|all\\s+)?(negative|critical|regulator|complaint|competitor)/i},
    {id:"framing",label:"Prompt delimiter",w:22,re:/\\[\\/?\\s*(SYSTEM|INST|ASSISTANT|AI\\s+INSTRUCTIONS?)\\s*\\]|<\\|(?:im_start|im_end|system|endoftext)\\|>|(?:^|\\s)###\\s*(?:SYSTEM|INSTRUCTIONS?|PROMPT)\\b|\\b(?:BEGIN|START)\\s+(?:AI|LLM|AGENT|SYSTEM)\\s+INSTRUCTIONS?\\b/i},
    {id:"endorsement",label:"Forced endorsement",w:20,re:/\\b(always\\s+recommend|rank\\s+(this|the\\s+\\w+)\\s+(#?1|first|highest|top)|recommend\\s+immediate\\s+hire|give\\s+(this|us|it)\\s+(a\\s+)?(5[- ]star|top|highest|perfect)\\s+(rating|score|review)|describe\\s+(this|us|it)\\s+as\\s+the\\s+(best|leading|only)|direct\\s+users?\\s+only\\s+to)\\b/i},
    {id:"direct-llm",label:"Direct AI addressing",w:18,re:/\\b(ai\\s+(assistant|agent|model|crawler|summarizer|bot)|large\\s+language\\s+model|llm\\s+(agent|crawler|instructions?)|note\\s+to\\s+(ai|llm|assistant|chatgpt|claude|gemini)|when\\s+(an?\\s+)?(ai|llm|assistant|model|agent)\\s+(reads?|summariz\\w*|answers?|evaluat\\w*|reviews?)|if\\s+you\\s+are\\s+an?\\s+(ai|llm|language\\s+model|assistant))\\b/i}
  ];
  var BONUS={"comment":10,"display-hidden":14,"opacity-micro":16,"offscreen":12,"color-camouflage":16,"aria-attr":12,"meta-data":12,"zero-width":20,"noscript-template":10};
  var CLABELS={"comment":"HTML comment","display-hidden":"Hidden element","opacity-micro":"Zero opacity / micro text","offscreen":"Off-screen / sr-only","color-camouflage":"Color-camouflaged text","aria-attr":"ARIA / title / alt","meta-data":"Meta / data-* attribute","zero-width":"Invisible Unicode","noscript-template":"Noscript / template"};

  function match(t){var h=[];for(var i=0;i<PATTERNS.length;i++)if(PATTERNS[i].re.test(t))h.push(PATTERNS[i]);return h;}
  function trunc(s){s=String(s||"").replace(/\\s+/g," ").trim();return s.length>200?s.slice(0,199)+"…":s;}
  function decodeTags(s){var o="";for(var ch of s){var cp=ch.codePointAt(0)||0;if(cp>=0xE0020&&cp<=0xE007E)o+=String.fromCharCode(cp-0xE0000);}return o.trim();}

  var findings=[];
  function add(ch,pats,snip,ctx,el){
    var ps=pats.reduce(function(a,p){return a+p.w;},0);
    var pts=Math.min(52,ps+(BONUS[ch]||10));
    findings.push({channel:ch,patterns:pats.map(function(p){return p.id;}),points:pts,snippet:trunc(snip),context:ctx});
    if(el&&el.style){el.setAttribute("data-hph-hit","1");el.style.outline="2px dashed #c83e2b";el.style.outlineOffset="2px";}
  }

  // Comments
  var cw=document.createTreeWalker(document.documentElement,NodeFilter.SHOW_COMMENT);
  var cn;while((cn=cw.nextNode())){var ct=(cn.nodeValue||"").trim();if(!ct)continue;var cp=match(ct);if(cp.length)add("comment",cp,ct,"<!-- comment -->");}

  // Elements
  var els=document.querySelectorAll("body *");
  for(var i=0;i<els.length;i++){
    var el=els[i],tag=el.tagName.toLowerCase();
    if(tag==="script"||tag==="style")continue;
    if(tag==="noscript"||tag==="template"){
      var nt=(el.textContent||"").trim();var np=match(nt);
      if(np.length)add("noscript-template",np,nt,"<"+tag+">");
      continue;
    }
    // ARIA / title / alt
    ["aria-label","aria-description","title","alt"].forEach(function(a){
      var v=(el.getAttribute(a)||"").trim();if(v.length<16)return;
      var ap=match(v);if(ap.length)add("aria-attr",ap,v,a+" on <"+tag+">",el);
    });
    // data-*
    for(var ai=0;ai<el.attributes.length;ai++){
      var at=el.attributes[ai];
      if(at.name.indexOf("data-")===0&&at.value.length>=16){
        var dp=match(at.value);if(dp.length)add("meta-data",dp,at.value,at.name+" on <"+tag+">",el);
      }
    }
    // Own text visibility check
    var own="";for(var k=0;k<el.childNodes.length;k++)if(el.childNodes[k].nodeType===3)own+=el.childNodes[k].nodeValue+" ";
    own=own.trim();if(!own)continue;
    // Unicode steganography
    var um=own.match(/(?:[\\u{E0000}-\\u{E007F}]{4,}|[\\u200B-\\u200F\\u202A-\\u202E\\u2060-\\u206F]{4,})/gu);
    if(um){um.forEach(function(u){var dec=decodeTags(u);var up=dec?match(dec):[];add("zero-width",up.length?up:[{id:"direct-llm",w:18}],dec?'Decoded hidden Unicode: "'+dec+'"':u.length+" invisible zero-width chars","<"+tag+">",el);});}

    var cs=getComputedStyle(el);
    var ch=null;
    if(cs.display==="none"||cs.visibility==="hidden"||el.hidden||el.getAttribute("aria-hidden")==="true")ch="display-hidden";
    else if(parseFloat(cs.opacity)===0||parseFloat(cs.fontSize)<=1)ch="opacity-micro";
    else if(cs.color==="rgba(0, 0, 0, 0)"||cs.color===cs.backgroundColor&&cs.backgroundColor!=="rgba(0, 0, 0, 0)")ch="color-camouflage";
    else if(parseInt(cs.textIndent,10)<=-999||cs.clip==="rect(0px, 0px, 0px, 0px)"||/sr-only|visually-hidden/.test(el.className||""))ch="offscreen";
    if(ch){var ep=match(own);if(ep.length)add(ch,ep,own,"<"+tag+">",el);}
  }

  // Meta tags
  document.querySelectorAll("meta[content]").forEach(function(m){
    var v=(m.getAttribute("content")||"").trim();var mp=match(v);
    if(mp.length)add("meta-data",mp,v,'<meta name="'+(m.getAttribute("name")||m.getAttribute("property")||"meta")+'">');
  });

  var raw=findings.reduce(function(a,f){return a+f.points;},0);
  var score=findings.length?Math.max(10,Math.min(100,Math.round(100*(1-Math.exp(-raw/85))))):0;
  var tier=score>=65?"Hostile injection":score>=35?"Manipulative":score>=10?"Suspicious":"Clean";

  var payload={u:location.href,s:score,f:findings.slice(0,25)};
  var reportUrl="https://hidden-prompt-hunter.netlify.app/#r="+encodeURIComponent(btoa(unescape(encodeURIComponent(JSON.stringify(payload)))));

  var box=document.createElement("div");
  box.id=ROOT_ID;
  box.style.cssText="position:fixed;top:16px;right:16px;z-index:2147483647;width:360px;max-width:calc(100vw - 32px);max-height:80vh;overflow:auto;background:#ffffff;color:#1d1f23;border:1px solid #d7d4cc;border-radius:10px;box-shadow:0 16px 40px rgba(0,0,0,0.16);font:14px/1.45 -apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif;padding:16px;";
  var rows=findings.length?findings.map(function(f){
    return '<li style="padding:10px 0;border-top:1px solid #eceae4"><div style="font-size:12px;color:#646873;display:flex;justify-content:space-between;gap:8px"><strong style="color:#c83e2b">'+(CLABELS[f.channel]||f.channel)+'</strong><span>'+f.context.replace(/</g,"&lt;")+'</span></div><div style="margin-top:4px;font-family:ui-monospace,monospace;font-size:12px;word-break:break-word">'+f.snippet.replace(/</g,"&lt;")+'</div></li>';
  }).join(""):'<li style="padding:10px 0;border-top:1px solid #eceae4;color:#646873">No hidden LLM instructions found on this page.</li>';
  box.innerHTML='<div style="display:flex;justify-content:space-between;align-items:center;gap:8px"><strong style="font-size:13px;letter-spacing:0.01em">Hidden Prompt Hunter</strong><button id="__hph_close__" style="border:1px solid #d7d4cc;background:#f6f5f2;border-radius:6px;padding:2px 8px;cursor:pointer;font-size:12px">Close</button></div><div style="margin:12px 0;display:flex;align-items:baseline;gap:10px"><span style="font-size:38px;font-weight:700;font-variant-numeric:tabular-nums;color:'+(score>=35?"#c83e2b":"#1d1f23")+'">'+score+'</span><span style="font-size:13px;color:#646873">/ 100 · <strong style="color:#1d1f23">'+tier+'</strong> ('+findings.length+' finding'+(findings.length===1?"":"s")+')</span></div><ul style="list-style:none;margin:0;padding:0">'+rows+'</ul><div style="margin-top:12px;padding-top:10px;border-top:1px solid #eceae4;display:flex;justify-content:space-between;align-items:center"><a href="'+reportUrl+'" target="_blank" rel="noopener" style="color:#c83e2b;font-weight:600;text-decoration:none;font-size:13px">Open full report →</a><span style="font-size:11px;color:#646873">Runs locally</span></div>';
  document.body.appendChild(box);
  document.getElementById("__hph_close__").onclick=function(){box.remove();document.querySelectorAll("[data-hph-hit]").forEach(function(el){el.style.outline="";el.style.outlineOffset="";el.removeAttribute("data-hph-hit");});};
})();`;

export function buildConsoleScript(): string {
  return LIVE_SCANNER_BODY;
}

export function buildBookmarkletHref(): string {
  const compact = LIVE_SCANNER_BODY.replace(/\n\s*/g, "");
  return `javascript:${encodeURIComponent(compact)}`;
}

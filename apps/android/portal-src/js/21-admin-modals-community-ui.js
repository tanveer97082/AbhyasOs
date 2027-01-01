// Ported cleanly from production portal_comm_admin.js (4-tab Admin, Universal QID/Tag filters, Telegram Pool, Community Controls, XP Hub)
function createAdminModalsAndCommunityUi(tt){const _sn=(f,n)=>{try{Object.defineProperty(f,"name",{value:n,configurable:true})}catch(_e){}return f};const T=_sn;const{shared:n,state:t,fn:e}=tt,{APP_FEATURES_CATALOG:v,EXAM_TRACK_PACKS:pt,FEATURE_CONTROL_SCOPES:it,KNOWN_THEME_IDS:ut,getCompetitivePyqSet:J,getExamTrackPackById:et,renderCourseProfileChangerHtml:rt,renderInfoPagesModalHtml:mt}=n;function X(g,i,h,m){if(g==="neetpyq"||g==="jeepyq"){const c=g==="neetpyq"?"NEET":"JEE",C=((J?J(c):[])||[]).map(function($,E){return{id:"CPYQ-"+c+"-Q"+String(E+1).padStart(2,"0"),chapterId:1,question:$.qEn||$.qHi||"",options:$.options||["","","",""],correctIndex:Number($.answer||0),explanation:$.explainEn||$.explainHi||"",_unitLabel:c+" PYQ",_topicKey:$.subject||"General",_topicLabel:$.subject||"General"}});return{summary:{id:g,nameEnglish:c+" PYQ Set"},units:[],chSums:[],unitChIds:[],topicsMap:{},items:C}}if(String(g||"").startsWith("neetjee_")){const c=e.PORTAL_NJ_FILES[g],O=c?t.portalAdminNJCache[c]:null;return O?{summary:{id:g,nameEnglish:g},units:[],chSums:[],unitChIds:[],topicsMap:{},items:O}:(c&&e.portalFetchEdgeJson("notes_data/neet_jee_bank/"+c+".json").then(function(C){C&&Array.isArray(C.mcqs)&&(t.portalAdminNJCache[c]=C.mcqs.map(function($,E){return Object.assign({},$,{id:$.id||c+"-Q"+(E+1),chapterId:Number($.chapterId||1),_unitLabel:c,_topicKey:$.topicCode||$.topicId||$.qtype||"",_topicLabel:$.qtype||$.topicCode||$.topicId||"General"})}),e.renderDashboard())}).catch(function(){}),{summary:{id:g,nameEnglish:g},units:[],chSums:[],unitChIds:[],topicsMap:{},items:[]})}if(String(g||"").startsWith("pack_")){const c=String(g).replace(/^pack_/,""),O=et?et(c):null,C=O&&Array.isArray(O.pyq)?O.pyq.map(function($,E){return{id:"PACK-"+c.toUpperCase()+"-Q"+String(E+1).padStart(2,"0"),chapterId:1,question:$.qEn||$.qHi||"",options:$.options||["","","",""],correctIndex:Number($.answer||0),explanation:$.explainEn||$.explainHi||"",_unitLabel:"Exam Pack",_topicKey:$.subject||"General",_topicLabel:$.subject||"Exam Pack"}}):[];return{summary:{id:g,nameEnglish:O?O.titleEn:g},units:[],chSums:[],unitChIds:[],topicsMap:{},items:C}}const x=(Array.isArray(t.rawSubjectsIndex)&&t.rawSubjectsIndex.length?t.rawSubjectsIndex:(e.loadSubjectsIndex(),Array.isArray(t.rawSubjectsIndex)?t.rawSubjectsIndex:[])).find(function(c){return c.id===g})||{},f=Array.isArray(x.units)?x.units:[],I=Array.isArray(x.chapterSummaries)?x.chapterSummaries:[],l=i&&i!=="all"?(f.find(function(c){return c.id===i})||{}).chapterIds||[]:I.map(function(c){return Number(c.id)}),r=h&&h!=="all"?[Number(h)]:l,s=e.getSubjectFull(g,r)||{chapters:[]},y=Array.isArray(s.chapters)?s.chapters:[],u={},P=[],k=g.slice(0,4).toUpperCase();const _tPreferEn=t.portalAdminQLang==="en",_regTopic=function(E){if(!E)return;const code=String(E.code||"").trim(),tid=String(E.id||"").trim(),ttl=String(_tPreferEn?(E.titleEn||E.titleEnglish||E.titleHi||E.titleHindi||E.title||""):(E.titleHi||E.titleHindi||E.titleEn||E.titleEnglish||E.title||"")).trim(),lbl=(code?code+" · ":"")+(ttl||code||tid);if(code)u[code]=lbl;else if(tid)u[tid]=lbl;if(Array.isArray(E.subTopics))E.subTopics.forEach(function(st){if(!st)return;const sc=String(st.code||"").trim(),sttl=String(_tPreferEn?(st.titleEn||st.titleHi||""):(st.titleHi||st.titleEn||"")).trim();if(sc&&!u[sc])u[sc]=sc+(sttl?" · "+sttl:"")})},_baseTaxKey=String(g||"").replace(/^(neetjee_|jeejee_|pack_)/,"").replace(/(bseb|cb)?(1[012]|[6-9])$/i,"").toLowerCase();try{const _txRaw=window.AndroidBridge&&typeof window.AndroidBridge.getTopicTaxonomyJson=="function"?window.AndroidBridge.getTopicTaxonomyJson():"{}",_txObj=JSON.parse(_txRaw||"{}")||{};const _txSub=_txObj[_baseTaxKey]||{};r.forEach(function(chNo){const arr=_txSub[String(chNo)];Array.isArray(arr)&&arr.forEach(_regTopic)})}catch(_e){}y.forEach(function(c){const O=Number(c.id||1),C=f.find(function(E){return(E.chapterIds||[]).indexOf(O)>=0}),$=C?C.roman||C.id:c.unitLabel||c.unitId||"";(Array.isArray(c.ncertTopics)?c.ncertTopics:[]).forEach(_regTopic),(Array.isArray(c.mcqs)?c.mcqs:[]).forEach(function(E,q){const B=E.topicCode||E.topicId||"";B&&!u[B]&&(u[B]=B);const j=E.id||k+"-CH"+String(O).padStart(2,"0")+"-Q"+String(q+1).padStart(2,"0");P.push(Object.assign({},E,{id:j,chapterId:O,_unitLabel:$,_topicKey:B,_topicLabel:u[B]||B||"General"}))})}),y.forEach(function(c){const O=Number(c.id||1);[["shortQuestions","Short 2M","S"],["longQuestions","Long 5M","L"]].forEach(function(C){(Array.isArray(c[C[0]])?c[C[0]]:[]).forEach(function(E,q){const hiQ=String(E.question||"").trim(),enQ=String(E.questionEn||"").trim();if(!hiQ&&!enQ)return;const B=E.topicCode||E.topicId||"";B&&!u[B]&&(u[B]=B);P.push(Object.assign({},E,{id:E.id||k+"-CH"+String(O).padStart(2,"0")+"-"+C[2]+String(q+1).padStart(2,"0"),chapterId:O,question:hiQ||enQ,questionEn:enQ,options:[],correctIndex:-1,explanation:(E.answerPoints||E.answerPointsEn||[]).join(" "),explanationEn:(E.answerPointsEn||[]).join(" "),_unitLabel:C[1],_topicKey:B,_topicLabel:u[B]||B||C[1]}))})})}),y.forEach(function(c){(c&&c.expected2027&&Array.isArray(c.expected2027.mcqs)?c.expected2027.mcqs:[]).forEach(function(C,$){const B=C.topicCode||C.topicId||"";B&&!u[B]&&(u[B]=B);const E=C.id||k+"-EXP"+String($+1).padStart(2,"0");P.push(Object.assign({},C,{id:E,chapterId:Number(c.id||1),_unitLabel:"Expected 2027",_topicKey:B,_topicLabel:u[B]||B||"Expected"}))})});try{const c=e.loadPracticeExtraBank(g);(c&&Array.isArray(c.mcqs)?c.mcqs:[]).forEach(function(C,$){const B=C.topicCode||C.topicId||"";B&&!u[B]&&(u[B]=B);P.push(Object.assign({},C,{id:C.id||k+"-PB"+String($+1).padStart(3,"0"),chapterId:Number(C.chapterId||1),_unitLabel:"Practice Bank",_topicKey:B,_topicLabel:u[B]||B||"Practice"}))})}catch(c){}const w=m&&m!=="all"?P.filter(function(c){const tc=String(c.topicCode||""),tk=String(c._topicKey||""),ti=String(c.topicId||"");return tk===m||ti===m||tc===m||(tc&&tc.indexOf(m+".")===0)||(tk&&tk.indexOf(m+".")===0)}):P;return{summary:x,units:f,chSums:I,unitChIds:l,topicsMap:u,items:w}}_sn(X,"getAdminQuestionsList");function bt(){if(!t.portalAdminModalOpen||!t.portalGoogleAuth||!t.portalGoogleAuth.isAdmin)return"";t.portalAdminPg=t.portalAdminPg&&typeof t.portalAdminPg=="object"?t.portalAdminPg:{};t._admExpData=t._admExpData&&typeof t._admExpData=="object"?t._admExpData:{};const _pgGet=function(k,defSz){const s=t.portalAdminPg[k];return s&&typeof s=="object"?s:{page:0,size:defSz||25}},_pgSlice=function(arr,k,defSz){const a=Array.isArray(arr)?arr:[],st=_pgGet(k,defSz),isAll=st.size==="all",sz=isAll?Math.max(1,a.length):Math.max(1,Number(st.size||defSz||25)),pages=isAll?1:Math.max(1,Math.ceil(a.length/sz)),page=isAll?0:Math.max(0,Math.min(pages-1,Number(st.page||0)));st.page=page,t.portalAdminPg[k]=st;const start=page*sz,end=isAll?a.length:Math.min(a.length,start+sz);return{items:isAll?a:a.slice(start,end),page:page,pages:pages,size:isAll?"all":sz,start:a.length?start+1:0,end:end,total:a.length,isAll:isAll}},_pgBar=function(k,pg){const sz=pg.isAll?"all":String(pg.size);return`<div class="adm-pgbar" data-pgbar="${e.escAttr(k)}"><div class="adm-pg-left"><select class="adm-pg-sel" data-adm-pgsize="${e.escAttr(k)}" aria-label="${e.t("Items per page","प्रति पृष्ठ")}">${[["10","10 / pg"],["25","25 / pg"],["50","50 / pg"],["100","100 / pg"],["all",e.t("All","सभी")]].map(o=>`<option value="${o[0]}" ${sz===o[0]?"selected":""}>${o[1]}</option>`).join("")}</select><button type="button" class="adm-pg-all-btn ${pg.isAll?"is-active":""}" data-adm-pgall="${e.escAttr(k)}">${pg.isAll?e.t("Paged","पेज्ड"):e.t("View All","सब देखें")}</button><button type="button" class="adm-pg-exp-btn" data-adm-expall="${e.escAttr(k)}" ${pg.total?"":"disabled"}>⤓ ${e.t("Export All","सब एक्सपोर्ट")}</button></div><div class="adm-pg-right"><span class="adm-pg-info">${pg.total?`<strong>${pg.start}–${pg.end}</strong>/${pg.total}`:`0`}</span>${!pg.isAll&&pg.pages>1?`<div class="adm-qpager-inline"><button type="button" class="btn btn-sm adm-qpg-btn" data-adm-pgprev="${e.escAttr(k)}" ${pg.page<=0?"disabled":""}>‹</button><span class="adm-qpg-lbl">${pg.page+1}/${pg.pages}</span><button type="button" class="btn btn-sm adm-qpg-btn" data-adm-pgnext="${e.escAttr(k)}" ${pg.page>=pg.pages-1?"disabled":""}>›</button></div>`:""}</div></div>`};const g=t.portalAdminData.users||[],i=t.portalAdminData.crashReports||[],h=t.portalAdminData.liveTests||[],m=(t.portalAdminSearch||"").trim().toLowerCase(),x=m?g.filter(function(l){return String(l.email||"").toLowerCase().includes(m)||String(l.name||"").toLowerCase().includes(m)||String(l._docId||"").toLowerCase().includes(m)}):g;let f="";if(t.portalAdminLoading)f=`<div style="padding:32px 16px;text-align:center;color:var(--muted);font-size:13px;">⏳ ${e.t("Loading Admin data...","एडमिन डेटा लोड हो रहा है...")}</div>`;else if(t.portalAdminTab==="users"){const l=!!(t.portalAdminVault&&(t.portalAdminVault.anonymized||t.portalAdminVault.consentGranted===!1)),_uStaff=x.filter(s=>["admin","super_admin","owner","tutor","mentor","tester"].indexOf(String(s.role||"").toLowerCase())>=0).length,_uStu=x.length-_uStaff,_uCustom=(t.portalCustomRoles||[]).length,r=t.portalAdminVault?t.portalAdminVault.loading?`<div class="adm-qempty-card"><div class="adm-qempty-ico">⏳</div><strong>${e.t("Loading student vault…","छात्र वॉल्ट लोड हो रहा है…")}</strong></div>`:`<div class="au-vault-card ${l?"is-anon":""}">
               <div class="adm-sys-head-row">
                 <div class="adm-lt-sec-head">${l?`🔒 Anonymized: ${e.esc(t.portalAdminVault.anonymizedLabel||"STU-ANON")}`:`📊 ${e.t("Student Vault","छात्र वॉल्ट")}: ${e.esc(t.portalAdminVault.uid||"")}`}</div>
                 <button type="button" class="btn btn-sm adm-sys-btn-sm" id="btnAuCloseVault">✕</button>
               </div>
               <div class="au-vault-stats">
                 <div class="au-vstat"><strong>${e.esc(String(t.portalAdminVault.summary&&t.portalAdminVault.summary.xp||0))}</strong><small>XP</small></div>
                 <div class="au-vstat"><strong>${e.esc(String(t.portalAdminVault.summary&&t.portalAdminVault.summary.streak||0))}d</strong><small>Streak</small></div>
                 <div class="au-vstat"><strong>${e.esc(String(t.portalAdminVault.completedChaptersCount||0))}</strong><small>${e.t("Chs","अध्याय")}</small></div>
                 <div class="au-vstat"><strong>${e.esc(String(t.portalAdminVault.testsCompletedCount!=null?t.portalAdminVault.testsCompletedCount:(t.portalAdminVault.testHistory||[]).length))}</strong><small>${e.t("Tests","टेस्ट")}</small></div>
               </div>
               ${t.portalAdminVault.notice?`<p class="adm-sys-note">${e.esc(t.portalAdminVault.notice)}</p>`:""}
               <div class="adm-sys-sub-lbl">🎛️ ${e.t("Per-Student Feature Access","व्यक्तिगत फ़ीचर एक्सेस")}</div>
               <div class="au-grant-list">
                 ${(function(){const s=String(t.portalAdminVault.uid||""),y=e.getPortalFeatureGrantsMap(s);return(v||[]).map(function(u){const P=y[u.id],k=P?P.enabled?"on":"off":"default";return`<div class="au-grant-row">
                       <span>${u.icon} ${e.esc(u.labelEn)}</span>
                       <span class="au-grant-seg">
                         <button type="button" class="au-gbtn ${k==="default"?"is-def":""}" data-portal-grant-uid="${e.escAttr(s)}" data-portal-grant-feat="${e.escAttr(u.id)}" data-portal-grant-val="default">Def</button>
                         <button type="button" class="au-gbtn ${k==="on"?"is-on":""}" data-portal-grant-uid="${e.escAttr(s)}" data-portal-grant-feat="${e.escAttr(u.id)}" data-portal-grant-val="on">ON</button>
                         <button type="button" class="au-gbtn ${k==="off"?"is-off":""}" data-portal-grant-uid="${e.escAttr(s)}" data-portal-grant-feat="${e.escAttr(u.id)}" data-portal-grant-val="off">OFF</button>
                       </span>
                     </div>`}).join("")})()}
               </div>
             </div>`:"";f=`
        <div class="au-shell">
          <div class="adm-lt-kpis">
            <div class="adm-lt-kpi is-ok"><strong>${x.length}</strong><span>${e.t("Users","यूज़र")}</span></div>
            <div class="adm-lt-kpi is-draft"><strong>${_uStu}</strong><span>${e.t("Students","छात्र")}</span></div>
            <div class="adm-lt-kpi is-sched"><strong>${_uStaff}</strong><span>${e.t("Staff","स्टाफ़")}</span></div>
            <div class="adm-lt-kpi"><strong>${_uCustom}</strong><span>${e.t("Custom","कस्टम")}</span></div>
          </div>
          <div class="aq-search-wrap">
            <span class="aq-search-ico" aria-hidden="true">🔍</span>
            <input type="search" class="aq-search-inp" id="portalAdminSearchInput" value="${e.escAttr(t.portalAdminSearch||"")}" placeholder="${e.t("Search by email, name, or UID...","ईमेल, नाम या UID से खोजें...")}" />
          </div>
          <div class="au-role-chips">
            <button type="button" class="adm-qclass-pill is-active" data-au-role-filter="all">${e.t("All","सभी")} (${x.length})</button>
            <button type="button" class="adm-qclass-pill" data-au-role-filter="student">${e.t("Students","छात्र")}</button>
            <button type="button" class="adm-qclass-pill" data-au-role-filter="staff">${e.t("Admin / Staff","स्टाफ़")}</button>
            <button type="button" class="adm-qclass-pill" data-au-role-filter="topper">${e.t("Toppers","टॉपर्स")}</button>
            <button type="button" class="adm-qclass-pill ${t.portalCreateDemoOpen?"is-active":""}" id="btnAuToggleCreateDemo">🎭 ${e.t("+ Demo Account","+ डेमो अकाउंट")}</button>
          </div>
          ${t.portalCreateDemoOpen?(()=>{const _rnd=String(Math.floor(1000+Math.random()*9000)),_cd=t.portalCreatedDemoAccount;return`<div class="au-vault-card" style="margin-bottom:10px;">
            <div class="adm-sys-head-row">
              <div class="adm-lt-sec-head">🎭 ${e.t("Create Loginable Demo Account","डेमो अकाउंट बनाएँ")}</div>
              <button type="button" class="btn btn-sm adm-sys-btn-sm" id="btnAuCloseCreateDemo">✕</button>
            </div>
            <div class="admin-subgrid" style="margin-top:6px;">
              <input type="text" id="inpAuDemoName" value="Demo Student ${_rnd}" placeholder="Display Name *" style="padding:7px 9px;border-radius:8px;border:1px solid var(--border);background:var(--bg);color:var(--ink);font-size:12px;" />
              <input type="email" id="inpAuDemoEmail" value="demo.student.${_rnd}@abhyasos.in" placeholder="Email *" style="padding:7px 9px;border-radius:8px;border:1px solid var(--border);background:var(--bg);color:var(--ink);font-size:12px;" />
              <input type="text" id="inpAuDemoPass" value="Demo@1234" placeholder="Password (min 6 chars) *" style="padding:7px 9px;border-radius:8px;border:1px solid var(--border);background:var(--bg);color:var(--ink);font-size:12px;" />
              <select id="selAuDemoRole" style="padding:7px 9px;border-radius:8px;border:1px solid var(--border);background:var(--bg);color:var(--ink);font-size:12px;">
                <option value="student">Student</option><option value="topper">Topper</option><option value="tutor">Tutor</option><option value="mentor">Mentor</option><option value="tester">QA Tester</option>
              </select>
              <select id="selAuDemoClass" style="padding:7px 9px;border-radius:8px;border:1px solid var(--border);background:var(--bg);color:var(--ink);font-size:12px;">
                ${["12","11","10","9","8","7","6"].map(c=>`<option value="${c}">Class ${c}</option>`).join("")}
              </select>
              <select id="selAuDemoBoard" style="padding:7px 9px;border-radius:8px;border:1px solid var(--border);background:var(--bg);color:var(--ink);font-size:12px;">
                <option value="BSEB">BSEB</option><option value="CBSE">CBSE</option><option value="ICSE">ICSE</option>
              </select>
            </div>
            ${t.portalCreateDemoError?`<div style="color:#dc2626;font-size:11.5px;margin-top:6px;">⚠ ${e.esc(t.portalCreateDemoError)}</div>`:""}
            ${_cd?`<div style="margin-top:8px;padding:8px 10px;border-radius:8px;border:1px solid var(--ok, #10b981);background:rgba(16,185,129,0.08);font-size:11.8px;">
              <strong>✓ Created:</strong> ${e.esc(_cd.email||"")} · <code>${e.esc(_cd.password||"")}</code> (${e.esc(_cd.role||"student")})
              <button type="button" class="btn btn-sm" id="btnAuCopyDemoCreds" style="margin-left:6px;">📋 Copy Login</button>
            </div>`:""}
            <div style="display:flex;gap:8px;margin-top:8px;">
              <button type="button" class="btn btn-primary btn-sm" id="btnAuSubmitCreateDemo" ${t.portalCreateDemoBusy?"disabled":""}>${t.portalCreateDemoBusy?"⏳ Creating…":"🚀 Create Demo Account"}</button>
            </div>
          </div>`;})():""}
          ${r}
          ${(()=>{t._admExpData.users=x;const _uPg=_pgSlice(x,"users",25),_uRows=_uPg.items,_uSel=t.portalAdminUSelected||{},_uSelIds=Object.keys(_uSel).filter(id=>_uSel[id]),_uAllSel=_uRows.length>0&&_uRows.every(s=>!!_uSel[s._docId||s.uid||""]);return`${_pgBar("users",_uPg)}<div class="adm-selall-strip">
            <label class="adm-selall-lbl"><input type="checkbox" class="adm-chk" id="chkAuSelectAll" ${_uAllSel?"checked":""} /><span>${e.t("Select all on page","पेज के सभी चुनें")} (${_uRows.length})</span></label>
          </div>
          ${_uSelIds.length?`<div class="adm-bulk-bar" style="margin-bottom:0;">
            <span class="adm-bulk-cnt">${_uSelIds.length} ${e.t("selected","चयनित")}</span>
            <div class="adm-bulk-actions">
              <select class="adm-bulk-sel" id="selAuBulkRole" aria-label="Bulk role">
                ${["student","topper","tutor","mentor","tester","admin"].map(rk=>`<option value="${rk}">${rk}</option>`).join("")}
              </select>
              <button type="button" class="btn btn-sm adm-bulk-btn is-ok" data-au-bulk="role">✓ ${e.t("Apply Role","रोल बदलें")}</button>
              <button type="button" class="btn btn-sm adm-bulk-btn" data-au-bulk="export">⤓ ${e.t("Export","एक्सपोर्ट")}</button>
              <button type="button" class="btn btn-sm adm-bulk-btn" data-au-bulk="clear">✕</button>
            </div>
          </div>`:""}
          <div class="au-user-list" id="auUserList">
            ${_uRows.map(function(s){const y=s._docId||s.uid||"",isSel=!!_uSel[y],u=String(s.role||"student"),ul=u.toLowerCase(),nm=s.name||"Student",ini=String(nm).trim().charAt(0).toUpperCase()||"U",rCls=ul==="super_admin"||ul==="owner"?"is-gold":ul==="admin"?"is-emerald":"is-slate",rCat=["admin","super_admin","owner","tutor","mentor","tester"].indexOf(ul)>=0?"staff":ul==="topper"?"topper":"student",baseRoles=["student","topper","tutor","mentor","tester","admin"].concat((t.portalCustomRoles||[]).map(function(k){return String(k.roleId||k.id||k._docId||"")}).filter(Boolean)),P=baseRoles.indexOf(u)===-1?baseRoles.concat([u]):baseRoles;return`<div class="adm-user-card ${isSel?"is-selected":""}" data-au-role-cat="${rCat}">
                <input type="checkbox" class="adm-chk" data-au-chk="${e.escAttr(y)}" ${isSel?"checked":""} aria-label="${e.escAttr(nm)}" />
                <div class="adm-user-avatar ${rCls}" aria-hidden="true">${e.esc(ini)}</div>
                <div class="adm-user-info">
                  <div class="adm-user-name-row"><strong>${e.esc(nm)}</strong><span class="adm-role-chip ${rCls}">${e.esc(u)}</span></div>
                  <div class="adm-user-email">${e.esc(s.email||y)}</div>
                </div>
                <div class="adm-user-actions">
                  <select class="adm-role-select" data-admin-role-uid="${e.escAttr(y)}">
                    ${P.map(function(k){return`<option value="${e.escAttr(k)}" ${u===k?"selected":""}>${e.esc(k)}</option>`}).join("")}
                  </select>
                  <button type="button" class="btn btn-sm adm-inspect-btn" data-admin-inspect="${e.escAttr(y)}" title="${e.t("Inspect user","उपयोगकर्ता देखें")}">🔍</button>
                </div>
              </div>`}).join("")||`<div class="adm-qempty-card"><div class="adm-qempty-ico">👥</div><strong>${e.t("No users found","कोई यूज़र नहीं मिला")}</strong><small>${e.t("Try another search term or sync users.","कोई दूसरा शब्द खोजें या रीफ़्रेश करें।")}</small></div>`}
          </div>`})()}
        </div>
      `}else if(t.portalAdminTab==="questions"){const l="width:100%;padding:7px 9px;border-radius:8px;border:1px solid var(--border);background:var(--bg);color:var(--ink);font:inherit;font-size:12px;",r=(Array.isArray(t.rawSubjectsIndex)&&t.rawSubjectsIndex.length?t.rawSubjectsIndex:(e.loadSubjectsIndex(),Array.isArray(t.rawSubjectsIndex)?t.rawSubjectsIndex:[])),boardsByCls={all:[["all","All Boards"],["bseb","BSEB Board"],["cbse","CBSE Board"],["neet_ug","NEET UG"],["jee_main","JEE Main & Adv"],["cuet_ug","CUET UG"],["jnvst","Navodaya (JNVST)"],["aissee","Sainik (AISSEE)"],["rms","RMS CET"]],6:[["all","All Boards"],["bseb","BSEB Board"],["cbse","CBSE Board"],["jnvst","Navodaya (JNVST)"],["aissee","Sainik (AISSEE)"],["rms","RMS CET"]],7:[["all","All Boards"],["bseb","BSEB Board"],["cbse","CBSE Board"],["nmms","NMMS"],["olympiad","Olympiad"]],8:[["all","All Boards"],["bseb","BSEB Board"],["cbse","CBSE Board"],["nmms","NMMS"],["olympiad","Olympiad"]],9:[["all","All Boards"],["bseb","BSEB Board"],["cbse","CBSE Board"],["jnvst","Navodaya (JNVST)"],["aissee","Sainik (AISSEE)"],["rms","RMS CET"],["ntse","NTSE / Olympiad"]],10:[["all","All Boards"],["bseb","BSEB Matric"],["cbse","CBSE Class 10"],["ntse","NTSE / Olympiad"],["foundation","JEE/NEET Foundation"]],11:[["all","All Boards"],["bseb","BSEB Inter 11"],["cbse","CBSE Class 11"],["neet_ug","NEET UG"],["jee_main","JEE Main & Adv"],["olympiad","KVPY / Olympiad"]],12:[["all","All Boards"],["bseb","BSEB Inter 12"],["cbse","CBSE Class 12"],["neet_ug","NEET UG"],["jee_main","JEE Main & Adv"],["cuet_ug","CUET UG"],["nda","NDA / Defence"]]},_curCls=t.portalAdminQClass||"all",_availBoards=boardsByCls[_curCls]||boardsByCls.all;_availBoards.some(x=>x[0]===(t.portalAdminQBoard||"all"))||(t.portalAdminQBoard="all");const _curBd=t.portalAdminQBoard||"all",_cleanBase=sId=>{const m=String(sId||"").replace(/^(neetjee_|jeejee_|pack_)/,"").replace(/(bseb|cb)?(6|7|8|9|10|11|12)$/i,"");return m.toLowerCase()},_subTitleOf=b=>{const raw=String(b.nameEnglish||b.nameHindi||b.id).replace(/\s*\(Class\s*\d+\)\s*/ig,"").replace(/\s*\(Cl\s*\d+[^)]*\)\s*/ig,"").trim();const cls=e.portalClassLevelOf(b.id);return raw+(cls&&_curCls==="all"?" (Cl "+cls+")":"")},y=r.map(function(b){const Q=e.portalClassLevelOf(b.id),bid=String(b.id||"").toLowerCase(),bdTag=bid.includes("cb")?"cbse":"bseb";return{id:b.id,base:_cleanBase(b.id),label:_subTitleOf(b),classTag:Q,boardTag:bdTag}}),u=y.filter(function(b){if(_curCls!=="all"&&b.classTag!==_curCls)return!1;if(_curBd==="cbse"&&b.boardTag!=="cbse")return!1;if(_curBd==="bseb"&&b.boardTag!=="bseb")return!1;if(_curBd==="neet_ug"&&["physics","chemistry","biology"].indexOf(b.base)===-1)return!1;if(_curBd==="jee_main"&&["physics","chemistry","mathematics"].indexOf(b.base)===-1)return!1;if(_curBd==="foundation"&&["physics","chemistry","biology","mathematics"].indexOf(b.base)===-1)return!1;if((_curBd==="jnvst"||_curBd==="aissee"||_curBd==="rms"||_curBd==="nmms"||_curBd==="olympiad"||_curBd==="ntse")&&["mathematics","physics","chemistry","biology","science","socialscience","english","hindi"].indexOf(b.base)===-1)return!1;return!0}),uFinal=u;uFinal.length>0?(!uFinal.some(function(b){return b.id===t.portalAdminQSub})&&(t.portalAdminQSub=uFinal[0].id)):(t.portalAdminQSub="");const _qFlags=(()=>{try{return JSON.parse(localStorage.getItem("abhyasos.questionFlags.v1")||"{}")}catch(_e){return{}}})(),P=X(t.portalAdminQSub,t.portalAdminQUnit,t.portalAdminQCh,t.portalAdminQTopic),k=P.chSums.filter(function(b){return t.portalAdminQUnit==="all"||P.unitChIds.indexOf(Number(b.id))>=0}),w=Object.keys(P.topicsMap||{}).sort(function(a,b){return String(a).localeCompare(String(b),undefined,{numeric:!0})}),c=P.items||[],O=(t.portalAdminQSearch||"").trim().toLowerCase(),_qLang=t.portalAdminQLang==="ur"?"all":(t.portalAdminQLang||"all"),_qStat=t.portalAdminQStatus||"all",_qTypeF=t.portalAdminQType||"all",_qSubtF=t.portalAdminQSubtype||"all",_qLvlF=t.portalAdminQLevel||"all",_qMedF=t.portalAdminQMedium||"all",_qPyqF=t.portalAdminQPyq||"all",_qAlnF=t.portalAdminQAligned||"all",_qSklF=t.portalAdminQSkill||"all",_qidRx=/^(0[6-9]|1[0-2]|MX)-([A-Z]{2})-([MSLE])-([A-Z]{2})-(L[1-4])-(\d{4,})$/,_getQMeta=b=>{if(b&&b.idMeta&&b.idMeta.seq!=null)return b.idMeta;const m=String(b&&b.id||"").match(_qidRx);return m?{class:m[1],subject:m[2],type:m[3],subtype:m[4],level:m[5],seq:Number(m[6])}:null},_fmtDispQid=(fullId)=>{const s=String(fullId||""),m=s.match(_qidRx);if(!m)return s;const parts=[];const _hasSub=!!(t.portalAdminQSub&&t.portalAdminQSub!=="all");if(_curCls==="all")parts.push(m[1]);if(!_hasSub)parts.push(m[2]);if(_qTypeF==="all")parts.push(m[3]);if(_qSubtF==="all")parts.push(m[4]);if(_qLvlF==="all")parts.push(m[5]);parts.push(m[6]);return parts.join("-")},_qTypeLabels={M:"MCQ",S:"Short (2M)",L:"Long (5M)",E:"Expected 27"},_qSubtLabels={CN:"Concept",DF:"Definition",AR:"Assertion-Reason",CB:"Case-Based",ST:"Statement",NU:"Numerical",DV:"Derivation",DG:"Diagram",EP:"Explanation",EX:"Exemplar",MF:"Match",FB:"Fill-Blank",TF:"True-False"},_qLvlLabels={L1:"L1 · Easy",L2:"L2 · Board",L3:"L3 · HOTS",L4:"L4 · Entrance"},_getQDisp=b=>{const strip=s=>String(s||"").replace(/<[^>]+>/g," ").replace(/\s+/g," ").trim(),hi=strip(b.question||b.q||""),en=strip(b.questionEn||b.qEn||"");return _qLang==="en"?(en||hi):_qLang==="hi"?(hi||en):(hi||en)},C=c.filter(function(b){const hi=String(b.question||b.q||""),en=String(b.questionEn||b.qEn||""),idStr=String(b.id||""),legStr=String(b.legacyId||""),qm=_getQMeta(b);if(O&&!(idStr.toLowerCase().includes(O)||legStr.toLowerCase().includes(O)||hi.toLowerCase().includes(O)||en.toLowerCase().includes(O)||String(b._topicLabel||"").toLowerCase().includes(O)))return!1;if(_qTypeF!=="all"&&(!qm||qm.type!==_qTypeF))return!1;if(_qSubtF!=="all"&&(!qm||qm.subtype!==_qSubtF))return!1;if(_qLvlF!=="all"&&(!qm||qm.level!==_qLvlF))return!1;const _tgs=Array.isArray(b.tags)?b.tags:[];if(_qMedF!=="all"){const _mVal=String(b.medium||(_tgs.find(x=>String(x).startsWith("medium:"))||"").replace(/^medium:/,"")).toLowerCase();if(_mVal!==_qMedF)return!1}if(_qPyqF!=="all"){const _isP=Boolean((b.pyq&&b.pyq.isPyq)||_tgs.includes("pyq"));if(_qPyqF==="pyq"&&!_isP)return!1;if(_qPyqF==="repeated"&&!Boolean((b.pyq&&b.pyq.repeated)||_tgs.includes("pyq:repeated")))return!1;if(_qPyqF==="recent"&&!Boolean((b.pyq&&b.pyq.recent)||_tgs.includes("pyq:recent")))return!1;if(_qPyqF==="nonpyq"&&_isP)return!1}if(_qAlnF!=="all"&&!_tgs.includes("exam:"+_qAlnF))return!1;if(_qSklF!=="all"&&!_tgs.includes("skill:"+_qSklF))return!1;if(_qLang==="hi"&&!(/[\u0900-\u097F]/.test(hi)||(!en.trim()&&hi.trim().length>0)))return!1;if(_qLang==="en"&&!(en.trim().length>0||(!/[\u0900-\u097F\u0600-\u06FF]/.test(hi)&&hi.trim().length>0)))return!1;if(_qStat==="flagged"&&!_qFlags[idStr])return!1;if(_qStat==="edited"&&!b._overridden)return!1;if(_qStat==="live"&&(_qFlags[idStr]||b._overridden))return!1;return!0}),_qPgSt=_pgGet("questions",25),_qIsAll=_qPgSt.size==="all",$=_qIsAll?Math.max(1,C.length):Math.max(1,Number(_qPgSt.size||25)),E=_qIsAll?1:Math.max(1,Math.ceil(C.length/$)),q=_qIsAll?0:Math.max(0,Math.min(E-1,Number(_qPgSt.page!=null?_qPgSt.page:(t.portalAdminQPage||0))));_qPgSt.page=q,t.portalAdminPg.questions=_qPgSt,t.portalAdminQPage=q,t._admExpData.questions=C;const B=_qIsAll?C:C.slice(q*$,(q+1)*$),j=t.portalAdminEditQ?`
        <div class="adm-lt-card adm-qedit-card">
          <div class="adm-sys-head-row">
            <div class="adm-lt-sec-head">✏️ ${t.portalAdminEditQ.isCustom?e.t("Add New Question","नया प्रश्न जोड़ें"):e.t("Edit Question","प्रश्न अपडेट करें")}</div>
            <button type="button" class="btn btn-sm adm-sys-btn-sm" id="btnAdminCancelQEdit">✕</button>
          </div>
          <div class="adm-lt-grid2">
            <label class="adm-lt-field"><span>Question ID</span><input type="text" id="adminQEditId" value="${e.escAttr(t.portalAdminEditQ.id||"")}" placeholder="e.g. ch1-m1" ${t.portalAdminEditQ.isCustom?"":"readonly"} /></label>
            <label class="adm-lt-field"><span>${e.t("Chapter","अध्याय")}</span><input type="number" id="adminQEditCh" value="${e.escAttr(String(t.portalAdminEditQ.chapterId||1))}" min="1" placeholder="Ch" /></label>
          </div>
          <label class="adm-lt-field"><span>${e.t("Question Text","प्रश्न")}</span><textarea id="adminQEditText" class="adm-sys-ta" rows="2" placeholder="${e.t("Question text...","प्रश्न लिखें...")}">${e.esc(t.portalAdminEditQ.question||"")}</textarea></label>
          <div class="adm-lt-grid2">
            ${[0,1,2,3].map(function(b){const Q=t.portalAdminEditQ.options||["","","",""];return`<label class="adm-lt-field"><span>Option ${String.fromCharCode(65+b)}</span><input type="text" id="adminQEditOpt_${b}" value="${e.escAttr(Q[b]||"")}" placeholder="Option ${String.fromCharCode(65+b)}" /></label>`}).join("")}
          </div>
          <div class="adm-lt-grid2">
            <label class="adm-lt-field"><span>${e.t("Correct Answer","सही उत्तर")}</span>
              <select id="adminQEditAns">
                ${[0,1,2,3].map(function(b){return`<option value="${b}" ${Number(t.portalAdminEditQ.correctIndex||0)===b?"selected":""}>Option ${String.fromCharCode(65+b)}</option>`}).join("")}
              </select>
            </label>
            <label class="adm-lt-field"><span>${e.t("Explanation","व्याख्या")}</span><input type="text" id="adminQEditExp" value="${e.escAttr(t.portalAdminEditQ.explanation||"")}" placeholder="${e.t("Optional explanation...","व्याख्या (वैकल्पिक)")}" /></label>
          </div>
          <div class="adm-sys-sticky-cta">
            <button type="button" class="btn btn-primary" id="btnAdminSaveQEdit">💾 ${e.t("Save Question","प्रश्न सेव करें")}</button>
          </div>
          ${(()=>{const eq=t.portalAdminEditQ||{},eh=eq.hierarchy||{},ep=eq.pyq||{},etgs=Array.isArray(eq.tags)?eq.tags:[];if(!eq.id||eq.isCustom)return"";const pathParts=[];eh.unit&&pathParts.push(eh.unit.code||eh.unit.title||"");eh.chapter&&pathParts.push((eh.chapter.code||("CH"+eh.chapter.id))+(eh.chapter.title?" · "+eh.chapter.title:""));eh.topic&&pathParts.push((eh.topic.code||"")+(eh.topic.title?" · "+eh.topic.title:""));eh.subTopic&&pathParts.push((eh.subTopic.code||"")+(eh.subTopic.title?" · "+eh.subTopic.title:""));eh.superSubTopic&&pathParts.push((eh.superSubTopic.code||"")+(eh.superSubTopic.title?" · "+eh.superSubTopic.title:""));return`<details class="adm-q-meta-insp" style="margin-top:10px;border-top:1px solid rgba(148,163,184,.2);padding-top:8px;">
            <summary style="cursor:pointer;font-size:12px;color:#94a3b8;font-weight:600;">🏷 ${e.t("Metadata, Hierarchy & Tags","मेटाडेटा, हायरार्की व टैग्स")} (${etgs.length})</summary>
            <div style="margin-top:8px;display:grid;gap:6px;font-size:11.5px;color:#cbd5e1;">
              ${eq.legacyId?`<div><strong>Legacy ID:</strong> <code>${e.esc(eq.legacyId)}</code></div>`:""}
              ${eq.medium?`<div><strong>${e.t("Medium","माध्यम")}:</strong> ${e.esc(eq.medium)}</div>`:""}
              ${Array.isArray(eq.boards)&&eq.boards.length?`<div><strong>${e.t("Boards","बोर्ड")}:</strong> ${e.esc(eq.boards.join(" · "))}</div>`:""}
              ${ep&&ep.isPyq?`<div><strong>PYQ:</strong> ${e.esc((ep.years||[]).join(", ")||"Yes")} (${Number(ep.frequency||0)}x${ep.repeated?" · Repeated":""})</div>`:""}
              ${pathParts.length?`<div><strong>${e.t("Hierarchy","स्तर")}:</strong> ${e.esc(pathParts.join(" › "))}</div>`:""}
              ${etgs.length?`<div style="display:flex;flex-wrap:wrap;gap:4px;margin-top:4px;">${etgs.map(tg=>`<span class="adm-q-langtag">${e.esc(tg)}</span>`).join("")}</div>`:""}
            </div>
          </details>`})()}
        </div>
      `:"";const _qCntFlag=c.filter(b=>!!_qFlags[String(b.id||"")]).length,_qCntEdit=c.filter(b=>!!b._overridden&&!_qFlags[String(b.id||"")]).length,_qCntLive=c.length-_qCntFlag-_qCntEdit,_qView=t.portalAdminQView==="cards"?"cards":"table",_qFOpen=!!t.portalAdminQFiltersOpen,_qChips=[];_curCls!=="all"&&_qChips.push(["cls","Cl "+_curCls]);_curBd!=="all"&&_qChips.push(["bd",(_availBoards.find(x=>x[0]===_curBd)||[_curBd,_curBd])[1]]);_qLang!=="all"&&_qChips.push(["lang",_qLang.toUpperCase()]);_qTypeF!=="all"&&_qChips.push(["type",_qTypeLabels[_qTypeF]||_qTypeF]);_qSubtF!=="all"&&_qChips.push(["subt",_qSubtLabels[_qSubtF]||_qSubtF]);_qLvlF!=="all"&&_qChips.push(["lvl",_qLvlF]);_qMedF!=="all"&&_qChips.push(["med",_qMedF]);_qPyqF!=="all"&&_qChips.push(["pyq","PYQ:"+_qPyqF]);_qAlnF!=="all"&&_qChips.push(["aln",_qAlnF.replace("-aligned","")]);_qSklF!=="all"&&_qChips.push(["skl",_qSklF]);t.portalAdminQUnit!=="all"&&_qChips.push(["unit","Unit "+t.portalAdminQUnit]);t.portalAdminQCh!=="all"&&_qChips.push(["ch","Ch "+t.portalAdminQCh]);t.portalAdminQTopic!=="all"&&_qChips.push(["topic",String(P.topicsMap[t.portalAdminQTopic]||t.portalAdminQTopic).slice(0,18)]);_qStat!=="all"&&_qChips.push(["stat",_qStat]);const _qStart=C.length?q*$+1:0,_qEnd=Math.min(C.length,(q+1)*$);f=`
        <div class="aq-shell">
          <div class="aq-cmd-bar">
            <select class="adm-corner-sel" id="selAdmQSectionInline" aria-label="${e.t("Section","सेक्शन")}">
              <option value="questions" selected>📚 ${e.t("Questions","प्रश्न")}</option>
              <option value="notes">📝 ${e.t("Notes","नोट्स")}</option>
              <option value="tests">🔴 ${e.t("Live Tests","लाइव टेस्ट")}</option>
              <option value="leaderboard">🏆 ${e.t("Ranking","रैंकिंग")}</option>
            </select>
            <button type="button" class="aq-filter-btn ${_qFOpen?"is-open":""}" id="btnAqToggleFilters">
              🎛 ${e.t("Filters","फ़िल्टर")}${_qChips.length?`<span class="aq-fcnt">${_qChips.length}</span>`:""}
            </button>
            <div class="aq-view-seg" role="tablist" aria-label="${e.t("View mode","व्यू मोड")}">
              <button type="button" class="aq-view-btn ${_qView==="table"?"is-active":""}" data-aq-view="table" title="${e.t("Table View","टेबल व्यू")}">☰</button>
              <button type="button" class="aq-view-btn ${_qView==="cards"?"is-active":""}" data-aq-view="cards" title="${e.t("Card View","कार्ड व्यू")}">▤</button>
            </div>
            <button type="button" class="aq-add-btn" id="btnAdminAddNewQ" title="${e.t("Add new question","नया प्रश्न जोड़ें")}" aria-label="${e.t("Add question","नया प्रश्न")}">＋</button>
          </div>

          <div class="aq-search-row">
            <div class="aq-search-wrap">
              <span class="aq-search-ico" aria-hidden="true">🔍</span>
              <input type="search" class="aq-search-inp" id="adminQSearchInput" value="${e.escAttr(t.portalAdminQSearch||"")}" placeholder="${e.t("Search ID, question or topic...","ID, प्रश्न या टॉपिक खोजें...")}" />
            </div>
            <button type="button" class="btn btn-primary btn-sm aq-go-btn" id="btnAdminQSearchGo">${e.t("Search","खोजें")}</button>
          </div>

          ${(_qChips.length||O)?`<div class="aq-active-chips">
            ${_qChips.map(ch=>`<button type="button" class="aq-achip" data-aq-rm-chip="${ch[0]}">${e.esc(ch[1])} <b>×</b></button>`).join("")}
            <button type="button" class="aq-achip-clr" id="btnAdminQClearFilters">${e.t("Clear all","सब हटाएँ")}</button>
          </div>`:""}

          <div class="aq-filter-tray ${_qFOpen?"":"is-closed"}" id="aqFilterTray">
            <div class="adm-sys-head-row">
              <div class="adm-lt-sec-head">🎛 ${e.t("Filter Question Bank","प्रश्न बैंक फ़िल्टर")}</div>
              <button type="button" class="btn btn-sm adm-sys-btn-sm" id="btnAqDoneFilters">${e.t("Done","हो गया")}</button>
            </div>
            <div class="adm-lt-grid2">
              <label class="adm-lt-field"><span>${e.t("Class","कक्षा")}</span>
                <select id="adminQClassSelect" aria-label="${e.t("Class","कक्षा")}">
                  ${["all","6","7","8","9","10","11","12"].map(function(b){return`<option value="${e.escAttr(b)}" ${_curCls===b?"selected":""}>${b==="all"?e.t("All Classes","सभी कक्षा"):"Class "+b}</option>`}).join("")}
                </select>
              </label>
              <label class="adm-lt-field"><span>${e.t("Board / Exam","बोर्ड / परीक्षा")}</span>
                <select id="adminQBoardSelect" aria-label="${e.t("Board / Exam","बोर्ड / परीक्षा")}">
                  ${_availBoards.map(function(bd){return`<option value="${e.escAttr(bd[0])}" ${_curBd===bd[0]?"selected":""}>${e.esc(bd[1])}</option>`}).join("")}
                </select>
              </label>
              <label class="adm-lt-field"><span>${e.t("Subject","विषय")}</span>
                <select id="adminQSubSelect" aria-label="${e.t("Subject","विषय")}">
                  ${uFinal.length?uFinal.map(function(b){return`<option value="${e.escAttr(b.id)}" ${t.portalAdminQSub===b.id?"selected":""}>${e.esc(b.label)}</option>`}).join(""):`<option value="">${e.t("No subjects","कोई विषय नहीं")}</option>`}
                </select>
              </label>
              <label class="adm-lt-field"><span>${e.t("Language","भाषा")}</span>
                <select id="adminQLangSelect" aria-label="${e.t("Language","भाषा")}">
                  <option value="all" ${_qLang==="all"?"selected":""}>${e.t("All Languages","सभी भाषा")}</option>
                  <option value="hi" ${_qLang==="hi"?"selected":""}>${e.t("Hindi (HI)","हिन्दी")}</option>
                  <option value="en" ${_qLang==="en"?"selected":""}>${e.t("English (EN)","अंग्रेज़ी")}</option>
                </select>
              </label>
              <label class="adm-lt-field"><span>${e.t("Unit","इकाई")}</span>
                <select id="adminQUnitSelect" aria-label="${e.t("Unit","इकाई")}">
                  <option value="all">${e.t("All Units","सभी इकाइयाँ")}</option>
                  ${P.units.map(function(b){return`<option value="${e.escAttr(b.id)}" ${t.portalAdminQUnit===b.id?"selected":""}>${e.esc((b.roman||b.id)+" · "+(b.titleEnglish||b.titleHindi||"").slice(0,18))}</option>`}).join("")}
                </select>
              </label>
              <label class="adm-lt-field"><span>${e.t("Chapter","अध्याय")}</span>
                <select id="adminQChSelect" aria-label="${e.t("Chapter","अध्याय")}">
                  <option value="all">${e.t("All Chapters","सभी अध्याय")}</option>
                  ${k.map(function(b){return`<option value="${e.escAttr(String(b.id))}" ${String(t.portalAdminQCh)===String(b.id)?"selected":""}>Ch ${e.esc(String(b.id))}: ${e.esc((b.titleEnglish||b.titleHindi||"").slice(0,20))}</option>`}).join("")}
                </select>
              </label>
              <label class="adm-lt-field"><span>${e.t("Topic","टॉपिक")}</span>
                <select id="adminQTopicSelect" aria-label="${e.t("Topic","टॉपिक")}">
                  <option value="all">${e.t("All Topics","सभी टॉपिक")} (${w.length})</option>
                  ${w.map(function(b){return`<option value="${e.escAttr(b)}" ${t.portalAdminQTopic===b?"selected":""}>${e.esc(String(P.topicsMap[b]||b).slice(0,30))}</option>`}).join("")}
                </select>
              </label>
              <label class="adm-lt-field"><span>${e.t("Type","प्रकार")}</span>
                <select id="adminQTypeSelect" aria-label="${e.t("Type","प्रकार")}">
                  <option value="all" ${_qTypeF==="all"?"selected":""}>${e.t("All Types","सभी प्रकार")}</option>
                  ${Object.keys(_qTypeLabels).map(k=>`<option value="${k}" ${_qTypeF===k?"selected":""}>${e.esc(k+" · "+_qTypeLabels[k])}</option>`).join("")}
                </select>
              </label>
              <label class="adm-lt-field"><span>${e.t("Subtype","उप-प्रकार")}</span>
                <select id="adminQSubtypeSelect" aria-label="${e.t("Subtype","उप-प्रकार")}">
                  <option value="all" ${_qSubtF==="all"?"selected":""}>${e.t("All Subtypes","सभी उप-प्रकार")}</option>
                  ${Object.keys(_qSubtLabels).map(k=>`<option value="${k}" ${_qSubtF===k?"selected":""}>${e.esc(k+" · "+_qSubtLabels[k])}</option>`).join("")}
                </select>
              </label>
              <label class="adm-lt-field"><span>${e.t("Level","स्तर")}</span>
                <select id="adminQLevelSelect" aria-label="${e.t("Level","स्तर")}">
                  <option value="all" ${_qLvlF==="all"?"selected":""}>${e.t("All Levels","सभी स्तर")}</option>
                  ${Object.keys(_qLvlLabels).map(k=>`<option value="${k}" ${_qLvlF===k?"selected":""}>${e.esc(_qLvlLabels[k])}</option>`).join("")}
                </select>
              </label>
              <label class="adm-lt-field"><span>${e.t("Medium","माध्यम")}</span>
                <select id="adminQMediumSelect" aria-label="${e.t("Medium","माध्यम")}">
                  <option value="all" ${_qMedF==="all"?"selected":""}>${e.t("All Mediums","सभी माध्यम")}</option>
                  <option value="bilingual" ${_qMedF==="bilingual"?"selected":""}>Bilingual (HI+EN)</option>
                  <option value="hi" ${_qMedF==="hi"?"selected":""}>Hindi Only</option>
                  <option value="en" ${_qMedF==="en"?"selected":""}>English Only</option>
                  <option value="ur" ${_qMedF==="ur"?"selected":""}>Urdu Only</option>
                  <option value="ur-en" ${_qMedF==="ur-en"?"selected":""}>Urdu + EN</option>
                </select>
              </label>
              <label class="adm-lt-field"><span>${e.t("PYQ Status","PYQ स्थिति")}</span>
                <select id="adminQPyqSelect" aria-label="PYQ">
                  <option value="all" ${_qPyqF==="all"?"selected":""}>${e.t("All (PYQ + Practice)","सभी")}</option>
                  <option value="pyq" ${_qPyqF==="pyq"?"selected":""}>PYQ Only</option>
                  <option value="repeated" ${_qPyqF==="repeated"?"selected":""}>Repeated PYQ (2+ yrs)</option>
                  <option value="recent" ${_qPyqF==="recent"?"selected":""}>Recent PYQ (2023+)</option>
                  <option value="nonpyq" ${_qPyqF==="nonpyq"?"selected":""}>Practice / Non-PYQ</option>
                </select>
              </label>
              <label class="adm-lt-field"><span>${e.t("Exam Alignment","परीक्षा मिलान")}</span>
                <select id="adminQAlignedSelect" aria-label="${e.t("Exam Alignment","परीक्षा मिलान")}">
                  <option value="all" ${_qAlnF==="all"?"selected":""}>${e.t("All Exams","सभी परीक्षा")}</option>
                  <option value="neet-aligned" ${_qAlnF==="neet-aligned"?"selected":""}>NEET Aligned</option>
                  <option value="jee-aligned" ${_qAlnF==="jee-aligned"?"selected":""}>JEE Aligned</option>
                  <option value="cuet-aligned" ${_qAlnF==="cuet-aligned"?"selected":""}>CUET Aligned</option>
                  <option value="olympiad-aligned" ${_qAlnF==="olympiad-aligned"?"selected":""}>Olympiad Aligned</option>
                  <option value="ntse-aligned" ${_qAlnF==="ntse-aligned"?"selected":""}>NTSE Aligned</option>
                  <option value="jnvst-aligned" ${_qAlnF==="jnvst-aligned"?"selected":""}>JNVST Aligned</option>
                </select>
              </label>
              <label class="adm-lt-field"><span>${e.t("Skill / Bloom","कौशल / स्तर")}</span>
                <select id="adminQSkillSelect" aria-label="${e.t("Skill","कौशल")}">
                  <option value="all" ${_qSklF==="all"?"selected":""}>${e.t("All Skills","सभी कौशल")}</option>
                  ${["recall","definition","concept","application","numerical","derivation","hots","reasoning","comparison","formula","diagram-visual","assertion-reason","case-analysis"].map(sk=>`<option value="${sk}" ${_qSklF===sk?"selected":""}>${sk}</option>`).join("")}
                </select>
              </label>
              <label class="adm-lt-field"><span>${e.t("Status","स्थिति")}</span>
                <select id="adminQStatusSelect" aria-label="${e.t("Status","स्थिति")}">
                  <option value="all" ${_qStat==="all"?"selected":""}>${e.t("All Status","सभी")}</option>
                  <option value="live" ${_qStat==="live"?"selected":""}>${e.t("Live","लाइव")}</option>
                  <option value="edited" ${_qStat==="edited"?"selected":""}>${e.t("Edited","संपादित")}</option>
                  <option value="flagged" ${_qStat==="flagged"?"selected":""}>${e.t("Flagged","फ़्लैग")}</option>
                </select>
              </label>
            </div>
          </div>

          <div class="aq-status-seg" role="tablist">
            <button type="button" class="aq-sseg-btn ${_qStat==="all"?"is-active":""}" data-q-stat-kpi="all">${e.t("All","सभी")} <span>${c.length}</span></button>
            <button type="button" class="aq-sseg-btn ${_qStat==="live"?"is-active":""}" data-q-stat-kpi="live">${e.t("Live","लाइव")} <span>${_qCntLive}</span></button>
            <button type="button" class="aq-sseg-btn ${_qStat==="edited"?"is-active":""}" data-q-stat-kpi="edited">${e.t("Edited","संपादित")} <span>${_qCntEdit}</span></button>
            <button type="button" class="aq-sseg-btn ${_qStat==="flagged"?"is-active":""}" data-q-stat-kpi="flagged">${e.t("Flag","फ़्लैग")} <span>${_qCntFlag}</span></button>
          </div>

          ${j}

          ${_pgBar("questions",{page:q,pages:E,size:_qIsAll?"all":$,start:C.length?q*$+1:0,end:_qIsAll?C.length:Math.min(C.length,(q+1)*$),total:C.length,isAll:_qIsAll})}
          ${_qView==="cards"&&B.length?`<div class="adm-selall-strip"><label class="adm-selall-lbl"><input type="checkbox" class="adm-chk" id="chkAdmQSelectAll" ${B.every(b=>!!(t.portalAdminQSelected||{})[b.id])?"checked":""} /><span>${e.t("Select all on page","पेज के सभी चुनें")} (${B.length})</span></label></div>`:""}

          ${(()=>{const _sel=t.portalAdminQSelected||{},_flags=(()=>{try{return JSON.parse(localStorage.getItem("abhyasos.questionFlags.v1")||"{}")}catch(_e){return{}}})(),_selIds=Object.keys(_sel).filter(id=>_sel[id]),_allPageSel=B.length>0&&B.every(b=>!!_sel[b.id]);return`${_selIds.length>0?`<div class="adm-bulk-bar" role="region" aria-label="Bulk Question Actions">
            <span class="adm-bulk-cnt">${_selIds.length} ${e.t("selected","चयनित")}</span>
            <div class="adm-bulk-actions">
              <button type="button" class="btn btn-sm adm-bulk-btn is-amber" data-adm-qbulk="flag">⚑ ${e.t("Flag","फ़्लैग")}</button>
              <button type="button" class="btn btn-sm adm-bulk-btn is-ok" data-adm-qbulk="approve">✓ ${e.t("Approve","मंज़ूर")}</button>
              <button type="button" class="btn btn-sm adm-bulk-btn" data-adm-qbulk="export">⤓ ${e.t("Export","एक्सपोर्ट")}</button>
              <button type="button" class="btn btn-sm adm-bulk-btn is-rose" data-adm-qbulk="reset">↺ ${e.t("Reset","रीसेट")}</button>
              <button type="button" class="btn btn-sm adm-bulk-btn" data-adm-qbulk="clear">✕</button>
            </div>
          </div>`:""}
          ${B.length===0?`<div class="adm-qempty-card">
            <div class="adm-qempty-ico" aria-hidden="true">📭</div>
            <strong>${e.t("No questions match","कोई प्रश्न नहीं मिला")}</strong>
            <small>${e.t("Open Filters to pick another subject/chapter, or clear active filters.","दूसरा विषय चुनने के लिए फ़िल्टर खोलें या फ़िल्टर हटाएँ।")}</small>
          </div>`:_qView==="cards"?`<div class="aq-cards-list">
            ${B.map(function(b){const Q=b.id,z=_getQDisp(b),hasEn=Boolean(b.questionEn||b.qEn),isSel=!!_sel[Q],isFlag=!!_flags[Q],opts=_qLang==="en"?(b.optionsEn||b.options||[]):(b.options||[]),ansIdx=Number(b.correctIndex||0),stCls=isFlag?"is-flagged":b._overridden?"is-edited":"",stHtml=isFlag?`<span class="adm-q-badge is-amber">⚑ ${e.t("Flag","फ़्लैग")}</span>`:b._overridden?`<span class="adm-q-badge is-ok">✓ ${e.t("Edited","संपादित")}</span>`:`<span class="adm-q-badge">${e.t("Live","लाइव")}</span>`;return`<div class="aq-card ${stCls} ${isSel?"is-selected":""}">
              <div class="aq-card-top">
                <input type="checkbox" data-adm-qchk="${e.escAttr(Q)}" ${isSel?"checked":""} aria-label="${e.escAttr(Q)}" />
                <div class="aq-card-meta">
                  <span class="aq-id-chip" title="${e.escAttr(Q+(b.legacyId?" (old: "+b.legacyId+")":""))}">${e.esc(_fmtDispQid(Q))}</span>
                  <span class="aq-ch-chip">Ch ${e.esc(String(b.chapterId))}</span>
                  ${b.pyq&&b.pyq.isPyq?`<span class="adm-q-langtag">PYQ${b.pyq.frequency>1?" "+b.pyq.frequency+"x":""}</span>`:""}
                  ${b.medium?`<span class="adm-q-langtag">${e.esc(b.medium==="bilingual"?"BI":String(b.medium).toUpperCase())}</span>`:""}
                  ${Array.isArray(b.boards)&&b.boards.length>1?`<span class="adm-q-langtag">${e.esc(b.boards.join("·"))}</span>`:""}
                  ${hasEn&&_qLang==="all"?`<span class="adm-q-langtag">EN</span>`:""}
                  ${stHtml}
                </div>
                <button type="button" class="btn btn-sm adm-qedit-btn" data-admin-edit-qid="${e.escAttr(Q)}" title="${e.t("Edit question","संपादित करें")}">✏️</button>
              </div>
              <div class="aq-card-q">${e.esc(z)}</div>
              ${opts.length?`<details class="aq-card-opts">
                <summary>${e.t("Show options & answer","विकल्प व उत्तर देखें")}</summary>
                <div class="aq-opt-grid">
                  ${opts.slice(0,4).map((op,oi)=>`<div class="aq-opt-item ${oi===ansIdx?"is-ans":""}"><strong>${String.fromCharCode(65+oi)}.</strong> ${e.esc(String(op||""))}${oi===ansIdx?" ✓":""}</div>`).join("")}
                </div>
              </details>`:""}
            </div>`}).join("")}
          </div>`:`<div class="aq-table-wrap">
            <table class="aq-table">
              <thead>
                <tr>
                  <th class="aq-col-chk"><input type="checkbox" id="chkAdmQSelectAll" ${_allPageSel?"checked":""} aria-label="${e.t("Select all on page","सभी चुनें")}" /></th>
                  <th>${e.t("Question · ID · Status","प्रश्न · ID · स्थिति")}</th>
                  <th class="aq-col-act">${e.t("Edit","एडिट")}</th>
                </tr>
              </thead>
              <tbody>
                ${B.map(function(b){const Q=b.id,z=_getQDisp(b),hasEn=Boolean(b.questionEn||b.qEn),isSel=!!_sel[Q],isFlag=!!_flags[Q],stHtml=isFlag?`<span class="adm-q-badge is-amber">⚑ ${e.t("Flag","फ़्लैग")}</span>`:b._overridden?`<span class="adm-q-badge is-ok">✓ ${e.t("Edited","संपादित")}</span>`:`<span class="adm-q-badge">${e.t("Live","लाइव")}</span>`;return`<tr class="${isSel?"is-selected":""}">
                  <td class="aq-col-chk"><input type="checkbox" data-adm-qchk="${e.escAttr(Q)}" ${isSel?"checked":""} aria-label="${e.escAttr(Q)}" /></td>
                  <td>
                    <div class="aq-cell-q">
                      <div class="aq-cell-txt">${e.esc(z.slice(0,115))}${z.length>115?"…":""}</div>
                      <div class="aq-cell-meta">
                        <span class="aq-id-chip" title="${e.escAttr(Q+(b.legacyId?" (old: "+b.legacyId+")":""))}">${e.esc(_fmtDispQid(Q))}</span>
                        <span class="aq-ch-chip">Ch ${e.esc(String(b.chapterId))}${b._topicLabel?" · "+e.esc(String(b._topicLabel).slice(0,16)):""}</span>
                        ${b.pyq&&b.pyq.isPyq?`<span class="adm-q-langtag">PYQ${b.pyq.frequency>1?" "+b.pyq.frequency+"x":""}</span>`:""}
                        ${b.medium?`<span class="adm-q-langtag">${e.esc(b.medium==="bilingual"?"BI":String(b.medium).toUpperCase())}</span>`:""}
                        ${Array.isArray(b.boards)&&b.boards.length>1?`<span class="adm-q-langtag">${e.esc(b.boards.join("·"))}</span>`:""}
                        ${_qLang==="all"&&hasEn?`<span class="adm-q-langtag">EN</span>`:""}
                        ${stHtml}
                      </div>
                    </div>
                  </td>
                  <td class="aq-col-act"><button type="button" class="btn btn-sm adm-qedit-btn" data-admin-edit-qid="${e.escAttr(Q)}" title="${e.t("Edit question","संपादित करें")}">✏️</button></td>
                </tr>`}).join("")}
              </tbody>
            </table>
          </div>`}`})()}
        </div>
      `}else if(t.portalAdminTab==="notes"){const r=_sn(function(c){return String(c||"").replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;")},"escHtmlSrc"),s=t.portalAdminNotesChapter&&typeof t.portalAdminNotesChapter=="object"?t.portalAdminNotesChapter:{},y=t.portalAdminNotesLang==="en"?"en":"hi",u=["edit","split","preview"].indexOf(t.portalAdminNotesView)>=0?t.portalAdminNotesView:"edit",P=u!=="preview",k=u!=="edit",w=s.version?"v"+String(s.version)+(s.revisionId?" · "+String(s.revisionId).slice(0,8):""):"",_nCls=String(t.portalAdminNotesClass||"class12"),_nClsNum=_nCls.replace(/\D/g,"")||"12",_nBd=t.portalAdminNotesBoard||"bseb",_nBoards=[["all","All Boards"],["bseb","BSEB Board"],["cbse","CBSE Board"]],_nAllSubs=(Array.isArray(t.rawSubjectsIndex)&&t.rawSubjectsIndex.length?t.rawSubjectsIndex:(e.loadSubjectsIndex(),Array.isArray(t.rawSubjectsIndex)?t.rawSubjectsIndex:[])).map(b=>{const cTag=e.portalClassLevelOf(b.id),bid=String(b.id||"").toLowerCase(),bd=bid.includes("cb")?"cbse":"bseb",nm=String(b.nameEnglish||b.nameHindi||b.id).replace(/\s*\(Class\s*\d+\)\s*/ig,"").trim();return{id:b.id,name:nm,cls:cTag,bd:bd,chs:Array.isArray(b.chapterSummaries)?b.chapterSummaries:[]}}),_nSubs=_nAllSubs.filter(b=>(!_nClsNum||b.cls===_nClsNum)&&(_nBd==="all"||b.bd===_nBd)),_nSubList=_nSubs,_curNSub=_nSubList.find(b=>b.id===t.portalAdminNotesSubId)||_nSubList[0]||null;_curNSub?(t.portalAdminNotesSubId=_curNSub.id,t.portalAdminNotesSubject=_curNSub.id.replace(/(bseb|cb)?(6|7|8|9|10|11|12)$/i,"").toLowerCase()):(t.portalAdminNotesSubId="",t.portalAdminNotesSubject="",t.portalAdminNotesChapter={});const _nChs=_curNSub&&_curNSub.chs.length?_curNSub.chs:[],_nChId=_nChs.length?(_nChs.some(c=>Number(c.id)===Number(t.portalAdminNotesChapterId))?Number(t.portalAdminNotesChapterId):Number(_nChs[0].id)):0,_nLoadKey=_curNSub?_nCls+":"+_nBd+":"+t.portalAdminNotesSubject+":"+_nChId:"",_nIsEdit=!!t.portalAdminNotesEditing,_nCurHtml=_curNSub?(y==="en"?String(s.fullNotesHtmlEn||s.fullNotesHtml||""):String(s.fullNotesHtml||s.fullNotesHtmlEn||"")):"",_nSafeHtml=typeof e.sanitizeHtmlAllowlist=="function"?e.sanitizeHtmlAllowlist(_nCurHtml):_nCurHtml,_nTitleDisp=_curNSub?(y==="en"?(s.titleEnglish||s.titleHindi||("Chapter "+_nChId)):(s.titleHindi||s.titleEnglish||("अध्याय "+_nChId))):e.t("No subjects for this Class / Board","इस कक्षा / बोर्ड के लिए कोई विषय उपलब्ध नहीं");if(_curNSub&&_nChId&&t.portalAdminNotesLoadedKey!==_nLoadKey&&!t.portalAdminNotesBusy&&window.AndroidBridge&&typeof window.AndroidBridge.adminFetchChapterNotes=="function"){t.portalAdminNotesLoadedKey=_nLoadKey;t.portalAdminNotesBusy=!0;t.portalAdminNotesStatus="⏳ "+e.t("Loading chapter...","अध्याय लोड हो रहा है...");setTimeout(function(){try{window.AndroidBridge.adminFetchChapterNotes(_nCls,t.portalAdminNotesSubject,_nChId,"admin_chapter_notes")}catch(_e){t.portalAdminNotesBusy=!1}},0)}f=`
        <div class="an-shell">
          <div class="an-cmd-bar">
            <select class="adm-corner-sel" id="selAdmNotesSectionInline" aria-label="${e.t("Section","सेक्शन")}">
              <option value="questions">📚 ${e.t("Questions","प्रश्न")}</option>
              <option value="notes" selected>📝 ${e.t("Notes","नोट्स")}</option>
              <option value="tests">🔴 ${e.t("Live Tests","लाइव टेस्ट")}</option>
              <option value="leaderboard">🏆 ${e.t("Ranking","रैंकिंग")}</option>
            </select>
            <button type="button" class="aq-filter-btn ${t.portalAdminNotesScopeOpen?"is-open":""}" id="btnAnToggleScope">
              🎛 ${e.t("Filters","फ़िल्टर")}<span class="aq-fcnt">${(_nBd!=="all"?1:0)+(_curNSub?1:0)+1}</span>
            </button>
            <button type="button" class="an-icon-btn" id="btnAdminNotesLoad" ${t.portalAdminNotesBusy?"disabled":""} title="${e.t("Reload chapter","अध्याय दोबारा लोड करें")}">${t.portalAdminNotesBusy?"⏳":"↻"}</button>
            ${!_nIsEdit?`<button type="button" class="btn an-mode-cta" id="btnAdminNotesStartEdit">✏️ ${e.t("Edit","एडिट")}</button>`:`<button type="button" class="btn an-mode-cta is-view" id="btnAdminNotesDoneEdit">👁 ${e.t("Reader","रीडर")}</button>`}
          </div>

          <div class="an-pick-strip">
            <div class="an-lang-seg" role="tablist" aria-label="${e.t("Notes Language","नोट्स भाषा")}">
              <button type="button" class="an-lang-btn ${y==="hi"?"is-active":""}" data-an-lang="hi">HI</button>
              <button type="button" class="an-lang-btn ${y==="en"?"is-active":""}" data-an-lang="en">EN</button>
            </div>
            <select class="an-ch-sel" id="adminNotesChapterId" aria-label="${e.t("Chapter","अध्याय")}" ${_nChs.length?"":"disabled"}>
              ${_nChs.length?_nChs.map(ch=>`<option value="${e.escAttr(String(ch.id))}" ${_nChId===Number(ch.id)?"selected":""}>Ch ${e.esc(String(ch.id))}: ${e.esc(String(ch.titleEnglish||ch.titleHindi||"").slice(0,28))}</option>`).join(""):`<option value="">${e.t("No chapters available","कोई अध्याय उपलब्ध नहीं")}</option>`}
            </select>
            <input type="hidden" id="adminNotesSubject" value="${e.escAttr(t.portalAdminNotesSubject||"physics")}" />
          </div>

          <div class="aq-active-chips">
            <button type="button" class="aq-achip" data-an-open-filter="1">Cl ${e.esc(_nClsNum)}</button>
            <button type="button" class="aq-achip" data-an-open-filter="1">${e.esc((_nBoards.find(b=>b[0]===_nBd)||[_nBd,_nBd])[1])}</button>
            ${_curNSub?`<button type="button" class="aq-achip" data-an-open-filter="1">${e.esc(_curNSub.name)}</button>`:""}
            <button type="button" class="aq-achip" data-an-open-filter="1">${y==="en"?"English":"हिन्दी"}</button>
            <button type="button" class="an-bulk-chip ${t.portalAdminNotesBulkOpen?"is-open":""}" id="btnAnToggleBulk">☑ ${e.t("Bulk","बल्क")}</button>
          </div>
          ${(()=>{t._admExpData.notes=_nChs.map(ch=>Object.assign({},ch,{subject:_curNSub?_curNSub.id:t.portalAdminNotesSubject,classLevel:_nCls,board:_nBd}));const _nBkSel=t.portalAdminNotesBulkSel||{},_nBkIds=Object.keys(_nBkSel).filter(k=>_nBkSel[k]),_nBkMap=(()=>{try{return JSON.parse(localStorage.getItem("abhyasos.notesBulkStatus.v1")||"{}")}catch(_e){return{}}})(),_nAllBk=_nChs.length>0&&_nChs.every(ch=>!!_nBkSel[ch.id]),_nCurKey=(_curNSub?_curNSub.id:t.portalAdminNotesSubject)+":"+_nChId;if(_nBkMap[_nCurKey])s.status=_nBkMap[_nCurKey];return`<div class="an-bulk-tray ${t.portalAdminNotesBulkOpen?"":"is-closed"}" id="anBulkTray">
            <div class="adm-selall-strip">
              <label class="adm-selall-lbl"><input type="checkbox" class="adm-chk" id="chkAnBulkAll" ${_nAllBk?"checked":""} /><span>${e.t("Select all chapters","सभी अध्याय चुनें")} (${_nChs.length})</span></label>
              <div style="display:flex;gap:5px;align-items:center;">
                <button type="button" class="adm-pg-exp-btn" data-adm-expall="notes" ${_nChs.length?"":"disabled"}>⤓ ${e.t("Export All","सब एक्सपोर्ट")}</button>
                <button type="button" class="btn btn-sm adm-sys-btn-sm" id="btnAnCloseBulk">✕</button>
              </div>
            </div>
            ${_nBkIds.length?`<div class="adm-bulk-bar" style="margin-bottom:0;">
              <span class="adm-bulk-cnt">${_nBkIds.length} ${e.t("selected","चयनित")}</span>
              <div class="adm-bulk-actions">
                <button type="button" class="btn btn-sm adm-bulk-btn is-ok" data-an-bulk="published">✓ ${e.t("Publish","प्रकाशित")}</button>
                <button type="button" class="btn btn-sm adm-bulk-btn is-amber" data-an-bulk="draft">📝 ${e.t("Draft","ड्राफ्ट")}</button>
                <button type="button" class="btn btn-sm adm-bulk-btn is-blue" data-an-bulk="archived">📦 ${e.t("Archive","आर्काइव")}</button>
                <button type="button" class="btn btn-sm adm-bulk-btn" data-an-bulk="export">⤓ ${e.t("Export","एक्सपोर्ट")}</button>
                <button type="button" class="btn btn-sm adm-bulk-btn" data-an-bulk="clear">✕</button>
              </div>
            </div>`:""}
            <div class="an-bulk-grid">
              ${_nChs.map(ch=>{const cid=String(ch.id),isSel=!!_nBkSel[cid],stKey=(_curNSub?_curNSub.id:t.portalAdminNotesSubject)+":"+cid,st=_nBkMap[stKey]||"published",bCls=st==="draft"?"is-amber":st==="archived"?"is-blue":"is-ok";return`<label class="an-bulk-item ${isSel?"is-selected":""}">
                <input type="checkbox" class="adm-chk" data-an-bulk-ch="${e.escAttr(cid)}" ${isSel?"checked":""} />
                <span class="aq-id-chip">Ch ${e.esc(cid)}</span>
                <span class="an-bi-ttl">${e.esc(String(y==="en"?(ch.titleEnglish||ch.titleHindi||""):(ch.titleHindi||ch.titleEnglish||"")))}</span>
                <span class="adm-sys-badge ${bCls}">${e.esc(st)}</span>
              </label>`}).join("")}
            </div>
          </div>`})()}

          <div class="an-scope-tray ${t.portalAdminNotesScopeOpen?"":"is-closed"}" id="anScopeTray">
            <div class="adm-sys-head-row">
              <div class="adm-lt-sec-head">🎛 ${e.t("Filter Chapter Notes","नोट्स फ़िल्टर")}</div>
              <button type="button" class="btn btn-sm adm-sys-btn-sm" id="btnAnDoneScope">${e.t("Done","हो गया")}</button>
            </div>
            <div class="adm-lt-grid2">
              <label class="adm-lt-field"><span>${e.t("Class","कक्षा")}</span>
                <select id="adminNotesClass" aria-label="${e.t("Class","कक्षा")}">
                  ${["class6","class7","class8","class9","class10","class11","class12"].map(function(c){return`<option value="${e.escAttr(c)}" ${_nCls===c?"selected":""}>${e.esc(c.replace("class","Class "))}</option>`}).join("")}
                </select>
              </label>
              <label class="adm-lt-field"><span>${e.t("Board","बोर्ड")}</span>
                <select id="adminNotesBoardSelect" aria-label="${e.t("Board","बोर्ड")}">
                  ${_nBoards.map(bd=>`<option value="${bd[0]}" ${_nBd===bd[0]?"selected":""}>${bd[1]}</option>`).join("")}
                </select>
              </label>
              <label class="adm-lt-field"><span>${e.t("Subject","विषय")}</span>
                <select id="adminNotesSubSelect" aria-label="${e.t("Subject","विषय")}" ${_nSubList.length?"":"disabled"}>
                  ${_nSubList.length?_nSubList.map(sb=>`<option value="${e.escAttr(sb.id)}" ${_curNSub&&_curNSub.id===sb.id?"selected":""}>${e.esc(sb.name)}</option>`).join(""):`<option value="">${e.t("No subjects","कोई विषय नहीं")}</option>`}
                </select>
              </label>
              <label class="adm-lt-field"><span>${e.t("Language","भाषा")}</span>
                <select id="adminNotesLangSelect" aria-label="${e.t("Language","भाषा")}">
                  <option value="hi" ${y==="hi"?"selected":""}>${e.t("Hindi (HI)","हिन्दी")}</option>
                  <option value="en" ${y==="en"?"selected":""}>${e.t("English (EN)","अंग्रेज़ी")}</option>
                </select>
              </label>
            </div>
          </div>

          ${(()=>{const _nIdx=_nChs.findIndex(c=>Number(c.id)===_nChId),_nOv=y==="en"?(s.overviewEn||s.overview||""):(s.overview||""),_nSubTitle=y==="en"?(s.titleHindi||""):(s.titleEnglish||""),_nLen=String(_nCurHtml||"").replace(/<[^>]+>/g,"").trim().length,_nLenTxt=_nLen>=1000?(_nLen/1000).toFixed(1)+"k":String(_nLen),_nPct=Math.max(4,Math.round(((_nIdx>=0?_nIdx+1:1)/Math.max(1,_nChs.length))*100));return!_nIsEdit?`
          <article class="an-reader-article">
            <div class="an-eyebrow">
              <span class="an-eyebrow-dot"></span>
              <span class="an-eyebrow-lbl">${e.esc(s.status||"published")}</span>
              ${w?`<span class="an-eyebrow-meta">${e.esc(w)}</span>`:""}
              <span class="an-eyebrow-meta">${_nLenTxt} ${e.t("chars","अक्षर")}</span>
              <span class="an-eyebrow-meta">${y==="en"?"EN":"HI"}</span>
            </div>
            <div class="an-title-block">
              <h2 class="an-article-title">${e.esc(_nTitleDisp)}</h2>
              ${_nSubTitle&&_nSubTitle!==_nTitleDisp?`<div class="an-article-sub">${e.esc(_nSubTitle)}</div>`:""}
            </div>
            ${_nOv?`<div class="an-overview-box"><span class="an-overview-kicker">✦ ${e.t("Chapter Overview","अध्याय सारांश")}</span>${e.esc(_nOv)}</div>`:""}
            ${t.portalAdminNotesBusy?`<div class="adm-qempty-card"><div class="adm-qempty-ico">⏳</div><strong>${e.t("Loading chapter notes…","अध्याय नोट्स लोड हो रहे हैं…")}</strong></div>`:_nSafeHtml?`<div class="an-prose chapter-notes">${_nSafeHtml}</div>`:`<div class="adm-qempty-card"><div class="adm-qempty-ico">📭</div><strong>${e.t("No notes available yet","इस अध्याय के नोट्स अभी उपलब्ध नहीं हैं")}</strong><small>${e.esc(t.portalAdminNotesStatus||e.t("Tap Edit to add HTML notes, or choose another chapter.","HTML नोट्स जोड़ने के लिए एडिट दबाएँ या दूसरा अध्याय चुनें।"))}</small><button type="button" class="btn btn-primary btn-sm" id="btnAdminNotesStartEditEmpty" style="margin-top:6px;">＋ ${e.t("Write Notes","नोट्स लिखें")}</button></div>`}
          </article>
          <div class="an-chapter-nav">
            <div class="an-progress-track"><div class="an-progress-fill" style="width:${_nPct}%"></div></div>
            <div class="an-nav-row">
              <button type="button" class="btn btn-sm adm-nt-nav-btn" id="btnAdminNotesPrevCh" ${_nIdx<=0?"disabled":""}>‹ ${e.t("Prev","पिछला")}</button>
              <span class="adm-nt-nav-pos">Ch ${_nChId} · ${_nIdx>=0?_nIdx+1:1} / ${_nChs.length}</span>
              <button type="button" class="btn btn-sm adm-nt-nav-btn" id="btnAdminNotesNextCh" ${_nIdx<0||_nIdx>=_nChs.length-1?"disabled":""}>${e.t("Next","अगला")} ›</button>
            </div>
          </div>`:""})()}

          ${_nIsEdit?`
          <details class="an-meta-details">
            <summary><span>🏷️ ${e.t("Chapter Metadata & Status","अध्याय विवरण व स्थिति")}</span><span class="adm-sys-badge is-blue">${e.esc(s.status||"draft")} ▾</span></summary>
            <div class="an-meta-body">
              <div class="adm-lt-grid2">
                <label class="adm-lt-field"><span>${e.t("Title (English)","शीर्षक (English)")}</span>
                  <input type="text" id="adminNotesTitleEn" value="${e.escAttr(s.titleEnglish||"")}" placeholder="e.g. Electric Charges & Fields" />
                </label>
                <label class="adm-lt-field"><span>${e.t("Title (Hindi)","शीर्षक (Hindi)")}</span>
                  <input type="text" id="adminNotesTitleHi" value="${e.escAttr(s.titleHindi||"")}" placeholder="जैसे: वैद्युत आवेश तथा क्षेत्र" />
                </label>
              </div>
              <label class="adm-lt-field"><span>${e.t("Overview / Summary","परिचय")}</span>
                <textarea class="adm-nt-ta" id="adminNotesOverview" rows="2" placeholder="${e.t("Short chapter summary...","संक्षिप्त अध्याय परिचय...")}">${r(s.overview||"")}</textarea>
              </label>
              <div class="adm-lt-grid2">
                <label class="adm-lt-field"><span>${e.t("Workflow Status","स्थिति")}</span>
                  <select id="adminNotesStatusSel">
                    <option value="draft" ${s.status==="draft"?"selected":""}>📝 ${e.t("Draft","ड्राफ्ट")}</option>
                    <option value="in-review" ${s.status==="in-review"?"selected":""}>👀 ${e.t("In-Review","समीक्षा")}</option>
                    <option value="approved" ${s.status==="approved"?"selected":""}>✅ ${e.t("Approved","स्वीकृत")}</option>
                    <option value="published" ${s.status==="published"?"selected":""}>🟢 ${e.t("Published","प्रकाशित")}</option>
                    <option value="scheduled" ${s.status==="scheduled"?"selected":""}>🕒 ${e.t("Scheduled","शेड्यूल")}</option>
                    <option value="archived" ${s.status==="archived"?"selected":""}>📦 ${e.t("Archived","आर्काइव")}</option>
                    <option value="trash" ${s.status==="trash"?"selected":""}>🗑️ ${e.t("Trash","कूड़ा दान")}</option>
                  </select>
                </label>
                ${s.status==="scheduled"?`<label class="adm-lt-field"><span>${e.t("Publish At","प्रकाशन समय")}</span>
                  <input type="datetime-local" id="adminNotesPublishAt" value="${e.escAttr(String(t.portalAdminNotesPublishAt||""))}" />
                </label>`:`<div class="adm-nt-hint-box"><span>${y==="hi"?"HI HTML":"EN HTML"}</span><small>${e.t("Editing mode","संपादन मोड")}</small></div>`}
              </div>
            </div>
          </details>

          <div class="an-editor-card">
            <div class="adm-nt-ctrl-row">
              <div class="adm-nt-seg" role="tablist">
                <button type="button" class="adm-nt-seg-btn ${y==="hi"?"is-active":""}" data-admin-notes-lang="hi">हिन्दी</button>
                <button type="button" class="adm-nt-seg-btn ${y==="en"?"is-active":""}" data-admin-notes-lang="en">English</button>
              </div>
              <div class="adm-nt-seg" role="tablist">
                <button type="button" class="adm-nt-seg-btn ${u==="edit"?"is-active":""}" data-admin-notes-view="edit">${e.t("Edit","एडिट")}</button>
                <button type="button" class="adm-nt-seg-btn ${u==="split"?"is-active":""}" data-admin-notes-view="split">${e.t("Split","स्प्लिट")}</button>
                <button type="button" class="adm-nt-seg-btn ${u==="preview"?"is-active":""}" data-admin-notes-view="preview">${e.t("Preview","प्रीव्यू")}</button>
              </div>
            </div>
            <div class="adm-nt-fmtbar" aria-label="${e.t("HTML Formatting","HTML फ़ॉर्मेटिंग")}">
              <button type="button" class="adm-nt-fmt-btn" data-admin-notes-fmt="strong"><b>B</b></button>
              <button type="button" class="adm-nt-fmt-btn" data-admin-notes-fmt="em"><i>I</i></button>
              <button type="button" class="adm-nt-fmt-btn" data-admin-notes-fmt="h2">H2</button>
              <button type="button" class="adm-nt-fmt-btn" data-admin-notes-fmt="h3">H3</button>
              <button type="button" class="adm-nt-fmt-btn" data-admin-notes-fmt="p">¶</button>
              <button type="button" class="adm-nt-fmt-btn" data-admin-notes-fmt="ul">• List</button>
              <button type="button" class="adm-nt-fmt-btn" data-admin-notes-fmt="ol">1. List</button>
              <button type="button" class="adm-nt-fmt-btn" data-admin-notes-fmt="li">LI</button>
              <button type="button" class="adm-nt-fmt-btn" data-admin-notes-fmt="br">BR</button>
            </div>
            <textarea class="adm-nt-code" id="adminNotesHtmlHi" rows="13" spellcheck="false" placeholder="${e.t("Hindi full-notes HTML (<section class=\"chapter-notes\">…)","हिंदी HTML यहाँ लिखें...")}" style="${y==="hi"&&P?"":"display:none;"}">${r(s.fullNotesHtml||"")}</textarea>
            <textarea class="adm-nt-code" id="adminNotesHtmlEn" rows="13" spellcheck="false" placeholder="${e.t("English full-notes HTML","English HTML यहाँ लिखें...")}" style="${y==="en"&&P?"":"display:none;"}">${r(s.fullNotesHtmlEn||"")}</textarea>
            <div class="an-prose adm-nt-preview" id="adminNotesPreview" data-empty="${e.t("Load a chapter or start typing HTML to preview here.","प्रीव्यू देखने के लिए अध्याय लोड करें या HTML लिखें।")}" style="${k?"":"display:none;"}"></div>
            <button type="button" class="btn btn-primary an-save-cta" id="btnAdminNotesSave" ${t.portalAdminNotesBusy?"disabled":""}>💾 ${e.t("Save Chapter Notes","अध्याय नोट्स सेव करें")}</button>
          </div>`:""}
        </div>
      `}else if(t.portalAdminTab==="features"){const s=(t.portalFeatureControls&&t.portalFeatureControls.scopes||{})[t.portalAdminFeatureScopeId]||{},y=Array.isArray(t.portalFeatureControls&&t.portalFeatureControls.allowedThemes)?t.portalFeatureControls.allowedThemes:[],u=Array.isArray(s.allowedThemes)?s.allowedThemes:[],P=ut||["system","abhyas-dark","abhyas-light","editorial","sepia","midnight","cyber","eye-shield"],_fList=v||[],_fOn=_fList.filter(k=>s[k.id]!==!1).length,_fOff=_fList.length-_fOn,_thCnt=u.length>0?u.length:y.length>0?y.length:P.length;f=`
        <div class="adm-lt-kpis">
          <div class="adm-lt-kpi is-ok"><strong>${_fOn}/${_fList.length}</strong><small>${e.t("Enabled","चालू")}</small></div>
          <div class="adm-lt-kpi ${_fOff>0?"is-live":""}"><strong style="color:${_fOff>0?"#fb7185":"var(--muted)"}">${_fOff}</strong><small>${e.t("Restricted","बंद")}</small></div>
          <div class="adm-lt-kpi is-scheduled"><strong>${_thCnt===P.length?e.t("All","सभी"):_thCnt}</strong><small>${e.t("Themes","थीम")}</small></div>
        </div>
        <div class="adm-lt-card">
          <div class="adm-lt-sec-head">🎛️ ${e.t("Target Scope","लक्ष्य स्कोप")}</div>
          <p class="adm-sys-note">${e.t("Enable or restrict every feature per Class / Board / Competition Level.","कक्षा, बोर्ड और प्रतियोगी स्तर के अनुसार हर फ़ीचर चालू या बंद करें।")}</p>
          <label class="adm-lt-field">
            <span>${e.t("Class / Exam Scope","कक्षा / परीक्षा")}</span>
            <select id="selPortalFeatureScope">
              ${(it||[]).map(function(k){return`<option value="${e.escAttr(k.id)}" ${t.portalAdminFeatureScopeId===k.id?"selected":""}>${e.esc(k.labelEn)}</option>`}).join("")}
            </select>
          </label>
        </div>
        <div class="adm-lt-card">
          <div class="adm-sys-head-row">
            <div class="adm-lt-sec-head">🧩 ${e.t("Feature Flags","फ़ीचर फ़्लैग्स")}</div>
            <span class="adm-sys-badge ${_fOff>0?"is-amber":"is-ok"}">${_fOn} ON · ${_fOff} OFF</span>
          </div>
          <div class="adm-sys-list">
            ${_fList.map(function(k){const w=s[k.id]!==!1;return`<label class="adm-sw-row adm-sys-feat-row ${w?"":"is-off"}">
                <span class="adm-sw-ico">${k.icon}</span>
                <span class="adm-sw-copy">
                  <strong>${e.esc(k.labelEn)}</strong>
                  <small>${w?e.t("Active for this scope","इस स्कोप में चालू"):e.t("Restricted / Hidden","बंद / छिपा हुआ")}</small>
                </span>
                <span class="adm-sw-ctrl"><input type="checkbox" data-portal-feat-toggle="${e.escAttr(k.id)}" ${w?"checked":""} /><span class="adm-sw-track"></span></span>
              </label>`}).join("")}
          </div>
        </div>
        <div class="adm-lt-card">
          <div class="adm-sys-head-row">
            <div class="adm-lt-sec-head">🎨 ${e.t("Allowed Themes","अनुमत थीम")}</div>
            <button type="button" class="btn btn-sm adm-sys-btn-sm" id="btnPortalResetAllowedThemes">↺ ${e.t("Allow All","सभी अनुमत")}</button>
          </div>
          <div class="adm-sys-sub-lbl">${e.t("Global Default","ग्लोबल डिफ़ॉल्ट")} · ${y.length===0?e.t("All","सभी"):e.esc(y.join(", "))}</div>
          <div class="adm-sys-chip-grid">
            ${P.map(function(k){const w=y.length===0||y.indexOf(k)!==-1;return`<label class="adm-sys-pill-chk ${w?"is-on":""}"><input type="checkbox" data-portal-global-theme="${e.escAttr(k)}" ${w?"checked":""} />${e.esc(k)}</label>`}).join("")}
          </div>
          <div class="adm-sys-sub-lbl" style="margin-top:6px;">${e.t("Scope Override","स्कोप ओवरराइड")} · ${u.length===0?e.t("Inherits Global","ग्लोबल के अनुसार"):e.esc(u.join(", "))}</div>
          <div class="adm-sys-chip-grid">
            ${P.map(function(k){const w=u.indexOf(k)!==-1;return`<label class="adm-sys-pill-chk ${w?"is-override":""}"><input type="checkbox" data-portal-scope-theme="${e.escAttr(k)}" ${w?"checked":""} />${e.esc(k)}</label>`}).join("")}
          </div>
        </div>
        <div class="adm-sys-sticky-cta">
          <button type="button" class="btn btn-primary" id="btnPortalSaveFeatures">💾 ${e.t("Save & Sync Features","फ़ीचर नियंत्रण सेव करें")}</button>
          <button type="button" class="btn" id="btnPortalEnableScopeFeatures">✅ ${e.t("Enable All","सब चालू")}</button>
          ${t.portalAdminFeatureStatus?`<span class="adm-sys-status-msg">${e.esc(t.portalAdminFeatureStatus)}</span>`:""}
        </div>
      `}else if(t.portalAdminTab==="leaderboard"){const l=t.portalLeaderboardConfig||{},lbOn=l.enabled!==!1,gOn=l.allowGuestView!==!1,visCnt=(l.showRank!==!1?1:0)+(l.showScore!==!1?1:0)+(l.showLocation!==!1?1:0)+(l.showStreak!==!1?1:0),maxN=Number(l.maxEntries)||25,hlTxt=String(l.headline||"Verified Gold Toppers across India (Zero-PII Showcase)"),swRow=(id,ico,lbl,desc,chk)=>`<label class="adm-sw-row"><span class="adm-sw-ico">${ico}</span><span class="adm-sw-copy"><strong>${lbl}</strong><small>${desc}</small></span><span class="adm-sw-ctrl"><input type="checkbox" id="${id}" ${chk?"checked":""} /><span class="adm-sw-track"></span></span></label>`;f=`
        <div class="adm-lt-kpis">
          <div class="adm-lt-kpi"><strong style="color:${lbOn?"var(--brand)":"var(--muted)"}">${lbOn?"ON":"OFF"}</strong><span>${e.t("Status","स्थिति")}</span></div>
          <div class="adm-lt-kpi ${gOn?"is-draft":""}"><strong>${gOn?e.t("Open","खुला"):e.t("Auth","लॉगिन")}</strong><span>${e.t("Guest View","गेस्ट व्यू")}</span></div>
          <div class="adm-lt-kpi is-sched"><strong>${visCnt}/4</strong><span>${e.t("Fields","फ़ील्ड")}</span></div>
          <div class="adm-lt-kpi"><strong>Top ${maxN}</strong><span>${e.t("Limit","सीमा")}</span></div>
        </div>

        <div class="adm-lt-card">
          <div class="adm-lt-sec-head">🏆 ${e.t("Display & Privacy Switches","डिस्प्ले व गोपनीयता नियंत्रण")}</div>
          <div class="adm-sw-list">
            ${swRow("chkPortalLbEnabled","🏆",e.t("Enable Leaderboard","लीडरबोर्ड चालू रखें"),e.t("Show leaderboard tab & rankings to learners","छात्रों के लिए लीडरबोर्ड चालू रखें"),l.enabled!==!1)}
            ${swRow("chkPortalLbGuestView","🔓",e.t("Allow Guest View","बिना लॉगिन देखने की अनुमति"),e.t("Let logged-out visitors preview toppers","बिना लॉगिन टॉपर्स सूची दिखाएँ"),l.allowGuestView!==!1)}
            ${swRow("chkPortalLbShowRank","🥇",e.t("Show Rank Number","रैंक दिखाएँ"),e.t("Display medal / #N rank position","मेडल व #N रैंक दिखाएँ"),l.showRank!==!1)}
            ${swRow("chkPortalLbShowScore","⭐",e.t("Show Score / XP","स्कोर / XP दिखाएँ"),e.t("Display total earned study XP","कुल अर्जित Study XP दिखाएँ"),l.showScore!==!1)}
            ${swRow("chkPortalLbShowLocation","📍",e.t("Show District / City","ज़िला दिखाएँ"),e.t("Show student district only (zero PII)","केवल ज़िला दिखाएँ (सुरक्षित)"),l.showLocation!==!1)}
            ${swRow("chkPortalLbShowStreak","🔥",e.t("Show Study Streak","स्ट्रीक (🔥) दिखाएँ"),e.t("Display consecutive active day count","लगातार सक्रिय दिन दिखाएँ"),l.showStreak!==!1)}
          </div>
        </div>

        <div class="adm-lt-card">
          <div class="adm-lt-sec-head">✍️ ${e.t("Headline & Row Limit","हेडलाइन व सीमा")}</div>
          <label class="adm-lt-field"><span>${e.t("Banner Headline","बैनर शीर्षक")}</span>
            <input type="text" id="inpPortalLbHeadline" maxlength="120" value="${e.escAttr(hlTxt)}" placeholder="${e.t("Leaderboard headline...","लीडरबोर्ड हेडलाइन...")}" />
          </label>
          <label class="adm-lt-field"><span>${e.t("Maximum Visible Entries","अधिकतम प्रविष्टियाँ")}</span>
            <select id="selPortalLbMaxEntries">
              ${[5,10,25,50].map(function(r){return`<option value="${r}" ${maxN===r?"selected":""}>Top ${r} ${e.t("Toppers","टॉपर्स")}</option>`}).join("")}
            </select>
          </label>
          <div class="adm-lb-preview ${lbOn?"":"is-off"}">
            <div class="adm-lb-prev-head"><span>👁 ${e.t("Live Preview","लाइव प्रीव्यू")}</span><small>Top ${maxN}${gOn?"":" · 🔒 Auth"}</small></div>
            <div class="adm-lb-prev-banner">🏆 ${e.esc(hlTxt)}</div>
            ${[["🥇","A","Ananya S.","Patna","1,240 XP","14d"],["🥈","R","Rahul K.","Muzaffarpur","1,180 XP","11d"],["🥉","P","Priya V.","Gaya","1,095 XP","9d"]].map((it)=>`<div class="adm-lb-prev-row">
              ${l.showRank!==!1?`<span class="adm-lb-prank">${it[0]}</span>`:""}
              <span class="adm-lb-prev-avatar">${it[1]}</span>
              <div class="adm-lb-pinfo"><strong>${it[2]}</strong>${l.showLocation!==!1?`<small>📍 ${it[3]}</small>`:""}</div>
              <div class="adm-lb-pright">${l.showStreak!==!1?`<span class="adm-lb-pstreak">🔥 ${it[5]}</span>`:""}${l.showScore!==!1?`<strong class="adm-lb-pxp">${it[4]}</strong>`:""}</div>
            </div>`).join("")}
            ${!lbOn?`<div class="adm-lb-prev-state">⚠️ ${e.t("Leaderboard currently hidden for learners","लीडरबोर्ड अभी छात्रों के लिए बंद है")}</div>`:!gOn?`<div class="adm-lb-prev-state">🔒 ${e.t("Visible only after student sign-in","केवल लॉगिन किए छात्रों को दिखेगा")}</div>`:""}
          </div>
          <div class="adm-lt-cta-row">
            <button type="button" class="btn btn-sm adm-lt-draft-btn" id="btnPortalResetLbConfig">↺ ${e.t("Defaults","डिफ़ॉल्ट")}</button>
            <button type="button" class="btn btn-primary btn-sm adm-lt-launch-btn" id="btnPortalSaveLbConfig">💾 ${e.t("Save Controls","नियंत्रण सेव करें")}</button>
          </div>
          ${t.portalAdminLbStatus?`<div class="adm-lb-status">${e.esc(t.portalAdminLbStatus)}</div>`:""}
        </div>
      `}else if(t.portalAdminTab==="tests"){const _localLt=(()=>{try{return JSON.parse(localStorage.getItem("abhyasos.adminLiveTests.v1")||"[]")}catch(_e){return[]}})(),_allLt=(Array.isArray(h)?h:[]).concat(Array.isArray(_localLt)?_localLt:[]),_d=t.portalLiveDraft||{title:"",classLevel:"12",board:"bseb",subjectId:"biology",chapters:"",pattern:"70m",qCount:35,durationMin:60,marking:"1_0",lang:"bilingual",scheduleMode:"now",startAt:"",closeHours:24,note:"",shuffle:!0,examLock:!0,leaderboard:!0,pushBanner:!0,allowRetry:!1},_cntLive=_allLt.filter(r=>r.active===!0||r.status==="live"||r.is_active===!0).length,_cntSched=_allLt.filter(r=>r.status==="scheduled").length,_cntDraft=_allLt.filter(r=>r.status==="draft").length,_cntEnd=_allLt.filter(r=>r.status==="ended"||(!r.active&&!r.is_active&&r.status!=="scheduled"&&r.status!=="draft")).length,_presets=[{id:"sprint",ico:"⚡",name:e.t("Rapid Sprint","रैपिड स्प्रिंट"),sub:"15Q · 15m"},{id:"chapter",ico:"🎯",name:e.t("Chapter Mastery","अध्याय मास्टरी"),sub:"25Q · 30m"},{id:"bseb70",ico:"📘",name:"BSEB 70M",sub:"35 Cap · 60m"},{id:"bseb100",ico:"📗",name:"BSEB 100M",sub:"50 Cap · 90m"},{id:"neet",ico:"🩺",name:"NEET Mock",sub:"45Q · +4/−1"},{id:"jee",ico:"🚀",name:"JEE Main",sub:"25Q · +4/−1"}];f=`
        <div class="adm-lt-kpis">
          <div class="adm-lt-kpi is-live"><strong>${_cntLive}</strong><span>${e.t("Live Now","लाइव")}</span></div>
          <div class="adm-lt-kpi is-sched"><strong>${_cntSched}</strong><span>${e.t("Scheduled","निर्धारित")}</span></div>
          <div class="adm-lt-kpi is-draft"><strong>${_cntDraft}</strong><span>${e.t("Drafts","ड्राफ़्ट")}</span></div>
          <div class="adm-lt-kpi"><strong>${_cntEnd}</strong><span>${e.t("Ended","समाप्त")}</span></div>
        </div>

        <div class="adm-lt-card">
          <div class="adm-lt-sec-head">⚡ ${e.t("Quick Presets","त्वरित प्रीसेट")}</div>
          <div class="adm-lt-presets">
            ${_presets.map(p=>`<button type="button" class="adm-lt-preset-btn" data-lt-preset="${p.id}"><span class="adm-lt-pico">${p.ico}</span><strong>${p.name}</strong><small>${p.sub}</small></button>`).join("")}
          </div>
        </div>

        <div class="adm-lt-card">
          <div class="adm-lt-sec-head">🚀 ${e.t("Live Test Studio","लाइव टेस्ट स्टूडियो")}</div>
          <div class="adm-lt-sec-div" style="border-top:0;padding-top:0;margin-top:0;">1 · ${e.t("Identity & Syllabus","शीर्षक व पाठ्यक्रम")}</div>
          <label class="adm-lt-field"><span>${e.t("Test Title","टेस्ट शीर्षक")}</span>
            <input type="text" id="adminLiveTestTitle" value="${e.escAttr(_d.title||"")}" placeholder="${e.t("e.g. Sunday All-Bihar Mega Test","जैसे: रविवार ऑल-बिहार मेगा टेस्ट")}" />
          </label>
          <div class="adm-lt-grid2">
            <label class="adm-lt-field"><span>${e.t("Class","कक्षा")}</span>
              <select id="adminLiveTestClass">
                ${["6","7","8","9","10","11","12"].map(cl=>`<option value="${cl}" ${_d.classLevel===cl?"selected":""}>Class ${cl}</option>`).join("")}
              </select>
            </label>
            <label class="adm-lt-field"><span>${e.t("Board / Exam","बोर्ड / परीक्षा")}</span>
              <select id="adminLiveTestBoard">
                <option value="bseb" ${_d.board==="bseb"?"selected":""}>BSEB Board</option>
                <option value="cbse" ${_d.board==="cbse"?"selected":""}>CBSE Board</option>
                <option value="neet_ug" ${_d.board==="neet_ug"?"selected":""}>NEET UG</option>
                <option value="jee_main" ${_d.board==="jee_main"?"selected":""}>JEE Main &amp; Adv</option>
                <option value="cuet_ug" ${_d.board==="cuet_ug"?"selected":""}>CUET UG</option>
              </select>
            </label>
            <label class="adm-lt-field"><span>${e.t("Subject","विषय")}</span>
              <select id="adminLiveTestSub">
                ${[["biology","Biology"],["physics","Physics"],["chemistry","Chemistry"],["mathematics","Mathematics"],["science","Science"],["socialscience","Social Science"],["hindi","Hindi"],["english","English"]].map(sb=>`<option value="${sb[0]}" ${_d.subjectId===sb[0]?"selected":""}>${sb[1]}</option>`).join("")}
              </select>
            </label>
            <label class="adm-lt-field"><span>${e.t("Chapters (CSV or blank=All)","अध्याय (खाली = सभी)")}</span>
              <input type="text" id="adminLiveTestChapters" value="${e.escAttr(_d.chapters||"")}" placeholder="1,2,3 or All" />
            </label>
          </div>
          <div class="adm-lt-sec-div">2 · ${e.t("Pattern & Scoring","पैटर्न व अंक")}</div>
          <div class="adm-lt-grid3">
            <label class="adm-lt-field"><span>${e.t("Pattern","पैटर्न")}</span>
              <select id="adminLiveTestPat">
                <option value="chapter_sprint" ${_d.pattern==="chapter_sprint"?"selected":""}>Sprint</option>
                <option value="70m" ${_d.pattern==="70m"?"selected":""}>70M (35 Cap)</option>
                <option value="100m" ${_d.pattern==="100m"?"selected":""}>100M (50 Cap)</option>
                <option value="neet_45" ${_d.pattern==="neet_45"?"selected":""}>NEET (45Q)</option>
                <option value="jee_25" ${_d.pattern==="jee_25"?"selected":""}>JEE (25Q)</option>
                <option value="custom" ${_d.pattern==="custom"?"selected":""}>Custom</option>
              </select>
            </label>
            <label class="adm-lt-field"><span>${e.t("Qs","प्रश्न")}</span>
              <input type="number" id="adminLiveTestQCount" value="${Number(_d.qCount||35)}" min="5" max="180" />
            </label>
            <label class="adm-lt-field"><span>${e.t("Mins","मिनट")}</span>
              <input type="number" id="adminLiveTestDur" value="${Number(_d.durationMin||60)}" min="5" max="210" />
            </label>
          </div>
          <div class="adm-lt-grid2">
            <label class="adm-lt-field"><span>${e.t("Marking Scheme","अंक प्रणाली")}</span>
              <select id="adminLiveTestMarking">
                <option value="1_0" ${_d.marking==="1_0"?"selected":""}>+1 / 0 (No Negative)</option>
                <option value="1_0.25" ${_d.marking==="1_0.25"?"selected":""}>+1 / −0.25</option>
                <option value="4_1" ${_d.marking==="4_1"?"selected":""}>+4 / −1 (NEET/JEE)</option>
              </select>
            </label>
            <label class="adm-lt-field"><span>${e.t("Medium","माध्यम")}</span>
              <select id="adminLiveTestLang">
                <option value="bilingual" ${_d.lang==="bilingual"?"selected":""}>Bilingual (HI + EN)</option>
                <option value="hi" ${_d.lang==="hi"?"selected":""}>Hindi</option>
                <option value="en" ${_d.lang==="en"?"selected":""}>English</option>
              </select>
            </label>
          </div>
          <div class="adm-lt-sec-div">3 · ${e.t("Schedule & Rules","समय व नियम")}</div>
          <div class="adm-lt-grid2">
            <label class="adm-lt-field"><span>${e.t("Launch Mode","प्रारंभ मोड")}</span>
              <select id="adminLiveTestMode">
                <option value="now" ${_d.scheduleMode==="now"?"selected":""}>🔴 Go Live Now</option>
                <option value="scheduled" ${_d.scheduleMode==="scheduled"?"selected":""}>🕒 Schedule Later</option>
              </select>
            </label>
            <label class="adm-lt-field"><span>${e.t("Auto-Close (Hours)","बंद समय (घंटे)")}</span>
              <input type="number" id="adminLiveTestCloseH" value="${Number(_d.closeHours||24)}" min="1" max="168" />
            </label>
          </div>
          <label class="adm-lt-field"><span>${e.t("Schedule Start (optional)","शुरू होने का समय")}</span>
            <input type="datetime-local" id="adminLiveTestStartAt" value="${e.escAttr(_d.startAt||"")}" />
          </label>
          <label class="adm-lt-field"><span>${e.t("Student Instructions","छात्रों हेतु निर्देश")}</span>
            <input type="text" id="adminLiveTestNote" value="${e.escAttr(_d.note||"")}" placeholder="${e.t("Optional instructions before start...","शुरू करने से पहले निर्देश...")}" />
          </label>
          <div class="adm-lt-toggles">
            <label class="adm-lt-chk"><input type="checkbox" id="chkLtShuffle" ${_d.shuffle!==!1?"checked":""} /><span>🔀 ${e.t("Shuffle Qs","शफ़ल")}</span></label>
            <label class="adm-lt-chk"><input type="checkbox" id="chkLtLock" ${_d.examLock!==!1?"checked":""} /><span>🔒 ${e.t("Exam Lock","एग्जाम लॉक")}</span></label>
            <label class="adm-lt-chk"><input type="checkbox" id="chkLtLb" ${_d.leaderboard!==!1?"checked":""} /><span>🏆 ${e.t("Leaderboard","लीडरबोर्ड")}</span></label>
            <label class="adm-lt-chk"><input type="checkbox" id="chkLtPush" ${_d.pushBanner!==!1?"checked":""} /><span>📢 ${e.t("Push Banner","बैनर")}</span></label>
            <label class="adm-lt-chk"><input type="checkbox" id="chkLtRetry" ${_d.allowRetry?"checked":""} /><span>🔄 ${e.t("Re-attempt","पुनः प्रयास")}</span></label>
          </div>
          <div class="adm-lt-cta-row">
            <button type="button" class="btn btn-sm adm-lt-draft-btn" id="btnAdminSaveLiveDraft">💾 ${e.t("Save Draft","ड्राफ़्ट")}</button>
            <button type="button" class="btn btn-primary btn-sm adm-lt-launch-btn" id="btnAdminLaunchLive">🔴 ${e.t("Publish Live Test","अभी लाइव करें")}</button>
          </div>
        </div>

        <div class="adm-sys-head-row" style="margin:12px 2px 6px;">
          <div class="adm-lt-list-head" style="margin:0;">📋 ${e.t("Tests","टेस्ट")} (${_allLt.length})</div>
          <div class="adm-lt-filter-row">
            <button type="button" class="adm-qclass-pill is-active" data-lt-filter="all">${e.t("All","सभी")}</button>
            <button type="button" class="adm-qclass-pill" data-lt-filter="live">${e.t("Live","लाइव")}</button>
            <button type="button" class="adm-qclass-pill" data-lt-filter="scheduled">${e.t("Scheduled","निर्धारित")}</button>
            <button type="button" class="adm-qclass-pill" data-lt-filter="draft">${e.t("Draft","ड्राफ़्ट")}</button>
            <button type="button" class="adm-qclass-pill" data-lt-filter="ended">${e.t("Ended","समाप्त")}</button>
          </div>
        </div>
        ${(()=>{t._admExpData.tests=_allLt;const _ltPg=_pgSlice(_allLt,"tests",10),_ltRows=_ltPg.items,_ltSel=t.portalAdminLtSelected||{},_ltSelIds=Object.keys(_ltSel).filter(id=>_ltSel[id]),_ltAllSel=_ltRows.length>0&&_ltRows.every(r=>!!_ltSel[r._docId||r.id||""]);return`${_pgBar("tests",_ltPg)}${_ltRows.length?`<div class="adm-selall-strip" style="margin-bottom:7px;">
          <label class="adm-selall-lbl"><input type="checkbox" class="adm-chk" id="chkLtSelectAll" ${_ltAllSel?"checked":""} /><span>${e.t("Select all on page","पेज के सभी चुनें")} (${_ltRows.length})</span></label>
        </div>`:""}
        ${_ltSelIds.length?`<div class="adm-bulk-bar">
          <span class="adm-bulk-cnt">${_ltSelIds.length} ${e.t("selected","चयनित")}</span>
          <div class="adm-bulk-actions">
            <button type="button" class="btn btn-sm adm-bulk-btn is-ok" data-lt-bulk="live">▶ ${e.t("Launch","लाइव")}</button>
            <button type="button" class="btn btn-sm adm-bulk-btn is-amber" data-lt-bulk="ended">⏹ ${e.t("End","रोकें")}</button>
            <button type="button" class="btn btn-sm adm-bulk-btn" data-lt-bulk="export">⤓ ${e.t("Export","एक्सपोर्ट")}</button>
            <button type="button" class="btn btn-sm adm-bulk-btn is-rose" data-lt-bulk="delete">🗑 ${e.t("Delete","हटाएँ")}</button>
            <button type="button" class="btn btn-sm adm-bulk-btn" data-lt-bulk="clear">✕</button>
          </div>
        </div>`:""}
        <div class="adm-lt-list" id="admLtList">
          ${_ltRows.map(function(r){const s=r._docId||r.id||"",isSel=!!_ltSel[s],st=r.active===!0||r.status==="live"||r.is_active===!0?"live":r.status==="scheduled"?"scheduled":r.status==="draft"?"draft":"ended",lbl=st==="live"?"● LIVE":st==="scheduled"?"🕒 SCHEDULED":st==="draft"?"📝 DRAFT":"✓ ENDED";return`<div class="adm-lt-item is-${st} ${isSel?"is-selected":""}" data-lt-status="${st}">
            <div class="adm-lt-item-top">
              <div style="display:flex;align-items:flex-start;gap:8px;min-width:0;flex:1;">
                <input type="checkbox" class="adm-chk" data-lt-chk="${e.escAttr(s)}" ${isSel?"checked":""} style="margin-top:2px;" />
                <div class="adm-lt-item-title">${e.esc(r.title||s)}</div>
              </div>
              <span class="adm-lt-badge is-${st}">${lbl}</span>
            </div>
            <div class="adm-lt-item-meta">Cl ${e.esc(String(r.class_level||"12"))} · ${e.esc(String(r.board||"BSEB").toUpperCase())} · ${e.esc(String(r.subject_id||r.subject||"").toUpperCase())} · ${Number(r.question_count||35)}Q · ${Number(r.duration_minutes||60)}m · ${e.esc(String(r.marking||"+1/0"))}</div>
            <div class="adm-lt-item-actions">
              ${st==="live"?`<button type="button" class="btn btn-sm adm-lt-act is-end" data-admin-end-test="${e.escAttr(s)}">⏹ ${e.t("End","रोकें")}</button>`:`<button type="button" class="btn btn-sm adm-lt-act is-go" data-lt-start="${e.escAttr(s)}">▶ ${e.t("Launch","लाइव करें")}</button>`}
              <button type="button" class="btn btn-sm adm-lt-act" data-lt-copy="${e.escAttr(s)}">📋 ${e.t("Copy Code","कोड")}</button>
              <button type="button" class="btn btn-sm adm-lt-act" data-lt-dup="${e.escAttr(s)}">⧉ ${e.t("Clone","कॉपी")}</button>
              <button type="button" class="btn btn-sm adm-lt-act is-del" data-lt-del="${e.escAttr(s)}">🗑️</button>
            </div>
          </div>`}).join("")||`<div class="adm-qempty-card"><div class="adm-qempty-ico">📡</div><strong>${e.t("No live tests yet","कोई लाइव टेस्ट नहीं है")}</strong><small>${e.t("Pick a preset above or fill the studio form to launch your first live mega test.","ऊपर से कोई प्रीसेट चुनें या नया लाइव टेस्ट शुरू करें।")}</small></div>`}
        </div>`})()}
      `}else if(t.portalAdminTab==="studio"){const r=["users","leaderboard","live_tests","question_overrides","crash_reports","broadcasts","custom_roles","app_config","uninstall_requests"],s=(t.portalStudioSearch||"").trim().toLowerCase(),y=(t.portalStudioDocs||[]).filter(function(u){return!s||String(u.id||"").toLowerCase().includes(s)||JSON.stringify(u.data||{}).toLowerCase().includes(s)});f=`
        <div class="adm-lt-kpis">
          <div class="adm-lt-kpi is-ok"><strong style="font-size:12.5px;word-break:break-all">${e.esc(t.portalStudioCollection||"users")}</strong><small>${e.t("Collection","कलेक्शन")}</small></div>
          <div class="adm-lt-kpi"><strong>${y.length}</strong><small>${e.t("Loaded Docs","डॉक्यूमेंट")}</small></div>
          <div class="adm-lt-kpi is-scheduled"><strong>${r.length}</strong><small>${e.t("Tables","टेबल्स")}</small></div>
        </div>
        <div class="adm-lt-card">
          <div class="adm-sys-head-row">
            <div class="adm-lt-sec-head">🛡️ ${e.t("Firestore Security Rules","Firestore सुरक्षा नियम")}</div>
            <span class="adm-sys-badge is-blue">Rules</span>
          </div>
          <div class="adm-sys-toolbar-2">
            <select id="selPortalStudioRulesTpl">
              <option value="strict">Strict Production</option>
              <option value="open">Open Read / Admin Write</option>
              <option value="maintenance">Maintenance Lock</option>
            </select>
            <button type="button" class="btn btn-sm adm-sys-btn-sm" id="btnPortalStudioApplyTpl">${e.t("Apply","लगाएँ")}</button>
          </div>
          <input type="text" class="adm-sys-inp-full" id="inpPortalStudioRulesNote" value="${e.escAttr(t.portalStudioRulesNote||"")}" placeholder="${e.t("Deployment note / audit tag (optional)...","नोट / ऑडिट टैग (वैकल्पिक)...")}" />
          <textarea id="txtPortalStudioRules" class="adm-sys-rules-ta" rows="8" spellcheck="false">${e.esc(t.portalStudioRulesText||e.PORTAL_STUDIO_RULES_TEMPLATES.strict)}</textarea>
          <div class="adm-sys-toolbar">
            <button type="button" class="btn btn-sm adm-sys-btn-sm" id="btnPortalStudioCopyRules">📋 ${e.t("Copy","कॉपी")}</button>
            <button type="button" class="btn btn-sm adm-sys-btn-sm" id="btnPortalStudioDownloadRules">📥 .rules</button>
            <button type="button" class="btn btn-primary btn-sm adm-sys-btn-sm" id="btnPortalStudioSaveRules" style="margin-left:auto;">💾 ${e.t("Save Rules","नियम सेव करें")}</button>
          </div>
        </div>
        <div class="adm-lt-card">
          <div class="adm-sys-head-row">
            <div class="adm-lt-sec-head">🗂️ ${e.t("Database Collection Explorer","डेटाबेस कलेक्शन एक्सप्लोरर")}</div>
            <button type="button" class="btn btn-sm adm-sys-btn-sm" id="btnPortalStudioExport">📥 JSON</button>
          </div>
          <div class="adm-sys-toolbar-2">
            <select id="selPortalStudioCollection">
              ${r.map(function(u){return`<option value="${e.escAttr(u)}" ${t.portalStudioCollection===u?"selected":""}>${e.esc(u)}</option>`}).join("")}
            </select>
            <button type="button" class="btn btn-primary btn-sm adm-sys-btn-sm" id="btnPortalStudioList" ${t.portalStudioLoading?"disabled":""}>🔄 ${t.portalStudioLoading?"...":e.t("Load","लोड")}</button>
          </div>
          <input type="search" class="adm-sys-inp-full" id="inpPortalStudioSearch" value="${e.escAttr(t.portalStudioSearch||"")}" placeholder="${e.t("Filter loaded docs by ID or JSON...","ID या JSON से खोजें...")}" />
          <div class="adm-sys-doc-list">
            ${y.map(function(u){return`<div class="adm-sys-doc-row">
                <div class="adm-sys-doc-meta">
                  <div class="adm-sys-doc-id">${e.esc(u.id)}</div>
                  <div class="adm-sys-doc-preview">${e.esc(JSON.stringify(u.data||{}).slice(0,140))}</div>
                </div>
                <button type="button" class="btn btn-sm adm-sys-btn-sm" data-portal-studio-edit="${e.escAttr(u.id)}">✏️</button>
              </div>`}).join("")||`<div class="adm-qempty-card"><div class="adm-qempty-ico">🗃️</div><strong>${e.t("No documents loaded","कोई डॉक्यूमेंट लोड नहीं हुआ")}</strong><small>${e.t("Tap Load above to fetch docs via bridge.","डॉक्यूमेंट देखने के लिए ऊपर लोड दबाएँ।")}</small></div>`}
          </div>
          <div class="adm-sys-sub-lbl" style="margin-top:6px;">${e.t("Create / Update Document","डॉक्यूमेंट बनाएँ / अपडेट करें")}</div>
          <div class="adm-sys-toolbar-2">
            <input type="text" id="inpPortalStudioDocId" value="${e.escAttr(t.portalStudioDocId||"")}" placeholder="${e.t("Document ID","Document ID")}" />
            <button type="button" class="btn btn-primary btn-sm adm-sys-btn-sm" id="btnPortalStudioUpsertDoc">💾 ${e.t("Upsert","सेव करें")}</button>
          </div>
          <textarea id="txtPortalStudioDocJson" class="adm-sys-json-ta" rows="6" placeholder='{"field":"value"}'>${e.esc(t.portalStudioDocJson||"")}</textarea>
          ${t.portalStudioStatus?`<div class="adm-sys-status-msg" role="status">${e.esc(t.portalStudioStatus)}</div>`:""}
        </div>
      `}else if(t.portalAdminTab==="roles"){const r=["canManageUsers","canCreateRoles","canEditQuestions","canLaunchLiveTests","canApproveUninstall","canViewCrashReports","canEditFirebaseRules","canUseViewAsSwitcher","canAccessPaidContent"],s=t.portalRoleEditSlug?e.findPortalCustomRole(t.portalRoleEditSlug):null,y=s&&s.permissions||{},u=[{id:"admin",label:"🛡️ Admin"},{id:"tutor",label:"👨‍🏫 Tutor"},{id:"mentor",label:"🧭 Mentor"},{id:"tester",label:"🧪 QA Tester"},{id:"student",label:"🎓 Student"},{id:"topper",label:"⭐ Topper"}].concat((t.portalCustomRoles||[]).map(function(w){const c=String(w.roleId||w.id||w._docId||"");return{id:"custom:"+c,label:`${String(w.icon||"🎭")} ${String(w.label||w.name||c)}`}})),P=new Set(t.portalViewAsPolicy.adminAllowedViewAs||[]),k=new Set(t.portalViewAsPolicy.testerAllowedViewAs||[]);f=`
        <div class="au-shell">
          <div class="adm-lt-kpis">
            <div class="adm-lt-kpi is-ok"><strong>${(t.portalCustomRoles||[]).length}</strong><span>${e.t("Custom","कस्टम")}</span></div>
            <div class="adm-lt-kpi is-draft"><strong>6</strong><span>${e.t("Built-in","डिफ़ॉल्ट")}</span></div>
            <div class="adm-lt-kpi is-sched"><strong>${r.length}</strong><span>${e.t("Perms","क्षमताएँ")}</span></div>
            <div class="adm-lt-kpi"><strong>${P.size}</strong><span>${e.t("View-As","पॉलिसी")}</span></div>
          </div>
          <div class="adm-lt-card">
            <div class="adm-sys-head-row">
              <div class="adm-lt-sec-head">🎭 ${s?e.t("Edit Custom Role","कस्टम रोल संपादित करें"):e.t("Role Architect","नया कस्टम रोल बनाएँ")}</div>
              ${s?`<button type="button" class="btn btn-sm adm-sys-btn-sm" id="btnPortalCancelEditRole">＋ ${e.t("New Role","नया")}</button>`:""}
            </div>
            <div class="adm-lt-grid2">
              <label class="adm-lt-field"><span>${e.t("Slug","स्लग")}</span><input type="text" id="inpPortalRoleSlug" value="${e.escAttr(s&&(s.roleId||s.id)||"")}" placeholder="e.g. paper-setter" /></label>
              <label class="adm-lt-field"><span>${e.t("Label","नाम")}</span><input type="text" id="inpPortalRoleName" value="${e.escAttr(s&&(s.label||s.name)||"")}" placeholder="Paper Setter" /></label>
              <label class="adm-lt-field"><span>${e.t("Icon","आइकन")}</span><input type="text" id="inpPortalRoleIcon" value="${e.escAttr(s&&s.icon||"🎭")}" /></label>
              <label class="adm-lt-field"><span>${e.t("Front Mode","फ्रंट मोड")}</span>
                <select id="selPortalRoleFrontMode">
                  ${["custom_dashboard","tutor","mentor","tester","student","admin"].map(function(w){return`<option value="${w}" ${s&&s.frontPageMode===w?"selected":""}>${w}</option>`}).join("")}
                </select>
              </label>
              <label class="adm-lt-field"><span>${e.t("Track Scope","ट्रैक")}</span><input type="text" id="inpPortalRoleTrack" value="${e.escAttr(s&&s.trackScope||"All")}" /></label>
              <label class="adm-lt-field"><span>${e.t("Badge Color","रंग")}</span>
                <select id="selPortalRoleColor">
                  ${["#7C3AED","#2563EB","#059669","#D97706","#DC2626"].map(function(w){return`<option value="${w}" ${s&&s.color===w?"selected":""}>${w}</option>`}).join("")}
                </select>
              </label>
            </div>
            <div class="adm-sys-sub-lbl">${e.t("Capabilities","क्षमताएँ")}</div>
            <div class="adm-sys-chip-grid">
              ${r.map(function(w){return`<label class="au-cap-chip"><input type="checkbox" name="portalRoleCap" value="${e.escAttr(w)}" ${y[w]?"checked":""} />${e.esc(w.replace(/^can/,""))}</label>`}).join("")}
            </div>
            <div class="adm-sys-sticky-cta">
              <button type="button" class="btn btn-primary" id="btnPortalSaveCustomRole">💾 ${e.t("Save Custom Role","रोल सेव करें")}</button>
              ${t.portalRoleBuilderStatus?`<span class="adm-sys-status-msg">${e.esc(t.portalRoleBuilderStatus)}</span>`:""}
            </div>
          </div>
          <div class="adm-lt-card">
            <div class="adm-lt-sec-head">📋 ${e.t("Saved Custom Roles","कस्टम रोल्स")} (${(t.portalCustomRoles||[]).length})</div>
            <div class="au-user-list">
              ${(t.portalCustomRoles||[]).map(function(w){const c=String(w.roleId||w.id||w._docId||""),col=String(w.color||"#7C3AED");return`<div class="au-role-card">
                  <div class="au-role-ico" style="background:${e.escAttr(col)}22;border-color:${e.escAttr(col)}55;">${e.esc(String(w.icon||"🎭"))}</div>
                  <div class="au-role-copy">
                    <strong>${e.esc(String(w.label||w.name||c))}</strong>
                    <small>custom:${e.esc(c)} · ${e.esc(String(w.frontPageMode||"custom_dashboard"))} · ${e.esc(String(w.trackScope||"All"))}</small>
                  </div>
                  <div style="display:flex;gap:5px;">
                    <button type="button" class="btn btn-sm adm-sys-btn-sm" data-portal-edit-role="${e.escAttr(c)}">✏️</button>
                    <button type="button" class="btn btn-sm adm-sys-btn-sm" data-portal-view-as="custom:${e.escAttr(c)}">👁️</button>
                  </div>
                </div>`}).join("")||`<div class="adm-qempty-card"><div class="adm-qempty-ico">🎭</div><strong>${e.t("No custom roles yet","अभी कोई कस्टम रोल नहीं")}</strong><small>${e.t("Create one using the builder above.","ऊपर फॉर्म से नया रोल बनाएँ।")}</small></div>`}
            </div>
          </div>
          <div class="adm-lt-card">
            <div class="adm-sys-head-row">
              <div class="adm-lt-sec-head">👁️ ${e.t("View-As Delegation Policy","View-As डेलिगेशन नीति")}</div>
              <span class="adm-sys-badge is-blue">view_as_policy</span>
            </div>
            <div class="adm-sys-sub-lbl">🛡️ ${e.t("Admin can View As","Admin देख सकता है")}</div>
            <div class="adm-sys-chip-grid">
              ${u.map(function(w){return`<label class="au-cap-chip"><input type="checkbox" data-portal-policy-admin="${e.escAttr(w.id)}" value="${e.escAttr(w.id)}" ${P.has(w.id)?"checked":""} />${e.esc(w.label)}</label>`}).join("")}
            </div>
            <div class="adm-sys-sub-lbl" style="margin-top:4px;">🧪 ${e.t("Tester can View As","Tester देख सकता है")}</div>
            <div class="adm-sys-chip-grid">
              ${u.map(function(w){return`<label class="au-cap-chip"><input type="checkbox" data-portal-policy-tester="${e.escAttr(w.id)}" value="${e.escAttr(w.id)}" ${k.has(w.id)?"checked":""} />${e.esc(w.label)}</label>`}).join("")}
            </div>
            <div class="adm-sys-sticky-cta">
              <button type="button" class="btn btn-primary" id="btnPortalSaveViewAsPolicy">💾 ${e.t("Save Policy","नीति सहेजें")}</button>
              ${t.portalPolicyStatus?`<span class="adm-sys-status-msg">${e.esc(t.portalPolicyStatus)}</span>`:""}
            </div>
          </div>
          ${(()=>{const _defCfg={allowImages:!0,maxPhotosPerDay:5,msgTimerHours:24,cooldownSec:5,editWindowMin:15,maxReportHide:2,skinFilterEnabled:!0,allowEditDelete:!0,readOnlyMode:!1},_cc=(()=>{try{return Object.assign({},_defCfg,JSON.parse(localStorage.getItem("abhyasos.communityConfig.v1")||"{}"))}catch(_e){return _defCfg}})();return`
          <div class="adm-lt-card" style="margin-top:12px;">
            <div class="adm-sys-head-row">
              <div class="adm-lt-sec-head">💬 ${e.t("Community Controls & Limits","कम्युनिटी नियंत्रण व सीमाएँ")}</div>
              <button type="button" class="btn btn-sm adm-sys-btn-sm" id="btnAdminResetCommCfg">↺ ${e.t("Defaults","डिफ़ॉल्ट")}</button>
            </div>
            <div class="adm-lt-grid2">
              <label class="adm-lt-field"><span>${e.t("Photo Limit / User / Day","फोटो सीमा / छात्र / दिन")}</span>
                <select id="admCommMaxPhotos">
                  ${[0,1,3,5,10,20].map(v=>`<option value="${v}" ${Number(_cc.maxPhotosPerDay)===v?"selected":""}>${v===0?e.t("Off (0)","बंद (0)"):v+" / day"}</option>`).join("")}
                </select>
              </label>
              <label class="adm-lt-field"><span>${e.t("Message Auto-Delete Timer","मैसेज ऑटो-डिलीट टाइमर")}</span>
                <select id="admCommMsgTimer">
                  ${[[0,"Never (Off)"],[1,"1 Hour"],[6,"6 Hours"],[24,"24 Hours"],[72,"3 Days"],[168,"7 Days"]].map(p=>`<option value="${p[0]}" ${Number(_cc.msgTimerHours)===p[0]?"selected":""}>${p[1]}</option>`).join("")}
                </select>
              </label>
              <label class="adm-lt-field"><span>${e.t("Slow-Mode Cooldown","मैसेज कूलडाउन (Slow-mode)")}</span>
                <select id="admCommCooldown">
                  ${[[0,"Off"],[5,"5 sec"],[10,"10 sec"],[30,"30 sec"],[60,"60 sec"]].map(p=>`<option value="${p[0]}" ${Number(_cc.cooldownSec)===p[0]?"selected":""}>${p[1]}</option>`).join("")}
                </select>
              </label>
              <label class="adm-lt-field"><span>${e.t("Edit / Delete Window","एडिट / डिलीट समय सीमा")}</span>
                <select id="admCommEditWin">
                  ${[[5,"5 min"],[15,"15 min"],[60,"60 min"],[0,"Always"]].map(p=>`<option value="${p[0]}" ${Number(_cc.editWindowMin)===p[0]?"selected":""}>${p[1]}</option>`).join("")}
                </select>
              </label>
              <label class="adm-lt-field"><span>${e.t("Auto-Hide Report Threshold","रिपोर्ट पर ऑटो-हाइड")}</span>
                <select id="admCommReportThr">
                  ${[1,2,3,5].map(v=>`<option value="${v}" ${Number(_cc.maxReportHide)===v?"selected":""}>${v} ${e.t("reports","रिपोर्ट")}</option>`).join("")}
                </select>
              </label>
            </div>
            <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-top:8px;">
              <label class="adm-sys-theme-pill ${_cc.allowImages!==!1?"is-on":""}"><input type="checkbox" id="admCommAllowImg" ${_cc.allowImages!==!1?"checked":""} /> 📷 ${e.t("Allow Photos","फ़ोटो अनुमति")}</label>
              <label class="adm-sys-theme-pill ${_cc.skinFilterEnabled!==!1?"is-on":""}"><input type="checkbox" id="admCommSkinFilter" ${_cc.skinFilterEnabled!==!1?"checked":""} /> 🛡 ${e.t("Face/Skin Filter","फ़ेस/स्किन फ़िल्टर")}</label>
              <label class="adm-sys-theme-pill ${_cc.allowEditDelete!==!1?"is-on":""}"><input type="checkbox" id="admCommAllowEdit" ${_cc.allowEditDelete!==!1?"checked":""} /> ✎ ${e.t("Edit & Delete","एडिट व डिलीट")}</label>
              <label class="adm-sys-theme-pill ${_cc.readOnlyMode?"is-on":""}"><input type="checkbox" id="admCommReadOnly" ${_cc.readOnlyMode?"checked":""} /> 🔒 ${e.t("Read-Only Lock","केवल पढ़ें लॉक")}</label>
            </div>
            <div class="adm-sys-sticky-cta">
              <button type="button" class="btn btn-primary" id="btnAdminSaveCommCfg">💾 ${e.t("Save Community Rules","कम्युनिटी नियम सेव करें")}</button>
            </div>
          </div>
          <div class="adm-lt-card" style="margin-top:12px;">
            <div class="adm-sys-head-row">
              <div class="adm-lt-sec-head">✈️ ${e.t("Telegram Multi-Bot Media Pool","टेलीग्राम मल्टी-बॉट मीडिया पूल")}</div>
              <button type="button" class="btn btn-sm adm-sys-btn-sm" id="btnAdminCheckTgPool">↻ ${e.t("Check Status","स्टेटस देखें")}</button>
            </div>
            <div style="font-size:11.5px;color:#94a3b8;line-height:1.45;margin-bottom:8px;">
              ${e.t("Bot tokens live strictly inside server .env (TELEGRAM_MEDIA_BOTS). Images load-balance round-robin across channels with 429 failover and token-safe /api/v1/media/tg/ proxy.","बॉट टोकन केवल सर्वर .env (TELEGRAM_MEDIA_BOTS) में सुरक्षित रहते हैं। फ़ोटो मल्टीपल चैनलों में राउंड-रॉबिन से लोड-बैलेंस होकर सुरक्षित प्रॉक्सी से लोड होती हैं।")}
            </div>
            <div id="admTgPoolStatusBox" style="font-size:11.5px;color:#cbd5e1;padding:8px 10px;border-radius:10px;border:1px solid rgba(148,163,184,.18);background:rgba(148,163,184,.04);">
              ${e.t("Tap 'Check Status' to inspect active bots & channels (tokens masked).","सक्रिय बॉट्स व चैनलों की स्थिति देखने के लिए 'स्टेटस देखें' पर टैप करें।")}
            </div>
          </div>`})()}
        </div>
      `}else if(t.portalAdminTab==="auth"){const r=t.portalAuthSettings||e.DEFAULT_PORTAL_AUTH_SETTINGS,s=t.portalWaCloudConfig||{},_aOn=(r.googleAuthEnabled!==!1?1:0)+(r.emailAuthEnabled!==!1?1:0)+(r.whatsappOtpEnabled?1:0)+(r.phoneSmsEnabled!==!1?1:0),_waOn=!!r.whatsappOtpEnabled,_clOn=!!s.enabled,sw=(id,ico,lbl,desc,chk)=>`<label class="adm-sw-row"><span class="adm-sw-ico">${ico}</span><span class="adm-sw-copy"><strong>${lbl}</strong><small>${desc}</small></span><span class="adm-sw-ctrl"><input type="checkbox" id="${id}" ${chk?"checked":""} /><span class="adm-sw-track"></span></span></label>`;f=`
        <div class="adm-lt-kpis">
          <div class="adm-lt-kpi is-ok"><strong>${_aOn}/4</strong><small>${e.t("Auth Methods","लॉगिन मेथड")}</small></div>
          <div class="adm-lt-kpi ${_waOn?"is-ok":""}"><strong style="color:${_waOn?"#34d399":"var(--muted)"}">${_waOn?"ON":"OFF"}</strong><small>WhatsApp OTP</small></div>
          <div class="adm-lt-kpi ${_clOn?"is-ok":""}"><strong style="color:${_clOn?"#38bdf8":"var(--muted)"}">${_clOn?"ON":"OFF"}</strong><small>Cloud API</small></div>
        </div>
        <div class="adm-lt-card">
          <div class="adm-sys-head-row">
            <div class="adm-lt-sec-head">🔐 ${e.t("Login Gateways","लॉगिन गेटवे")}</div>
            <span class="adm-sys-badge is-blue">auth_settings</span>
          </div>
          <div class="adm-sys-list">
            ${sw("chkAdminAuthGoogle","🇬","Google Sign-In",e.t("One-tap Google OAuth login","वन-टैप गूगल लॉगिन"),r.googleAuthEnabled!==!1)}
            ${sw("chkAdminAuthEmail","✉️","Email & Password",e.t("Classic email authentication","ईमेल और पासवर्ड लॉगिन"),r.emailAuthEnabled!==!1)}
            ${sw("chkAdminAuthWa","💬","WhatsApp OTP",e.t("Deliver login OTP on WhatsApp","व्हाट्सऐप पर OTP भेजें"),!!r.whatsappOtpEnabled)}
            ${sw("chkAdminAuthSms","📱","Phone SMS OTP",e.t("Carrier SMS OTP fallback","मोबाइल SMS OTP लॉगिन"),r.phoneSmsEnabled!==!1)}
          </div>
        </div>
        <div class="adm-lt-card">
          <div class="adm-lt-sec-head">💬 ${e.t("WhatsApp OTP Provider","व्हाट्सऐप OTP प्रोवाइडर")}</div>
          <div class="adm-lt-grid2">
            <label class="adm-lt-field"><span>${e.t("Provider","प्रोवाइडर")}</span>
              <select id="selAdminAuthWaProvider">
                <option value="meta_cloud_api" ${r.whatsappProvider==="meta_cloud_api"?"selected":""}>Meta Cloud API</option>
                <option value="webhook" ${r.whatsappProvider==="webhook"?"selected":""}>Webhook (Server)</option>
              </select>
            </label>
            <label class="adm-lt-field"><span>Phone Number ID</span><input type="text" id="inpAdminAuthWaPhoneId" value="${e.escAttr(r.whatsappPhoneNumberId||"")}" placeholder="e.g. 1029384756" /></label>
            <label class="adm-lt-field adm-sys-field-full"><span>OTP Template</span><input type="text" id="inpAdminAuthWaTpl" value="${e.escAttr(r.whatsappTemplateName||"abhyasos_otp_verify")}" /></label>
            <label class="adm-lt-field adm-sys-field-full"><span>Webhook URL</span><input type="text" id="inpAdminAuthWaWebhook" value="${e.escAttr(r.whatsappWebhookUrl||"")}" placeholder="https://..." /></label>
          </div>
          <div class="adm-sys-sticky-cta">
            <button type="button" class="btn btn-primary" id="btnPortalAdminSaveAuthSettings">💾 ${e.t("Save auth_settings","Auth सेटिंग्स सेव करें")}</button>
            ${t.portalAdminAuthStatus?`<span class="adm-sys-status-msg">${e.esc(t.portalAdminAuthStatus)}</span>`:""}
          </div>
        </div>
        <div class="adm-lt-card">
          <div class="adm-sys-head-row">
            <div class="adm-lt-sec-head">☁️ ${e.t("Meta WhatsApp Cloud API","Meta WhatsApp Cloud API")}</div>
            <span class="adm-sys-badge is-purple">whatsapp_cloud</span>
          </div>
          ${sw("chkAdminWaCloudEnabled","⚡",e.t("Enable Cloud API Delivery","Cloud API चालू करें"),e.t("Send OTP via Meta Graph API","Meta Graph API से OTP भेजें"),!!s.enabled)}
          <div class="adm-lt-grid2">
            <label class="adm-lt-field"><span>Phone Number ID</span><input type="text" id="inpAdminWaCloudPhoneId" value="${e.escAttr(s.phoneNumberId||"")}" /></label>
            <label class="adm-lt-field"><span>WABA ID</span><input type="text" id="inpAdminWaCloudWabaId" value="${e.escAttr(s.whatsappBusinessAccountId||"")}" /></label>
            <label class="adm-lt-field adm-sys-field-full"><span>Access Token</span><input type="password" id="inpAdminWaCloudToken" value="${e.escAttr(s.accessToken||"")}" autocomplete="off" placeholder="EAAG..." /></label>
            <label class="adm-lt-field adm-sys-field-full"><span>Template Name</span><input type="text" id="inpAdminWaCloudTpl" value="${e.escAttr(s.templateName||"abhyasos_otp")}" /></label>
          </div>
          <div class="adm-sys-sticky-cta">
            <button type="button" class="btn btn-primary" id="btnPortalAdminSaveWaCloud">💾 ${e.t("Save whatsapp_cloud","Cloud OTP सेव करें")}</button>
            ${t.portalAdminWaCloudStatus?`<span class="adm-sys-status-msg">${e.esc(t.portalAdminWaCloudStatus)}</span>`:""}
          </div>
        </div>
      `}else if(t.portalAdminTab==="updates"){const r=e.getPortalUpdateRouterConfig()||{globalOemRouterEnabled:!1,stores:{}},s=r.stores||{},y=[{k:"vivo",ico:"📱",label:"Vivo / iQOO V-Appstore",pkg:"com.bbk.appstore"},{k:"xiaomi",ico:"🟠",label:"Xiaomi / Redmi GetApps",pkg:"com.xiaomi.mipicks"},{k:"samsung",ico:"🌌",label:"Samsung Galaxy Store",pkg:"com.sec.android.app.samsungapps"},{k:"oppo_realme_oneplus",ico:"🟢",label:"Oppo / Realme / OnePlus",pkg:"com.heytap.market"},{k:"indus",ico:"🇮🇳",label:"Indus Appstore",pkg:"com.indus.appstore"}],_pubCnt=y.filter(u=>!!(s[u.k]&&s[u.k].published)).length,_gOn=!!r.globalOemRouterEnabled;f=`
        <div class="adm-lt-kpis">
          <div class="adm-lt-kpi ${_gOn?"is-ok":""}"><strong style="color:${_gOn?"#34d399":"var(--muted)"}">${_gOn?"ON":"OFF"}</strong><small>${e.t("Router","राउटर")}</small></div>
          <div class="adm-lt-kpi is-scheduled"><strong>${_pubCnt}/${y.length}</strong><small>${e.t("Published","प्रकाशित")}</small></div>
          <div class="adm-lt-kpi"><strong>${y.length}</strong><small>${e.t("OEM Stores","स्टोर्स")}</small></div>
        </div>
        <div class="adm-lt-card">
          <div class="adm-sys-head-row">
            <div class="adm-lt-sec-head">🏪 ${e.t("OEM Store & Update Router","OEM अपडेट राउटर")}</div>
            <span class="adm-sys-badge is-blue">update_router</span>
          </div>
          <label class="adm-sw-row" style="border-bottom:0;padding-bottom:2px;">
            <span class="adm-sw-ico">🚀</span>
            <span class="adm-sw-copy">
              <strong>${e.t("Enable Global OEM Router","ग्लोबल OEM राउटर चालू करें")}</strong>
              <small>${e.t("Route users to their device app store for updates","यूज़र को डिवाइस के ऐप स्टोर पर भेजें")}</small>
            </span>
            <span class="adm-sw-ctrl"><input type="checkbox" id="chkAdminOemRouterGlobal" ${_gOn?"checked":""} /><span class="adm-sw-track"></span></span>
          </label>
        </div>
        <div class="adm-lt-list">
          ${y.map(function(u){const P=s[u.k]||{},isPub=!!P.published;return`<div class="adm-sys-store-card ${isPub?"is-on":""}">
              <label class="adm-sw-row adm-sys-store-head">
                <span class="adm-sw-ico">${u.ico}</span>
                <span class="adm-sw-copy">
                  <strong>${e.esc(u.label)}</strong>
                  <small>${isPub?e.t("Published","लाइव"):e.t("Inactive","बंद")} · ${e.esc(P.latestVersion||"v—")}</small>
                </span>
                <span class="adm-sw-ctrl"><input type="checkbox" data-admin-oem-pub="${e.escAttr(u.k)}" ${isPub?"checked":""} /><span class="adm-sw-track"></span></span>
              </label>
              <div class="adm-lt-grid2">
                <label class="adm-lt-field"><span>Package</span><input type="text" data-admin-oem-pkg="${e.escAttr(u.k)}" value="${e.escAttr(P.packageName||u.pkg)}" placeholder="Package" /></label>
                <label class="adm-lt-field"><span>Version</span><input type="text" data-admin-oem-ver="${e.escAttr(u.k)}" value="${e.escAttr(P.latestVersion||"")}" placeholder="e.g. 2.4.0" /></label>
                <label class="adm-lt-field adm-sys-field-full"><span>Store URL</span><input type="text" data-admin-oem-url="${e.escAttr(u.k)}" value="${e.escAttr(P.url||"market://details?id=com.abhyasos.prep")}" placeholder="market://details?id=..." /></label>
              </div>
            </div>`}).join("")}
        </div>
        <div class="adm-sys-sticky-cta" style="margin-top:10px;">
          <button type="button" class="btn btn-primary" id="btnPortalAdminSaveRouter">🚀 ${e.t("Save Update Router","अपडेट राउटर सेव करें")}</button>
          <button type="button" class="btn" id="btnPortalAdminDownloadRouter">📥 JSON</button>
          ${t.portalAdminRouterStatus?`<span class="adm-sys-status-msg">${e.esc(t.portalAdminRouterStatus)}</span>`:""}
        </div>
      `}else if(t.portalAdminTab==="uninstall"){const l=t.portalAdminData.uninstallRequests||[],_uPend=l.filter(r=>String(r.status||"requested")==="requested").length,_uApp=l.filter(r=>String(r.status||"")==="approved").length;f=`
        <div class="au-shell">
          <div class="adm-lt-kpis">
            <div class="adm-lt-kpi ${_uPend>0?"is-sched":""}"><strong>${_uPend}</strong><span>${e.t("Pending","लंबित")}</span></div>
            <div class="adm-lt-kpi is-ok"><strong>${_uApp}</strong><span>${e.t("Approved","स्वीकृत")}</span></div>
            <div class="adm-lt-kpi"><strong>${l.length}</strong><span>${e.t("Total","कुल")}</span></div>
          </div>
          <div class="adm-sys-head-row" style="padding:0 2px;">
            <div class="adm-lt-sec-head">🔒 ${e.t("Uninstall Approval Queue","अनइंस्टॉल स्वीकृति कतार")}</div>
            <button type="button" class="btn btn-sm adm-sys-btn-sm" id="btnPortalAdminRefreshUninstall">↻ ${e.t("Refresh","रीफ़्रेश")}</button>
          </div>
          ${t.portalAdminUninstallStatus?`<div class="adm-sys-status-msg">${e.esc(t.portalAdminUninstallStatus)}</div>`:""}
          ${(()=>{t._admExpData.uninstall=l;const _unPg=_pgSlice(l,"uninstall",25),_unRows=_unPg.items,_unSel=t.portalAdminUnSelected||{},_unSelIds=Object.keys(_unSel).filter(id=>_unSel[id]),_unAllSel=_unRows.length>0&&_unRows.every(r=>!!_unSel[String(r.uid||r._docId||"")]);return`${_pgBar("uninstall",_unPg)}${_unRows.length?`<div class="adm-selall-strip">
            <label class="adm-selall-lbl"><input type="checkbox" class="adm-chk" id="chkUnSelectAll" ${_unAllSel?"checked":""} /><span>${e.t("Select all on page","पेज के सभी चुनें")} (${_unRows.length})</span></label>
          </div>`:""}
          ${_unSelIds.length?`<div class="adm-bulk-bar" style="margin-bottom:0;">
            <span class="adm-bulk-cnt">${_unSelIds.length} ${e.t("selected","चयनित")}</span>
            <div class="adm-bulk-actions">
              <button type="button" class="btn btn-sm adm-bulk-btn is-ok" data-un-bulk="approve">✅ ${e.t("Approve","स्वीकृत")}</button>
              <button type="button" class="btn btn-sm adm-bulk-btn is-rose" data-un-bulk="reject">✕ ${e.t("Reject","अस्वीकार")}</button>
              <button type="button" class="btn btn-sm adm-bulk-btn" data-un-bulk="export">⤓ ${e.t("Export","एक्सपोर्ट")}</button>
              <button type="button" class="btn btn-sm adm-bulk-btn" data-un-bulk="clear">✕</button>
            </div>
          </div>`:""}
          <div class="au-user-list">
            ${_unRows.map(function(r){const s=String(r.uid||r._docId||""),isSel=!!_unSel[s],y=String(r.status||"requested"),stCls=y==="approved"?"is-ok":y==="rejected"?"is-muted":"",bCls=y==="approved"?"is-ok":y==="rejected"?"is-rose":"is-amber";return`<div class="au-req-card ${stCls} ${isSel?"is-selected":""}">
                <div class="adm-sys-audit-top">
                  <div style="display:flex;align-items:center;gap:8px;min-width:0;">
                    <input type="checkbox" class="adm-chk" data-un-chk="${e.escAttr(s)}" ${isSel?"checked":""} />
                    <strong style="font-size:13px;color:var(--ink);">${e.esc(r.studentName||s)}</strong>
                  </div>
                  <span class="adm-sys-badge ${bCls}">${e.esc(y)}</span>
                </div>
                <div class="au-req-meta">
                  <span class="aq-id-chip">${e.esc(s)}</span>
                  ${r.email?`<span>${e.esc(r.email)}</span>`:""}
                  ${r.examTrack?`<span class="adm-sys-badge is-blue">${e.esc(r.examTrack)}</span>`:""}
                  ${r.progressPercent!=null?`<span>${e.esc(String(r.progressPercent))}%</span>`:""}
                </div>
                ${r.reason?`<div class="au-reason-box">💬 ${e.esc(r.reason)}</div>`:""}
                <div class="au-req-actions">
                  <button type="button" class="btn au-btn-ok" data-admin-uninstall-approve="${e.escAttr(s)}">✅ ${e.t("Approve Release","स्वीकृत करें")}</button>
                  <button type="button" class="btn au-btn-danger" data-admin-uninstall-reject="${e.escAttr(s)}">✕ ${e.t("Reject","अस्वीकार")}</button>
                </div>
              </div>`}).join("")||`<div class="adm-qempty-card"><div class="adm-qempty-ico">🔒</div><strong>${e.t("No uninstall requests","कोई अनइंस्टॉल अनुरोध नहीं")}</strong><small>${e.t("All student devices are currently locked safely.","सभी छात्र डिवाइस सुरक्षित हैं।")}</small></div>`}
          </div>`})()}
        </div>
      `}else if(t.portalAdminTab==="deletions"){const l=Array.isArray(t.portalAdminData.deletionRequests)?t.portalAdminData.deletionRequests:[],_dPend=l.filter(r=>!["completed","rejected"].includes(String(r.status||"requested"))).length,_dDone=l.filter(r=>String(r.status||"")==="completed").length,_dRej=l.filter(r=>String(r.status||"")==="rejected").length;f=`
        <div class="au-shell">
          <div class="adm-lt-kpis">
            <div class="adm-lt-kpi ${_dPend>0?"is-live":""}"><strong>${_dPend}</strong><span>${e.t("Pending","लंबित")}</span></div>
            <div class="adm-lt-kpi is-ok"><strong>${_dDone}</strong><span>${e.t("Deleted","पूर्ण")}</span></div>
            <div class="adm-lt-kpi"><strong>${_dRej}</strong><span>${e.t("Rejected","अस्वीकृत")}</span></div>
          </div>
          <div class="au-warn-banner">⚠️ ${e.t("Cascade order: subcollections → roster → showcase → public_notes → uninstall_requests → users/{uid}.","क्रम से हटाया जाएगा: सब-कलेक्शन → रोस्टर → शोकेस → पब्लिक नोट्स → अनइंस्टॉल → users/{uid}।")}</div>
          ${t.portalAdminDeletionStatus?`<div class="adm-sys-status-msg">${e.esc(t.portalAdminDeletionStatus)}</div>`:""}
          ${(()=>{t._admExpData.deletions=l;const _dlPg=_pgSlice(l,"deletions",25),_dlRows=_dlPg.items,_dlSel=t.portalAdminDelSelected||{},_dlSelIds=Object.keys(_dlSel).filter(id=>_dlSel[id]),_dlAllSel=_dlRows.length>0&&_dlRows.every(r=>!!_dlSel[String(r.uid||r._docId||"")]);return`${_pgBar("deletions",_dlPg)}${_dlRows.length?`<div class="adm-selall-strip">
            <label class="adm-selall-lbl"><input type="checkbox" class="adm-chk" id="chkDelSelectAll" ${_dlAllSel?"checked":""} /><span>${e.t("Select all on page","पेज के सभी चुनें")} (${_dlRows.length})</span></label>
          </div>`:""}
          ${_dlSelIds.length?`<div class="adm-bulk-bar" style="margin-bottom:0;">
            <span class="adm-bulk-cnt">${_dlSelIds.length} ${e.t("selected","चयनित")}</span>
            <div class="adm-bulk-actions">
              <button type="button" class="btn btn-sm adm-bulk-btn is-rose" data-del-bulk="reject">✕ ${e.t("Reject","अस्वीकार")}</button>
              <button type="button" class="btn btn-sm adm-bulk-btn" data-del-bulk="export">⤓ ${e.t("Export","एक्सपोर्ट")}</button>
              <button type="button" class="btn btn-sm adm-bulk-btn" data-del-bulk="clear">✕</button>
            </div>
          </div>`:""}
          <div class="au-user-list">
            ${_dlRows.map(function(r){const s=String(r.uid||r._docId||""),isSel=!!_dlSel[s],y=String(r.status||"requested"),u=y==="completed"||y==="rejected",P=t.portalAdminDeletionBusyUid===s,stCls=y==="completed"?"is-ok":y==="rejected"?"is-muted":"is-danger",bCls=y==="completed"?"is-ok":y==="rejected"?"is-blue":"is-rose";return`<div class="au-req-card ${stCls} ${isSel?"is-selected":""}">
                <div class="adm-sys-audit-top">
                  <div style="display:flex;align-items:center;gap:8px;min-width:0;">
                    <input type="checkbox" class="adm-chk" data-del-chk="${e.escAttr(s)}" ${isSel?"checked":""} />
                    <strong style="font-size:13px;color:var(--ink);">${e.esc(r.name||r.email||s)}</strong>
                  </div>
                  <span class="adm-sys-badge ${bCls}">${e.esc(y.toUpperCase())}</span>
                </div>
                <div class="au-req-meta">
                  <span class="aq-id-chip">${e.esc(s)}</span>
                  ${r.email?`<span>${e.esc(r.email)}</span>`:""}
                </div>
                ${u?"":`<div class="au-req-actions">
                  <button type="button" class="btn au-btn-danger" data-portal-process-deletion="${e.escAttr(s)}" ${P?"disabled":""}>${P?"⏳ …":"🗑️ "+e.t("Process Delete","डिलीट पूरा करें")}</button>
                  <button type="button" class="btn" data-portal-reject-deletion="${e.escAttr(s)}" ${P?"disabled":""}>${e.t("Reject","अस्वीकार")}</button>
                </div>`}
              </div>`}).join("")||`<div class="adm-qempty-card"><div class="adm-qempty-ico">🗑️</div><strong>${e.t("No deletion requests","कोई डेटा डिलीट अनुरोध नहीं")}</strong><small>${e.t("GDPR / student data removal requests will appear here.","डेटा हटाने के अनुरोध यहाँ दिखेंगे।")}</small></div>`}
          </div>`})()}
        </div>
      `}else if(t.portalAdminTab==="audit"){const l=Array.isArray(t.portalAdminData.auditLogs)?t.portalAdminData.auditLogs:[];t._admExpData.audit=l;const _aPg=_pgSlice(l,"audit",25),_aList=_aPg.items,_aUniq=new Set(l.map(r=>String(r.action||"").toLowerCase()).filter(Boolean)).size,_aLast=l[0]?String(l[0].timestampIso||l[0].timestamp||"").slice(5,16).replace("T"," "):"—";f=`
        <div class="adm-lt-kpis">
          <div class="adm-lt-kpi is-ok"><strong>${l.length}</strong><small>${e.t("Entries","प्रविष्टि")}</small></div>
          <div class="adm-lt-kpi is-scheduled"><strong>${_aUniq}</strong><small>${e.t("Actions","कार्य प्रकार")}</small></div>
          <div class="adm-lt-kpi"><strong style="font-size:12px">${e.esc(_aLast||"—")}</strong><small>${e.t("Latest","नवीनतम")}</small></div>
        </div>
        <div class="adm-lt-card">
          <div class="adm-sys-head-row">
            <div class="adm-lt-sec-head">📜 ${e.t("Immutable Audit Log","ऑडिट लॉग")}</div>
            <span class="adm-sys-badge is-blue">admin_audit</span>
          </div>
          <input type="search" class="adm-sys-inp-full" id="inpAdminAuditFilter" placeholder="${e.t("Filter by action, actor or target...","कार्य, ईमेल या टारगेट से खोजें...")}" />
        </div>
        ${_pgBar("audit",_aPg)}
        <div class="adm-lt-list" id="admAuditLogList">
          ${_aList.map(function(r){const ts=String(r.timestampIso||r.timestamp||"").slice(0,19).replace("T"," "),act=String(r.action||"action"),al=act.toLowerCase(),cls=al.includes("del")||al.includes("ban")||al.includes("fail")?"is-danger":al.includes("auth")?"is-auth":al.includes("save")||al.includes("pub")||al.includes("approve")?"is-ok":"",bCls=cls==="is-danger"?"is-rose":cls==="is-auth"?"is-purple":cls==="is-ok"?"is-ok":"is-blue",actor=String(r.actorEmail||r.actorUid||"").trim(),tgt=String(r.target||"").trim(),bef=r.before!=null&&String(r.before).trim()!==""?String(r.before):"",aft=r.after!=null&&String(r.after).trim()!==""?String(r.after):"",hay=e.esc((act+" "+actor+" "+tgt+" "+bef+" "+aft).toLowerCase());return`<div class="adm-sys-audit-card ${cls}" data-audit-hay="${hay}">
              <div class="adm-sys-audit-top">
                <span class="adm-sys-badge ${bCls}">${e.esc(act)}</span>
                <span class="adm-sys-audit-time">${e.esc(ts||"—")}</span>
              </div>
              ${actor||tgt?`<div class="adm-sys-audit-actor">${actor?`<span>👤 ${e.esc(actor)}</span>`:""}${tgt?`<code class="adm-q-id">${e.esc(tgt)}</code>`:""}</div>`:""}
              ${bef||aft?`<div class="adm-sys-audit-diff"><span>${e.esc(bef||"—")}</span><span>→</span><strong>${e.esc(aft||"—")}</strong></div>`:""}
            </div>`}).join("")||`<div class="adm-qempty-card"><div class="adm-qempty-ico">📜</div><strong>${e.t("No audit entries yet","अभी कोई ऑडिट प्रविष्टि नहीं है")}</strong><small>${e.t("Admin changes will appear here automatically.","एडमिन द्वारा किए गए बदलाव यहाँ अपने आप दिखेंगे।")}</small></div>`}
        </div>
      `}else{const _cOpen=i.filter(r=>String(r.status||"open")!=="resolved").length,_cRes=i.length-_cOpen;f=`
        <div class="adm-lt-kpis">
          <div class="adm-lt-kpi ${_cOpen>0?"is-live":""}"><strong style="color:${_cOpen>0?"#fb7185":"var(--muted)"}">${_cOpen}</strong><small>${e.t("Open","सक्रिय")}</small></div>
          <div class="adm-lt-kpi is-ok"><strong>${_cRes}</strong><small>${e.t("Resolved","हल")}</small></div>
          <div class="adm-lt-kpi"><strong>${i.length}</strong><small>${e.t("Total","कुल")}</small></div>
        </div>
        <div class="adm-lt-card">
          <div class="adm-lt-sec-head">📢 ${e.t("Broadcast Announcement","सभी यूज़र्स को सूचना भेजें")}</div>
          <label class="adm-lt-field"><span>${e.t("Title","शीर्षक")}</span><input type="text" id="adminBcTitle" placeholder="${e.t("e.g. Sunday Mega Test Live!","जैसे: रविवार मेगा टेस्ट लाइव!")}" /></label>
          <label class="adm-lt-field"><span>${e.t("Message","संदेश")}</span><textarea id="adminBcMsg" class="adm-sys-ta" rows="2" placeholder="${e.t("Message for all students...","सभी छात्रों के लिए संदेश...")}"></textarea></label>
          <div class="adm-sys-sticky-cta">
            <button type="button" class="btn btn-primary" id="btnAdminPushBc">📢 ${e.t("Push Notice","सूचना भेजें")}</button>
            <button type="button" class="btn" id="btnAdminClearBc">🔕 ${e.t("Clear","हटाएँ")}</button>
          </div>
        </div>
        <div class="adm-sys-head-row" style="margin:10px 2px 6px;">
          <div class="adm-lt-list-head" style="margin:0;">🐞 ${e.t("Crash Reports","क्रैश रिपोर्ट")} (${i.length})</div>
          <div class="adm-sys-filter-chips">
            <button type="button" class="adm-qclass-pill is-active" data-crash-filter="all">${e.t("All","सभी")}</button>
            <button type="button" class="adm-qclass-pill" data-crash-filter="open">${e.t("Open","सक्रिय")}</button>
            <button type="button" class="adm-qclass-pill" data-crash-filter="resolved">${e.t("Resolved","हल")}</button>
          </div>
        </div>
        ${(()=>{t._admExpData.crashes=i;const _crPg=_pgSlice(i,"crashes",25),_crRows=_crPg.items,_crSel=t.portalAdminCrSelected||{},_crSelIds=Object.keys(_crSel).filter(id=>_crSel[id]),_crAllSel=_crRows.length>0&&_crRows.every(r=>!!_crSel[r._docId||r.id||""]);return`${_pgBar("crashes",_crPg)}${_crRows.length?`<div class="adm-selall-strip" style="margin-bottom:7px;">
          <label class="adm-selall-lbl"><input type="checkbox" class="adm-chk" id="chkCrSelectAll" ${_crAllSel?"checked":""} /><span>${e.t("Select all on page","पेज के सभी चुनें")} (${_crRows.length})</span></label>
        </div>`:""}
        ${_crSelIds.length?`<div class="adm-bulk-bar">
          <span class="adm-bulk-cnt">${_crSelIds.length} ${e.t("selected","चयनित")}</span>
          <div class="adm-bulk-actions">
            <button type="button" class="btn btn-sm adm-bulk-btn is-ok" data-cr-bulk="resolved">✓ ${e.t("Resolve","हल करें")}</button>
            <button type="button" class="btn btn-sm adm-bulk-btn is-amber" data-cr-bulk="open">↺ ${e.t("Reopen","खोलें")}</button>
            <button type="button" class="btn btn-sm adm-bulk-btn" data-cr-bulk="export">⤓ ${e.t("Export","एक्सपोर्ट")}</button>
            <button type="button" class="btn btn-sm adm-bulk-btn" data-cr-bulk="clear">✕</button>
          </div>
        </div>`:""}
        <div class="adm-lt-list" id="admCrashList">
          ${_crRows.map(function(r){const s=r._docId||r.id||"",isSel=!!_crSel[s],y=String(r.status||"open"),isRes=y==="resolved",u=isRes?"open":"resolved";return`<div class="adm-sys-crash-card ${isRes?"is-resolved":""} ${isSel?"is-selected":""}" data-crash-status="${isRes?"resolved":"open"}">
              <div class="adm-sys-audit-top">
                <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;">
                  <input type="checkbox" class="adm-chk" data-cr-chk="${e.escAttr(s)}" ${isSel?"checked":""} />
                  <span class="adm-sys-badge is-blue">${e.esc(r.platform||"android")}</span>
                  <span class="adm-sys-badge ${isRes?"is-ok":"is-rose"}">${isRes?e.t("Resolved","हल"):e.t("Open","सक्रिय")}</span>
                </div>
                <button type="button" class="btn btn-sm adm-sys-btn-sm ${isRes?"":"btn-primary"}" data-admin-crash-id="${e.escAttr(s)}" data-admin-crash-next="${u}">${isRes?e.t("Reopen","दोबारा खोलें"):"✓ "+e.t("Resolve","हल करें")}</button>
              </div>
              <div class="adm-sys-crash-msg">${e.esc(r.message||r.error||s)}</div>
            </div>`}).join("")||`<div class="adm-qempty-card"><div class="adm-qempty-ico">✅</div><strong>${e.t("No crash reports","कोई क्रैश रिपोर्ट नहीं")}</strong><small>${e.t("Everything looks healthy right now.","फिलहाल सब कुछ ठीक चल रहा है।")}</small></div>`}
        </div>`})()}
      `}const I=(t.portalAdminData.uninstallRequests||[]).filter(function(l){return String(l.status||"requested")==="requested"}).length;return`
      <div id="portalAdminBackdrop" class="adm-console-root" style="position:fixed;inset:0;z-index:1750;background:var(--bg);color:var(--ink);display:flex;flex-direction:column;width:100vw;height:100dvh;overflow:hidden;">
        ${(()=>{const curTab=t.portalAdminTab||"users",catOf={users:"users",roles:"users",uninstall:"users",deletions:"users",questions:"content",notes:"content",tests:"content",leaderboard:"content",features:"system",auth:"system",updates:"system",studio:"system",crashes:"system",audit:"system"},activeCat=catOf[curTab]||"users",titleMap={users:e.t("Users & Students","छात्र व यूज़र"),roles:e.t("Role Architect","रोल प्रबंधन"),uninstall:e.t("Uninstall Queue","अनइंस्टॉल कतार"),deletions:e.t("Deletion Requests","डिलीशन अनुरोध"),questions:e.t("Question Bank","प्रश्न बैंक"),notes:e.t("Notes & CMS","नोट्स व सामग्री"),tests:e.t("Live Tests","लाइव टेस्ट"),leaderboard:e.t("Leaderboard","लीडरबोर्ड"),features:e.t("Feature Flags","फ़ीचर नियंत्रण"),auth:e.t("Auth & OTP","लॉगिन व OTP"),updates:e.t("Update Router","अपडेट राउटर"),studio:e.t("Firebase Studio","Firebase स्टूडियो"),crashes:e.t("Crash Reports","क्रैश रिपोर्ट"),audit:e.t("Audit Log","ऑडिट लॉग")},subGroups={users:[["users","👥",e.t("Users","यूज़र्स")+" ("+g.length+")"],["roles","🎭",e.t("Roles","रोल्स")],["uninstall","🔒",e.t("Uninstall","अनइंस्टॉल")+(I?" ("+I+")":"")],["deletions","🗑️",e.t("Deletes","डिलीशन")]],content:[["questions","📚",e.t("Questions","प्रश्न")],["notes","📝",e.t("Notes","नोट्स")],["tests","🔴",e.t("Live","लाइव")],["leaderboard","🏆",e.t("Ranks","रैंकिंग")]],system:[["features","🧩",e.t("Flags","फ़्लैग्स")],["auth","🔐",e.t("Auth","लॉगिन")],["updates","🏪",e.t("Updates","अपडेट्स")],["studio","🔥",e.t("Studio","स्टूडियो")],["crashes","🐞",e.t("Crashes","क्रैश")+(i.length?" ("+i.length+")":"")],["audit","📜",e.t("Audit","ऑडिट")]]},curSub=subGroups[activeCat]||subGroups.users,drOpen=!!t.portalAdminDrawerOpen;return`
        <div class="adm-console-body-wrap">
          ${curTab!=="questions"&&curTab!=="notes"?`<div class="adm-corner-bar">
            <select class="adm-corner-sel" id="selAdmSectionDropdown" aria-label="${e.t("Select section","सेक्शन चुनें")}">
              ${curSub.map(it=>`<option value="${it[0]}" ${curTab===it[0]?"selected":""}>${it[1]} ${it[2]}</option>`).join("")}
            </select>
            <button type="button" class="btn btn-sm adm-corner-ref" id="btnPortalAdminRefresh" title="${e.t("Refresh","रीफ़्रेश")}">↻</button>
          </div>`:""}
          <main class="adm-console-main ${curTab==="questions"?"is-qmode":""}">
            <div style="max-width:960px;margin:0 auto;">
              ${t.portalAdminError?`<div style="margin-bottom:10px;padding:9px 12px;border-radius:10px;background:rgba(220,38,38,0.10);border:1px solid rgba(220,38,38,0.28);color:#dc2626;font-size:12px;font-weight:700;">${e.esc(t.portalAdminError)}</div>`:""}
              ${f}
            </div>
          </main>
        </div>
        <nav class="adm-bottom-bar adm-bbar-4" aria-label="${e.t("Admin Console Tabs","एडमिन कंसोल टैब")}">
          <button type="button" class="adm-bbar-item" data-adm-console-home="1"><span>🏠</span><small>${e.t("Home","होम")}</small></button>
          <button type="button" class="adm-bbar-item ${activeCat==="users"?"is-active":""}" data-adm-console-go="users"><span>👥</span><small>${e.t("Users","छात्र")}</small>${I>0?`<b class="adm-bbar-dot is-amber"></b>`:""}</button>
          <button type="button" class="adm-bbar-item ${activeCat==="content"?"is-active":""}" data-adm-console-go="questions"><span>📚</span><small>${e.t("Content","कंटेंट")}</small></button>
          <button type="button" class="adm-bbar-item ${activeCat==="system"?"is-active":""}" data-adm-console-go="features"><span>⚙️</span><small>${e.t("System","सिस्टम")}</small>${i.length>0?`<b class="adm-bbar-dot"></b>`:""}</button>
        </nav>`})()}
      </div>
    `}_sn(bt,"renderPortalAdminModalHtml");function lt(){const g=t.portalCommunityState.broadcastNotice,i=t.portalCommunityState.activeLiveEvent,h=Array.isArray(t.portalCommunityState.modularTests)?t.portalCommunityState.modularTests:[];let m="";g&&g.is_active&&(g.title||g.message)&&(m+=`<section class="community-broadcast-banner"><div style="font-size:18px;">📢</div><div style="flex:1;min-width:0;"><div style="font-weight:900;font-size:12.6px;">${e.esc(g.title||"Notice")}</div>${g.message?`<div style="font-size:11.4px;color:var(--muted);margin-top:2px;">${e.esc(g.message)}</div>`:""}</div></section>`);const x=e.loadSubjectsIndex();if(i&&i.is_active){const f=e.formatPortalLiveRemaining(i.ends_at),I=i.subject_id||"biology",l=x.find(u=>u.id===I)||e.subjectSummaryById(I),r=l?e.formatSubjectName(l):String(I).toUpperCase(),s=String(i.chapters_csv||"").split(",").map(u=>Number(u.trim())).filter(u=>Number.isFinite(u)&&u>0),y=s.length>0?s.length:(l&&l.chapterSummaries||[]).length;m+=`
        <section class="live-mega-banner">
          <div class="live-mega-head">
            <span class="live-mega-pulse">🔴 ${e.t("LIVE TEST NOW","अभी लाइव टेस्ट चालू")}</span>
            <span style="font-size:11px;font-weight:800;">⏱ ${Number(i.duration_minutes||60)} min${f?` · ${e.esc(f)}`:""}</span>
          </div>
          <div style="font-size:14px;font-weight:900;">${e.esc(i.title||"BSEB Live Test")}</div>
          <div style="font-size:11.2px;color:var(--muted);margin-top:2px;">${e.esc(r)} · ${y} ${e.t("Ch","अध्याय")} · ${e.t("All-Bihar Live Ranking","अखिल बिहार लाइव रैंक")}</div>
          <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:8px;">
            <button type="button" class="btn btn-primary btn-sm" id="btnPortalJoinLiveMega">🚀 ${e.t("Join Live Test Now","अभी लाइव टेस्ट शुरू करें")}</button>
            <button type="button" class="btn btn-sm" id="btnPortalMegaOpenSyllabus">📋 ${e.t("Test Syllabus","टेस्ट सिलेबस")}</button>
            <button type="button" class="btn btn-sm sb-live-btn" id="btnPortalReopenLivePopup">🔔 ${e.t("Live Alert","लाइव अलर्ट")}</button>
            ${t.portalGoogleAuth&&t.portalGoogleAuth.isAdmin?`<button type="button" class="btn btn-sm" id="btnPortalEndLiveMega">⏹ ${e.t("End","रोकें")}</button>`:""}
          </div>
        </section>
      `}return h.length>0&&(m+=`
        <section class="modular-tests-strip">
          <div style="font-weight:900;font-size:12.4px;">📅 ${e.t("Upcoming & Live Subject Tests","आगामी और लाइव विषय टेस्ट")} (${h.length})</div>
          <div class="modular-tests-list" style="display:flex;gap:10px;overflow-x:auto;scroll-snap-type:x mandatory;padding-bottom:6px;-webkit-overflow-scrolling:touch;">
            ${h.map(f=>`
              <div class="modular-test-card" style="flex:0 0 260px;scroll-snap-align:start;">
                <div style="min-width:0;flex:1;">
                  <div style="font-weight:800;font-size:12.4px;">${e.esc(f.title)}</div>
                  <div style="font-size:10.8px;color:var(--muted);">${e.esc(String(f.subject_id||"").toUpperCase())} · ${f.question_count||35} Qs · ${f.duration_minutes||45} min</div>
                </div>
                <button type="button" class="btn btn-sm btn-primary" data-p-launch-mod="${e.escAttr(f.id)}">▶ ${e.t("Start","शुरू")}</button>
              </div>
            `).join("")}
          </div>
        </section>
      `),m}_sn(lt,"renderPortalCommunityBannersHtml");function H(){if(!t.portalLiveSyllabusModalOpen)return"";const h=e.loadSubjectsIndex(),activeTab=t.portalSyllabusTab==="calendar"?"calendar":"syllabus",activeSubId=t.portalSyllabusActiveSub||(h.find(B=>B.id==="mathematics")?"mathematics":(t.boardSubId||t.countdownSubjectId||(h[0]&&h[0].id)||"mathematics")),x=h.find(B=>B.id===activeSubId)||(h.find(B=>B.id==="mathematics")||h[0]),subId=x?x.id:activeSubId,subName=x?e.formatSubjectName(x):String(subId).toUpperCase(),l=x&&x.chapterSummaries||[],s=e.loadCompletedChaptersMap(),y=l.length,u=l.filter(B=>s[`${subId}:${B.id}`]).length,pct=y>0?Math.round(u/y*100):0,is100=subId==="mathematics"||subId==="hindi"||subId==="english"||subId==="urdu"||(typeof e.isUrduSubjectPortal==="function"&&e.isUrduSubjectPortal(subId)),fullMarks=is100?100:70,pracMarks=is100?0:30,mcqCount=is100?100:70,mcqToAns=is100?50:35,shortCount=is100?30:20,shortToAns=is100?15:10,longCount=is100?8:6,longToAns=is100?4:3,units=x&&x.units||[],qMap=new Map(l.map(B=>[B.id,B])),timetable=[{date:"01 Feb 2027",day:e.t("Monday","सोमवार"),s1:{time:"09:30 AM – 12:45 PM",sub:e.t("Mathematics (Code: 110)","गणित (कोड: 110)"),stream:"I.Sc / I.A"},s2:{time:"01:45 PM – 05:00 PM",sub:e.t("Hindi (Code: 105)","हिंदी (कोड: 105)"),stream:"I.A / I.Sc"}},{date:"02 Feb 2027",day:e.t("Tuesday","मंगलवार"),s1:{time:"09:30 AM – 12:45 PM",sub:e.t("Physics (Code: 117)","भौतिकी (कोड: 117)"),stream:"I.Sc"},s2:{time:"01:45 PM – 05:00 PM",sub:e.t("English (Code: 106)","अंग्रेज़ी (कोड: 106)"),stream:"I.A / I.Com"}},{date:"03 Feb 2027",day:e.t("Wednesday","बुधवार"),s1:{time:"09:30 AM – 12:45 PM",sub:e.t("Chemistry (Code: 118)","रसायन शास्त्र (कोड: 118)"),stream:"I.Sc"},s2:{time:"01:45 PM – 05:00 PM",sub:e.t("Geography / Foundation","भूगोल / वोकेशनल"),stream:"I.A / Voc"}},{date:"04 Feb 2027",day:e.t("Thursday","गुरुवार"),s1:{time:"09:30 AM – 12:45 PM",sub:e.t("Biology (Code: 119)","जीव विज्ञान (कोड: 119)"),stream:"I.Sc"},s2:{time:"01:45 PM – 05:00 PM",sub:e.t("History (Code: 321)","इतिहास (कोड: 321)"),stream:"I.A"}},{date:"05 Feb 2027",day:e.t("Friday","शुक्रवार"),s1:{time:"09:30 AM – 12:45 PM",sub:e.t("English (Code: 105/205)","अंग्रेज़ी (I.Sc / I.Com)"),stream:"I.Sc / I.Com"},s2:{time:"01:45 PM – 05:00 PM",sub:e.t("Economics (Code: 219/326)","अर्थशास्त्र"),stream:"I.A / I.Com"}},{date:"06 Feb 2027",day:e.t("Saturday","शनिवार"),s1:{time:"09:30 AM – 12:45 PM",sub:e.t("Language (Urdu / Maithili / Sanskrit)","मातृभाषा (उर्दू/मैथिली/संस्कृत)"),stream:"All"},s2:{time:"01:45 PM – 05:00 PM",sub:e.t("Political Science (Code: 322)","राजनीति विज्ञान"),stream:"I.A"}},{date:"08 Feb 2027",day:e.t("Monday","सोमवार"),s1:{time:"09:30 AM – 12:45 PM",sub:e.t("Agriculture / Music","कृषि / संगीत"),stream:"I.Sc / I.A"},s2:{time:"01:45 PM – 05:00 PM",sub:e.t("Sociology / Philosophy","समाजशास्त्र / दर्शनशास्त्र"),stream:"I.A"}}];return`
      <div class="onboarding-backdrop" id="portalLiveSyllabusBackdrop">
        <div class="onboarding-modal live-syl-modal-card" style="max-width:580px;max-height:88vh;display:flex;flex-direction:column;">
          <div style="display:flex;align-items:flex-start;justify-content:space-between;gap:10px;margin-bottom:8px;">
            <div>
              <div style="font-size:10.8px;font-weight:900;color:var(--brand);letter-spacing:0.4px;">📋 ${e.t("OFFICIAL CURRICULUM & TIMETABLE","आधिकारिक पाठ्यक्रम एवं परीक्षा कैलेंडर")}</div>
              <div style="font-size:16px;font-weight:900;color:var(--ink);margin-top:2px;">${e.t("Syllabus & Exam Calendar","पाठ्यक्रम व परीक्षा समय सारिणी")}</div>
            </div>
            <button type="button" class="btn btn-sm" id="btnClosePortalLiveSyl" aria-label="${e.t("Close","बंद करें")}">✕</button>
          </div>

          <div style="display:flex;gap:6px;margin:4px 0 10px;background:var(--bg);padding:4px;border-radius:10px;border:1px solid var(--border);">
            <button type="button" class="btn btn-sm ${activeTab==='syllabus'?'btn-primary':''}" data-portal-syl-tab="syllabus" style="flex:1;font-weight:800;font-size:11.8px;padding:6px 10px;border-radius:8px;">
              📚 ${e.t("Official Syllabus & Blueprint","आधिकारिक पाठ्यक्रम व ब्लूप्रिंट")}
            </button>
            <button type="button" class="btn btn-sm ${activeTab==='calendar'?'btn-primary':''}" data-portal-syl-tab="calendar" style="flex:1;font-weight:800;font-size:11.8px;padding:6px 10px;border-radius:8px;">
              🗓️ ${e.t("Exam Timetable 2027","परीक्षा समय सारिणी")}
            </button>
          </div>

          ${activeTab === "syllabus" ? `
            <div style="display:flex;gap:6px;overflow-x:auto;padding-bottom:6px;margin-bottom:8px;scrollbar-width:thin;">
              ${h.map(b => {
                const isCur = b.id === subId;
                const bName = e.useEnglishFor(b.id) && b.nameEnglish ? b.nameEnglish : b.nameHindi || b.id;
                return `
                  <button type="button" class="btn btn-sm ${isCur?'btn-primary':''}" data-portal-syl-sub="${e.escAttr(b.id)}" style="white-space:nowrap;font-size:11.5px;font-weight:700;padding:4px 10px;border-radius:8px;">
                    ${e.esc(bName)}
                  </button>
                `;
              }).join("")}
            </div>

            <div style="background:var(--bg);border:1px solid var(--border);border-radius:10px;padding:9px 11px;margin-bottom:10px;">
              <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:6px;">
                <span style="font-size:13.5px;font-weight:900;color:var(--ink);">${e.esc(subName)}</span>
                <span style="font-size:11.5px;font-weight:800;color:var(--brand);">${fullMarks} ${e.t("Marks Total","अंक कुल")} ${pracMarks>0?`(${fullMarks} Th + ${pracMarks} Pr)`:''}</span>
              </div>
              <div style="font-size:11.2px;color:var(--muted);margin-top:3px;line-height:1.4;">
                ${e.t(
                  `Section A: ${mcqCount} MCQs (Attempt any ${mcqToAns} = ${mcqToAns}M) · Section B: ${shortCount} Short Qs (Attempt ${shortToAns} × 2 = ${shortToAns*2}M) · Section C: ${longCount} Long Qs (Attempt ${longToAns} × 5 = ${longToAns*5}M)`,
                  `खंड 'अ': ${mcqCount} वस्तुनिष्ठ प्रश्न (किन्हीं ${mcqToAns} का उत्तर दें = ${mcqToAns} अंक) · खंड 'ब': ${shortCount} लघु उत्तरीय (${shortToAns} × 2 = ${shortToAns*2} अंक) · दीर्घ उत्तरीय: ${longCount} प्रश्न (${longToAns} × 5 = ${longToAns*5} अंक)`
                )}
              </div>
              <div style="display:flex;gap:12px;margin-top:6px;font-size:11px;font-weight:700;color:var(--muted);">
                <span>⏱️ ${e.t("Time: 3 Hours 15 Minutes (15m Cool-off)","समय: 3 घंटे 15 मिनट (15 मिनट पठन समय)")}</span>
                <span>📖 ${u}/${y} ${e.t("Chapters Prepared","अध्याय तैयार")} (${pct}%)</span>
              </div>
            </div>

            <div class="live-syl-units-scroll" style="flex:1;min-height:160px;max-height:48vh;overflow-y:auto;display:flex;flex-direction:column;gap:8px;">
              ${units.length > 0 ? units.map(B => {
                const j = (B.chapterIds || []),
                      b = j.filter(z => s[`${subId}:${z}`]).length,
                      Q = e.useEnglishFor(subId) && B.titleEnglish ? B.titleEnglish : B.titleHindi;
                return `
                  <div class="live-syl-unit-block">
                    <div class="live-syl-unit-head">
                      <span><strong>${e.esc(B.roman)}:</strong> ${e.esc(Q)}</span>
                      <span class="live-syl-unit-cnt">${b}/${j.length} ✓</span>
                    </div>
                    <div class="live-syl-ch-list">
                      ${j.map(z => {
                        const V = qMap.get(z),
                              ct = V ? (e.useEnglishFor(subId) && V.titleEnglish ? V.titleEnglish : V.titleHindi) : ("Chapter " + z);
                        return `
                          <div class="live-syl-ch-row">
                            <span class="live-syl-ch-name">${s[`${subId}:${z}`]?"✅":"▫️"} <strong>Ch ${z}.</strong> ${e.esc(ct)}</span>
                            <button type="button" class="btn btn-sm live-syl-ch-read" data-p-live-syl-read-sub="${e.escAttr(subId)}" data-p-live-syl-read-ch="${z}">📖 ${e.t("Read Notes","नोट्स पढ़ें")}</button>
                          </div>
                        `;
                      }).join("")}
                    </div>
                  </div>
                `;
              }).join("") : l.map(B => {
                const j = e.useEnglishFor(subId) && B.titleEnglish ? B.titleEnglish : B.titleHindi;
                return `
                  <div class="live-syl-ch-row">
                    <span class="live-syl-ch-name">${s[`${subId}:${B.id}`]?"✅":"▫️"} <strong>Ch ${B.id}.</strong> ${e.esc(j)}</span>
                    <button type="button" class="btn btn-sm live-syl-ch-read" data-p-live-syl-read-sub="${e.escAttr(subId)}" data-p-live-syl-read-ch="${B.id}">📖 ${e.t("Read Notes","नोट्स पढ़ें")}</button>
                  </div>
                `;
              }).join("")}
            </div>
          ` : `
            <div style="flex:1;min-height:160px;max-height:48vh;overflow-y:auto;display:flex;flex-direction:column;gap:8px;">
              <div style="background:var(--bg);border:1px solid var(--border);border-radius:10px;padding:9px 12px;font-size:11.5px;color:var(--muted);line-height:1.45;">
                🗓️ <strong style="color:var(--ink);">${e.t("BSEB Intermediate Annual Examination 2027 Schedule","बिहार विद्यालय परीक्षा समिति (BSEB) इंटरमीडिएट वार्षिक परीक्षा 2027")}</strong><br/>
                ${e.t("First Shift: 09:30 AM to 12:45 PM · Second Shift: 01:45 PM to 05:00 PM (15 Minutes Cool-off Reading Time included)","प्रथम पाली: 09:30 पूर्वाह्न से 12:45 अपराह्न · द्वितीय पाली: 01:45 अपराह्न से 05:00 अपराह्न (15 मिनट पठन समय सहित)")}
              </div>
              ${timetable.map(row => `
                <div style="background:var(--bg);border:1px solid var(--border);border-radius:10px;padding:8px 10px;display:flex;flex-direction:column;gap:4px;">
                  <div style="display:flex;justify-content:space-between;align-items:center;border-bottom:1px dashed var(--border);padding-bottom:4px;">
                    <strong style="font-size:12.5px;color:var(--ink);">${row.date} (${row.day})</strong>
                    <span style="font-size:10.5px;color:var(--brand);font-weight:800;">Official Timetable</span>
                  </div>
                  <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;font-size:11.2px;margin-top:2px;">
                    <div style="padding:4px 6px;border-radius:6px;background:var(--card);">
                      <div style="color:var(--muted);font-size:10px;font-weight:700;">1st Shift (09:30 AM – 12:45 PM)</div>
                      <div style="font-weight:800;color:var(--ink);margin-top:2px;">${row.s1.sub}</div>
                      <div style="color:var(--brand);font-size:9.8px;">${row.s1.stream}</div>
                    </div>
                    <div style="padding:4px 6px;border-radius:6px;background:var(--card);">
                      <div style="color:var(--muted);font-size:10px;font-weight:700;">2nd Shift (01:45 PM – 05:00 PM)</div>
                      <div style="font-weight:800;color:var(--ink);margin-top:2px;">${row.s2.sub}</div>
                      <div style="color:var(--brand);font-size:9.8px;">${row.s2.stream}</div>
                    </div>
                  </div>
                </div>
              `).join("")}
              <div style="background:var(--card);border:1px solid var(--border);border-radius:10px;padding:9px 11px;font-size:11px;color:var(--muted);line-height:1.45;">
                <strong style="color:var(--ink);">📌 ${e.t("Essential Exam Guidelines:","महत्वपूर्ण परीक्षा निर्देश:")}</strong>
                <ul style="margin:4px 0 0;padding-left:16px;">
                  <li>${e.t("Gate closes 30 minutes prior to exam start (09:00 AM / 01:15 PM).","परीक्षा कक्ष में 30 मिनट पूर्व (09:00 AM / 01:15 PM) प्रवेश अनिवार्य है।")}</li>
                  <li>${e.t("OMR sheet collection begins after 1 hour 30 minutes.","OMR उत्तर पत्रक परीक्षा शुरू होने के 1 घंटा 30 मिनट बाद जमा लिया जाएगा।")}</li>
                  <li>${e.t("Electronic devices, smartwatches, and study materials strictly prohibited.","इलेक्ट्रॉनिक उपकरण, स्मार्टवॉच व कैलकुलेटर परीक्षा केंद्र में पूर्णतः वर्जित हैं।")}</li>
                </ul>
              </div>
            </div>
          `}

          <div style="display:flex;gap:8px;justify-content:flex-end;margin-top:10px;border-top:1px solid var(--border);padding-top:8px;">
            <button type="button" class="btn btn-primary btn-sm" id="btnCancelPortalLiveSyl" style="min-width:100px;">
              ✓ ${e.t("Close","बंद करें")}
            </button>
          </div>
        </div>
      </div>
    `}_sn(H,"renderPortalLiveSyllabusModalHtml");function ot(){if(!t.portalXpModalOpen)return"";const g=e.computePortalStudyXp(),gm=typeof e.loadPortalGamification=="function"?e.loadPortalGamification():{checkIn:{},spins:{},buffs:{},badges:{}},qData=typeof e.getPortalQuestsProgress=="function"?e.getPortalQuestsProgress():{weekly:[],monthly:[],all:[],readyCount:0,readyXp:0},i=t.analytics&&Array.isArray(t.analytics.history)?t.analytics.history:[],h=Object.values(t.quickRev&&t.quickRev.topicStats||{}).reduce((l,r)=>l+(r.total||0),0),m=i.reduce((l,r)=>l+(r.questionsAttempted||0),0),x=Object.keys(t.quickRev&&t.quickRev.cardMastery||{}).length,now=new Date,moEn=["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"],moHi=["जन","फ़र","मार्च","अप्रै","मई","जून","जुल","अग","सित","अक्टू","नवं","दिस"],wdEn=["M","T","W","T","F","S","S"],wdHi=["सो","मं","बु","गु","शु","श","र"],todayLabel=`${now.getDate()} ${e.t(moEn[now.getMonth()],moHi[now.getMonth()])}`,monthLabel=`${e.t(moEn[now.getMonth()],moHi[now.getMonth()])} ${now.getFullYear()}`,wkFlags=Array.isArray(g.weekDayFlags)?g.weekDayFlags:[],moPct=Math.min(100,Math.round((g.monthActiveDays||1)/30*100)),claimedSummary=`${g.dailyClaimCount||0}D · ${g.weeklyClaimCount||0}W · ${g.monthlyClaimCount||0}M`,ciRew=Array.isArray(e.CHECKIN_DAY_REWARDS)?e.CHECKIN_DAY_REWARDS:[15,25,35,45,60,75,100],ciCycle=g.checkInCycleDay||0,ciTrackIdx=Math.max(0,Math.min(6,g.checkedInToday?Math.max(0,ciCycle-1):ciCycle)),ciTrackPct=Math.round(ciTrackIdx/6*100),ciDates=gm.checkIn&&gm.checkIn.monthDates||{},ciShieldIso=gm.checkIn&&gm.checkIn.shieldSavedIso||"",qTab=t.portalXpHubTab==="monthly"?"monthly":t.portalXpHubTab==="all"?"all":t.portalXpHubTab==="daily"?"daily":"weekly",qItems=qTab==="monthly"?qData.monthly:qTab==="all"?qData.all:qTab==="daily"?qData.daily:qData.weekly,badgesList=Array.isArray(e.PORTAL_GAMIFICATION_BADGES)?e.PORTAL_GAMIFICATION_BADGES:Array.isArray(n&&n.PORTAL_GAMIFICATION_BADGES)?n.PORTAL_GAMIFICATION_BADGES:[],badgesMap=gm.badges||{},bd=t.portalXpBadgeDetailId?badgesList.find(function(b){return String(b.id||"")===String(t.portalXpBadgeDetailId||"")}):null,bdOwned=bd?Boolean(badgesMap[bd.id]):!1,xpRemain=Math.max(0,(g.nextLevelXp||250)-(g.totalXp||0)),nextLv=(g.level||1)+1,isCelebrate=!!(t.portalXpCelebrateTs&&Date.now()-t.portalXpCelebrateTs<1800),ledgerOpen=!!t.portalXpLedgerOpen;const activeDaysN=g.activeDaysCount||1,checkInDaysN=g.checkInConsecutiveDays||0,streakDaysN=g.streakDays||0,monthActiveN=g.monthActiveDays||1,periodReadyXp=(g.dailyStudyReady&&!g.todayClaimed?g.dailyRewardAmt||25:0)+(g.weeklyStudyReady&&!g.weekClaimed?g.weeklyRewardAmt||100:0)+(g.monthlyStudyReady&&!g.monthClaimed?g.monthlyRewardAmt||300:0),questsOpen=t.portalXpQuestsOpen!==!1,badgesOpen=!!t.portalXpBadgesOpen,_lvlStart=g.levelStartXp||0,_lvlSpan=Math.max(1,(g.nextLevelXp||_lvlStart+1)-_lvlStart),_lvlInto=Math.min(_lvlSpan,Math.max(0,(g.totalXp||0)-_lvlStart)),_xpSig=[g.totalXp,g.levelPct,g.unclaimedCount,g.unclaimedPotentialXp,g.todayClaimed,g.weekClaimed,g.monthClaimed,g.dailyStudyReady,g.weeklyStudyReady,g.monthlyStudyReady,g.checkedInToday,g.checkInNextAmt,g.checkInCycleDay,checkInDaysN,g.todayXp,g.weekXp,g.monthXp,g.todayActivityXp,g.weekQuestions,g.weekChapters,g.weekTests,g.weekFocusMins,g.todayQuestions,g.todayFocusMins,g.todayTests,g.todayChapters,g.weekActiveDays,monthActiveN,g.monthQuestions,g.monthTests,g.spinsRemaining,g.doubleXpActive,g.doubleXpMinsLeft,g.targetBonusPending,g.streakShields,g.badgesCount,Object.keys(badgesMap).sort().join(","),Object.keys(ciDates).length,ciShieldIso,qTab,ledgerOpen,!!t.portalXpCalOpen,isCelebrate,t.studyMedium,qData.readyCount,qData.readyXp,qData.all.filter(q=>q.claimed).length,i.length,h,m,x,!!t.portalXpBadgesModalOpen,!!t.portalXpBadgeDetailOpen,t.portalXpBadgeDetailId||"",!!t.portalXpBuffSheetOpen,t.portalXpBuffSheetKind||""].join("|");if(ot._s===_xpSig)return ot._h;let calHtml="";if(t.portalXpCalOpen){const yr=now.getFullYear(),mo=now.getMonth(),firstDow=(new Date(yr,mo,1).getDay()+6)%7,daysInMo=new Date(yr,mo+1,0).getDate(),cells=[];for(let b=0;b<firstDow;b++)cells.push('<span class="xp-cal-cell is-pad" aria-hidden="true"></span>');for(let dy=1;dy<=daysInMo;dy++){const iso=`${yr}-${String(mo+1).padStart(2,"0")}-${String(dy).padStart(2,"0")}`,checked=Boolean(ciDates[iso]>0),shielded=!checked&&ciShieldIso===iso,isToday=dy===now.getDate();cells.push(`<span class="xp-cal-cell ${checked?"is-checked":shielded?"is-shield":""} ${isToday?"is-today":""}" title="${e.escAttr(iso)}${checked?" · +"+ciDates[iso]+" XP":shielded?" · Shield Saved":""}">${dy}${checked?"✓":shielded?"🛡":""}</span>`)}calHtml=`<div class="xp-cal-wrap"><div class="xp-cal-head"><span>📆 ${e.esc(monthLabel)} · ${Object.keys(ciDates).filter(k=>k.startsWith(g.monthKey)).length}/${daysInMo} ${e.t("days","दिन")}</span><span>14d +50 · 21d +75 · 30d +150 XP</span></div><div class="xp-cal-weekdays">${wdEn.map((w,idx)=>`<span>${e.t(w,wdHi[idx])}</span>`).join("")}</div><div class="xp-cal-grid">${cells.join("")}</div></div>`}const I=[{ico:"☀️",title:e.t("Daily Active Study","दैनिक सक्रिय अध्ययन"),sub:e.t(`${activeDaysN} active day${activeDaysN===1?"":"s"} · Auto-credited daily`,`${activeDaysN} सक्रिय दिन · प्रतिदिन स्वतः मिलता है`),formula:e.t("15 XP per active study day","15 XP प्रति सक्रिय अध्ययन दिन"),earned:g.dailyActiveXp||0,cap:450},{ico:"📅",title:e.t("Daily Check-In Streak","दैनिक चेक-इन स्ट्रीक"),sub:e.t(`${checkInDaysN}-day consecutive check-in streak`,`${checkInDaysN} दिन लगातार चेक-इन`),formula:e.t("7-day cycle +15 to +100 XP · Day 14/21/30 milestones","7-दिन चक्र +15 से +100 XP · मासिक बोनस"),earned:g.checkInTotalXp||0,cap:0},{ico:"🎡",title:e.t("Daily Spins, Target Boost & 2× XP","डेली स्पिन, टारगेट बूस्ट व 2× XP"),sub:`${gm.spins&&gm.spins.totalSpinsUsed||0} ${e.t("total spins · Boosts & shields","कुल स्पिन · बूस्टर व शील्ड")}`,formula:e.t("5 free daily spins + 2× XP + Target Boost","रोज़ 5 मुफ़्त स्पिन + 2× XP + लक्ष्य बूस्ट"),earned:g.spinAndBuffTotalXp||0,cap:0},{ico:"🏆",title:e.t("Weekly & Monthly Quests","साप्ताहिक व मासिक क्वेस्ट"),sub:`${qData.all.filter(q=>q.claimed).length}/${qData.all.length} ${e.t("milestone quests claimed","माइलस्टोन क्वेस्ट क्लेम")}`,formula:e.t("Questions, chapters, mock tests & accuracy goals","प्रश्न, अध्याय, मॉक टेस्ट व सटीकता लक्ष्य"),earned:g.questClaimedXp||0,cap:0},{ico:"🎁",title:e.t("Period Claim Bonuses","अवधि बोनस रिवॉर्ड"),sub:`${claimedSummary} ${e.t("claims collected","क्लेम प्राप्त")}`,formula:e.t("Daily +25 · Weekly +100 · Monthly +300","दैनिक +25 · साप्ताहिक +100 · मासिक +300"),earned:g.claimedXp||0,cap:0},{ico:"📝",title:e.t("Mock & Board Tests","मॉक व बोर्ड टेस्ट"),sub:`${i.length} ${i.length===1?e.t("Test","टेस्ट"):e.t("Tests","टेस्ट")} · ${g.avgScorePct}% ${e.t("Avg Accuracy","औसत सटीकता")}`,formula:e.t("35 XP/test + 1.5×accuracy","35 XP/टेस्ट + 1.5×सटीकता"),earned:g.testsXp,cap:450},{ico:"⚡",title:e.t("Practice Qs & Flashcards","अभ्यास प्रश्न व फ़्लैशकार्ड"),sub:`${h} ${e.t("QuickRev","क्विक-रिवीज़न")} · ${m} ${e.t("Test Qs","टेस्ट प्रश्न")} · ${x} ${e.t("Cards","कार्ड")}`,formula:e.t("3 XP per solved item","प्रति प्रश्न/कार्ड 3 XP"),earned:g.practiceXp,cap:350},{ico:"⏱",title:e.t("Reading & Focus Timer","अध्ययन व फ़ोकस समय"),sub:`${g.focusMinutes} ${e.t("min focused study logged","मिनट फ़ोकस अध्ययन")}`,formula:e.t("1.5 XP per minute","1.5 XP प्रति मिनट"),earned:g.focusXp,cap:250},{ico:"📖",title:e.t("Completed Chapters","पूर्ण किए गए अध्याय"),sub:`${g.completedChapters} ${e.t("chapters marked complete","अध्याय पूर्ण चिह्नित")}`,formula:e.t("12 XP per chapter","12 XP प्रति अध्याय"),earned:g.chaptersXp,cap:200},{ico:"🔥",title:e.t("Daily Study Streak","लगातार अध्ययन स्ट्रीक"),sub:e.t(`${streakDaysN}-day continuous streak`,`${streakDaysN} दिन की सक्रिय स्ट्रीक`),formula:e.t("10 XP per streak day","10 XP प्रति दिन"),earned:g.streakXp,cap:150}];return (ot._s=_xpSig,ot._h=`
      <section class="xp-hub-page ${isCelebrate?"is-celebrate":""}" id="portalXpHubPage" aria-label="${e.t("XP & Rewards Hub","XP और रिवॉर्ड हब")}">
        ${isCelebrate?`<div class="xp-confetti-layer" aria-hidden="true">${[1,2,3,4,5,6,7,8,9,10,11,12].map(n=>`<span class="xp-conf-p xp-conf-p${n}"></span>`).join("")}</div>`:""}
        <header class="xp-hub-topbar">
          <button type="button" class="btn btn-sm xp-hub-back-arrow" id="btnXpHubBackTop" aria-label="${e.t("Back","वापस")}">← ${e.t("Back","वापस")}</button>
          <div class="xp-hub-head-title-wrap">
            <div class="xp-hub-title-row">
              <h1 class="xp-hub-title">${e.t("XP Hub","XP हब")}</h1>
              <span class="xp-hub-lv-chip">${e.t(`Lv. ${g.level}`,`लेवल ${g.level}`)}</span>
            </div>
          </div>
          <button type="button" class="btn btn-sm xp-hub-trophy-btn" id="btnPortalXpOpenLeaderboardTop" aria-label="${e.t("View Leaderboard","लीडरबोर्ड देखें")}" title="${e.t("View Leaderboard","लीडरबोर्ड देखें")}">🏆 ${e.t("Leaderboard","लीडरबोर्ड")}</button>
        </header>
        <div class="xp-hub-body">
          <section class="xp-hub-card xp-hero-card ${isCelebrate?"is-shimmer":""}" aria-label="${e.t("Total Study XP Summary","कुल स्टडी XP सारांश")}">
            <div class="xp-hero-top">
              <div class="xp-hero-score-block">
                <div class="xp-hero-eyebrow">${e.t("TOTAL STUDY XP","कुल स्टडी XP")}</div>
                <div class="xp-hero-total">⭐ ${g.totalXp} <span class="xp-hero-unit">XP</span></div>
              </div>
              <div class="xp-hero-goal-meta">
                <span class="xp-hero-remain xp-hero-range">${_lvlInto} / ${_lvlSpan} XP · ${xpRemain} XP ${e.t(`to Level ${nextLv}`,`लेवल ${nextLv} तक`)}</span>
                <span class="xp-hero-pct">${g.levelPct}%</span>
              </div>
            </div>
            <div class="xp-hero-bar-track" role="progressbar" aria-valuenow="${g.levelPct}" aria-valuemin="0" aria-valuemax="100" aria-valuetext="${e.t(`Level ${g.level}`,`लेवल ${g.level}`)}: ${_lvlInto} / ${_lvlSpan} XP">
              <div class="xp-hero-bar-fill ${g.levelPct>=70?"high":"mid"}" style="--pct:${g.levelPct}"></div>
            </div>
            <div class="xp-timeframe-grid">
              <div class="xp-tf-cell">
                <span class="xp-tf-lbl">${e.t("Today","आज")}</span>
                <strong class="xp-tf-val">+${g.todayXp||0}</strong>
              </div>
              <div class="xp-tf-cell">
                <span class="xp-tf-lbl">${e.t("This Week","इस सप्ताह")}</span>
                <strong class="xp-tf-val">+${g.weekXp||0}</strong>
              </div>
              <div class="xp-tf-cell">
                <span class="xp-tf-lbl">${e.t("This Month","इस माह")}</span>
                <strong class="xp-tf-val">+${g.monthXp||0}</strong>
              </div>
            </div>
            <div class="xp-buffs-grid">
              <button type="button" class="xp-buff-tile ${g.spinsRemaining>0?"is-active is-spin-pulse":"is-muted"}" data-open-spin-wheel="1">
                <span class="xp-buff-ico" aria-hidden="true">🎡</span>
                <span class="xp-buff-copy">
                  <strong class="xp-buff-val">${g.spinsRemaining}/5 ${e.t("Spins","स्पिन")}</strong>
                  <span class="xp-buff-sub">${g.spinsRemaining>0?e.t("Tap to spin","व्हील घुमाएँ"):e.t("Used today","आज पूर्ण")}</span>
                </span>
              </button>
              <button type="button" class="xp-buff-tile ${g.doubleXpActive||g.targetBonusPending>0?"is-active":"is-muted"}" data-buff-info="boost">
                <span class="xp-buff-ico" aria-hidden="true">${g.doubleXpActive?"⚡":"🎯"}</span>
                <span class="xp-buff-copy">
                  <strong class="xp-buff-val">${g.doubleXpActive?`2× XP · ${g.doubleXpMinsLeft}m`:g.targetBonusPending>0?`+${g.targetBonusPending} XP`:e.t("Target Boost","टारगेट बूस्ट")}</strong>
                  <span class="xp-buff-sub">${g.doubleXpActive?e.t("2× Active","2× सक्रिय"):g.targetBonusPending>0?e.t("Finish 3 goals","3 लक्ष्य पर पाएँ"):e.t("Win via Spin","स्पिन से पाएँ")}</span>
                </span>
              </button>
              <button type="button" class="xp-buff-tile ${g.streakShields>0?"is-active":"is-muted"}" data-buff-info="shield">
                <span class="xp-buff-ico" aria-hidden="true">🛡️</span>
                <span class="xp-buff-copy">
                  <strong class="xp-buff-val">${g.streakShields}/3 ${e.t("Shields","शील्ड")}</strong>
                  <span class="xp-buff-sub">${g.streakShields>0?e.t("Streak safe","स्ट्रीक सुरक्षित"):e.t("Earn in quests","क्वेस्ट से पाएँ")}</span>
                </span>
              </button>
              <button type="button" class="xp-buff-tile ${g.badgesCount>0?"is-active":"is-muted"}" data-open-badges-modal="1" aria-haspopup="dialog">
                <span class="xp-buff-ico" aria-hidden="true">🏅</span>
                <span class="xp-buff-copy">
                  <strong class="xp-buff-val">${g.badgesCount}/${badgesList.length||8} ${e.t("Badges","बैज")}</strong>
                  <span class="xp-buff-sub">${e.t("Tap to view","बैज देखें")}</span>
                </span>
              </button>
            </div>
          </section>

          <section class="xp-hub-card" id="xpDailyCheckInSection">
            <div class="xp-section-head">
              <div class="xp-section-head-copy">
                <div class="xp-section-title">📅 ${e.t("Daily Check-In Streak","दैनिक चेक-इन स्ट्रीक")}</div>
                <div class="xp-section-sub">${e.t(`${checkInDaysN}-day streak`,`${checkInDaysN} दिन स्ट्रीक`)} · +${g.checkInTotalXp||0} XP ${e.t("earned","अर्जित")}</div>
              </div>
              <button type="button" class="btn btn-sm xp-cal-toggle-btn" id="btnToggleXpCal">${t.portalXpCalOpen?e.t("Hide Grid","छुपाएँ"):e.t("📆 30-Day Grid","📆 30-दिन")}</button>
            </div>
            <div class="xp-checkin-track" style="--ci-pct:${ciTrackPct};">
              <div class="xp-ci-rail" aria-hidden="true"><span class="xp-ci-rail-fill"></span></div>
              ${ciRew.map((amt,idx)=>{const dy=idx+1,done=dy<=ciCycle,isNext=!g.checkedInToday&&dy===(ciCycle%7)+1,isGrand=dy===7;return`
                <div class="xp-ci-node ${done?"is-done":""} ${isNext?"is-next":""} ${isGrand?"is-grand":""}">
                  <span class="xp-ci-dot" aria-hidden="true">${done?"✓":isGrand?"🎁":dy}</span>
                  <span class="xp-ci-lbl">${e.t(`D${dy}`,`दि${dy}`)}</span>
                  <strong class="xp-ci-val">+${amt}</strong>
                </div>
              `}).join("")}
            </div>
            <div class="xp-ci-actions">
              <button type="button" class="btn xp-ci-claim-btn ${g.checkedInToday?"is-done":"btn-primary"}" id="btnClaimDailyCheckIn" ${g.checkedInToday?"disabled":""}>${g.checkedInToday?`✓ ${e.t("Checked In Today","आज चेक-इन पूर्ण")}`:`⚡ ${e.t(`Check In · +${g.checkInNextAmt} XP`,`चेक-इन करें · +${g.checkInNextAmt} XP`)}`}</button>
            </div>
            ${calHtml}
          </section>

          <section class="xp-hub-card xp-claims-section">
            <div class="xp-section-head">
              <div class="xp-section-head-copy">
                <div class="xp-section-title">🎁 ${e.t("Period Rewards","दैनिक, साप्ताहिक व मासिक रिवॉर्ड")}</div>
                <div class="xp-section-sub">${e.t(`Today +${g.todayActivityXp||0} auto study XP · Daily, Weekly & Monthly`,`आज +${g.todayActivityXp||0} स्वतः अध्ययन XP · बोनस क्लेम`)}</div>
              </div>
              <button type="button" class="btn btn-sm xp-claim-all-top ${periodReadyXp>0?"btn-primary":"is-locked"}" id="btnPortalXpClaimAll" ${periodReadyXp>0?"":"disabled"} aria-disabled="${periodReadyXp>0?"false":"true"}">${periodReadyXp>0?e.t(`Claim All +${periodReadyXp} XP`,`सभी क्लेम +${periodReadyXp} XP`):e.t("All Locked","सभी लॉक")}</button>
            </div>
            <div class="xp-claims-list">
              <div class="xp-claim-row-card ${g.todayClaimed?"is-claimed":g.dailyStudyReady?"is-ready":"is-locked"}">
                <div class="xp-claim-row-left">
                  <span class="xp-claim-ico" aria-hidden="true">☀️</span>
                  <div>
                    <div class="xp-claim-name">${e.t("Daily Bonus","दैनिक बोनस")}</div>
                    <div class="xp-claim-amt">+${g.dailyRewardAmt||25} XP</div>
                  </div>
                </div>
                <div class="xp-claim-row-mid">
                  <div class="xp-claim-meta">${e.esc(todayLabel)} · ${e.t("Resets daily","रोज़ रीसेट")}</div>${!g.todayClaimed&&!g.dailyStudyReady?`<div class="xp-claim-hint">${e.t(`Today: ${g.todayQuestions||0}/5 Qs · ${g.todayFocusMins||0}/10m · ${g.todayTests||0} test(s)`,`आज: ${g.todayQuestions||0}/5 प्रश्न · ${g.todayFocusMins||0}/10मि · ${g.todayTests||0} टेस्ट`)}</div>`:""}
                </div>
                <button type="button" class="btn btn-sm xp-claim-cta ${g.todayClaimed?"is-done":g.dailyStudyReady?"btn-primary":"is-locked"}" data-claim-xp="daily" ${g.todayClaimed||!g.dailyStudyReady?"disabled":""} title="${g.todayClaimed||g.dailyStudyReady?"":e.t("Study today to unlock: 5 Qs, 10m focus, or 1 test/chapter","आज पढ़कर अनलॉक करें: 5 प्रश्न, 10 मिनट फ़ोकस या 1 टेस्ट/अध्याय")}">${g.todayClaimed?e.t("✓ Claimed","✓ क्लेम"):g.dailyStudyReady?e.t("Claim","क्लेम करें"):e.t("🔒 Locked","🔒 लॉक")}</button>
              </div>
              <div class="xp-claim-row-card ${g.weekClaimed?"is-claimed":g.weeklyStudyReady?"is-ready":"is-locked"}">
                <div class="xp-claim-row-left">
                  <span class="xp-claim-ico" aria-hidden="true">📅</span>
                  <div>
                    <div class="xp-claim-name">${e.t("Weekly Bonus","साप्ताहिक बोनस")}</div>
                    <div class="xp-claim-amt">+${g.weeklyRewardAmt||100} XP</div>
                  </div>
                </div>
                <div class="xp-claim-row-mid">
                  <div class="xp-claim-meta">${g.weekActiveDays||1}/7 ${e.t("days · Mon Reset","दिन · सोम रीसेट")}</div>${!g.weekClaimed&&!g.weeklyStudyReady?`<div class="xp-claim-hint">${e.t(`Need ${g.weekActiveDays||0}/3 days · ${g.weekQuestions||0}/25 Qs · ${g.weekTests||0}/1 test`,`चाहिए ${g.weekActiveDays||0}/3 दिन · ${g.weekQuestions||0}/25 प्रश्न · ${g.weekTests||0}/1 टेस्ट`)}</div>`:""}
                  <div class="xp-week-strip xp-week-strip-compact" aria-hidden="true">${wkFlags.map((d,idx)=>`<span class="xp-wk-bar ${d.active?"on":""} ${d.isToday?"today":""}">${e.t(wdEn[idx],wdHi[idx])}</span>`).join("")}</div>
                </div>
                <button type="button" class="btn btn-sm xp-claim-cta ${g.weekClaimed?"is-done":g.weeklyStudyReady?"btn-primary":"is-locked"}" data-claim-xp="weekly" ${g.weekClaimed||!g.weeklyStudyReady?"disabled":""} title="${g.weekClaimed||g.weeklyStudyReady?"":e.t("Study 3+ days, solve 25+ Qs, or finish 1 test this week","इस सप्ताह 3+ दिन पढ़ाई, 25+ प्रश्न या 1 टेस्ट पूरा करें")}">${g.weekClaimed?e.t("✓ Claimed","✓ क्लेम"):g.weeklyStudyReady?e.t("Claim","क्लेम करें"):e.t("🔒 Locked","🔒 लॉक")}</button>
              </div>
              <div class="xp-claim-row-card ${g.monthClaimed?"is-claimed":g.monthlyStudyReady?"is-ready":"is-locked"}">
                <div class="xp-claim-row-left">
                  <span class="xp-claim-ico" aria-hidden="true">🗓</span>
                  <div>
                    <div class="xp-claim-name">${e.t("Monthly Bonus","मासिक बोनस")}</div>
                    <div class="xp-claim-amt">+${g.monthlyRewardAmt||300} XP</div>
                  </div>
                </div>
                <div class="xp-claim-row-mid">
                  <div class="xp-claim-meta">${e.esc(monthLabel)} · ${monthActiveN} ${monthActiveN===1?e.t("active day","सक्रिय दिन"):e.t("active days","सक्रिय दिन")}</div>${!g.monthClaimed&&!g.monthlyStudyReady?`<div class="xp-claim-hint">${e.t(`Need ${monthActiveN}/7 days · ${g.monthQuestions||0}/100 Qs · ${g.monthTests||0}/3 tests`,`चाहिए ${monthActiveN}/7 दिन · ${g.monthQuestions||0}/100 प्रश्न · ${g.monthTests||0}/3 टेस्ट`)}</div>`:""}
                  <div class="bar-track xp-mini-track"><div class="bar-fill xp-bar-fill ${moPct>=50?"high":"mid"}" style="--pct:${Math.max(8,moPct)}"></div></div>
                </div>
                <button type="button" class="btn btn-sm xp-claim-cta ${g.monthClaimed?"is-done":g.monthlyStudyReady?"btn-primary":"is-locked"}" data-claim-xp="monthly" ${g.monthClaimed||!g.monthlyStudyReady?"disabled":""} title="${g.monthClaimed||g.monthlyStudyReady?"":e.t("Study 7+ days, solve 100+ Qs, or complete 3 tests this month","इस महीने 7+ दिन पढ़ाई, 100+ प्रश्न या 3 टेस्ट पूरे करें")}">${g.monthClaimed?e.t("✓ Claimed","✓ क्लेम"):g.monthlyStudyReady?e.t("Claim","क्लेम करें"):e.t("🔒 Locked","🔒 लॉक")}</button>
              </div>
            </div>
          </section>

          <section class="xp-hub-card">
            <div class="xp-section-head">
              <div class="xp-section-head-copy">
                <div class="xp-section-title">🎯 ${e.t("Study Milestone Quests","अध्ययन माइलस्टोन क्वेस्ट")}</div>
                <div class="xp-section-sub">${e.t(`${g.weekQuestions||0} Qs · ${g.weekChapters||0} Ch · ${g.weekTests||0} Tests · ${g.weekFocusMins||0}m this wk`,`इस सप्ताह ${g.weekQuestions||0} प्रश्न · ${g.weekChapters||0} अध् · ${g.weekTests||0} टेस्ट · ${g.weekFocusMins||0}m`)}</div>
              </div>
              <button type="button" class="btn btn-sm xp-collapse-btn" id="btnToggleXpQuests" aria-expanded="${questsOpen}" aria-controls="xpQuestsBody" aria-label="${e.t("Toggle quests","क्वेस्ट दिखाएँ/छुपाएँ")}"><span class="xp-collapse-chev" aria-hidden="true">${questsOpen?"▾":"▸"}</span></button>${qData.readyCount>0?`<button type="button" class="btn btn-primary btn-sm" id="btnClaimAllReadyQuests">${e.t(`Claim +${qData.readyXp} XP`,`+${qData.readyXp} XP लें`)}</button>`:""}
            </div>
            <div id="xpQuestsBody" ${questsOpen?"":"hidden"}><div class="xp-quests-tabs xp-quests-seg" role="tablist">
              <button type="button" class="xp-seg-tab ${qTab==="daily"?"btn-primary is-active":""}" role="tab" aria-selected="${qTab==="daily"}" data-xp-quest-tab="daily"><span class="xp-seg-lbl">${e.t("Daily","दैनिक")}</span><small class="xp-seg-cnt">${qData.daily?qData.daily.filter(q=>q.completed).length:0}/${qData.daily?qData.daily.length:4}</small></button>
              <button type="button" class="xp-seg-tab ${qTab==="weekly"?"btn-primary is-active":""}" role="tab" aria-selected="${qTab==="weekly"}" data-xp-quest-tab="weekly"><span class="xp-seg-lbl">${e.t("Weekly","साप्ताहिक")}</span><small class="xp-seg-cnt">${qData.weekly.filter(q=>q.completed).length}/${qData.weekly.length}</small></button>
              <button type="button" class="xp-seg-tab ${qTab==="monthly"?"btn-primary is-active":""}" role="tab" aria-selected="${qTab==="monthly"}" data-xp-quest-tab="monthly"><span class="xp-seg-lbl">${e.t("Monthly","मासिक")}</span><small class="xp-seg-cnt">${qData.monthly.filter(q=>q.completed).length}/${qData.monthly.length}</small></button>
              <button type="button" class="xp-seg-tab ${qTab==="all"?"btn-primary is-active":""}" role="tab" aria-selected="${qTab==="all"}" data-xp-quest-tab="all"><span class="xp-seg-lbl">${e.t("All","सभी")}</span><small class="xp-seg-cnt">${qData.all.length}</small></button>
            </div>
            <div class="xp-quests-list">
              ${qItems.map(q=>`
                <div class="xp-quest-card ${q.claimed?"is-claimed":q.claimable?"is-ready":""}">
                  <div class="xp-quest-top">
                    <div class="xp-quest-info">
                      <div class="xp-quest-name">${q.ico} ${e.esc(e.t(q.titleEn,q.titleHi))}</div>
                      <div class="xp-quest-desc">${e.esc(e.t(q.descEn,q.descHi))}</div>
                    </div>
                    <div class="xp-quest-reward">
                      <strong>+${q.rewardXp} XP</strong>
                      ${q.bonusEn?`<span>${e.esc(e.t(q.bonusEn,q.bonusHi))}</span>`:""}
                    </div>
                  </div>
                  <div class="xp-quest-bottom">
                    <div class="xp-quest-bar-wrap">
                      <div class="bar-track xp-quest-track"><div class="bar-fill xp-bar-fill ${q.pct>=100?"high":"mid"}" style="--pct:${q.pct}"></div></div>
                      <span class="xp-quest-ratio">${q.current}/${q.goal}</span>
                    </div>
                    ${q.claimed?`<button type="button" class="btn btn-sm xp-quest-cta is-done" disabled>✓ ${e.t("Claimed","क्लेम")}</button>`:q.claimable?`<button type="button" class="btn btn-primary btn-sm xp-quest-cta" data-claim-quest="${e.escAttr(q.scope+":"+q.id)}">${e.t("Claim","क्लेम करें")}</button>`:`<button type="button" class="btn btn-sm xp-quest-cta" data-quest-action="${e.escAttr(q.actionType)}">${q.actionType==="checkin"?e.t("Check In →","चेक-इन →"):e.t("Go →","आगे →")}</button>`}
                  </div>
                </div>
              `).join("")}
            </div>
            </div>
          </section>

          <section class="xp-hub-card xp-ledger-card ${ledgerOpen?"is-open":""}">
            <button type="button" class="xp-ledger-accordion-btn" id="btnToggleXpLedger" aria-expanded="${ledgerOpen}">
              <span class="xp-ledger-acc-title">📊 ${e.t(`XP Ledger · ${I.length} Sources`,`XP विवरण · ${I.length} स्रोत`)}</span>
              <span class="xp-ledger-acc-pill">+${g.totalXp} XP</span>
              <span class="xp-ledger-acc-chev" aria-hidden="true">${ledgerOpen?"▴":"▾"}</span>
            </button>
            ${ledgerOpen?`
              <div class="xp-source-list xp-ledger-list">
                ${I.map(l=>{const r=l.cap>0?Math.min(100,Math.round(l.earned/Math.max(1,l.cap)*100)):l.earned>0?100:0;return`
                    <div class="xp-source-row">
                      <div class="xp-source-row-top">
                        <div class="xp-source-copy">
                          <div class="xp-source-title">${l.ico} ${e.esc(l.title)}</div>
                          <div class="xp-source-sub">${e.esc(l.sub)}</div>
                          <div class="xp-source-formula">${e.esc(l.formula)}</div>
                        </div>
                        <div class="xp-source-right">
                          <span class="xp-source-val">+${l.earned} XP</span>
                          <div class="xp-source-cap">${l.cap>0?`/ ${l.cap}`:e.t("Bonus","बोनस")}</div>
                        </div>
                      </div>
                      <div class="bar-track" style="margin:6px 0 0;height:5px;"><div class="bar-fill xp-bar-fill ${r>=70?"high":"mid"}" style="--pct:${r}"></div></div>
                    </div>
                  `}).join("")}
              </div>
            `:""}
          </section>
        </div>
      </section>
      ${t.portalXpBadgesModalOpen?`<div class="onboarding-backdrop xp-badges-modal-backdrop" id="portalBadgesModalBackdrop" role="dialog" aria-modal="true" aria-label="${e.t("Scholar Badges","स्कॉलर बैज")}">
        <div class="onboarding-modal xp-badges-modal">
          <div class="xp-modal-head">
            <div>
              <div class="xp-modal-title">🏅 ${e.t("Scholar Badges","स्कॉलर बैज")} <span class="xp-badges-count-pill">${g.badgesCount}/${badgesList.length||10}</span></div>
              <div class="xp-badges-modal-sub">${e.t("Tap any badge to see unlock criteria & bonus XP","अनलॉक नियम और बोनस XP देखने के लिए किसी बैज पर टैप करें")}</div>
            </div>
            <button type="button" class="btn btn-sm" id="btnClosePortalBadgesModal" aria-label="${e.t("Close","बंद करें")}">✕</button>
          </div>
          <div class="xp-badges-modal-progress">
            <div class="xp-hero-bar-track xp-badges-progress-track"><div class="xp-hero-bar-fill high" style="--pct:${Math.round(g.badgesCount/Math.max(1,badgesList.length||10)*100)}"></div></div>
            <div class="xp-badges-progress-lbl">${g.badgesCount} / ${badgesList.length||10} ${e.t("unlocked","अनलॉक")}</div>
          </div>
          <div class="xp-badges-modal-body">
            <div class="xp-badges-grid">
              ${badgesList.map(b=>{const owned=Boolean(badgesMap[b.id]);return`
                <button type="button" class="xp-badge-card ${owned?"is-owned":"is-locked"}" data-badge-info="${e.escAttr(b.id)}" title="${e.escAttr(e.t(b.descEn,b.descHi))}">
                  <span class="xp-badge-ico" aria-hidden="true">${b.ico}</span>
                  <span class="xp-badge-copy">
                    <span class="xp-badge-name">${e.esc(e.t(b.nameEn,b.nameHi))}</span>
                    <span class="xp-badge-status">${owned?e.t("✓ Unlocked","✓ अनलॉक"):e.t("🔒 Locked","🔒 लॉक")}</span>
                  </span>
                </button>
              `}).join("")}
            </div>
          </div>
        </div>
      </div>`:""}
      ${t.portalXpBadgeDetailOpen&&bd?`<div class="onboarding-backdrop xp-badge-sheet-backdrop" id="portalBadgeSheetBackdrop" role="dialog" aria-modal="true" aria-label="${e.t("Badge Details","बैज विवरण")}">
        <div class="onboarding-modal xp-badge-sheet-modal">
          <div class="xp-modal-head" style="margin-bottom:8px;">
            <div>
              <div class="xp-modal-title">🏅 ${e.t("Badge Details","बैज विवरण")}</div>
            </div>
            <button type="button" class="btn btn-sm" id="btnClosePortalBadgeSheet" aria-label="${e.t("Close","बंद करें")}">✕</button>
          </div>
          <div class="xp-badge-sheet-body">
            <div class="xp-badge-detail">
              <span class="xp-badge-detail-ico" aria-hidden="true">${bd.ico||"🏅"}</span>
              <div class="xp-badge-detail-copy">
                <div class="xp-badge-detail-status">${bdOwned?e.t("Unlocked","अनलॉक"):e.t("Locked","लॉक")}</div>
                <div class="xp-badge-detail-name">${e.esc(e.t(bd.nameEn,bd.nameHi))}</div>
                <div class="xp-badge-detail-desc">${e.esc(e.t(bd.descEn,bd.descHi))}</div>
                <div class="xp-badge-detail-reward">${e.t("+${xp} XP Bonus","+${xp} XP बोनस").replace("${xp}",String(bd.rewardXp||0))}</div>
              </div>
            </div>
            <button type="button" class="btn btn-primary btn-sm xp-badge-detail-cta" id="btnBadgeDetailAction" data-badge-action="${e.escAttr(bd.actionType||"quests")}">${bd.actionType==="spin"?e.t("Open Spin Wheel →","स्पिन व्हील खोलें →"):bd.actionType==="checkin"?e.t("Go to Daily Check-In →","दैनिक चेक-इन पर जाएँ →"):bd.actionType==="target"?e.t("Go to Target →","टारगेट पर जाएँ →"):e.t("View Quests →","क्वेस्ट देखें →")}</button>
          </div>
        </div>
      </div>`:""}
      ${t.portalXpBuffSheetOpen?`<div class="onboarding-backdrop xp-buff-sheet-backdrop" id="portalBuffSheetBackdrop" role="dialog" aria-modal="true" aria-label="${t.portalXpBuffSheetKind==="shield"?e.t("Streak Shield Info","स्ट्रीक शील्ड जानकारी"):e.t("Target Boost Info","टारगेट बूस्ट जानकारी")}">
        <div class="onboarding-modal xp-buff-sheet-modal">
          <div class="xp-modal-head" style="margin-bottom:8px;">
            <div>
              <div class="xp-modal-title">${t.portalXpBuffSheetKind==="shield"?`🛡️ ${e.t("Streak Shield Info","स्ट्रीक शील्ड जानकारी")}`:`⚡ ${e.t("Target Boost & 2× XP","टारगेट बूस्ट व 2× XP")}`}</div>
            </div>
            <button type="button" class="btn btn-sm" id="btnClosePortalBuffSheet" aria-label="${e.t("Close","बंद करें")}">✕</button>
          </div>
          <div class="xp-buff-sheet-body">
            ${t.portalXpBuffSheetKind==="shield"?`<div class="xp-buff-sheet-card">
              <div class="xp-buff-sheet-ico" aria-hidden="true">🛡️</div>
              <div class="xp-buff-sheet-title">${e.t("Streak Shield","स्ट्रीक शील्ड")}</div>
              <div class="xp-buff-sheet-desc">${e.t("Shields auto-save your Daily Check-In streak if you miss 1 study day. Earn shields from quests and spins. Max 3 shields.","शील्ड आपके दैनिक चेक-इन स्ट्रीक को अपने आप बचाती है अगर आप 1 दिन पढ़ाई से चूक जाते हैं। शील्ड क्वेस्ट और स्पिन से कमाएँ। अधिकतम 3 शील्ड।")}</div>
              <div class="xp-buff-sheet-row"><span>${e.t("Current","वर्तमान")}</span><strong>${gm.buffs&&gm.buffs.streakShields||0} / 3</strong></div>
              <button type="button" class="btn btn-sm xp-buff-sheet-cta" id="btnPortalBuffSheetCta" data-buff-cta="shield">${e.t("Close","बंद करें")}</button>
            </div>`:`<div class="xp-buff-sheet-card">
              <div class="xp-buff-sheet-ico" aria-hidden="true">⚡</div>
              <div class="xp-buff-sheet-title">${e.t("Target Boost & 2× XP","टारगेट बूस्ट व 2× XP")}</div>
              <div class="xp-buff-sheet-desc">${e.t("Win Target Boosters or 2× XP on the Daily 5-Spin Wheel. Complete today's 3-step Daily Target to claim your boost.","डेली 5-स्पिन व्हील से टारगेट बूस्टर या 2× XP जीतें। अपना बूस्ट क्लेम करने के लिए आज का 3-स्टेप डेली टारगेट पूरा करें।")}</div>
              <div class="xp-buff-sheet-row"><span>${e.t("Active","सक्रिय")}</span><strong>${g.doubleXpActive?e.t("Yes","हाँ"):e.t("No","नहीं")}</strong></div>
              <button type="button" class="btn btn-primary btn-sm xp-buff-sheet-cta" id="btnPortalBuffSheetCta" data-buff-cta="boost">${e.t("Go to Target →","टारगेट पर जाएँ →")}</button>
            </div>`}
          </div>
        </div>
      </div>`:""}
    `)}_sn(ot,"renderPortalXpBreakdownModalHtml");function spinHtml(){if(!t.portalSpinModalOpen)return"";const gm=typeof e.loadPortalGamification=="function"?e.loadPortalGamification():{spins:{remainingToday:0,history:[]},buffs:{}},slices=typeof e.getPortalSpinSlices=="function"?e.getPortalSpinSlices():(Array.isArray(e.PORTAL_SPIN_SLICES)?e.PORTAL_SPIN_SLICES:[]),poolCount=Array.isArray(e.PORTAL_SPIN_REWARD_POOL)?e.PORTAL_SPIN_REWARD_POOL.length:slices.length,rem=gm.spins&&typeof gm.spins.remainingToday=="number"?gm.spins.remainingToday:0,hist=gm.spins&&Array.isArray(gm.spins.history)?gm.spins.history.slice(0,5):[],cx=140,cy=140,rad=118,n=Math.max(1,slices.length),stepDeg=360/n,ptXY=_sn(function(angDeg,dist){const a=angDeg*Math.PI/180;return[cx+dist*Math.cos(a),cy+dist*Math.sin(a)]},"spinPtXY"),wedges=slices.map((sl,idx)=>{const midDeg=-90+idx*stepDeg,startDeg=midDeg-stepDeg/2,endDeg=midDeg+stepDeg/2,[x1,y1]=ptXY(startDeg,rad),[x2,y2]=ptXY(endDeg,rad),[ix,iy]=ptXY(midDeg,rad*.80),[tx,ty]=ptXY(midDeg,rad*.54),lbl=e.t(sl.shortEn,sl.shortHi),ico=sl.ico||"⭐",rotTxt=midDeg+90,fs=lbl.length>9?7.8:8.6;return`<path d="M ${cx} ${cy} L ${x1.toFixed(1)} ${y1.toFixed(1)} A ${rad} ${rad} 0 0 1 ${x2.toFixed(1)} ${y2.toFixed(1)} Z" fill="${sl.color}" stroke="rgba(255,255,255,.45)" stroke-width="1.6"></path><text x="${ix.toFixed(1)}" y="${iy.toFixed(1)}" font-size="13.5" text-anchor="middle" dominant-baseline="middle" transform="rotate(${rotTxt.toFixed(1)} ${ix.toFixed(1)} ${iy.toFixed(1)})">${ico}</text><text x="${tx.toFixed(1)}" y="${ty.toFixed(1)}" fill="#ffffff" font-size="${fs}" font-weight="900" text-anchor="middle" dominant-baseline="middle" style="text-shadow:0 1px 2px rgba(0,0,0,.45)" transform="rotate(${rotTxt.toFixed(1)} ${tx.toFixed(1)} ${ty.toFixed(1)})">${e.esc(lbl)}</text>`}).join(""),pegs=Array.from({length:20},function(_,pi){const ang=-90+pi*18,[px,py]=ptXY(ang,127),col=pi%2===0?"#fde047":"#ffffff";return`<circle class="xp-wheel-peg" cx="${px.toFixed(1)}" cy="${py.toFixed(1)}" r="2.6" fill="${col}"></circle>`}).join(""),res=t.portalSpinResult;return`
      <div class="onboarding-backdrop xp-spin-backdrop" id="portalSpinBackdrop" role="dialog" aria-modal="true" aria-label="${e.t("Daily 5-Spin Target Wheel","दैनिक 5-स्पिन टारगेट व्हील")}">
        <div class="onboarding-modal xp-spin-modal">
          <div class="xp-modal-head" style="margin-bottom:6px;">
            <div>
              <div class="xp-modal-title">🎡 ${e.t("Daily 5-Spin Reward Wheel","डेली 5-स्पिन रिवॉर्ड व्हील")}</div>
              <div class="xp-modal-sub">${rem>0?e.t(`${rem} spin(s) available · Win XP, 2x Boost, Mystery Box & Free Spins`,`${rem} स्पिन उपलब्ध · XP, 2x बूस्ट, मिस्ट्री बॉक्स और फ्री स्पिन जीतें`):e.t("All daily spins used · Shuffle or check back tomorrow!","आज के सभी स्पिन पूर्ण · शफल करें या कल फिर आएँ!")}</div>
            </div>
            <button type="button" class="btn btn-sm" id="btnClosePortalSpin" aria-label="${e.t("Close","बंद करें")}">✕</button>
          </div>
          <div class="xp-wheel-wrap ${t.portalSpinRolling?"is-spinning":""}" id="xpWheelWrap">
            <div class="xp-wheel-pointer" id="xpWheelPointer" aria-hidden="true">
              <svg width="26" height="32" viewBox="0 0 26 32" style="display:block;">
                <defs><linearGradient id="xpPtrGrad" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#facc15"/><stop offset="100%" stop-color="#ea580c"/></linearGradient></defs>
                <path d="M13 30 L3 7 A10 10 0 0 1 23 7 Z" fill="url(#xpPtrGrad)" stroke="#ffffff" stroke-width="2"></path>
                <circle cx="13" cy="9" r="3.2" fill="#0f172a" stroke="#fde047" stroke-width="1.2"></circle>
              </svg>
            </div>
            <svg class="xp-wheel-svg" id="xpSpinWheelSvg" viewBox="0 0 280 280" style="transform:rotate(${Number(t.portalSpinWheelDeg||0).toFixed(1)}deg);">
              <defs>
                <radialGradient id="xpWheelSheen" cx="50%" cy="42%" r="58%">
                  <stop offset="0%" stop-color="rgba(255,255,255,.22)"/>
                  <stop offset="68%" stop-color="rgba(255,255,255,0)"/>
                  <stop offset="100%" stop-color="rgba(0,0,0,.22)"/>
                </radialGradient>
                <linearGradient id="xpRimGrad" x1="0" y1="0" x2="1" y2="1">
                  <stop offset="0%" stop-color="#1e293b"/>
                  <stop offset="50%" stop-color="#0f172a"/>
                  <stop offset="100%" stop-color="#334155"/>
                </linearGradient>
              </defs>
              <circle cx="140" cy="140" r="136" fill="url(#xpRimGrad)" stroke="#facc15" stroke-width="2.5"></circle>
              <circle cx="140" cy="140" r="120" fill="#0f172a"></circle>
              ${wedges}
              <circle cx="140" cy="140" r="118" fill="url(#xpWheelSheen)" pointer-events="none"></circle>
              <circle cx="140" cy="140" r="118" fill="none" stroke="rgba(255,255,255,.35)" stroke-width="1.6"></circle>
              ${pegs}
              <circle cx="140" cy="140" r="25" fill="#0f172a" stroke="#facc15" stroke-width="3"></circle>
              <circle cx="140" cy="140" r="19" fill="var(--brand)" stroke="rgba(255,255,255,.65)" stroke-width="1.5"></circle>
              <text x="140" y="141" fill="#ffffff" font-size="10.5" font-weight="900" letter-spacing=".5" text-anchor="middle" dominant-baseline="middle">SPIN</text>
            </svg>
          </div>
          ${res?`
            <div class="xp-spin-result-card is-reveal" role="status">
              <div class="xp-spin-res-badge">${res.mysteryPick?e.t("Mystery Chest Opened!","मिस्ट्री चेस्ट खुला!"):e.t("Reward Unlocked","इनाम अनलॉक")}</div>
              <div class="xp-spin-res-title">${res.slice.ico||"🎉"} ${e.esc(e.t(res.slice.labelEn,res.slice.labelHi))}</div>
              <div class="xp-spin-res-sub">${e.esc(e.t(res.noteEn,res.noteHi))}</div>
            </div>
          `:""}
          <div class="xp-spin-cta-row">
            <button type="button" class="btn btn-primary xp-spin-go-btn" id="btnSpinDailyWheel" ${rem<=0||t.portalSpinRolling?"disabled":""}>${t.portalSpinRolling?`⏳ ${e.t("Spinning…","घूम रहा है…")}`:rem>0?`🎡 ${e.t(`Spin Now (${rem} left)`,`अभी स्पिन करें (${rem} शेष)`)}`:`✓ ${e.t("All Daily Spins Used","सभी स्पिन पूर्ण")}`}</button>
            <button type="button" class="btn btn-sm xp-spin-shuffle-btn" id="btnSpinShuffleWheel" ${t.portalSpinRolling?"disabled":""} title="${e.t("Shuffle wheel order & swap rewards from prize pool","व्हील और इनाम शफल करें")}">🔀 ${e.t("Shuffle","शफल")}</button>
            ${t.portalXpModalOpen?"":`<button type="button" class="btn btn-sm" id="btnSpinGoHub">⭐ ${e.t("XP Hub","XP हब")}</button>`}
          </div>
          <div class="xp-spin-pool-note">🎁 ${e.t(`${slices.length} active slots shuffled from ${poolCount} total rewards (incl. +100 Jackpot, Mystery Box & Free Spin)`,`${poolCount} इनामों में से ${slices.length} स्लॉट (जैकपॉट, मिस्ट्री बॉक्स व फ्री स्पिन सहित)`)}</div>
          ${hist.length>0?`
            <div class="xp-spin-log">
              <div class="xp-spin-log-lbl">${e.t("Recent Spins","हाल के स्पिन")}:</div>
              <div class="xp-spin-log-list">${hist.map(item=>`<span class="xp-spin-log-chip">• ${e.esc(e.t(item.labelEn,item.labelHi))}</span>`).join("")}</div>
            </div>
          `:""}
        </div>
      </div>
    `}_sn(spinHtml,"renderPortalSpinModalHtml");function K(){if(!t.portalLeaderboardPageOpen||!e.isPortalFeatureActive("leaderboard"))return"";const g=t.portalLeaderboardConfig||{},i=t.portalLeaderboardData||{},h=Math.max(5,Math.min(50,Number(g.maxEntries)||25)),m=(Array.isArray(i.entries)?i.entries:[]).slice(0,h),x=i.myEntry,f=t.portalLeaderboardScope,I=e.computePortalStudyXp(),l=!!(t.portalGoogleAuth&&t.portalGoogleAuth.signedIn);const lbClientRanked=f==="monthly"||f==="streak"||f==="accuracy"||f==="badges",lbBadgesOf=r=>Number(r.badges_count!=null?r.badges_count:r.badgesCount!=null?r.badgesCount:r.badges!=null&&typeof r.badges=="number"?r.badges:Array.isArray(r.badges)?r.badges.length:Array.isArray(r.badge_ids)?r.badge_ids.length:0)||0,lbStreakOf=r=>Math.max(Number(r.streak_days!=null?r.streak_days:r.streakDays!=null?r.streakDays:0)||0,Number(e.parsePortalStudyXpTag(r.mode_tag).streak||0)),lbMetricOf=(r,sc)=>sc==="streak"?lbStreakOf(r):sc==="accuracy"?Number(r.accuracy_pct||0):sc==="badges"?lbBadgesOf(r):Number(r.month_xp||r.monthly_xp||r.composite_xp||r.total_xp||r.score||0),lbEmpty={all:["No scores recorded yet. Study, practice, or tap Sync XP to claim Rank #1!","अभी कोई स्कोर दर्ज नहीं है। अभ्यास करें या ⭐ दबाकर रैंक #1 पाएँ!"],weekly:["No weekly scores yet. Study this week or tap Sync XP to claim Rank #1!","इस सप्ताह के कोई स्कोर नहीं हैं। इस सप्ताह पढ़ें या ⭐ दबाकर रैंक #1 पाएँ!"],monthly:["No monthly scores yet. Study this month or tap Sync XP to claim Rank #1!","इस माह के कोई स्कोर नहीं हैं। इस माह पढ़ें या ⭐ दबाकर रैंक #1 पाएँ!"],mega:["No mega test scores yet. Attempt a mock test to claim Rank #1!","अभी कोई मेगा टेस्ट स्कोर नहीं है। मॉक टेस्ट देकर रैंक #1 पाएँ!"],streak:["No streaks recorded yet. Check in daily to claim Rank #1!","अभी कोई स्ट्रीक दर्ज नहीं है। रोज़ चेक-इन करके रैंक #1 पाएँ!"],accuracy:["No accuracy scores yet. Solve quizzes accurately to claim Rank #1!","अभी कोई सटीकता स्कोर नहीं है। सही हल करके रैंक #1 पाएँ!"],badges:["No badges unlocked yet. Complete quests to earn Scholar Badges and claim Rank #1!","अभी कोई बैज नहीं खुला है। क्वेस्ट पूरे करके स्कॉलर बैज पाएँ और रैंक #1 पाएँ!"]},mSorted=lbClientRanked?m.slice().sort((a,b)=>lbMetricOf(b,f)-lbMetricOf(a,f)):m;return`
      <section class="lb-page" id="portalLeaderboardPage" aria-label="${e.t("AbhyasOS Topper Leaderboard","AbhyasOS टॉपर लीडरबोर्ड")}">
        <div class="lb-page-head">
          <div class="lb-page-head-copy">
            <div class="lb-page-title">🏆 ${e.t("AbhyasOS Topper Leaderboard","AbhyasOS टॉपर लीडरबोर्ड")}</div>
            <div class="lb-page-sub">${e.t("All-Bihar XP Rankings · 38 Districts","संपूर्ण बिहार XP रैंकिंग · 38 ज़िले")}</div>
          </div>
        </div>
        <button type="button" class="portal-fab-back" id="btnGlobalBackFab" aria-label="${e.t("Back","वापस")}">← ${e.t("Back","वापस")}</button>
        <div class="lb-page-body">
          <div class="lb-scroll-inner">
          ${g.enabled===!1?`<div style="padding:20px;text-align:center;color:var(--muted);font-size:12.5px;">${e.t("Leaderboard is currently hidden by the Administrator.","लीडरबोर्ड अभी एडमिन द्वारा छिपाया गया है।")}</div>`:!l&&g.allowGuestView===!1?`<div style="padding:20px;text-align:center;color:var(--muted);font-size:12.5px;">${e.t("Sign in to view the Leaderboard.","लीडरबोर्ड देखने के लिए साइन इन करें।")}</div>`:`
          <div class="lb-controls xp-hub-card lb-card">
            <div class="lb-seg" id="portalLbSegTabs" role="tablist" aria-label="${e.t("Leaderboard filter","लीडरबोर्ड फ़िल्टर")}">
              <button type="button" class="btn btn-sm ${f==="all"?"btn-primary":""}" role="tab" aria-selected="${f==="all"}" data-p-lb-scope="all">${e.t("All-Bihar XP","संपूर्ण बिहार XP")}</button>
              <button type="button" class="btn btn-sm ${f==="weekly"?"btn-primary":""}" role="tab" aria-selected="${f==="weekly"}" data-p-lb-scope="weekly">${e.t("Weekly XP","साप्ताहिक XP")}</button>
              <button type="button" class="btn btn-sm ${f==="monthly"?"btn-primary":""}" role="tab" aria-selected="${f==="monthly"}" data-p-lb-scope="monthly">${e.t("Monthly XP","मासिक XP")}</button>
              <button type="button" class="btn btn-sm ${f==="mega"?"btn-primary":""}" role="tab" aria-selected="${f==="mega"}" data-p-lb-scope="mega">${e.t("Mega Test","मेगा टेस्ट")}</button>
              <button type="button" class="btn btn-sm ${f==="streak"?"btn-primary":""}" role="tab" aria-selected="${f==="streak"}" data-p-lb-scope="streak">${e.t("Study Streak","स्टडी स्ट्रीक")}</button>
              <button type="button" class="btn btn-sm ${f==="accuracy"?"btn-primary":""}" role="tab" aria-selected="${f==="accuracy"}" data-p-lb-scope="accuracy">${e.t("Accuracy %","सटीकता %")}</button>
              <button type="button" class="btn btn-sm ${f==="badges"?"btn-primary":""}" role="tab" aria-selected="${f==="badges"}" data-p-lb-scope="badges">${e.t("Badges Earned","अर्जित बैज")}</button>
            </div>
            <div class="lb-filter-row">
              <select id="selectPortalLbDistrict" class="lb-district-select" aria-label="${e.t("District","ज़िला")}">
                <option value="all" ${t.portalLeaderboardDistrict==="all"?"selected":""}>${e.t("All 38 Districts","सभी 38 जिले")}</option>
                ${e.BIHAR_DISTRICTS_PORTAL.map(r=>`<option value="${e.escAttr(r)}" ${t.portalLeaderboardDistrict===r?"selected":""}>${e.esc(r)}</option>`).join("")}
              </select>
              <button type="button" class="btn btn-sm lb-xp-badge-btn" id="btnPortalSyncXp" aria-label="${e.t("Sync XP","XP सिंक करें")}" title="${e.t("Sync your Study XP now","अपना Study XP अभी सिंक करें")}">⭐ ${I.totalXp}</button>
              <button type="button" class="btn btn-sm lb-sync-btn" id="btnRefreshPortalLb" aria-label="${e.t("Sync XP","XP सिंक करें")}" title="${e.t("Sync XP","XP सिंक करें")}">🔄 ${e.t("Sync XP","XP सिंक करें")}</button>
            </div>
          </div>
          <div class="lb-status-pill">
            <span>${i.source==="firebase_live"?"🔥 Live Firebase":"🟡 Local Offline Cache"} · ${f==="mega"?e.t("Ranked by Mega Test Score","मेगा टेस्ट स्कोर आधारित रैंक"):f==="monthly"?e.t("Ranked by Monthly XP","मासिक XP रैंक"):f==="streak"?e.t("Ranked by Study Streak","स्टडी स्ट्रीक रैंक"):f==="accuracy"?e.t("Ranked by Accuracy %","सटीकता % रैंक"):f==="badges"?e.t("Ranked by Badges Earned","अर्जित बैज रैंक"):f==="weekly"?e.t("Ranked by Weekly XP","साप्ताहिक XP रैंक"):e.t("Tests + Practice + Reading/Focus + Chapters + Streak","टेस्ट + अभ्यास + पढ़ाई समय + अध्याय + स्ट्रीक")}</span>
            ${i.pendingQueueCount>0?`<span>⏳ ${i.pendingQueueCount} queued</span>`:""}
          </div>
          <div class="lb-page-list xp-hub-card lb-card lb-list-card" style="flex:1;overflow-y:auto;min-height:160px;">
            ${t.portalLeaderboardLoading?`<div style="padding:20px;text-align:center;color:var(--muted);">⏳ ${e.t("Loading rankings...","रैंक लोड हो रही है...")}</div>`:mSorted.length===0?`<div class="lb-empty"><div class="lb-empty-ico" aria-hidden="true">🏆</div><div class="lb-empty-text">${e.t((lbEmpty[f]||lbEmpty.all)[0],(lbEmpty[f]||lbEmpty.all)[1])}</div><button type="button" class="btn btn-sm lb-empty-cta" id="btnLbEmptySync">${e.t("Sync XP Now","अभी XP सिंक करें")}</button></div>`:mSorted.map((r,ri)=>{const rk=lbClientRanked?ri+1:(r.rank||ri+1),s=rk===1?"🥇":rk===2?"🥈":rk===3?"🥉":`#${rk}`,y=e.parsePortalStudyXpTag(r.mode_tag),u=f!=="mega",P=f==="mega"?`${e.formatHalfMarkPortal(r.score)}/${Math.round(r.max_marks||70)}`:f==="streak"?`🔥 ${lbStreakOf(r)}d`:f==="accuracy"?`${Math.round(r.accuracy_pct||0)}%`:f==="badges"?`🏅 ${lbBadgesOf(r)}`:`${Math.round(lbMetricOf(r,f))} XP`;return`<div class="lb-row ${r.isMe?"me":""}">${g.showRank!==!1?`<div style="width:32px;text-align:center;font-weight:900;">${s}</div>`:""}<div style="flex:1;min-width:0;"><div style="font-weight:800;font-size:12.4px;">${e.esc(r.student_name)} ${r.isMe?`<span style="font-size:9.5px;padding:1px 5px;border-radius:4px;background:var(--brand);color:var(--brand-ink,#fff);">${e.t("YOU","आप")}</span>`:""}</div>${g.showLocation!==!1?`<div style="font-size:10.6px;color:var(--muted);">${e.esc(r.district)} · ${e.esc(String(r.subject_id||"").toUpperCase())}</div>`:""}${u&&y.isXp?`<div class="lb-xp-breakdown"><span>⚡ ${y.questions} Qs</span><span>⏱ ${y.focusMinutes}m</span><span>📖 ${y.chapters} Ch</span>${g.showStreak!==!1?`<span>🔥 ${y.streak}d</span>`:""}</div>`:""}</div>${g.showScore!==!1?`<div style="text-align:right;"><div style="font-weight:900;font-size:12.5px;">${P}</div><div style="font-size:10.5px;color:var(--ok-ink,var(--ok));font-weight:700;">${r.accuracy_pct||0}% ${e.t("acc","सटीकता")}</div></div>`:""}</div>`}).join("")}
          </div>
          <div class="lb-pinned-me xp-hub-card lb-card">
            <div style="font-size:10.5px;font-weight:800;opacity:0.85;">${l?`${e.t("YOUR PINNED RANK","आपकी पिन की गई रैंक")} · ${I.totalXp} XP (${I.practiceQuestions} Qs · ${I.focusMinutes}m · ${I.completedChapters} Ch)`:e.t("GUEST PREVIEW · SIGN IN TO SYNC YOUR RANK","गेस्ट प्रीव्यू · अपनी रैंक सिंक करने के लिए साइन इन करें")}</div>
            <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;margin-top:4px;flex-wrap:wrap;">
              <div><strong>${l?i.myRank>0?`#${i.myRank}`:"Unranked":e.t("Guest","अतिथि")}</strong> · ${e.esc(i.myName||"Student")} (${e.esc(i.myDistrict||"Patna")})</div>
              <div style="display:flex;align-items:center;gap:8px;">
                <span style="font-weight:900;">${x&&l?f==="mega"?x.mode_tag==="mega"?`${e.formatHalfMarkPortal(x.score)}/${Math.round(x.max_marks||70)} · ${x.accuracy_pct||0}%`:e.t("No Mega Test","कोई मेगा टेस्ट नहीं"):f==="streak"?`🔥 ${Math.max(lbStreakOf(x),I.streakDays||0)}d · ${x.accuracy_pct||0}%`:f==="accuracy"?`${x.accuracy_pct||0}%`:f==="badges"?`🏅 ${Math.max(lbBadgesOf(x),I.badgesCount||0)} · ${I.totalXp} XP`:`${Math.round(lbMetricOf(x,f))} XP · ${x.accuracy_pct||0}%`:f==="mega"?e.t("No Mega Test","कोई मेगा टेस्ट नहीं"):f==="streak"?`🔥 ${I.streakDays||0}d`:`${I.totalXp} XP`}</span>
                ${l?"":`<button type="button" class="btn btn-primary btn-sm" id="btnPortalLbSignInNow">${e.t("Sign In","साइन इन")}</button>`}
              </div>
            </div>
          </div>
          `}
          </div>
        </div>
      </section>
    `}_sn(K,"renderPortalLeaderboardModalHtml");function dt(){if(!t.portalCourseChangerOpen)return"";const g=e.getPortalActiveProfileScope();return`
      <div class="onboarding-backdrop" id="portalCourseChangerBackdrop" style="z-index:1760;">
        <div class="onboarding-modal" style="max-width:680px;max-height:88vh;overflow-y:auto;">
          <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:8px;">
            <div style="font-size:15.5px;font-weight:900;">🎯 ${e.t("Switch Course & Class","कोर्स व कक्षा बदलें")}</div>
            <button type="button" class="btn btn-sm" id="btnClosePortalCourseChanger">✕</button>
          </div>
          ${rt?rt({isEn:!0,activeClassLevel:g.classLevel,activeBoard:g.board,activeTrackId:g.targetTrackId,activeStream:t.portalOnboardingDraft&&t.portalOnboardingDraft.stream?t.portalOnboardingDraft.stream:"pcmb",showAllCourses:t.portalCourseChangerShowAll}):""}
        </div>
      </div>
    `}_sn(dt,"renderPortalCourseChangerModalHtml");function nt(){if(!t.portalInfoPagesOpen)return"";const pgMeta=t.portalInfoPageActive==="terms"?{ico:"📜",title:e.t("Terms & Rules","नियम व शर्तें")}:{ico:"🔒",title:e.t("Privacy Policy","गोपनीयता नीति")};return`
      <div class="onboarding-backdrop" id="portalInfoPagesBackdrop" style="z-index:1780;">
        <div class="onboarding-modal" style="max-width:600px;max-height:86vh;overflow-y:auto;">
          <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:12px;">
            <div style="font-size:15.5px;font-weight:900;">${pgMeta.ico} ${pgMeta.title}</div>
            <button type="button" class="btn btn-sm portal-info-close" id="btnClosePortalInfoPages" aria-label="${e.t("Close","बंद करें")}">✕</button>
          </div>
          ${mt?mt(t.portalInfoPageActive,!0):""}
        </div>
      </div>
    `}_sn(nt,"renderPortalInfoPagesModalHtml");const st={getAdminQuestionsList:X,renderPortalAdminModalHtml:bt,renderPortalCommunityBannersHtml:function(i,h){return""},renderPortalLiveSyllabusModalHtml:H,renderPortalXpBreakdownModalHtml:ot,renderPortalSpinModalHtml:spinHtml,renderPortalLeaderboardModalHtml:K,renderPortalCourseChangerModalHtml:dt,renderPortalInfoPagesModalHtml:nt};return tt.registerFn(st),st}

// Ported cleanly from production portal_comm_admin.js (4-tab Admin, Universal QID/Tag filters, Telegram Pool, Community Controls, XP Hub)
function createCommunityAndAuthOtp(tt){const _sn=(f,n)=>{try{Object.defineProperty(f,"name",{value:n,configurable:true})}catch(_e){}return f};const T=_sn;const{state:n,fn:t,MODE:e}=tt;function v(i){const h=Date.parse(String(i||""));if(!Number.isFinite(h))return"";const m=Math.max(0,Math.floor((h-Date.now())/1e3));if(m<=0)return t.t("Closing soon","शीघ्र समाप्त");const x=Math.floor(m/3600),f=Math.floor(m%3600/60),I=m%60;return x>0?`${x}h ${f}m`:`${f}m ${I}s`}_sn(v,"formatPortalLiveRemaining");function pt(i){if(n.portalLivePopupOpen=!1,i){n.portalDismissedLivePopupId=String(i);try{sessionStorage.setItem("bseb_portal_dismissed_live_popup_id",n.portalDismissedLivePopupId)}catch(h){}}}_sn(pt,"dismissPortalLivePopup");function it(i){const h=n.portalCommunityState&&n.portalCommunityState.activeLiveEvent;if(!h||!h.is_active){n.portalLivePopupOpen=!1;return}const m=e==="dashboard"&&!n.activeTest&&!n.pendingExamPortal&&!n.pendingSprintPortal&&!n.portalOnboardingOpen;(i||m&&h.id&&String(h.id)!==n.portalDismissedLivePopupId)&&(n.portalLivePopupOpen=!0)}_sn(it,"maybeTriggerPortalLivePopup"),window.onNativeCommunityStateResult=function(i,h){try{n.portalCommunityState=JSON.parse(String(h||"{}"))||n.portalCommunityState,it(i==="section_live"),e==="dashboard"&&!n.portalAuthModalOpen&&!n.portalOnboardingOpen&&!n.portalAdminModalOpen&&!n.portalLivePopupOpen&&t.renderDashboard()}catch(m){}},window.onNativeLeaderboardResult=function(i,h){try{n.portalLeaderboardData=JSON.parse(String(h||"{}"))||n.portalLeaderboardData,n.portalLeaderboardLoading=!1,n.portalLeaderboardOpen&&(e==="dashboard"&&!n.portalAuthModalOpen&&!n.portalOnboardingOpen&&!n.portalAdminModalOpen?t.renderDashboard():n.activeTest&&n.activeTest.submitted&&t.renderLiveCbt())}catch(m){n.portalLeaderboardLoading=!1}},window.onNativeLeaderboardSynced=function(){n.portalLeaderboardOpen&&J()};function ut(){try{window.AndroidBridge&&typeof window.AndroidBridge.fetchLiveCommunityState=="function"&&window.AndroidBridge.fetchLiveCommunityState("portal_sync")}catch(i){}}_sn(ut,"requestPortalCommunitySync");function J(){n.portalLeaderboardLoading=!0;try{window.AndroidBridge&&typeof window.AndroidBridge.fetchLeaderboard=="function"?window.AndroidBridge.fetchLeaderboard("portal_lb",n.portalLeaderboardScope,n.portalLeaderboardDistrict==="all"?"":n.portalLeaderboardDistrict,n.portalLeaderboardEventId):n.portalLeaderboardLoading=!1}catch(i){n.portalLeaderboardLoading=!1}}_sn(J,"requestPortalLeaderboard");function et(i,h,ret){i&&(n.portalLeaderboardScope=i),n.portalLeaderboardEventId=h||"",t.closeAllPortalModals(),n.portalLeaderboardReturnTo=ret==="xp"?"xp":"dashboard",n.portalLeaderboardPageOpen=!0,t.syncPortalStudyXp(!1),J(),e==="dashboard"?t.renderDashboard():n.activeTest&&n.activeTest.submitted&&t.renderLiveCbt()}_sn(et,"openPortalLeaderboard"),window.openLeaderboardModal=function(){et(n.portalActiveLiveEventId?"mega":"all",n.portalActiveLiveEventId||"")},window.openXpBreakdownModal=function(){t.closeAllPortalModals(),n.portalXpModalOpen=!0,typeof t.ensureDailySpinsGranted=="function"&&t.ensureDailySpinsGranted(!1),e==="dashboard"&&(t.renderDashboard(),typeof window.scrollTo=="function"&&window.scrollTo({top:0,behavior:"instant"}))};function rt(i){const h=i.subject_id||"biology",m=String(i.pattern||"70m").toLowerCase(),x=m.match(/^custom_(\d+)$/),f=x?Math.max(10,Math.min(100,Number(x[1]))):m==="chapter_sprint"?25:m==="100m"?100:m==="70m"?70:35;return JSON.stringify({type:"custom",eventId:i.id||"mega",modeTag:"mega",modeLabel:"Live Mega Test",subjectId:h,chapterIds:String(i.chapters_csv||"").split(",").map(I=>Number(I.trim())).filter(I=>I>0),mcqCount:f,shortCount:0,longCount:0,durationMin:Number(i.duration_minutes||60),title:i.title||"Live Mega Test",pattern:m,officialPattern:m==="70m"||m==="100m",difficulty:"board",practiceMode:"timed",directExam:!0,returnToDashboard:!0})}_sn(rt,"buildPortalLiveEventLaunchPayload");function mt(){if(!n.portalLivePopupOpen)return"";t.refreshPortalGoogleAuthSync();const i=n.portalCommunityState&&n.portalCommunityState.activeLiveEvent;if(!i||!i.is_active)return"";const h=v(i.ends_at),m=t.subjectSummaryById(i.subject_id||"biology"),x=m?n.studyMedium==="en"?m.nameEnglish:m.nameHindi:String(i.subject_id||"biology").toUpperCase(),f=String(i.chapters_csv||"").split(",").map(l=>l.trim()).filter(Boolean),I=f.length>0?`Ch ${f.join(", ")}`:t.t("Full Syllabus","पूर्ण पाठ्यक्रम");return`
      <div class="onboarding-backdrop" id="portalLivePopupBackdrop">
        <div class="onboarding-modal live-test-popup-card">
          <div class="live-mega-head" style="margin-bottom:8px;">
            <span class="live-mega-pulse">🔴 ${t.t("SECTION LIVE TEST NOW","चयनित लाइव टेस्ट चालू")}</span>
            ${h?`<span style="font-size:11px;font-weight:800;">⏱ ${t.esc(h)} ${t.t("left","शेष")}</span>`:""}
          </div>
          <div style="font-size:16px;font-weight:900;color:var(--ink);margin-bottom:4px;">${t.esc(i.title||"BSEB Live Test")}</div>
          <div style="font-size:12px;color:var(--muted);margin-bottom:12px;">
            <strong>${t.esc(x)}</strong> · ${t.esc(I)} · ${Number(i.duration_minutes||60)} ${t.t("min","मिनट")}
          </div>
          <div style="display:flex;gap:8px;flex-wrap:wrap;">
            <button type="button" class="btn btn-primary" style="flex:1;min-width:160px;" id="btnPortalLivePopupJoin">🚀 ${t.t("Join Live Test Now","अभी लाइव टेस्ट शुरू करें")}</button>
            <button type="button" class="btn" id="btnPortalLivePopupLater">${t.t("Later","बाद में")}</button>
            ${n.portalGoogleAuth&&n.portalGoogleAuth.isAdmin?`<button type="button" class="btn btn-sm" id="btnPortalLivePopupEndLive">⏹ ${t.t("End Live","बंद करें")}</button>`:""}
          </div>
        </div>
      </div>
    `}_sn(mt,"renderPortalLiveTestPopupHtml");function X(i,h){const m=n.portalAuthSettings||t.DEFAULT_PORTAL_AUTH_SETTINGS,x=m.whatsappOtpEnabled===!0,f=n.portalDualOtpTab==="whatsapp"&&x?"whatsapp":"email",I="width:100%;padding:8px 10px;border-radius:9px;border:1.5px solid var(--border);background:var(--bg);color:var(--ink);font:inherit;font-size:12.5px;",l=n.portalDualOtpExpiresAt>Date.now()?Math.max(1,Math.ceil((n.portalDualOtpExpiresAt-Date.now())/6e4)):0,r=n.portalWaCloudConfig&&n.portalWaCloudConfig.enabled&&n.portalWaCloudConfig.phoneNumberId&&n.portalWaCloudConfig.accessToken?"☁️ Cloud API":m.whatsappProvider==="webhook"&&m.whatsappWebhookUrl?"🌐 Webhook":"🔗 wa.me Quick-Verify";return`
      <div class="otp-channel-card">
        <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:8px;">
          <strong style="font-size:12.5px;">🔐 ${t.t("Dual OTP Quick-Verify","डुअल OTP सत्यापन")}</strong>
          ${l>0?`<span class="role-badge-pill">⏱ ${l}m</span>`:""}
        </div>
        <div class="otp-channel-tabs">
          <button type="button" class="btn btn-sm otp-channel-tab ${f==="email"?"is-active":""}" data-portal-dual-otp-tab="email">📧 ${t.t("Email OTP","ईमेल OTP")}</button>
          ${x?`<button type="button" class="btn btn-sm otp-channel-tab ${f==="whatsapp"?"is-active":""}" data-portal-dual-otp-tab="whatsapp">💬 ${t.t("WhatsApp OTP","व्हाट्सऐप OTP")}</button>`:""}
        </div>
        ${f==="email"?`
          <input type="email" id="inpPortalDualOtpEmail" value="${t.esc(n.portalDualOtpEmailVal||i||"")}" placeholder="you@example.com" style="${I}" />
          <div class="otp-channel-row">
            <button type="button" class="btn btn-primary btn-sm" id="btnPortalDualSendEmailOtp" style="width:100%;">📧 ${t.t("Send 6-Digit Email OTP","6-अंकीय Email OTP भेजें")}</button>
          </div>
          <div class="otp-channel-row">
            <input type="text" inputmode="numeric" maxlength="8" id="inpPortalDualOtpCode" placeholder="${t.t("Enter 6-digit code","6-अंकीय कोड")}" style="${I}flex:1;" />
            <button type="button" class="btn btn-sm" id="btnPortalDualVerifyEmailOtp">✓ ${t.t("Verify","जाँचें")}</button>
          </div>
        `:`
          <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:6px;">
            <span style="font-size:11px;color:var(--muted);">${t.t("WhatsApp Verification Channel","व्हाट्सऐप सत्यापन")}</span>
            <span class="role-badge-pill">${t.esc(r)}</span>
          </div>
          <input type="tel" id="inpPortalDualOtpPhone" value="${t.esc(n.portalDualOtpPhoneVal||h||"")}" placeholder="+91 98765 43210" style="${I}" />
          <div class="otp-channel-row">
            <button type="button" class="btn btn-primary btn-sm" id="btnPortalDualSendWaOtp" style="width:100%;">💬 ${t.t("Send WhatsApp OTP / Quick-Verify","WhatsApp OTP भेजें")}</button>
          </div>
          <div class="otp-channel-row">
            <input type="text" maxlength="12" id="inpPortalDualOtpWaCode" placeholder="${t.t("Enter token / OTP","टोकन / OTP डालें")}" style="${I}flex:1;" />
            <button type="button" class="btn btn-sm" id="btnPortalDualVerifyWaOtp">✓ ${t.t("Verify","जाँचें")}</button>
          </div>
        `}
        ${n.portalDualOtpStatus?`<div class="otp-channel-status" role="status">${t.esc(n.portalDualOtpStatus)}</div>`:""}
      </div>
    `}_sn(X,"renderPortalDualOtpCardHtml");function bt(){if(!n.portalAuthModalOpen)return"";t.refreshPortalGoogleAuthSync();const i=n.portalGoogleAuth||{},h=n.portalAuthSettings||t.DEFAULT_PORTAL_AUTH_SETTINGS,m=n.portalAuthMode==="signup",x=n.portalAuthBusy,f="width:100%;padding:10px 12px;border-radius:10px;border:1.5px solid var(--border);background:var(--bg);color:var(--ink);font:inherit;font-size:13.5px;";let I="";if(i.signedIn){const r=i.displayName||i.email||t.t("Student","छात्र"),s=!!i.hasPassword,y=!!i.hasPhone,u=i.phoneNumber?String(i.phoneNumber).replace(/(\+\d{2})\d+(\d{4})/,"$1 •••• $2"):"",P=Array.isArray(i.providers)&&i.providers.length>1;I=`
        <div style="display:flex;align-items:center;gap:12px;margin-bottom:14px;">
          <div style="width:46px;height:46px;border-radius:50%;background:#2563EB;color:#fff;display:flex;align-items:center;justify-content:center;font-size:19px;font-weight:900;flex-shrink:0;">${t.esc((r.trim().charAt(0)||"S").toUpperCase())}</div>
          <div style="min-width:0;">
            <div style="font-weight:900;font-size:15px;color:var(--ink);">${t.esc(r)}${i.isAdmin?` <span style="padding:2px 9px;border-radius:999px;background:#FEF3C7;border:1px solid #FCD34D;color:#92400E;font-size:10px;font-weight:900;vertical-align:middle;">👑 ${t.t("ADMIN","एडमिन")}</span>`:""}</div>
            <div style="font-size:12px;color:var(--muted);">${t.esc(i.email||i.phoneNumber||"")}</div>
          </div>
        </div>
        ${n.portalAuthError?`<div style="margin-bottom:10px;padding:9px 11px;border-radius:10px;background:rgba(220,38,38,0.10);border:1px solid rgba(220,38,38,0.35);color:#dc2626;font-size:12px;font-weight:700;">${t.esc(n.portalAuthError)}</div>`:""}
        ${n.portalAuthNotice?`<div style="margin-bottom:10px;padding:9px 11px;border-radius:10px;background:rgba(22,163,74,0.12);border:1px solid rgba(22,163,74,0.40);color:#16a34a;font-size:12px;font-weight:700;">${t.esc(n.portalAuthNotice)}</div>`:""}
        ${h.emailAuthEnabled!==!1?`
        <div style="padding:12px;border-radius:12px;border:1px solid var(--border);background:var(--bg-elevated, var(--surface-subtle));margin-bottom:10px;">
          <div style="font-weight:800;font-size:12.5px;color:var(--ink);margin-bottom:8px;">🔑 ${t.t("Email + Password Login","ईमेल + पासवर्ड लॉगिन")}</div>
          ${s?`
            <div style="font-size:12px;color:#16a34a;font-weight:700;margin-bottom:8px;">✓ ${t.t("Email/Password Linked","ईमेल/पासवर्ड लिंक है")}</div>
            <input type="password" id="portalLinkNewPassword" placeholder="${t.t("New password (min 6 chars)","नया पासवर्ड (कम से कम 6 अक्षर)")}" style="${f}" />
            <button type="button" class="btn btn-sm" id="btnPortalUpdatePassword" style="width:100%;margin-top:8px;" ${x?"disabled":""}>${t.t("Change Password","पासवर्ड बदलें")}</button>
          `:`
            <input type="email" id="portalLinkEmail" value="${t.esc(i.email||"")}" placeholder="you@example.com" style="${f}" />
            <input type="password" id="portalLinkPassword" placeholder="${t.t("Set password (min 6 chars)","पासवर्ड सेट करें (कम से कम 6 अक्षर)")}" style="${f}margin-top:8px;" />
            <button type="button" class="btn btn-primary btn-sm" id="btnPortalLinkEmailPwd" style="width:100%;margin-top:8px;" ${x?"disabled":""}>${t.t("Link Email & Password","ईमेल और पासवर्ड जोड़ें")}</button>
          `}
        </div>`:""}
        ${h.phoneSmsEnabled!==!1?`
        <div style="padding:12px;border-radius:12px;border:1px solid var(--border);background:var(--bg-elevated, var(--surface-subtle));margin-bottom:10px;">
          <div style="font-weight:800;font-size:12.5px;color:var(--ink);margin-bottom:8px;">📱 ${t.t("Phone Verification","फ़ोन वेरिफ़िकेशन")}</div>
          ${y?`
            <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;">
              <span style="font-size:12.5px;color:#16a34a;font-weight:800;">📱 ${t.esc(u||t.t("Phone","फ़ोन"))} Verified ✓</span>
              ${P?`<button type="button" class="btn btn-sm" id="btnPortalUnlinkPhone" ${x?"disabled":""}>${t.t("Unlink","हटाएं")}</button>`:""}
            </div>
          `:`
            <input type="tel" id="portalLinkPhone" placeholder="+91 98765 43210" style="${f}" />
            ${n.portalPhoneLinkStage==="code"?`
              <input type="text" inputmode="numeric" id="portalLinkPhoneCode" placeholder="${t.t("Enter OTP","OTP डालें")}" style="${f}margin-top:8px;" />
              <button type="button" class="btn btn-primary btn-sm" id="btnPortalVerifyPhoneLink" style="width:100%;margin-top:8px;" ${x?"disabled":""}>${t.t("Verify & Link Phone","OTP जांचें और जोड़ें")}</button>
            `:`
              <button type="button" class="btn btn-primary btn-sm" id="btnPortalSendPhoneLink" style="width:100%;margin-top:8px;" ${x?"disabled":""}>${t.t("Send OTP to Verify","वेरिफ़ाई करने के लिए OTP भेजें")}</button>
            `}
          `}
        </div>`:""}
        ${X(i.email||"",i.phoneNumber||"")}
        <div style="display:flex;gap:8px;margin-top:12px;">
          <button type="button" class="btn btn-sm" id="btnPortalSyncNow" style="flex:1;">☁️ ${t.t("Sync Now","सिंक करें")}</button>
          <button type="button" class="btn btn-sm" id="btnPortalAuthSignOut" style="flex:1;">${t.t("Sign Out","साइन आउट")}</button>
        </div>
        <div style="margin-top:10px;padding-top:10px;border-top:1px solid var(--border);display:flex;flex-direction:column;gap:6px;">
          <button type="button" class="btn btn-sm" id="btnPortalRequestDeletion" ${n.portalDeletionRequestBusy?"disabled":""} style="color:#dc2626;border-color:rgba(220,38,38,0.4);width:100%;">
            🗑️ ${t.t("Request account & data deletion","खाता व डेटा डिलीट अनुरोध भेजें")}
          </button>
          ${n.portalDeletionRequestStatus?`<div style="font-size:11.5px;color:var(--brand);font-weight:700;" role="status">${t.esc(n.portalDeletionRequestStatus)}</div>`:""}
        </div>
      `}else{const r=h.googleAuthEnabled!==!1,s=h.emailAuthEnabled!==!1||!r,y=h.phoneSmsEnabled!==!1,u=n.portalAuthStep==="email_signin"&&s?"email_signin":n.portalAuthStep==="signup"&&s?"signup":n.portalAuthStep==="otp"?"otp":"welcome",P=u==="signup",k=n.portalAuthSignInTab==="phone"&&y?"phone":"otp",w=n.portalGuardianConsentChecked===!0,c=x?"disabled":"",O='<svg width="17" height="17" viewBox="0 0 24 24" aria-hidden="true"><path fill="#4285F4" d="M23.49 12.27c0-.8-.07-1.57-.2-2.31H12v4.37h6.45a5.52 5.52 0 0 1-2.39 3.62v3h3.87c2.26-2.08 3.56-5.15 3.56-8.68Z"/><path fill="#34A853" d="M12 24c3.24 0 5.95-1.07 7.93-2.91l-3.87-3c-1.07.72-2.45 1.15-4.06 1.15-3.12 0-5.77-2.11-6.72-4.95H1.29v3.1A12 12 0 0 0 12 24Z"/><path fill="#FBBC05" d="M5.28 14.29a7.2 7.2 0 0 1 0-4.58v-3.1H1.29a12 12 0 0 0 0 10.78l3.99-3.1Z"/><path fill="#EA4335" d="M12 4.76c1.76 0 3.34.61 4.58 1.8l3.44-3.44A11.96 11.96 0 0 0 12 0 12 12 0 0 0 1.29 6.61l3.99 3.1C6.23 6.87 8.88 4.76 12 4.76Z"/></svg>',C=`
        <div class="portal-auth-consent">
          <span>
            ${t.t("By continuing, you agree to the","")}
            <button type="button" class="portal-auth-inline-policy" data-portal-open-info="privacy">${t.t("Privacy Policy","")}</button>
            ${t.t("&","")}
            <button type="button" class="portal-auth-inline-policy" data-portal-open-info="terms">${t.t("Terms & Rules","")}</button>
          </span>
        </div>
        `,$=String(i.recentEmail||"").trim(),E=String(i.recentName||"").trim(),q=String(i.recentProvider||"").trim().toLowerCase(),B=q.includes("google")?"Google":q.includes("phone")?t.t("Phone","फ़ोन"):q?t.t("Email","ईमेल"):"",j=E||$||t.t("Recent Account","हालिया खाता"),b=`
          ${n.portalAuthError?`<div class="portal-auth-alert is-error" role="alert">${t.esc(n.portalAuthError)}</div>`:""}
          ${n.portalAuthNotice?`<div class="portal-auth-alert is-ok" role="status">${t.esc(n.portalAuthNotice)}</div>`:""}
        `;u==="welcome"?I=`
          <div class="portal-auth-head">
            <span class="portal-auth-emblem" aria-hidden="true">📚</span>
            <span class="portal-auth-eyebrow">${t.t("AbhyasOS Study Portal","AbhyasOS अध्ययन पोर्टल")}</span>
            <div class="portal-auth-title">${t.t("Welcome to AbhyasOS","AbhyasOS में आपका स्वागत है")}</div>
            <div class="portal-auth-sub">${t.t("Sign in to sync your progress across devices, or explore offline as a guest.","अपनी प्रगति सिंक करने के लिए साइन इन करें, या अतिथि के रूप में बिना लॉगिन पढ़ें।")}</div>
          </div>

          ${$?`
          <div class="portal-auth-recent-card">
            <button type="button" class="portal-auth-recent-hit" id="btnPortalRecentContinue" ${c}>
              <span class="portal-auth-recent-avatar">${t.esc((j.trim().charAt(0)||"S").toUpperCase())}</span>
              <span style="min-width:0;flex:1;">
                <div style="font-size:10.5px;font-weight:800;color:var(--brand);text-transform:uppercase;letter-spacing:0.04em;">${t.t("Recent login ID","हालिया लॉगिन आईडी")}</div>
                <div style="font-size:13px;font-weight:800;color:var(--ink);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${t.esc(j)}</div>
                <div style="font-size:11.2px;color:var(--muted);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${t.esc($)}${B?` · ${t.esc(B)}`:""}</div>
              </span>
              <span style="font-size:12px;font-weight:800;color:var(--brand);flex-shrink:0;">${t.t("Continue","जारी रखें")} →</span>
            </button>
            <button type="button" class="portal-auth-recent-dismiss" id="btnPortalDismissRecent" aria-label="${t.t("Remove recent account","हालिया खाता हटाएं")}">✕</button>
          </div>
          `:""}

          ${b}

          ${r?`
          <button type="button" class="btn portal-auth-google" id="btnPortalAuthGoogle" ${c}>${O}<span>${t.t("Continue with Google","Google से जारी रखें")}</span></button>
          `:""}

          ${C}

          ${s?`
          <div class="portal-auth-divider"><span>${t.t("or use email","या ईमेल से")}</span></div>
          <div class="portal-auth-secondary-grid">
            <button type="button" class="portal-auth-choice-btn" id="btnPortalGoEmailSignIn" ${c}>✉️ ${t.t("Email Sign In","ईमेल साइन इन")}</button>
            <button type="button" class="portal-auth-choice-btn" id="btnPortalGoSignUp" ${c}>✨ ${t.t("Create Account","नया खाता")}</button>
          </div>
          `:""}

          <button type="button" class="portal-auth-otp-link" id="btnPortalGoOtp" ${c}>📱 ${t.t("Mobile SMS / Quick OTP Login","मोबाइल SMS / त्वरित OTP लॉगिन")}</button>

          <div class="portal-auth-guest-wrap">
            <button type="button" class="portal-auth-guest-btn" id="btnPortalContinueGuest">
              <span>👤 ${n.portalGuestMode?t.t("Keep studying in Guest Mode","गेस्ट मोड में पढ़ाई जारी रखें"):t.t("Continue as Guest","अतिथि (Guest Mode) के रूप में जारी रखें")}</span>
              <span class="portal-auth-guest-sub">${t.t("Full offline notes, revision, mock tests & leaderboard preview","ऑफ़लाइन नोट्स, रिवीज़न, टेस्ट और लीडरबोर्ड देखें")}</span>
            </button>
          </div>
          `:u==="email_signin"||u==="signup"?I=`
          <div class="portal-auth-back-row">
            <button type="button" class="portal-auth-back" id="btnPortalAuthBack">← ${t.t("Back","वापस")}</button>
            <span class="portal-auth-step-pill">${P?t.t("Create Account","नया खाता"):t.t("Email Sign In","ईमेल साइन इन")}</span>
          </div>

          <div class="portal-auth-head">
            <div class="portal-auth-title">${P?t.t("Create your account","अपना नया खाता बनाएँ"):t.t("Sign in with Email","ईमेल से साइन इन करें")}</div>
            <div class="portal-auth-sub">${P?t.t("Save your study streak, bookmarks & cloud progress across devices.","अपनी स्ट्रीक, बुकमार्क और प्रगति क्लाउड में सुरक्षित रखें।"):t.t("Enter your registered email and password to continue.","जारी रखने के लिए अपना पंजीकृत ईमेल व पासवर्ड डालें।")}</div>
          </div>

          ${b}

          ${P?`
            <label class="portal-auth-label" for="portalAuthName">${t.t("Your Name (Optional)","आपका नाम (वैकल्पिक)")}</label>
            <div class="portal-auth-input-wrap">
              <span aria-hidden="true">👤</span>
              <input type="text" id="portalAuthName" value="${t.esc(n.portalAuthNameVal||"")}" placeholder="${t.t("e.g. Aarav Kumar","जैसे: आरव कुमार")}" autocomplete="name" maxlength="36" />
            </div>
          `:""}

          <label class="portal-auth-label" for="portalAuthEmail">${t.t("Email address","ईमेल पता")}</label>
          <div class="portal-auth-input-wrap">
            <span aria-hidden="true">✉️</span>
            <input type="email" id="portalAuthEmail" value="${t.esc(n.portalAuthEmailVal||(P?"":$))}" placeholder="you@example.com" autocomplete="email" />
          </div>

          <div class="portal-auth-label-row">
            <label class="portal-auth-label" for="portalAuthPassword" style="margin:0;">${t.t("Password","पासवर्ड")}</label>
            ${P?"":`<button type="button" class="portal-auth-inline-link" id="btnPortalAuthForgot" ${x?"disabled":""}>${t.t("Forgot password?","पासवर्ड भूल गए?")}</button>`}
          </div>
          <div class="portal-auth-input-wrap" style="margin-top:6px;">
            <span aria-hidden="true">🔒</span>
            <input type="password" id="portalAuthPassword" value="${t.esc(n.portalAuthPasswordVal||"")}" placeholder="${t.t("At least 6 characters","At least 6 characters")}" autocomplete="${P?"new-password":"current-password"}" />
            <button type="button" class="portal-auth-eye" id="btnPortalAuthPwEye" aria-label="${t.t("Show password","पासवर्ड दिखाएँ")}">${t.t("Show","दिखाएँ")}</button>
          </div>

          ${C}

          <button type="button" class="btn btn-primary portal-auth-submit" id="btnPortalAuthSubmit" ${c}>${x?t.t("Please wait…","रुकें…"):P?t.t("Create Account","खाता बनाएँ"):t.t("Sign In","साइन इन करें")} →</button>

          <div class="portal-auth-switch-row">
            ${P?`
              ${t.t("Already have an account?","पहले से खाता है?")}
              <button type="button" class="portal-auth-inline-policy" id="btnPortalSwitchToSignIn">${t.t("Sign In","साइन इन करें")}</button>
            `:`
              ${t.t("New to AbhyasOS?","AbhyasOS पर नए हैं?")}
              <button type="button" class="portal-auth-inline-policy" id="btnPortalSwitchToSignUp">${t.t("Create Account","नया खाता बनाएँ")}</button>
            `}
          </div>
          `:I=`
          <div class="portal-auth-back-row">
            <button type="button" class="portal-auth-back" id="btnPortalAuthBack">← ${t.t("Back","वापस")}</button>
            <span class="portal-auth-step-pill">${t.t("OTP Verification","OTP सत्यापन")}</span>
          </div>

          <div class="portal-auth-head">
            <div class="portal-auth-title">${t.t("Sign in with Mobile / Quick OTP","मोबाइल / त्वरित OTP लॉगिन")}</div>
            <div class="portal-auth-sub">${t.t("Verify via SMS code or quick OTP without remembering a password.","बिना पासवर्ड याद रखे SMS या त्वरित OTP से सत्यापित करें।")}</div>
          </div>

          ${y?`
          <div class="otp-channel-tabs portal-auth-channels">
            <button type="button" class="btn btn-sm otp-channel-tab ${k==="phone"?"is-active":""}" data-portal-auth-tab="phone">📱 ${t.t("Mobile SMS","मोबाइल SMS")}</button>
            <button type="button" class="btn btn-sm otp-channel-tab ${k==="otp"?"is-active":""}" data-portal-auth-tab="otp">🔐 ${t.t("Quick OTP","त्वरित OTP")}</button>
          </div>
          `:""}

          ${b}

          ${k==="phone"&&y?`
            <label class="portal-auth-label" for="portalAuthPhone">${t.t("Mobile number","मोबाइल नंबर")}</label>
            <div class="portal-auth-input-wrap">
              <span aria-hidden="true">📱</span>
              <input type="tel" id="portalAuthPhone" value="${t.esc(n.portalPhoneNumberVal||"")}" placeholder="+91 98765 43210" autocomplete="tel" />
            </div>
            ${n.portalPhoneStage==="code"?`
            <div class="portal-auth-input-wrap" style="margin-top:10px;">
              <span aria-hidden="true">🔢</span>
              <input type="text" inputmode="numeric" id="portalAuthPhoneCode" placeholder="${t.t("Enter OTP","OTP डालें")}" />
            </div>
            <button type="button" class="btn btn-primary portal-auth-submit" id="btnPortalPhoneVerify" ${c}>${t.t("Verify OTP","OTP जांचें")} →</button>
            <button type="button" class="btn btn-sm portal-auth-linkbtn" id="btnPortalPhoneResend" ${c}>${t.t("Resend OTP on Mobile","मोबाइल पर OTP दोबारा भेजें")}</button>
            `:`
            <button type="button" class="btn btn-primary portal-auth-submit" id="btnPortalPhoneSend" ${c}>📱 ${t.t("Send OTP on Mobile","मोबाइल पर OTP भेजें")}</button>
            `}
          `:`
            ${X(n.portalAuthEmailVal||$||"",n.portalPhoneNumberVal||"")}
          `}

          ${C}
          `}return t.isPortalAuthGateRequired()?`
      <div class="portal-auth-fullscreen" id="portalAuthBackdrop" role="dialog" aria-modal="true" aria-label="${t.t("Sign in to AbhyasOS","AbhyasOS में साइन इन करें")}">
        <div class="portal-auth-modal">
          ${I}
        </div>
      </div>
    `:`
      <div class="onboarding-backdrop" id="portalAuthBackdrop" style="z-index:1700;">
        <div class="onboarding-modal portal-auth-modal">
          <button type="button" class="portal-auth-close" id="btnClosePortalAuth" aria-label="${t.t("Close","बंद करें")}">✕</button>
          ${I}
        </div>
      </div>
    `}_sn(bt,"renderPortalAuthModalHtml");function lt(i){const h=String(i||"").replace(/\D/g,"");return h.length===10?"91"+h:h}_sn(lt,"normalizePortalOtpPhone");function H(i){const h=i==="email"||String(i||"").includes("@")?"email":"phone";return t.PORTAL_PENDING_OTP_KEY+"."+h}_sn(H,"portalOtpSlotKey");function ot(i){try{if(typeof crypto!="undefined"&&typeof crypto.getRandomValues=="function"){const h=new Uint32Array(1);return crypto.getRandomValues(h),h[0]%i}}catch(h){}return Math.floor(Math.random()*i)}_sn(ot,"portalCryptoRandomInt");function K(i){try{localStorage.setItem(H(i&&(i.channel||i.identifier)),JSON.stringify(i))}catch(h){}}_sn(K,"savePortalPendingOtp");function dt(i){try{const h=localStorage.getItem(H(i));return h?JSON.parse(h):null}catch(h){return null}}_sn(dt,"readPortalPendingOtp");function nt(i,h){const m=dt(i);if(!m||!m.codeHash)return Promise.resolve({ok:!1,msg:t.t("Tap Send OTP first.","पहले OTP भेजें।")});if(Date.now()>Number(m.expiresAtMs||0)){try{localStorage.removeItem(H(i))}catch(x){}return Promise.resolve({ok:!1,msg:t.t("OTP expired (10m). Request a new one.","OTP समाप्त हो गया — नया भेजें।")})}return String(m.identifier||"")!==String(i||"")?Promise.resolve({ok:!1,msg:t.t("Identifier changed — send a fresh OTP.","ईमेल/नंबर बदल गया — नया OTP भेजें।")}):t.sha256HexPortal(i+":"+String(h||"").trim()).then(function(x){if(x!==m.codeHash){const f=Number(m.attemptsLeft||1)-1;if(f<=0){try{localStorage.removeItem(H(i))}catch(I){}return{ok:!1,msg:t.t("Too many wrong attempts — request new OTP.","अधिक गलत प्रयास — नया OTP भेजें।")}}return m.attemptsLeft=f,K(m),{ok:!1,msg:t.t(`Wrong code — ${f} attempt(s) left.`,`गलत कोड — ${f} प्रयास शेष।`)}}try{localStorage.removeItem(H(i))}catch(f){}return{ok:!0,identifier:i}})}_sn(nt,"verifyPortalPendingOtp");function st(){const i=_sn(function(){e==="dashboard"?t.renderDashboard():t.renderPortalGlobalOverlays()},"refreshAuthUi"),h=_sn(function(){const A=document.getElementById("portalAuthName");A&&(n.portalAuthNameVal=String(A.value||""));const _=document.getElementById("portalAuthEmail");_&&(n.portalAuthEmailVal=String(_.value||""));const P=document.getElementById("portalAuthPassword");P&&(n.portalAuthPasswordVal=String(P.value||""));const N=document.getElementById("portalAuthPhone");N&&(n.portalPhoneNumberVal=String(N.value||""))},"preserveAuthDraftInputs"),m=_sn(function(){n.portalGuardianConsentChecked=!0,n.portalConsentHighlight=!1;try{window.AndroidBridge&&typeof window.AndroidBridge.setPolicyConsentAccepted=="function"&&window.AndroidBridge.setPolicyConsentAccepted(!0)}catch(_e){}return!0},"requireConsentOk"),x=document.getElementById("btnClosePortalAuth");x&&(x.onclick=function(){t.isPortalAuthGateRequired()||(n.portalAuthPasswordVal="",n.portalAuthModalOpen=!1,n.portalAuthBusy=!1,n.portalConsentHighlight=!1,i())});const f=document.getElementById("btnPortalAuthBack");f&&(f.onclick=function(){h(),n.portalAuthPasswordVal="",n.portalAuthStep="welcome",n.portalAuthError="",n.portalAuthNotice="",n.portalConsentHighlight=!1,i()});const I=_sn(function(A){h(),n.portalAuthMode=A?"signup":"signin",n.portalAuthStep=A?"signup":"email_signin",n.portalAuthError="",n.portalAuthNotice="",n.portalConsentHighlight=!1,i()},"openEmailStep"),l=document.getElementById("btnPortalGoEmailSignIn");l&&(l.onclick=function(){I(!1)});const r=document.getElementById("btnPortalSwitchToSignIn");r&&(r.onclick=function(){I(!1)});const s=document.getElementById("btnPortalGoSignUp");s&&(s.onclick=function(){I(!0)});const y=document.getElementById("btnPortalSwitchToSignUp");y&&(y.onclick=function(){I(!0)});const u=document.getElementById("btnPortalGoOtp");u&&(u.onclick=function(){h();const A=n.portalAuthSettings||t.DEFAULT_PORTAL_AUTH_SETTINGS;n.portalAuthSignInTab=A.phoneSmsEnabled!==!1?"phone":"otp",n.portalAuthStep="otp",n.portalAuthError="",n.portalAuthNotice="",n.portalConsentHighlight=!1,i()});const P=document.getElementById("btnPortalRecentContinue");P&&(P.onclick=function(){const A=n.portalGoogleAuth||{},_=String(A.recentProvider||"").toLowerCase(),N=String(A.recentEmail||"").trim();if(_.includes("google")||!N.includes("@")){if(!m())return;n.portalAuthBusy=!0,n.portalAuthError="",i(),window.AndroidBridge&&window.AndroidBridge.requestGoogleSignIn?window.AndroidBridge.requestGoogleSignIn():(n.portalAuthBusy=!1,n.portalAuthError=t.t("Google sign-in is available inside the Android app.","Google साइन इन Android ऐप के अंदर उपलब्ध है।"),i())}else n.portalAuthEmailVal=N,I(!1)});const k=document.getElementById("btnPortalDismissRecent");k&&(k.onclick=function(){window.AndroidBridge&&typeof window.AndroidBridge.dismissRecentLoginHint=="function"&&window.AndroidBridge.dismissRecentLoginHint(),n.portalGoogleAuth&&(n.portalGoogleAuth.recentEmail="",n.portalGoogleAuth.recentName="",n.portalGoogleAuth.recentProvider=""),i()});const w=document.getElementById("btnPortalContinueGuest");w&&(w.onclick=function(){n.portalGuestMode=!0;try{localStorage.setItem(n.PORTAL_GUEST_MODE_KEY,"1")}catch(A){}if(n.portalAuthModalOpen=!1,n.portalAuthBusy=!1,n.portalAuthError="",n.portalAuthNotice="",n.portalConsentHighlight=!1,window.AndroidBridge&&typeof window.AndroidBridge.setGuestModeActive=="function")try{window.AndroidBridge.setGuestModeActive(!0)}catch(A){}t.showPortalToast(t.t("👤 Guest Mode active — study offline & preview leaderboard anytime.","👤 Guest Mode चालू — ऑफ़लाइन पढ़ें व लीडरबोर्ड देखें।"),"ok"),i()}),document.querySelectorAll("[data-portal-auth-tab]").forEach(function(A){A.onclick=function(){h(),n.portalAuthSignInTab=A.getAttribute("data-portal-auth-tab")||"phone",n.portalAuthError="",i()}});const c=document.getElementById("portalAuthBackdrop");c&&(c.onclick=function(A){!t.isPortalAuthGateRequired()&&A.target===c&&(n.portalAuthModalOpen=!1,n.portalAuthBusy=!1,i())});const O=document.getElementById("chkPortalGuardianConsent");O&&(O.onchange=function(){if(n.portalGuardianConsentChecked=!!O.checked,n.portalConsentDirty=!0,n.portalConsentHighlight=!1,n.portalAuthError&&O.checked&&(n.portalAuthError=""),window.AndroidBridge&&typeof window.AndroidBridge.setPolicyConsentAccepted=="function")try{window.AndroidBridge.setPolicyConsentAccepted(n.portalGuardianConsentChecked)}catch(A){}});const C=document.getElementById("btnPortalRequestDeletion");C&&(C.onclick=function(){n.portalDeletionRequestBusy||window.confirm(t.t("Request permanent deletion of your cloud account & data (profile, vault sync, test history, bookmarks, topper notes)?","क्या आप अपने क्लाउड खाते व डेटा (प्रोफ़ाइल, वॉल्ट, टेस्ट इतिहास, बुकमार्क, नोट्स) को स्थायी रूप से हटाने का अनुरोध भेजना चाहते हैं?"))&&(window.AndroidBridge&&typeof window.AndroidBridge.requestOwnDataDeletion=="function"?(n.portalDeletionRequestBusy=!0,n.portalDeletionRequestStatus=t.t("Submitting deletion request…","डिलीशन अनुरोध भेजा जा रहा है…"),i(),window.AndroidBridge.requestOwnDataDeletion("User requested in-app account & cloud data deletion")):(n.portalDeletionRequestStatus=t.t("Deletion request requires Android app cloud bridge.","यह अनुरोध Android ऐप क्लाउड ब्रिज से जाता है।"),i()))});const $=document.getElementById("btnPortalAuthGoogle");$&&($.onclick=function(){m()&&(n.portalAuthBusy=!0,n.portalAuthError="",i(),window.AndroidBridge&&window.AndroidBridge.requestGoogleSignIn?window.AndroidBridge.requestGoogleSignIn():(n.portalAuthBusy=!1,n.portalAuthError=t.t("Google sign-in is available inside the Android app.","Google साइन इन Android ऐप के अंदर उपलब्ध है।"),i()))});const E=document.getElementById("btnPortalAuthSignOut");E&&(E.onclick=function(){window.AndroidBridge&&window.AndroidBridge.requestGoogleSignOut&&window.AndroidBridge.requestGoogleSignOut()});const q=document.getElementById("btnPortalSyncNow");q&&(q.onclick=function(){t.triggerCloudVaultSync(!0),n.portalAuthNotice=t.t("Cloud sync chal raha hai...","क्लाउड सिंक हो रहा है..."),i()});const B=document.getElementById("btnPortalLinkEmailPwd");B&&(B.onclick=function(){const A=(document.getElementById("portalLinkEmail")&&document.getElementById("portalLinkEmail").value||"").trim(),_=document.getElementById("portalLinkPassword")&&document.getElementById("portalLinkPassword").value||"";n.portalAuthBusy=!0,n.portalAuthError="",n.portalAuthNotice="",i(),window.AndroidBridge&&window.AndroidBridge.linkEmailPassword&&window.AndroidBridge.linkEmailPassword(A,_)});const j=document.getElementById("btnPortalUpdatePassword");j&&(j.onclick=function(){const A=document.getElementById("portalLinkNewPassword")&&document.getElementById("portalLinkNewPassword").value||"";n.portalAuthBusy=!0,n.portalAuthError="",n.portalAuthNotice="",i(),window.AndroidBridge&&window.AndroidBridge.updatePassword&&window.AndroidBridge.updatePassword(A)});const b=document.getElementById("btnPortalSendPhoneLink");b&&(b.onclick=function(){const A=(document.getElementById("portalLinkPhone")&&document.getElementById("portalLinkPhone").value||"").trim();n.portalAuthBusy=!0,n.portalAuthError="",n.portalAuthNotice="",i(),window.AndroidBridge&&window.AndroidBridge.sendPhoneLinkCode&&window.AndroidBridge.sendPhoneLinkCode(A)});const Q=document.getElementById("btnPortalVerifyPhoneLink");Q&&(Q.onclick=function(){const A=(document.getElementById("portalLinkPhoneCode")&&document.getElementById("portalLinkPhoneCode").value||"").trim();n.portalAuthBusy=!0,n.portalAuthError="",n.portalAuthNotice="",i(),window.AndroidBridge&&window.AndroidBridge.verifyPhoneLinkCode&&window.AndroidBridge.verifyPhoneLinkCode(A)});const z=document.getElementById("btnPortalUnlinkPhone");z&&(z.onclick=function(){n.portalAuthBusy=!0,n.portalAuthError="",n.portalAuthNotice="",i(),window.AndroidBridge&&window.AndroidBridge.unlinkProvider&&window.AndroidBridge.unlinkProvider("phone")}),document.querySelectorAll("[data-portal-auth-mode]").forEach(function(A){A.onclick=function(){const _=document.getElementById("portalAuthEmail");_&&(n.portalAuthEmailVal=_.value||""),n.portalAuthMode=A.getAttribute("data-portal-auth-mode")==="signup"?"signup":"signin",n.portalAuthError="",i()}});const V=document.getElementById("btnPortalAuthPwEye");V&&(V.onclick=function(){const A=document.getElementById("portalAuthPassword");if(!A)return;const _=A.type==="password";A.type=_?"text":"password",V.textContent=_?t.t("Hide","छिपाएँ"):t.t("Show","दिखाएँ")});const ct=document.getElementById("btnPortalAuthSubmit");ct&&(ct.onclick=function(){if(h(),!m())return;const A=document.getElementById("portalAuthEmail"),_=document.getElementById("portalAuthPassword"),N=A?String(A.value||"").trim():"",R=_?String(_.value||""):"";if(n.portalAuthEmailVal=N,!N||N.indexOf("@")<0||N.indexOf(".")<0){n.portalAuthError=t.t("Please enter a valid email address.","कृपया सही ईमेल डालें।"),i();return}const F=n.portalAuthStep==="signup"||n.portalAuthMode==="signup";if(F&&R.length<6){n.portalAuthError=t.t("Password must be at least 6 characters.","पासवर्ड कम से कम 6 अक्षर का होना चाहिए।"),i();return}if(!R){n.portalAuthError=t.t("Please enter your password.","कृपया अपना पासवर्ड डालें।"),i();return}n.portalAuthBusy=!0,n.portalAuthError="",i();const U=window.AndroidBridge||{};F&&U.requestEmailPasswordSignUp?U.requestEmailPasswordSignUp(N,R):U.requestEmailPasswordSignIn?U.requestEmailPasswordSignIn(N,R):(n.portalAuthBusy=!1,n.portalAuthError=t.t("Email sign-in is available inside the Android app.","ईमेल साइन इन Android ऐप के अंदर उपलब्ध है।"),i())});const gt=document.getElementById("btnPortalAuthForgot");gt&&(gt.onclick=function(){const A=document.getElementById("portalAuthEmail"),_=A?String(A.value||"").trim():"";if(n.portalAuthEmailVal=_,!_||_.indexOf("@")<0||_.indexOf(".")<0){n.portalAuthError=t.t("Please enter your email address first, then tap Forgot Password.","Please enter your email address first, then tap Forgot Password."),n.portalAuthNotice="",i();return}n.portalAuthBusy=!0,n.portalAuthError="",n.portalAuthNotice="",i(),window.AndroidBridge&&window.AndroidBridge.sendPasswordResetEmail?window.AndroidBridge.sendPasswordResetEmail(_):(n.portalAuthBusy=!1,n.portalAuthError=t.t("Password reset is available inside the Android app.","पासवर्ड रीसेट Android ऐप के अंदर उपलब्ध है।"),i())});const ft=_sn(function(){if(h(),!m())return;const A=document.getElementById("portalAuthPhone"),_=A?String(A.value||"").trim():"";if(n.portalPhoneNumberVal=_,_.replace(/[^0-9+]/g,"").length<10){n.portalAuthError=t.t("Sahi mobile number dalen — jaise +91 98765 43210.","सही मोबाइल नंबर डालें — जैसे +91 98765 43210।"),n.portalAuthNotice="",i();return}n.portalAuthBusy=!0,n.portalAuthError="",n.portalAuthNotice="",i(),window.AndroidBridge&&window.AndroidBridge.requestPhoneSendCode?window.AndroidBridge.requestPhoneSendCode(_):(n.portalAuthBusy=!1,n.portalAuthError=t.t("Mobile OTP is available inside the Android app.","मोबाइल OTP Android ऐप के अंदर उपलब्ध है।"),i())},"portalPhoneSendHandler"),yt=document.getElementById("btnPortalPhoneSend");yt&&(yt.onclick=ft);const vt=document.getElementById("btnPortalPhoneResend");vt&&(vt.onclick=ft);const At=document.getElementById("btnPortalPhoneVerify");At&&(At.onclick=function(){if(!m())return;const A=document.getElementById("portalAuthPhoneCode"),_=A?String(A.value||"").trim():"";if(_.length<4){n.portalAuthError=t.t("Sahi OTP dalen.","सही OTP डालें।"),n.portalAuthNotice="",i();return}n.portalAuthBusy=!0,n.portalAuthError="",n.portalAuthNotice="",i(),window.AndroidBridge&&window.AndroidBridge.requestPhoneVerifyCode?window.AndroidBridge.requestPhoneVerifyCode(_):(n.portalAuthBusy=!1,n.portalAuthError=t.t("Mobile OTP is available inside the Android app.","मोबाइल OTP Android ऐप के अंदर उपलब्ध है।"),i())}),document.querySelectorAll("[data-portal-dual-otp-tab]").forEach(function(A){A.onclick=function(){n.portalDualOtpTab=this.getAttribute("data-portal-dual-otp-tab")||"email",n.portalDualOtpStatus="",i()}});const wt=document.getElementById("btnPortalDualSendEmailOtp");wt&&(wt.onclick=function(){const A=String(document.getElementById("inpPortalDualOtpEmail")&&document.getElementById("inpPortalDualOtpEmail").value||"").trim().toLowerCase();if(n.portalDualOtpEmailVal=A,!/^\S+@\S+\.\S+$/.test(A)){n.portalDualOtpStatus=t.t("Enter a valid email address.","मान्य ईमेल पता डालें।"),i();return}let _="";for(let R=0;R<6;R++)_+=String(ot(10));const N=Date.now()+600*1e3;t.sha256HexPortal(A+":"+_).then(function(R){K({identifier:A,channel:"email",codeHash:R,expiresAtMs:N,attemptsLeft:5}),n.portalDualOtpExpiresAt=N,n.portalDualOtpStatus=t.t("📧 6-digit Email OTP prepared (valid 10 min). Opening mail app…","📧 6-अंकीय Email OTP तैयार है (10 मिनट मान्य)। मेल ऐप खुल रहा है…"),i();try{const F=encodeURIComponent("Your AbhyasOS verification code"),U=encodeURIComponent(`Your AbhyasOS verification code is: ${_}. Valid for 10 minutes.`);window.location.href=`mailto:${A}?subject=${F}&body=${U}`}catch(F){}})});const St=document.getElementById("btnPortalDualVerifyEmailOtp");St&&(St.onclick=function(){const A=String(document.getElementById("inpPortalDualOtpEmail")&&document.getElementById("inpPortalDualOtpEmail").value||"").trim().toLowerCase(),_=String(document.getElementById("inpPortalDualOtpCode")&&document.getElementById("inpPortalDualOtpCode").value||"").trim();nt(A,_).then(function(N){if(N.ok){try{localStorage.setItem("abhyasos.emailVerified.v1","1")}catch(R){}n.portalDualOtpExpiresAt=0,n.portalDualOtpStatus=`✓ Email OTP verified: ${N.identifier}`,t.showPortalToast(n.portalDualOtpStatus,"ok")}else n.portalDualOtpStatus=N.msg;i()})});const xt=document.getElementById("btnPortalDualSendWaOtp");xt&&(xt.onclick=function(){const A=String(document.getElementById("inpPortalDualOtpPhone")&&document.getElementById("inpPortalDualOtpPhone").value||"").trim();n.portalDualOtpPhoneVal=A;const _=lt(A);if(_.length<11||_.length>15){n.portalDualOtpStatus=t.t("Enter a valid 10-digit mobile number.","सही 10-अंकीय मोबाइल नंबर डालें।"),i();return}const N="ABCDEFGHJKLMNPQRSTUVWXYZ23456789";let R="";for(let U=0;U<8;U++)R+=N.charAt(ot(N.length));const F=Date.now()+600*1e3;t.sha256HexPortal(_+":"+R).then(function(U){K({identifier:_,channel:"whatsapp",codeHash:U,expiresAtMs:F,attemptsLeft:5}),n.portalDualOtpExpiresAt=F;const W=n.portalWaCloudConfig||{},at=n.portalAuthSettings||t.DEFAULT_PORTAL_AUTH_SETTINGS,Y=`https://wa.me/${_}?text=${encodeURIComponent(`Your AbhyasOS verification token is: ${R}. Valid for 10 minutes.`)}`;if(at.whatsappProvider==="webhook"&&at.whatsappWebhookUrl){fetch(at.whatsappWebhookUrl,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({phone:_,code:R,templateName:at.whatsappTemplateName})}).then(function(G){if(n.portalDualOtpStatus=G.ok?t.t("💬 WhatsApp OTP sent via Webhook (valid 10 min).","💬 WhatsApp OTP भेज दिया गया है (10 मिनट मान्य)।"):t.t("💬 Opening WhatsApp Quick-Verify…","💬 WhatsApp Quick-Verify खुल रहा है…"),!G.ok)try{window.open(Y,"_blank")}catch($t){}i()}).catch(function(){n.portalDualOtpStatus=t.t("💬 Opening WhatsApp Quick-Verify…","💬 WhatsApp Quick-Verify खुल रहा है…");try{window.open(Y,"_blank")}catch(G){}i()});return}if(W.enabled&&W.phoneNumberId&&W.accessToken){fetch(`https://graph.facebook.com/v21.0/${W.phoneNumberId}/messages`,{method:"POST",headers:{Authorization:"Bearer "+W.accessToken,"Content-Type":"application/json"},body:JSON.stringify({messaging_product:"whatsapp",to:_,type:"template",template:{name:W.templateName||"abhyasos_otp",language:{code:W.languageCode||"en_US"},components:[{type:"body",parameters:[{type:"text",text:R}]}]}})}).then(function(G){if(n.portalDualOtpStatus=G.ok?`💬 WhatsApp Cloud API sent token ${R} (10m valid).`:`💬 Quick-Verify fallback: send token ${R} via WhatsApp.`,!G.ok)try{window.open(Y,"_blank")}catch($t){}i()}).catch(function(){n.portalDualOtpStatus=`💬 Quick-Verify fallback: send token ${R} via WhatsApp.`;try{window.open(Y,"_blank")}catch(G){}i()});return}n.portalDualOtpStatus=`💬 WhatsApp Quick-Verify opened — send & enter token ${R} (10m valid).`;try{window.open(Y,"_blank")}catch(G){}i()})});const Pt=document.getElementById("btnPortalDualVerifyWaOtp");Pt&&(Pt.onclick=function(){const A=String(document.getElementById("inpPortalDualOtpPhone")&&document.getElementById("inpPortalDualOtpPhone").value||"").trim(),_=lt(A),N=String(document.getElementById("inpPortalDualOtpWaCode")&&document.getElementById("inpPortalDualOtpWaCode").value||"").trim();nt(_,N).then(function(R){if(R.ok){try{localStorage.setItem("abhyasos.verifiedPhone.v1",R.identifier)}catch(F){}n.portalDualOtpExpiresAt=0,n.portalDualOtpStatus=`✓ WhatsApp verified: +${R.identifier}`,t.showPortalToast(n.portalDualOtpStatus,"ok")}else n.portalDualOtpStatus=R.msg;i()})})}_sn(st,"bindPortalAuthModalEvents");const g={formatPortalLiveRemaining:v,dismissPortalLivePopup:pt,maybeTriggerPortalLivePopup:it,requestPortalCommunitySync:ut,requestPortalLeaderboard:J,openPortalLeaderboard:et,buildPortalLiveEventLaunchPayload:rt,renderPortalLiveTestPopupHtml:mt,renderPortalDualOtpCardHtml:X,renderPortalAuthModalHtml:bt,normalizePortalOtpPhone:lt,portalOtpSlotKey:H,portalCryptoRandomInt:ot,savePortalPendingOtp:K,readPortalPendingOtp:dt,verifyPortalPendingOtp:nt,bindPortalAuthModalEvents:st};return tt.registerFn(g),g}

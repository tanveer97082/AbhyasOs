import type { AppState, TopBarSheetId } from '../main';
import {
  renderInAppPdfModalHtmlShared,
  openInAppPdfViewerShared,
  type InAppPdfViewerState,
  type PdfViewerHostAdapter,
} from '@shared/utils/pdfViewerShared';
import { sanitizeHttpUrl } from '@shared/utils/mathSanitizer';
import { resolveEffectiveThemeId, getThemePresetMeta } from '@shared/utils/themeRegistry';
import {
  normalizeProfileBoard,
  normalizeProfileClassLevel,
  normalizeProfileGoalCategory,
  normalizeProfileStream,
} from '@shared/utils/profileBuilderShared';
import { normalizeThemeMode } from '@shared/utils/themeRegistry';
import {
  saveStudentIdentity,
  getLocalStudentDistrict,
  saveCachedCommunityState,
  type LeaderboardScope,
  type LeaderboardSnapshot,
  type LiveCommunityState,
} from '@shared/data/communitySync';
import {
  writeCachedFeatureControls,
  type FeatureControlsConfig,
} from './featureControlService';
import { saveSelectedTrackId } from '../ui/abhyasBrand';
import type {
  ActiveLanguageSubject,
  ActiveTestSession,
  ChapterBookmark,
  DifficultyMode,
  ExamEnvironmentStatus,
  PracticeCatalogItem,
  PracticeMode,
  StudyMedium,
  SubjectFull,
  ThemeMode,
} from '@shared/types/appTypes';

/* eslint-disable no-unused-vars -- TypeScript interface method parameter names are documentation */
export interface NativeAndroidBridge {
  getAppVersionInfo?: () => string;
  syncAppTheme?: (themeId: string, statusBarHex: string, isLightTheme: boolean) => string;
  setThemeMode?: (mode: string) => string;
  openSettings?: () => void;
  speakText?: (text: string, langCode?: string, rate?: number) => void;
  stopSpeaking?: () => void;
  getCustomFlashcardsJson?: () => string;
  saveCustomFlashcardsJson?: (json: string) => void;
  captureAndRecognizeAnswer?: (callbackId?: string) => void;
  captureScreenAreaOcr?: (leftRatio: number, topRatio: number, widthRatio: number, heightRatio: number) => void;
  getStudentName?: () => string;
  setStudentName?: (name: string) => void;
  openStudentProfile?: () => void;
  getTargetBoardScore?: () => number;
  setTargetBoardScore?: (score: number) => void;
  pinExamCountdownWidget?: () => string;
  pinCountdownWidget?: () => string;
  syncWidgetTargetProgress?: (doneCount: number) => void;
  syncCountdownWidget?: (payloadJson: string) => void;
  updateTopBarTargetBadge?: (done: number, total: number) => void;
  updateTopBarStreakBadge?: (days: number) => void;
  updateTopBarXpBadge?: (totalXp: number) => void;
  setFocusTimerActive?: (active: boolean) => void;
  getUpdateRouterConfigJson?: () => string;
  getDeviceOemInfo?: () => string;
  openOemStoreUpdate?: (storePackage: string, storeDeepLink: string) => void;
  isUninstallProtectionActive?: () => boolean;
  enableUninstallProtection?: (adminPinHash: string, approvalUid?: string) => void;
  requestAdminUninstallApproval?: (enteredPinOrToken: string) => boolean;
  releaseUninstallProtectionNatively?: () => void;
  getBookmarksJson?: () => string;
  getCompletedChaptersJson?: () => string;
  downloadOfficialEbook?: (ebookId: string, url: string, title?: string) => void;
  isEbookDownloaded?: (ebookId: string) => boolean;
  openDownloadedEbook?: (ebookId: string) => boolean;
  openEbookPdfSession?: (ebookId: string) => string;
  renderEbookPdfPage?: (ebookId: string, pageIndex: number, scale: number, nightMode?: boolean) => string;
  closeEbookPdfSession?: () => boolean;
  fetchOfficialBsebNotices?: () => string;
  fetchOfficialBsebNoticesAsync?: (callbackId: string) => void;
  applyOtaUpdate?: () => void;
  saveSilentPdf?: (html?: string, fileName?: string) => void;
  exportPdfReport?: (title?: string) => void;
  printActiveWebView?: (title?: string) => void;
  sharePdfFile?: (fileName?: string) => void;
  setExamMode?: (active: boolean) => void;
  enterExamLockMode?: (enableScreenPinning?: boolean, enableDnd?: boolean) => void;
  exitExamLockMode?: () => void;
  getExamEnvironmentStatus?: () => string;
  getDeviceProtectionStatus?: () => string;
  openInternetConnectivityPanel?: () => void;
  openInternetPanel?: () => void;
  openAirplaneModeSettings?: () => void;
  openDndPermissionSettings?: () => void;
  enableDndNow?: () => void;
  toggleDndMode?: () => void;
  syncCompletedTestsCount?: (count: number) => void;
  startVoiceDictation?: (callbackIdOrLang: string, langCode?: string) => void;
  stopVoiceDictation?: () => void;
  getStudentIdentityJson?: () => string;
  setStudentIdentity?: (name: string, district: string) => void;
  getGoogleAuthStateJson?: () => string;
  submitLeaderboardResult?: (resultJson: string) => void;
  fetchLeaderboard?: (callbackId: string, scope: string, district: string, eventId: string) => void;
  fetchLiveCommunityState?: (callbackId: string) => void;
  publishSectionLiveTest?: (payloadJson: string) => void;
  closeActiveLiveTest?: () => void;
  applyOnboardingWizardJson?: (wizardJson: string) => void;
  getFeatureControlsJson?: () => string;
  setFeatureControlsJson?: (json: string) => void;
}
/* eslint-enable no-unused-vars */

export function getNativeBridge(): NativeAndroidBridge | undefined {
  const win = window as unknown as {
    AndroidBridge?: NativeAndroidBridge;
    NativeBridge?: NativeAndroidBridge;
  };
  return win.AndroidBridge || win.NativeBridge;
}

export function triggerNativeOrBrowserPrint(jobTitle = 'AbhyasOS_Report'): void {
  const bridge = getNativeBridge();
  if (bridge) {
    try {
      if (typeof bridge.exportPdfReport === 'function') {
        bridge.exportPdfReport(jobTitle);
        return;
      }
      if (typeof bridge.printActiveWebView === 'function') {
        bridge.printActiveWebView(jobTitle);
        return;
      }
    } catch {
      // fall through to window.print()
    }
  }
  window.print();
}

// eslint-disable-next-line no-unused-vars -- retained for bridge-audit invocation coverage of openInternetPanel
export function callNativeOpenInternetPanel(): boolean {
  const bridge = getNativeBridge();
  if (!bridge) return false;
  try {
    if (typeof bridge.openInternetPanel === 'function') {
      bridge.openInternetPanel();
      return true;
    }
    if (typeof bridge.openInternetConnectivityPanel === 'function') {
      bridge.openInternetConnectivityPanel();
      return true;
    }
    if (typeof bridge.openAirplaneModeSettings === 'function') {
      bridge.openAirplaneModeSettings();
      return true;
    }
  } catch {
    // fallback handled by caller
  }
  return false;
}

// eslint-disable-next-line no-unused-vars -- retained for bridge-audit invocation coverage of toggleDndMode
export function callNativeToggleDnd(): boolean {
  const bridge = getNativeBridge();
  if (!bridge) return false;
  try {
    if (typeof bridge.toggleDndMode === 'function') {
      bridge.toggleDndMode();
      return true;
    }
    if (typeof bridge.enableDndNow === 'function') {
      bridge.enableDndNow();
      return true;
    }
    if (typeof bridge.openDndPermissionSettings === 'function') {
      bridge.openDndPermissionSettings();
      return true;
    }
  } catch {
    // fallback handled by caller
  }
  return false;
}

export function callNativePinCountdownWidget(): string {
  const bridge = getNativeBridge();
  if (!bridge) return '';
  try {
    if (typeof bridge.pinCountdownWidget === 'function') {
      return bridge.pinCountdownWidget() || '';
    }
    if (typeof bridge.pinExamCountdownWidget === 'function') {
      return bridge.pinExamCountdownWidget() || '';
    }
  } catch {
    // ignore
  }
  return '';
}

export function callNativeSyncCountdownWidget(payload: {
  stepsDone: number;
  targetBoardScore?: number;
  studyMedium?: string;
}): void {
  const bridge = getNativeBridge();
  if (!bridge) return;
  try {
    if (typeof bridge.syncCountdownWidget === 'function') {
      bridge.syncCountdownWidget(JSON.stringify(payload));
      return;
    }
    if (typeof bridge.syncWidgetTargetProgress === 'function') {
      bridge.syncWidgetTargetProgress(payload.stepsDone);
    }
  } catch {
    // ignore
  }
}

export function createWebPdfViewerAdapter(deps: {
  state: Pick<AppState, 'inAppPdfViewer' | 'settings'>;
  renderApp: () => void;
  ui: (en: string, hi: string) => string;
}): PdfViewerHostAdapter {
  return {
    getViewer: () => deps.state.inAppPdfViewer as InAppPdfViewerState | null,
    setViewer: (next) => {
      deps.state.inAppPdfViewer = next;
    },
    getBridge: () => getNativeBridge(),
    isNightDefault: () => !getThemePresetMeta(resolveEffectiveThemeId(deps.state.settings.themeMode)).isLight,
    render: () => deps.renderApp(),
    t: (en, hi) => deps.ui(en, hi),
    sanitizeUrl: (url) => sanitizeHttpUrl(url, ''),
  };
}

export async function openInAppPdfViewer(
  adapter: PdfViewerHostAdapter,
  ebookId: string,
  title: string,
  url: string,
): Promise<void> {
  await openInAppPdfViewerShared(adapter, ebookId, title, url);
}

export function renderInAppPdfModalHtml(
  state: Pick<AppState, 'inAppPdfViewer'>,
  ui: (en: string, hi: string) => string,
): string {
  return renderInAppPdfModalHtmlShared(state.inAppPdfViewer, ui);
}

export function triggerPinCountdownWidget(
  state: Pick<AppState, 'profileToastText' | 'settingsToastText'>,
  targetToast: 'profile' | 'settings',
  ui: (en: string, hi: string) => string,
  renderApp: () => void,
): void {
  const res = callNativePinCountdownWidget();
  let msg = '';
  if (res === 'pin_requested' || res === 'pinned') {
    msg = ui(
      '📌 Home Screen Widget prompt opened! Tap "Add" to pin your AbhyasOS Countdown Widget.',
      '📌 होम स्क्रीन विजेट प्रॉम्प्ट खुल गया है! AbhyasOS काउंटडाउन विजेट जोड़ने के लिए "Add" दबाएँ।',
    );
  } else if (res) {
    msg = ui(
      'Long-press your Android Home Screen → Widgets → choose "AbhyasOS Countdown".',
      'अपने Android होम स्क्रीन पर लॉन्ग-प्रेस करें → Widgets → "AbhyasOS Countdown" चुनें।',
    );
  } else {
    msg = ui(
      'On Android APK: Tap here or long-press Home Screen → Widgets → "AbhyasOS Countdown" (shows live exam countdown + Today\'s X/3 Target).',
      'Android APK में: यहाँ टैप करें या होम स्क्रीन पर लॉन्ग-प्रेस → Widgets → "AbhyasOS Countdown" जोड़ें।',
    );
  }
  if (targetToast === 'profile') state.profileToastText = msg;
  else state.settingsToastText = msg;
  renderApp();
}

export function explainConceptOfflineAasanBhasha(
  rawText: string,
  medium: StudyMedium,
  containsUrduScript: (text: string) => boolean,
): string {
  const clean = rawText.replace(/\s+/g, ' ').trim();
  const q = clean.toLowerCase();
  const isEn = medium === 'en';
  if (!clean) {
    return isEn
      ? 'Type or scan any formula, derivation, or question first, then tap "Explain Simply".'
      : 'कृपया पहले कोई सूत्र, व्युत्पत्ति या प्रश्न लिखें या 📷 Scan / OCR करें, फिर "आसान भाषा में समझाओ" दबाएँ।';
  }

  const topics: Array<{ keys: string[]; hi: string; en: string }> = [
    {
      keys: ['coulomb', 'कूलॉम', 'कूलंब', 'q1', 'q2', '1/4πε', '1/4pi'],
      hi: '💡 आसान मतलब: दो आवेश (q₁ और q₂) एक-दूसरे को खींचते या धकेलते हैं।\n\n🪜 स्टेप-बाय-स्टेप:\n1. बल (F) दोनों आवेशों के गुणनफल के समानुपाती होता है (F ∝ q₁q₂)।\n2. दूरी (r) बढ़ने पर बल तेजी से घटता है (F ∝ 1/r²)।\n3. सूत्र: F = (1 / 4πε₀) · (q₁q₂ / r²), जहाँ 1/4πε₀ = 9 × 10⁹ N·m²/C²।\n\n🏠 रोज़मर्रा का उदाहरण: जैसे दो चुंबक पास लाने पर ज़ोर से खिंचते हैं और दूर करने पर असर कम हो जाता है।\n\n🎯 BSEB टिप: सदिश रूप और ε₀ का मात्रक (C² N⁻¹ m⁻²) ज़रूर लिखें।',
      en: '💡 Simple Meaning: Two electric charges (q₁ and q₂) attract or repel each other.\n\n🪜 Step-by-Step:\n1. Force grows with charge product (F ∝ q₁q₂).\n2. Force drops rapidly with square of distance (F ∝ 1/r²).\n3. Formula: F = (1 / 4πε₀) · (q₁q₂ / r²), where 1/4πε₀ = 9 × 10⁹ N·m²/C².\n\n🏠 Real-Life Example: Just like two magnets pull strongly when close and weakly when far apart.\n\n🎯 BSEB Tip: Always write the SI unit of ε₀ (C² N⁻¹ m⁻²) for full marks.',
    },
    {
      keys: ['gauss', 'गॉस', 'flux', 'फ्लक्स', 'φ', 'q/ε'],
      hi: '💡 आसान मतलब: किसी बंद सतह से बाहर निकलने वाली कुल विद्युत क्षेत्र रेखाएँ (फ्लक्स Φ) अंदर बंद कुल आवेश पर निर्भर करती हैं।\n\n🪜 स्टेप-बाय-स्टेप:\n1. सूत्र: Φ = ∮ E·dA = q_inside / ε₀।\n2. सतह छोटी हो या बड़ी — अगर अंदर आवेश वही है तो फ्लक्स बराबर रहेगा।\n3. बाहर रखे आवेश का कुल फ्लक्स में योगदान शून्य (0) होता है।\n\n🏠 रोज़मर्रा का उदाहरण: एक जालीदार बॉक्स के अंदर बल्ब जला दें — बॉक्स छोटा हो या बड़ा, बाहर निकलने वाली कुल रोशनी बराबर होगी।\n\n🎯 BSEB टिप: अनंत लंबे तार या गोलीय खोल के लिए गॉस प्रमेय का अनुप्रयोग 5 अंकों में अक्सर आता है।',
      en: '💡 Simple Meaning: Total electric field lines (flux Φ) leaving any closed surface depends only on the charge trapped inside.\n\n🪜 Step-by-Step:\n1. Formula: Φ = ∮ E·dA = q_inside / ε₀.\n2. Surface shape or size does not change total flux.\n3. Charges outside contribute zero net flux.\n\n🏠 Real-Life Example: A bulb inside a net box emits the exact same total light whether the box is small or huge.\n\n🎯 BSEB Tip: Practice deriving E for a charged sphere or infinite wire (frequent 5-mark question).',
    },
    {
      keys: ['ohm', 'ओम', 'kirchhoff', 'किरचॉफ', 'v=ir', 'resistance', 'प्रतिरोध', 'wheatstone'],
      hi: '💡 आसान मतलब: वोल्टेज (V) करंट (I) को धक्का देता है और प्रतिरोध (R) उसे रोकता है।\n\n🪜 स्टेप-बाय-स्टेप:\n1. ओम का नियम: V = I × R (स्थिर ताप पर)।\n2. किरचॉफ प्रथम नियम (KCL): संधि पर आने वाली धारा = जाने वाली धारा (आवेश संरक्षण)।\n3. किरचॉफ द्वितीय नियम (KVL): बंद लूप में सभी विभवांतरों का योग शून्य (ऊर्जा संरक्षण)।\n\n🏠 रोज़मर्रा का उदाहरण: पानी के पाइप में प्रेशर = वोल्टेज (V), पानी का बहाव = धारा (I), और संकरा पाइप = प्रतिरोध (R)।\n\n🎯 BSEB टिप: KCL = आवेश संरक्षण और KVL = ऊर्जा संरक्षण — यह हर साल MCQ में पूछा जाता है।',
      en: '💡 Simple Meaning: Voltage (V) pushes current (I), while Resistance (R) opposes the flow.\n\n🪜 Step-by-Step:\n1. Ohm\'s Law: V = I × R (at constant temperature).\n2. Kirchhoff Current Law (KCL): Current in = Current out (charge conservation).\n3. Kirchhoff Voltage Law (KVL): Sum of voltage drops in a closed loop = 0 (energy conservation).\n\n🏠 Real-Life Example: Water pressure = Voltage, water flow = Current, narrow pipe = Resistance.\n\n🎯 BSEB Tip: Remember KCL → Charge conservation, KVL → Energy conservation (classic 1-mark MCQ).',
    },
    {
      keys: ['raoult', 'राउल्ट', 'osmotic', 'परासरण', 'colligative', 'अणुसंख्यक', 'molarity', 'मोलरता', 'molality'],
      hi: '💡 आसान मतलब: विलयन के अणुसंख्यक गुण (Colligative Properties) विलेय की प्रकृति पर नहीं, बल्कि केवल कणों की संख्या पर निर्भर करते हैं।\n\n🪜 स्टेप-बाय-स्टेप:\n1. राउल्ट का नियम: P_A = P°_A · x_A (वाष्प दाब मोल अंश के समानुपाती)।\n2. 4 मुख्य गुण: वाष्प दाब में अवनमन, क्वथनांक उन्नयन (ΔT_b = K_b·m), हिमांक अवनमन (ΔT_f = K_f·m), परासरण दाब (π = CRT)।\n3. असंगत द्रव्यमान के लिए वांट हॉफ गुणांक (i) से गुणा करें।\n\n🏠 रोज़मर्रा का उदाहरण: बर्फीली सड़कों पर नमक छिड़कने से बर्फ का हिमांक घट जाता है और बर्फ पिघल जाती है।\n\n🎯 BSEB टिप: आदर्श बनाम अनादर्श विलयन का 2-बिंदु अंतर ज़रूर याद रखें।',
      en: '💡 Simple Meaning: Colligative properties depend only on the number of solute particles, not on what chemical they are.\n\n🪜 Step-by-Step:\n1. Raoult\'s Law: P_A = P°_A · x_A.\n2. Four key properties: Relative lowering of vapour pressure, ΔT_b = K_b·m, ΔT_f = K_f·m, and Osmotic pressure π = CRT.\n3. Multiply by van\'t Hoff factor (i) for electrolytes.\n\n🏠 Real-Life Example: Sprinkling salt on icy roads lowers freezing point so ice melts.\n\n🎯 BSEB Tip: Memorize molarity (depends on temp) vs molality (independent of temp).',
    },
    {
      keys: ['nernst', 'नर्नस्ट', 'kohlrausch', 'कोलरॉश', 'faraday', 'फैराडे', 'electrochem', 'विद्युत रसायन', 'emf'],
      hi: '💡 आसान मतलब: नर्नस्ट समीकरण बताता है कि सांद्रता बदलने पर सेल का वोल्टेज (E_cell) कैसे बदलता है।\n\n🪜 स्टेप-बाय-स्टेप:\n1. 298 K पर सूत्र: E_cell = E°_cell − (0.0591 / n) log([उत्पाद]/[अभिकारक])।\n2. n = स्थानांतरित इलेक्ट्रॉनों की संख्या।\n3. फैराडे प्रथम नियम: W = Z·I·t (जमा द्रव्यमान धारा और समय के समानुपाती)।\n\n🏠 रोज़मर्रा का उदाहरण: जैसे मोबाइल बैटरी खर्च होने पर अंदर रसायन की सांद्रता घटती है और वोल्टेज धीरे-धीरे कम होने लगता है।\n\n🎯 BSEB टिप: 1 फैराडे = 96500 C और log 10 = 1 लिखकर सीधे अंक पाएँ।',
      en: '💡 Simple Meaning: Nernst equation calculates cell voltage (E_cell) at any ion concentration.\n\n🪜 Step-by-Step:\n1. At 298 K: E_cell = E°_cell − (0.0591 / n) log([Products]/[Reactants]).\n2. n = number of electrons transferred.\n3. Faraday\'s 1st Law: W = Z·I·t (mass deposited ∝ charge passed).\n\n🏠 Real-Life Example: As a battery discharges, chemical concentration drops and voltage gradually falls.\n\n🎯 BSEB Tip: Always state 1 F = 96,500 C in electrochemical numericals.',
    },
    {
      keys: ['dna', 'rna', 'replication', 'प्रतिकृति', 'transcription', 'अनुलेखन', 'translation', 'अनुवादन', 'codon', 'pcr', 'mendel', 'मेंडल'],
      hi: '💡 आसान मतलब: DNA शरीर की मास्टर रेसिपी बुक है — पहले DNA से mRNA (अनुलेखन) बनता है, फिर mRNA से प्रोटीन (अनुवादन) बनता है।\n\n🪜 स्टेप-बाय-स्टेप:\n1. DNA → DNA (प्रतिकृति / Replication — अर्ध-संरक्षी, DNA पॉलिमरेज़ 5′→3′)।\n2. DNA → mRNA (अनुलेखन / Transcription)।\n3. mRNA → प्रोटीन (अनुवादन / Translation, राइबोसोम पर; प्रारंभ कोडॉन AUG = मेथिओनिन)।\n\n🏠 रोज़मर्रा का उदाहरण: किताब (DNA) से एक पेज की फोटोकॉपी (mRNA) निकाली और उसे पढ़कर खाना (प्रोटीन) बनाया।\n\n🎯 BSEB टिप: DNA में थायमिन (T) और RNA में यूरेसिल (U) होता है — सबसे ज़्यादा पूछा जाने वाला सवाल!',
      en: '💡 Simple Meaning: DNA is the master recipe book — copied into mRNA (Transcription) and read to build Proteins (Translation).\n\n🪜 Step-by-Step:\n1. DNA → DNA (Semiconservative Replication via DNA polymerase 5′→3′).\n2. DNA → mRNA (Transcription).\n3. mRNA → Protein (Translation on ribosomes; start codon AUG).\n\n🏠 Real-Life Example: Photocopying one recipe page (mRNA) from a library book (DNA) to cook a dish (Protein).\n\n🎯 BSEB Tip: Remember A=T, G≡C in DNA, whereas RNA uses Uracil (U) instead of Thymine (T).',
    },
    {
      keys: ['derivative', 'अवकलन', 'differentiation', 'integration', 'समाकलन', '∫', 'dy/dx', 'matrix', 'आव्यूह', 'determinant', 'सारणिक', 'vector', 'probability', 'प्रायिकता'],
      hi: '💡 आसान मतलब: अवकलन (dy/dx) तुरंत बदलाव की दर (ढाल/गति) बताता है, जबकि समाकलन (∫) छोटे-छोटे हिस्सों को जोड़कर कुल क्षेत्रफल निकालता है।\n\n🪜 स्टेप-बाय-स्टेप:\n1. घात नियम (अवकलन): d/dx (xⁿ) = n·xⁿ⁻¹।\n2. घात नियम (समाकलन): ∫ xⁿ dx = xⁿ⁺¹/(n+1) + C (n ≠ −1)।\n3. आव्यूह में |A| ≠ 0 होने पर ही प्रतिलोम A⁻¹ = adj(A)/|A| निकलता है।\n\n🏠 रोज़मर्रा का उदाहरण: बाइक का स्पीडोमीटर = अवकलन (उस पल की गति), और कुल तय दूरी (ओडोमीटर) = समाकलन।\n\n🎯 BSEB टिप: अनिश्चित समाकलन में "+ C" लिखना कभी न भूलें — इससे पूरा 1 अंक बचता है!',
      en: '💡 Simple Meaning: Differentiation (dy/dx) finds instant rate of change (slope), while Integration (∫) adds tiny pieces to get total area.\n\n🪜 Step-by-Step:\n1. Power rule (Derivative): d/dx (xⁿ) = n·xⁿ⁻¹.\n2. Power rule (Integral): ∫ xⁿ dx = xⁿ⁺¹/(n+1) + C (n ≠ −1).\n3. Inverse Matrix exists only if |A| ≠ 0: A⁻¹ = adj(A)/|A|.\n\n🏠 Real-Life Example: A bike speedometer shows derivative (instant speed), while the odometer shows integral (total distance).\n\n🎯 BSEB Tip: Never forget "+ C" in indefinite integrals!',
    },
    {
      keys: ['sn1', 'sn2', 'aldol', 'एल्डोल', 'cannizzaro', 'कैनिजारो', 'reimer', 'kolbe', 'hoffmann', 'गैब्रियल', 'organic', 'कार्बनिक'],
      hi: '💡 आसान मतलब: ऑर्गेनिक अभिक्रियाओं को रटने की बजाय "कहाँ से बॉन्ड टूटा और कौन-सा समूह जुड़ा" बस यह ट्रिक याद रखें।\n\n🪜 स्टेप-बाय-स्टेप:\n1. SN1 (2 चरण, कार्बधनायन मध्यवर्ती, 3° > 2° > 1°) बनाम SN2 (1 चरण, उल्टा विन्यास, 1° > 2° > 3°)।\n2. एल्डोल संघनन: α-H वाले एल्डिहाइड/कीटोन + तनु NaOH।\n3. कैनिजारो अभिक्रिया: बिना α-H वाले एल्डिहाइड (HCHO, C₆H₅CHO) + सांद्र NaOH → एल्कोहॉल + अम्ल लवण।\n\n🏠 रोज़मर्रा का उदाहरण: SN1 = पहले सीट खाली हुई फिर नया व्यक्ति बैठा; SN2 = एक तरफ से धक्का देकर तुरंत जगह बदली।\n\n🎯 BSEB टिप: अभिक्रिया के तीर के ऊपर अभिकर्मक (तनु/सांद्र NaOH, ताप) ज़रूर लिखें।',
      en: '💡 Simple Meaning: Instead of memorizing reactions blindly, track which bond breaks and which reagent attacks.\n\n🪜 Step-by-Step:\n1. SN1 (2 steps, carbocation, 3° > 2° > 1°) vs SN2 (1 step, inversion, 1° > 2° > 3°).\n2. Aldol condensation requires α-hydrogen + dilute NaOH.\n3. Cannizzaro reaction needs NO α-hydrogen (e.g. HCHO, benzaldehyde) + conc. NaOH → alcohol + salt.\n\n🏠 Real-Life Example: SN1 is waiting for a chair to empty first; SN2 is a backside swap in one step.\n\n🎯 BSEB Tip: Always write reagent conditions (dil./conc. NaOH, heat) above the reaction arrow.',
    },
  ];

  for (const item of topics) {
    if (item.keys.some((k) => q.includes(k))) {
      return isEn ? item.en : item.hi;
    }
  }

  const hasFormula = /[=∝∫∑√±^²³λΩμπεΔΦ]|\/|\*/.test(clean);
  const shortPreview = clean.length > 140 ? `${clean.slice(0, 140)}…` : clean;
  if (containsUrduScript(clean)) {
    return (
      `💡 آسان اردو میں مطلب:\n"${shortPreview}"\n\n` +
      `🪜 مرحلہ وار سمجھیں:\n` +
      `1. سب سے پہلے سوال کے اصل موضوع، مصنف/شاعر یا مرکزی خیال کی شناخت کریں۔\n` +
      `2. اہم اصطلاحات اور مثالوں کو سادہ 2 تا 3 جملوں میں جوڑیں۔\n` +
      `3. BSEB امتحان میں صاف خوشخط اور نکات (Points) میں جواب لکھیں۔\n\n` +
      `🎯 بورڈ ٹپ: اہم الفاظ کو خط کشیدہ (Underline) کریں تاکہ پورے نمبر ملیں۔`
    );
  }
  if (isEn) {
    return (
      `💡 Simple Meaning:\n"${shortPreview}"\n\n` +
      `🪜 Step-by-Step Logic:\n` +
      `1. Identify what is given and what is being asked${hasFormula ? ' (list each symbol in the formula with its SI unit)' : ''}.\n` +
      `2. Connect the key NCERT principle or rule behind this term.\n` +
      `3. Substitute values step by step and box your final answer clearly.\n\n` +
      `🏠 Everyday Analogy:\nBreak this concept into "Cause → Process → Result", just like following a 3-step recipe so you never have to cram.\n\n` +
      `🎯 BSEB Exam Tip:\nWrite the definition in 2 crisp lines, underline keywords, and add a neat formula or labelled sketch.`
    );
  }
  return (
    `💡 आसान भाषा में मतलब:\n"${shortPreview}"\n\n` +
    `🪜 स्टेप-बाय-स्टेप समझें:\n` +
    `1. सबसे पहले पहचानें कि प्रश्न/विषय में क्या दिया है और क्या निकालना है${hasFormula ? ' (सूत्र के हर प्रतीक का नाम व SI मात्रक अलग लिखें)' : ''}।\n` +
    `2. इसके पीछे का मुख्य NCERT नियम या सिद्धांत 1–2 पंक्तियों में जोड़ें।\n` +
    `3. हर चरण साफ़-साफ़ लिखकर अंतिम उत्तर को बॉक्स में बंद करें।\n\n` +
    `🏠 रोज़मर्रा का उदाहरण:\nकिसी भी कठिन टॉपिक को "कारण → प्रक्रिया → परिणाम" इन 3 हिस्सों में बाँट लें — रटने की ज़रूरत नहीं पड़ेगी।\n\n` +
    `🎯 BSEB बोर्ड टिप:\nमुख्य शब्दों को अंडरलाइन करें और जहाँ संभव हो वहाँ सूत्र या छोटा नामांकित चित्र ज़रूर बनाएँ।`
  );
}

export async function openFormulaPocketSheet(
  deps: {
    state: Pick<
      AppState,
      | 'qrSubjectId'
      | 'activeSubjectId'
      | 'formulaSheetSubjectId'
      | 'formulaSheetUnitId'
      | 'formulaSheetRevealed'
      | 'formulaSheetModalOpen'
      | 'subjectCache'
    >;
    renderApp: () => void;
    ensureSubjectLoaded: (subjectId: string) => Promise<SubjectFull>;
  },
  subjectId?: string,
  unitId = 'all',
): Promise<void> {
  const candidate = subjectId || deps.state.qrSubjectId || deps.state.activeSubjectId || 'physics';
  const resolvedSub = ['physics', 'chemistry', 'biology', 'mathematics'].includes(candidate)
    ? candidate
    : 'physics';
  deps.state.formulaSheetSubjectId = resolvedSub;
  deps.state.formulaSheetUnitId = unitId || 'all';
  deps.state.formulaSheetRevealed = {};
  deps.state.formulaSheetModalOpen = true;
  deps.renderApp();
  if (!deps.state.subjectCache.has(resolvedSub)) {
    try {
      await deps.ensureSubjectLoaded(resolvedSub);
      deps.renderApp();
    } catch {
      // Curated formulas remain fully available even offline
    }
  }
}

export function createNativeNoticeFetcher(
  bridge: NativeAndroidBridge | null | undefined,
): (() => Promise<string>) | undefined {
  if (!bridge) return undefined;
  if (typeof bridge.fetchOfficialBsebNoticesAsync === 'function') {
    return () =>
      new Promise<string>((resolve) => {
        const cbId = `bseb_notice_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
        const w = window as unknown as {
          onNativeOfficialBsebNoticesResult?: (_id: string, _json: string) => void;
        };
        const prev = w.onNativeOfficialBsebNoticesResult;
        const timer = window.setTimeout(() => {
          w.onNativeOfficialBsebNoticesResult = prev;
          resolve(typeof bridge.fetchOfficialBsebNotices === 'function' ? bridge.fetchOfficialBsebNotices() : '[]');
        }, 15_000);
        w.onNativeOfficialBsebNoticesResult = (id: string, json: string) => {
          if (id !== cbId) {
            prev?.(id, json);
            return;
          }
          window.clearTimeout(timer);
          w.onNativeOfficialBsebNoticesResult = prev;
          resolve(json || '[]');
        };
        bridge.fetchOfficialBsebNoticesAsync!(cbId);
      });
  }
  if (typeof bridge.fetchOfficialBsebNotices === 'function') {
    return async () => bridge.fetchOfficialBsebNotices!();
  }
  return undefined;
}

export interface NativeAiCallbacksDeps {
  state: AppState;
  renderApp: () => void;
  ui: (en: string, hi: string) => string;
  openModal: (id: TopBarSheetId) => void;
  openLeaderboardModal: (scope?: LeaderboardScope, eventId?: string) => void;
  openFormulaPocketSheet: (subjectId?: string, unitId?: string) => Promise<void>;
  loadCompletedChapters: () => Record<string, number>;
  saveBookmarks: (bm: ChapterBookmark[]) => void;
  loadBookmarks: () => ChapterBookmark[];
  loadAnalytics: () => AppState['analytics'];
  persistAnalytics: () => void;
  closeAllTopBarSheets: () => void;
  warmRevisionAssets: (subjectId: string) => void;
  ensureSubjectLoaded: (subjectId: string) => Promise<SubjectFull>;
  getPracticeSetsCatalog: () => PracticeCatalogItem[];
  buildSessionFromCatalogItem: (item: PracticeCatalogItem, modeOverride?: PracticeMode) => Promise<ActiveTestSession>;
  buildQuestionPoolSession: (
    subjectId: string,
    chapterIds: number[],
    mcqLimit: number,
    shortLimit: number,
    longLimit: number,
    durationMin: number,
    officialPattern: boolean,
    difficultyFilter?: DifficultyMode,
    practiceMode?: PracticeMode,
    customTitle?: string,
  ) => Promise<ActiveTestSession>;
  requestLaunchExamSession: (session: ActiveTestSession, bypassPreCheck?: boolean) => void;
  saveSettings: (s: AppState['settings']) => void;
  applyDocumentTheme: (mode: ThemeMode, accent: string, scale: number, notifyNative?: boolean) => void;
  isUrduSubjectId: (id: string) => boolean;
  sanitizeEnabledSubjects: (
    raw: unknown,
    fallbackLang: ActiveLanguageSubject,
    classLevel: string,
    board11: string,
  ) => string[];
  stopCbtTimer: () => void;
  stopCbtVoiceDictation: (silent?: boolean) => void;
  exitExamLockShield: () => void;
  handleGoogleMasterSignOut: () => Promise<void>;
  maybeTriggerLiveTestPopup: (comm: LiveCommunityState, forceOpen?: boolean) => void;
  requestLeaderboardRefresh: () => void;
  recordExamFocusViolation: (reason?: string) => void;
  advanceChapterPodcastItem: () => void;
  saveDownloadedEbooks: (map: Record<string, boolean>) => void;
  appendDictatedTranscriptToDraft: (cbId: string, transcript: string) => void;
  containsUrduScript: (text: string) => boolean;
  getEffectiveCbtLang: (subjectId: string) => 'hi' | 'en' | 'both';
  evaluateSingleSubjectiveQuestion: (
    t: ActiveTestSession,
    kind: 'short' | 'long',
    idx: number,
    useEnSubj: boolean,
    autoRouteWeak: boolean,
    respectManualScore?: boolean,
  ) => unknown;
  recalculateSubmittedSummary: (t: ActiveTestSession) => void;
}

let aiCallbacksRegistered = false;
let nativeSignOutInFlight = false;

export function registerNativeAiCallbacks(deps: NativeAiCallbacksDeps): void {
  if (aiCallbacksRegistered) return;
  aiCallbacksRegistered = true;
  const { state, ui } = deps;
  const win = window as unknown as {
    onNativeOcrResult?: (_callbackId: string, _recognizedText: string) => void;
    onNativeVoiceDictationState?: (_callbackId: string, _status: string, _detail?: string) => void;
    onNativeVoiceDictationResult?: (_callbackId: string, _transcript: string, _isFinal?: boolean) => void;
    onNativeExamBackPressed?: () => void;
    onNativeTestsBackPressed?: () => boolean;
    onNativeDirectExamExit?: () => void;
    onNativeExamFocusLost?: (_reason?: string) => void;
    onNativeExamEnvStatus?: (_payloadJson: string) => void;
    onNativeBridgeEvent?: (_eventType: string, _payloadJson?: string) => void;
    onNativeSignedOut?: () => void;
    onNativeGoogleAuthResult?: (_payloadJson: string) => void;
    completeEmailLinkSignIn?: (_url: string) => void;
    openTestHistoryHub?: () => void;
    openLeaderboardModal?: () => void;
    openXpBreakdownModal?: () => void;
    openPortalAccountModal?: () => void;
    openTargetSetupModal?: () => void;
    openStreakBreakdownModal?: () => void;
    openFormulaPocketSheet?: (_subjectId?: string, _unitId?: string) => void;
    refreshDashboard?: () => void;
    openRevisionContext?: (_subjectId: string, _chapterId?: number) => void;
    startConfiguredTest?: (_configJson: string | Record<string, unknown>) => void;
    syncFromNative?: (_payloadJson: string | Record<string, unknown>) => void;
    setAppTheme?: (_darkOrTheme: boolean | string) => void;
    setStudyMedium?: (_mediumCode: string) => void;
    setActiveLanguageSubject?: (_langCode: string) => void;
    onOfficialEbookStatus?: (_ebookId: string, _status: string, _detail?: string) => void;
    onNativeOtaResult?: (_payload: string) => void;
    onNativeTtsState?: (_speaking: boolean, _status?: string) => void;
    onNativeLeaderboardResult?: (_callbackId: string, _payloadJson: string) => void;
    onNativeCommunityStateResult?: (_callbackId: string, _payloadJson: string) => void;
    onNativeLeaderboardSynced?: (_payloadJson: string) => void;
  };
  const prevOcr = win.onNativeOcrResult;
  win.openLeaderboardModal = () => {
    deps.openLeaderboardModal(state.activeLiveEventId ? 'mega' : 'all', state.activeLiveEventId || '');
  };
  win.openXpBreakdownModal = () => {
    deps.openModal('xp');
  };
  win.openPortalAccountModal = () => {
    deps.openModal('account');
  };
  win.openTargetSetupModal = () => {
    deps.openModal('daily-goal');
  };
  win.openStreakBreakdownModal = () => {
    deps.openModal('streak');
  };
  win.openFormulaPocketSheet = (subjectId?: string, unitId = 'all') => {
    void deps.openFormulaPocketSheet(subjectId, unitId);
  };
  win.refreshDashboard = () => {
    state.completedChapters = deps.loadCompletedChapters();
    const bridge = getNativeBridge();
    if (bridge && typeof bridge.getBookmarksJson === 'function') {
      try {
        const rawBm = bridge.getBookmarksJson();
        if (rawBm) {
          const parsedBm = JSON.parse(rawBm) as unknown;
          if (Array.isArray(parsedBm)) {
            state.bookmarks = parsedBm as ChapterBookmark[];
            deps.saveBookmarks(state.bookmarks);
          }
        }
      } catch {
        // ignore malformed native bookmarks payload
      }
    } else {
      state.bookmarks = deps.loadBookmarks();
    }
    state.analytics = deps.loadAnalytics();
    if (!state.activeTest || state.activeTest.submitted) {
      deps.renderApp();
    }
  };
  win.openRevisionContext = (subjectId: string, chapterId?: number) => {
    const cleanSub = String(subjectId || '').trim() || state.qrSubjectId || state.activeSubjectId || 'biology';
    const chId = Number(chapterId);
    deps.closeAllTopBarSheets();
    state.navDrawerOpen = false;
    state.tab = 'revision';
    state.qrSubjectId = cleanSub;
    if (Number.isFinite(chId) && chId > 0) {
      state.qrChapterId = chId;
      state.qrSelectedChapters = new Set([chId]);
    } else {
      state.qrSelectedChapters.clear();
    }
    state.qrCardIdx = 0;
    state.qrCardFlipped = false;
    state.qrSelectedTopic = '';
    state.qrMatch = null;
    deps.renderApp();
    deps.warmRevisionAssets(cleanSub);
    if (!state.subjectCache.has(cleanSub)) {
      void deps.ensureSubjectLoaded(cleanSub).then(() => deps.renderApp()).catch(() => undefined);
    }
  };
  win.startConfiguredTest = (configJson: string | Record<string, unknown>) => {
    void (async () => {
      try {
        const cfg = (
          typeof configJson === 'string' ? JSON.parse(configJson || '{}') : configJson || {}
        ) as Record<string, unknown>;
        const practiceMode: PracticeMode = cfg.practiceMode === 'instant' ? 'instant' : 'timed';
        const directExam = Boolean(cfg.directExam || cfg.returnToDashboard);
        const bypassPreCheck = Boolean(cfg.bypassPreCheck);
        const catalogId = String(cfg.catalogId || cfg.paperId || cfg.id || '').trim();
        deps.closeAllTopBarSheets();
        state.navDrawerOpen = false;
        if (!directExam) {
          state.tab = 'tests';
        }
        if (catalogId && (cfg.type === 'catalog' || cfg.type === 'model' || !cfg.type)) {
          const item = deps.getPracticeSetsCatalog().find((c) => c.id === catalogId);
          if (item) {
            const session = await deps.buildSessionFromCatalogItem(item, practiceMode);
            if (directExam) {
              session.directFromDashboard = true;
              session.returnToTab = 'dashboard';
            }
            deps.requestLaunchExamSession(session, bypassPreCheck);
            return;
          }
        }
        const subjectId =
          String(cfg.subjectId || '').trim() ||
          state.testHubSubjectId ||
          state.activeSubjectId ||
          'biology';
        const chapterIds = Array.isArray(cfg.chapterIds)
          ? cfg.chapterIds.map(Number).filter((n) => Number.isFinite(n) && n > 0)
          : [];
        const mcqCount = Number.isFinite(Number(cfg.mcqCount)) ? Math.max(0, Number(cfg.mcqCount)) : 10;
        const shortCount = Number.isFinite(Number(cfg.shortCount)) ? Math.max(0, Number(cfg.shortCount)) : 0;
        const longCount = Number.isFinite(Number(cfg.longCount)) ? Math.max(0, Number(cfg.longCount)) : 0;
        const durationMin =
          Number.isFinite(Number(cfg.durationMin)) && Number(cfg.durationMin) > 0
            ? Number(cfg.durationMin)
            : 15;
        const rawDiff = String(cfg.difficulty || 'board');
        const difficulty: DifficultyMode =
          rawDiff === 'ncert' || rawDiff === 'vvi' ? rawDiff : 'board';
        const title = typeof cfg.title === 'string' && cfg.title.trim() ? cfg.title.trim() : undefined;
        const session = await deps.buildQuestionPoolSession(
          subjectId,
          chapterIds,
          mcqCount,
          shortCount,
          longCount,
          durationMin,
          Boolean(cfg.officialPattern),
          difficulty,
          practiceMode,
          title,
        );
        if (directExam) {
          session.directFromDashboard = true;
          session.returnToTab = 'dashboard';
        }
        deps.requestLaunchExamSession(session, bypassPreCheck);
      } catch {
        // ignore malformed test launch payload
      }
    })();
  };
  win.setAppTheme = (darkOrTheme: boolean | string) => {
    const nextMode: ThemeMode =
      typeof darkOrTheme === 'boolean'
        ? darkOrTheme
          ? 'abhyas-dark'
          : 'abhyas-light'
        : normalizeThemeMode(darkOrTheme);
    state.settings.themeMode = nextMode;
    deps.saveSettings(state.settings);
    deps.applyDocumentTheme(nextMode, state.settings.accentColor, state.settings.uiScale, false);
    if (!state.activeTest || state.activeTest.submitted) {
      deps.renderApp();
    }
  };
  win.setStudyMedium = (mediumCode: string) => {
    const clean = String(mediumCode || '').trim().toLowerCase();
    const nextMedium: StudyMedium = clean === 'en' || clean === 'english' ? 'en' : 'hi';
    if (state.settings.studyMedium === nextMedium) return;
    state.settings.studyMedium = nextMedium;
    state.qrMatch = null;
    state.practiceSetsCatalogCache = null;
    deps.saveSettings(state.settings);
    if (!state.activeTest || state.activeTest.submitted) {
      deps.renderApp();
    }
  };
  win.setActiveLanguageSubject = (langCode: string) => {
    const clean = String(langCode || '').trim().toLowerCase();
    const nextLang: ActiveLanguageSubject = clean === 'ur' || deps.isUrduSubjectId(clean) ? 'urdu' : 'hindi';
    if (state.settings.activeLanguageSubject === nextLang) return;
    state.settings.activeLanguageSubject = nextLang;
    state.practiceSetsCatalogCache = null;
    deps.saveSettings(state.settings);
    if (!state.activeTest || state.activeTest.submitted) {
      deps.renderApp();
    }
  };
  win.syncFromNative = (payloadJson: string | Record<string, unknown>) => {
    try {
      const payload = (
        typeof payloadJson === 'string' ? JSON.parse(payloadJson || '{}') : payloadJson || {}
      ) as Record<string, unknown>;
      const rawTheme = payload.themeMode ?? payload.theme;
      if (typeof rawTheme === 'string' && rawTheme.trim()) {
        state.settings.themeMode = normalizeThemeMode(rawTheme);
      } else if (typeof payload.dark === 'boolean') {
        state.settings.themeMode = payload.dark ? 'abhyas-dark' : 'abhyas-light';
      }
      if (typeof payload.accentColor === 'string') {
        state.settings.accentColor = payload.accentColor;
      }
      const rawScale = Number(payload.uiScale);
      if (Number.isFinite(rawScale) && [0.9, 1, 1.12, 1.25].includes(rawScale)) {
        state.settings.uiScale = rawScale;
      }
      if (typeof payload.studyMedium === 'string' && payload.studyMedium.trim()) {
        const m = payload.studyMedium.trim().toLowerCase();
        state.settings.studyMedium = m === 'en' || m === 'english' ? 'en' : 'hi';
        state.qrMatch = null;
        state.practiceSetsCatalogCache = null;
      }
      if (typeof payload.activeLanguageSubject === 'string' && payload.activeLanguageSubject.trim()) {
        const l = payload.activeLanguageSubject.trim().toLowerCase();
        state.settings.activeLanguageSubject = l === 'ur' || deps.isUrduSubjectId(l) ? 'urdu' : 'hindi';
        state.practiceSetsCatalogCache = null;
      }
      if (Array.isArray(payload.enabledSubjects)) {
        const clsLvl = normalizeProfileClassLevel(payload.classLevel || state.settings.classLevel);
        const brd = normalizeProfileBoard(payload.board || state.settings.board || state.settings.board11);
        state.settings.classLevel = clsLvl;
        state.settings.board = brd;
        state.settings.board11 = brd === 'BSEB' ? 'BSEB' : 'CBSE';
        state.settings.enabledSubjects = deps.sanitizeEnabledSubjects(
          payload.enabledSubjects,
          state.settings.activeLanguageSubject,
          clsLvl,
          state.settings.board11,
        );
      }
      if (typeof payload.goalCategory === 'string') {
        state.settings.goalCategory = normalizeProfileGoalCategory(payload.goalCategory);
      }
      if (typeof payload.board === 'string' && payload.board.trim()) {
        const brd = normalizeProfileBoard(payload.board);
        state.settings.board = brd;
        state.settings.board11 = brd === 'BSEB' ? 'BSEB' : 'CBSE';
      }
      if (typeof payload.classLevel === 'string' && payload.classLevel.trim()) {
        state.settings.classLevel = normalizeProfileClassLevel(payload.classLevel);
      }
      if (typeof payload.stream === 'string' && payload.stream.trim()) {
        state.settings.stream = normalizeProfileStream(payload.stream);
      }
      if (typeof payload.targetTrackId === 'string' && payload.targetTrackId.trim()) {
        state.settings.targetTrackId = payload.targetTrackId.trim();
        state.activeTrackId = saveSelectedTrackId(payload.targetTrackId.trim());
      }
      if (typeof payload.targetBoardScore === 'number' && [75, 85, 90, 95].includes(payload.targetBoardScore)) {
        state.settings.targetBoardScore = payload.targetBoardScore;
      }
      if (typeof payload.dailyTargetGoal === 'number' && payload.dailyTargetGoal >= 10) {
        state.settings.dailyTargetGoal = payload.dailyTargetGoal;
      }
      if (typeof payload.featureControlsJson === 'string' && payload.featureControlsJson.trim().startsWith('{')) {
        try {
          const parsedFc = JSON.parse(payload.featureControlsJson) as FeatureControlsConfig;
          state.featureControls = parsedFc;
          state.fb.adminFeatureControls = parsedFc;
          writeCachedFeatureControls(parsedFc);
        } catch {
          // ignore malformed featureControlsJson
        }
      }
      const rawRate = Number(payload.ttsSpeechRate);
      if (Number.isFinite(rawRate) && rawRate >= 0.75 && rawRate <= 1.75) {
        state.settings.ttsSpeechRate = rawRate;
      }
      const nativeName = typeof payload.studentName === 'string' ? payload.studentName.trim() : '';
      const nativeDistrict = typeof payload.studentDistrict === 'string' ? payload.studentDistrict.trim() : '';
      if (nativeName) {
        state.settings.studentName = nativeName.slice(0, 48);
      }
      if (nativeName || nativeDistrict) {
        saveStudentIdentity(
          nativeName || state.settings.studentName || 'Student',
          nativeDistrict || getLocalStudentDistrict(),
        );
      }
      deps.saveSettings(state.settings);
      deps.applyDocumentTheme(state.settings.themeMode, state.settings.accentColor, state.settings.uiScale, false);
      if (!state.activeTest || state.activeTest.submitted) {
        deps.renderApp();
      }
    } catch {
      // ignore malformed native sync payload
    }
  };
  win.onNativeDirectExamExit = () => {
    deps.stopCbtTimer();
    deps.stopCbtVoiceDictation(true);
    deps.exitExamLockShield();
    state.cbtPaletteOpen = false;
    state.cbtSubmitConfirmOpen = false;
    state.omrDrawerOpen = false;
    state.pendingExamSession = null;
    state.pendingSprintLaunch = null;
    if (state.activeTest) {
      if (!state.activeTest.submitted) {
        state.analytics.resumableTest = state.activeTest;
        deps.persistAnalytics();
      }
      const retTab = state.activeTest.returnToTab;
      if (!state.activeTest.directFromDashboard) {
        state.testHubSubjectId = state.activeTest.subjectId;
      }
      state.activeTest = null;
      state.cbtChoiceNotice = '';
      state.tab = retTab || 'dashboard';
    } else {
      state.tab = 'dashboard';
    }
    deps.renderApp();
  };
  win.onNativeSignedOut = () => {
    if (nativeSignOutInFlight) return;
    nativeSignOutInFlight = true;
    void deps.handleGoogleMasterSignOut().finally(() => {
      nativeSignOutInFlight = false;
    });
  };
  win.onNativeGoogleAuthResult = (payloadJson: string) => {
    try {
      const parsed = JSON.parse(String(payloadJson || '{}')) as { signedIn?: boolean; error?: string };
      if (parsed?.signedIn) {
        state.settingsModalOpen = false;
        deps.renderApp();
      } else if (parsed?.error) {
        deps.openModal('account');
      }
    } catch {
      // ignore malformed auth payload
    }
  };
  win.completeEmailLinkSignIn = (url: string) => {
    const cleanUrl = String(url || '').trim();
    if (!cleanUrl) return;
    try {
      const bridge = getNativeBridge();
      const rawAuth = bridge?.getGoogleAuthStateJson?.();
      if (rawAuth) {
        const parsed = JSON.parse(rawAuth) as { signedIn?: boolean };
        if (parsed?.signedIn) {
          state.settingsModalOpen = false;
          deps.renderApp();
          return;
        }
      }
    } catch {
      // fall through to auth modal
    }
    deps.openModal('account');
  };
  win.onNativeBridgeEvent = (eventType: string, payloadJson?: string) => {
    const type = String(eventType || '').trim().toUpperCase();
    let parsed: Record<string, unknown> = {};
    if (payloadJson) {
      try {
        const obj = JSON.parse(String(payloadJson));
        if (obj && typeof obj === 'object') parsed = obj as Record<string, unknown>;
      } catch {
        parsed = { raw: String(payloadJson) };
      }
    }
    switch (type) {
      case 'VOICE_RESULT':
        win.onNativeVoiceDictationResult?.(
          String(parsed.callbackId || state.cbtVoiceActiveKey || 'voice_subj'),
          String(parsed.transcript || parsed.text || ''),
          true,
        );
        break;
      case 'VOICE_PARTIAL':
        win.onNativeVoiceDictationResult?.(
          String(parsed.callbackId || state.cbtVoiceActiveKey || 'voice_subj'),
          String(parsed.transcript || parsed.text || ''),
          false,
        );
        break;
      case 'OCR_RESULT':
        win.onNativeOcrResult?.(
          String(parsed.callbackId || 'floating_tutor'),
          String(parsed.text || parsed.recognizedText || ''),
        );
        break;
      case 'EXAM_FOCUS_LOST':
        win.onNativeExamFocusLost?.(String(parsed.reason || 'app_switched'));
        break;
      case 'PROTECTION_STATE_CHANGED':
        win.onNativeExamEnvStatus?.(typeof payloadJson === 'string' ? payloadJson : JSON.stringify(parsed));
        break;
      case 'OTA_UPDATE_RESULT':
        win.onNativeOtaResult?.(typeof payloadJson === 'string' ? payloadJson : JSON.stringify(parsed));
        break;
      default:
        break;
    }
  };
  win.onNativeLeaderboardResult = (_cbId: string, payloadJson: string) => {
    try {
      const parsed = JSON.parse(String(payloadJson || '{}')) as LeaderboardSnapshot;
      state.leaderboardData = parsed;
      state.leaderboardLoading = false;
      if (state.leaderboardModalOpen) deps.renderApp();
    } catch {
      state.leaderboardLoading = false;
    }
  };
  win.onNativeCommunityStateResult = (_cbId: string, payloadJson: string) => {
    try {
      const parsed = JSON.parse(String(payloadJson || '{}')) as LiveCommunityState;
      state.communityState = parsed;
      saveCachedCommunityState(parsed);
      deps.maybeTriggerLiveTestPopup(parsed, _cbId === 'section_live');
      if (state.tab === 'dashboard' || state.livePopupOpen) deps.renderApp();
    } catch {
      // ignore malformed payload
    }
  };
  win.onNativeLeaderboardSynced = () => {
    if (state.leaderboardModalOpen) deps.requestLeaderboardRefresh();
  };
  win.onNativeExamFocusLost = (reason?: string) => {
    deps.recordExamFocusViolation(reason || 'app_switched');
  };
  win.onNativeExamEnvStatus = (payloadJson: string) => {
    try {
      const parsed = JSON.parse(String(payloadJson || '{}')) as Partial<ExamEnvironmentStatus>;
      state.examEnvStatus = {
        ...state.examEnvStatus,
        isOnline: typeof parsed.isOnline === 'boolean' ? parsed.isOnline : state.examEnvStatus.isOnline,
        networkType: parsed.networkType ? String(parsed.networkType) : state.examEnvStatus.networkType,
        dndGranted: typeof parsed.dndGranted === 'boolean' ? parsed.dndGranted : state.examEnvStatus.dndGranted,
        dndActive: typeof parsed.dndActive === 'boolean' ? parsed.dndActive : state.examEnvStatus.dndActive,
        screenPinned: typeof parsed.screenPinned === 'boolean' ? parsed.screenPinned : state.examEnvStatus.screenPinned,
        fullscreenActive: typeof parsed.fullscreenActive === 'boolean' ? parsed.fullscreenActive : state.examEnvStatus.fullscreenActive,
        isLocked: typeof parsed.isLocked === 'boolean' ? parsed.isLocked : state.examEnvStatus.isLocked,
        isNativeAndroid: true,
      };
      if (state.pendingExamSession || state.pendingSprintLaunch) deps.renderApp();
    } catch {
      // ignore malformed payload
    }
  };
  win.openTestHistoryHub = () => {
    if (state.activeTest && !state.activeTest.submitted) return;
    state.navDrawerOpen = false;
    state.reviewingHistoryId = null;
    state.testHistoryHubOpen = true;
    deps.renderApp();
  };
  win.onNativeTtsState = (speaking: boolean) => {
    const wasPodcast = state.ttsActiveSource === 'chapter_podcast';
    state.ttsPlaying = Boolean(speaking);
    if (!speaking) {
      if (wasPodcast && state.chapterPodcast.playing && !state.chapterPodcast.paused) {
        deps.advanceChapterPodcastItem();
        return;
      }
      state.ttsActiveSource = '';
    }
    deps.renderApp();
  };
  win.onNativeOtaResult = (payload: string) => {
    try {
      const data = (typeof payload === 'string' ? JSON.parse(payload) : payload) as {
        status?: string;
        message?: string;
        bundleVersion?: string;
        updatedFileCount?: number;
      };
      if (data?.bundleVersion) state.appVersion.otaBundleVersion = data.bundleVersion;
      state.otaStatusText = data?.message || ui('✓ Live OTA check completed.', '✓ लाइव OTA जांच पूर्ण।');
      state.otaProgress = 100;
    } catch {
      state.otaStatusText = ui('✓ Live OTA check completed.', '✓ लाइव OTA जांच पूर्ण।');
    }
    state.otaChecking = false;
    deps.renderApp();
  };
  win.onOfficialEbookStatus = (ebookId: string, status: string) => {
    if (!ebookId) return;
    if (status === 'downloaded' || status === 'ready') {
      state.downloadingEbookIds.delete(ebookId);
      state.downloadedEbookIds[ebookId] = true;
      deps.saveDownloadedEbooks(state.downloadedEbookIds);
      deps.renderApp();
    } else if (status === 'error' || status === 'cancelled') {
      state.downloadingEbookIds.delete(ebookId);
      deps.renderApp();
    }
  };
  win.onNativeVoiceDictationState = (callbackId: string, status: string, detail?: string) => {
    if (status === 'listening') {
      state.cbtVoiceActiveKey = callbackId || state.cbtVoiceActiveKey;
      state.cbtVoiceStatus = ui('Listening… tap again to stop', 'सुन रहे हैं… रोकने के लिए फिर टैप करें');
    } else if (status === 'stopped') {
      state.cbtVoiceActiveKey = '';
      state.cbtVoiceInterim = '';
      state.cbtVoiceStatus = '';
    } else if (status === 'error') {
      state.cbtVoiceActiveKey = '';
      state.cbtVoiceInterim = '';
      state.cbtVoiceStatus =
        detail || ui('Voice input paused — tap mic to retry.', 'वॉइस इनपुट रुका — पुनः प्रयास करने के लिए माइक दबाएँ।');
    }
    deps.renderApp();
  };
  win.onNativeVoiceDictationResult = (callbackId: string, transcript: string, isFinal?: boolean) => {
    const text = String(transcript || '').trim();
    if (!text) return;
    if (isFinal) {
      state.cbtVoiceInterim = '';
      deps.appendDictatedTranscriptToDraft(callbackId || state.cbtVoiceActiveKey, text);
      deps.renderApp();
    } else {
      state.cbtVoiceInterim = text;
      const interimEl = document.getElementById('cbtVoiceInterimBox');
      if (interimEl) interimEl.textContent = `🎙️ ${text}`;
    }
  };
  win.onNativeExamBackPressed = () => {
    if (state.activeTest && !state.activeTest.submitted) {
      if (state.cbtPaletteOpen) {
        state.cbtPaletteOpen = false;
      } else {
        state.cbtSubmitConfirmOpen = !state.cbtSubmitConfirmOpen;
      }
      deps.renderApp();
    } else {
      getNativeBridge()?.setExamMode?.(false);
    }
  };
  win.onNativeTestsBackPressed = () => {
    if (state.reviewingHistoryId) {
      state.reviewingHistoryId = null;
      deps.renderApp();
      return true;
    }
    if (state.testHistoryHubOpen) {
      state.testHistoryHubOpen = false;
      deps.renderApp();
      return true;
    }
    if (state.pendingExamSession) {
      const wasDirect = Boolean(state.pendingExamSession.returnToTab === 'dashboard');
      state.pendingExamSession = null;
      deps.renderApp();
      return !wasDirect;
    }
    return false;
  };
  win.onNativeOcrResult = (callbackId: string, recognizedText: string) => {
    const cleaned = String(recognizedText || '').trim();
    if (callbackId === 'snap_flashcard') {
      state.snapFlashcardModalOpen = true;
      if (cleaned) {
        const lines = cleaned.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
        if (!state.snapFlashcardFront.trim() && lines.length >= 2) {
          state.snapFlashcardFront = lines[0].slice(0, 140);
          state.snapFlashcardBack = lines.slice(1).join('\n');
        } else {
          state.snapFlashcardBack = state.snapFlashcardBack.trim()
            ? `${state.snapFlashcardBack.trim()}\n${cleaned}`
            : cleaned;
        }
        state.snapFlashcardStatus = deps.containsUrduScript(cleaned)
          ? ui('✓ Urdu (RTL) OCR scanned! Edit & save flashcard.', '✓ उर्दू (RTL) OCR स्कैन पूरा! संपादित कर सहेजें।')
          : ui('✓ Photo OCR scanned! Edit & save flashcard.', '✓ फ़ोटो OCR स्कैन पूरा! संपादित कर सहेजें।');
      } else {
        state.snapFlashcardStatus = ui('No text detected — try clearer lighting.', 'टेक्स्ट नहीं मिला — कृपया स्पष्ट फ़ोटो लें।');
      }
      deps.renderApp();
      return;
    }
    if (callbackId && (callbackId.startsWith('short_') || callbackId.startsWith('long_')) && state.activeTest) {
      const t = state.activeTest;
      const isShort = callbackId.startsWith('short_');
      const idx = Number(callbackId.slice(isShort ? 6 : 5));
      const arr = isShort ? t.shortQuestions : t.longQuestions;
      if (Number.isFinite(idx) && arr[idx]) {
        const drafts = isShort ? t.shortDrafts : t.longDrafts;
        if (cleaned) {
          drafts[idx] = drafts[idx] ? `${drafts[idx]}\n${cleaned}` : cleaned;
          state.cbtVoiceStatus = deps.containsUrduScript(cleaned)
            ? ui('✓ Urdu handwritten answer scanned into editor!', '✓ उर्दू हस्तलिखित उत्तर स्कैन हो गया!')
            : ui('✓ Handwritten answer scanned into editor!', '✓ हस्तलिखित उत्तर स्कैन हो गया!');
        } else {
          state.cbtVoiceStatus = ui('No text detected — try clearer lighting.', 'टेक्स्ट नहीं मिला — कृपया स्पष्ट फ़ोटो लें।');
        }
        if (t.submitted && cleaned) {
          const useEnSubj = deps.getEffectiveCbtLang(t.subjectId) === 'en';
          deps.evaluateSingleSubjectiveQuestion(t, isShort ? 'short' : 'long', idx, useEnSubj, false, false);
          deps.recalculateSubmittedSummary(t);
        }
        state.analytics.resumableTest = t;
        deps.persistAnalytics();
        deps.renderApp();
        return;
      }
    }
    if (typeof prevOcr === 'function') prevOcr(callbackId, recognizedText);
  };
  (window as unknown as { openUninstallApprovalDialog?: () => void }).openUninstallApprovalDialog =
    () => {
      state.uninstallDialogOpen = true;
      deps.renderApp();
    };
}

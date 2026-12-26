import { getMyLocalTopperNotes, fetchStrategyNotesFromTopper, publishTopperStrategyNote } from '../../services/topperService';
import type { FirebaseCloudEventsDeps } from './types';

export function bindTopperAndMentorEvents(deps: FirebaseCloudEventsDeps): void {
  const {
    state,
    ui,
    renderApp,
    refreshMentorDistrictRoster,
    refreshTopperLeaderboard,
    launchCommunityTestEvent,
  } = deps;

  // Topper Lounge controls
  document.getElementById('btnCloseTopperLounge')?.addEventListener('click', () => {
    state.fb.topperModalOpen = false;
    renderApp();
  });
  document.getElementById('topperLoungeBackdrop')?.addEventListener('click', (e) => {
    if (e.target === e.currentTarget) {
      state.fb.topperModalOpen = false;
      renderApp();
    }
  });
  document.querySelectorAll<HTMLButtonElement>('[data-topper-tab]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const tab = btn.dataset.topperTab as 'leaderboard' | 'hard_mock' | 'notes';
      if (tab) {
        state.fb.topperTab = tab;
        renderApp();
      }
    });
  });
  document.getElementById('btnRefreshTopperLb')?.addEventListener('click', () => {
    void refreshTopperLeaderboard();
  });
  document.querySelectorAll<HTMLButtonElement>('[data-read-topper-notes]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const uid = btn.dataset.readTopperNotes || '';
      const target = state.fb.topperLeaderboard.find((x) => x.uid === uid);
      if (!target) return;
      state.fb.topperTab = 'notes';
      state.fb.selectedTopperAuthor = target;
      state.fb.topperNotesLoading = true;
      renderApp();
      try {
        state.fb.topperNotes = await fetchStrategyNotesFromTopper(target);
      } finally {
        state.fb.topperNotesLoading = false;
        renderApp();
      }
    });
  });
  document.getElementById('btnClearTopperAuthor')?.addEventListener('click', () => {
    state.fb.selectedTopperAuthor = null;
    state.fb.topperNotes = getMyLocalTopperNotes();
    renderApp();
  });
  document.querySelectorAll<HTMLButtonElement>('[data-launch-hard-mock]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const subId = btn.dataset.launchHardMock || 'biology';
      state.fb.topperModalOpen = false;
      void launchCommunityTestEvent({
        eventId: `topper_hard_${subId}_${Date.now()}`,
        title: `🏅 Topper Hard-Mode Mock (${subId.toUpperCase()})`,
        subjectId: subId,
        questionCount: 35,
        durationMinutes: 30,
        isLiveMega: false,
      });
    });
  });
  const selSub = document.getElementById('selTopperNoteSubject') as HTMLSelectElement | null;
  selSub?.addEventListener('change', () => {
    state.fb.noteSubjectDraft = selSub.value;
  });
  const inpTitle = document.getElementById('inpTopperNoteTitle') as HTMLInputElement | null;
  inpTitle?.addEventListener('input', () => {
    state.fb.noteTitleDraft = inpTitle.value;
  });
  const txtBody = document.getElementById('txtTopperNoteBody') as HTMLTextAreaElement | null;
  txtBody?.addEventListener('input', () => {
    state.fb.noteBodyDraft = txtBody.value;
  });
  const inpTags = document.getElementById('inpTopperNoteTags') as HTMLInputElement | null;
  inpTags?.addEventListener('input', () => {
    state.fb.noteTagsDraft = inpTags.value;
  });
  document.getElementById('btnPublishTopperNote')?.addEventListener('click', async () => {
    if (!state.fb.profile || state.fb.notePublishing) return;
    state.fb.notePublishing = true;
    state.fb.noteStatusToast = '';
    renderApp();
    try {
      const note = await publishTopperStrategyNote({
        profile: state.fb.profile,
        subjectId: state.fb.noteSubjectDraft,
        title: state.fb.noteTitleDraft,
        body: state.fb.noteBodyDraft,
        tags: state.fb.noteTagsDraft.split(','),
      });
      state.fb.noteTitleDraft = '';
      state.fb.noteBodyDraft = '';
      state.fb.noteTagsDraft = '';
      state.fb.selectedTopperAuthor = null;
      state.fb.topperNotes = getMyLocalTopperNotes();
      state.fb.noteStatusToast =
        note.source === 'personal_firebase'
          ? ui('Published directly to your Personal Firebase public_notes!', 'आपके पर्सनल Firebase public_notes पर प्रकाशित हुआ!')
          : ui('Published to local Topper Notes (connect Personal Firebase for pan-India public sharing).', 'लोकल टॉपर नोट्स में सहेजा गया।');
    } catch (err) {
      state.fb.noteStatusToast = err instanceof Error ? err.message : String(err);
    } finally {
      state.fb.notePublishing = false;
      renderApp();
    }
  });

  // Mentor Hub controls
  document.getElementById('btnCloseMentorHub')?.addEventListener('click', () => {
    state.fb.mentorModalOpen = false;
    renderApp();
  });
  document.getElementById('mentorHubBackdrop')?.addEventListener('click', (e) => {
    if (e.target === e.currentTarget) {
      state.fb.mentorModalOpen = false;
      renderApp();
    }
  });
  const selMentorDist = document.getElementById('selMentorDistrict') as HTMLSelectElement | null;
  selMentorDist?.addEventListener('change', () => {
    state.fb.mentorDistrictFilter = selMentorDist.value;
    void refreshMentorDistrictRoster();
  });
  document.getElementById('btnRefreshMentorRoster')?.addEventListener('click', () => {
    void refreshMentorDistrictRoster();
  });
}

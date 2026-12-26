import type { FirebaseCloudEventsDeps } from './firebase/types';
import { bindAuthAndRoleEvents } from './firebase/authAndRoleEvents';
import { bindExamPackAndNoticesEvents } from './firebase/examPackAndNoticesEvents';
import { bindTopperAndMentorEvents } from './firebase/topperAndMentorEvents';
import { bindAdminStudioEvents } from './firebase/adminStudioEvents';
import { bindAdminAuthOtpEvents } from './firebase/adminAuthOtpEvents';
import { bindAdminContentAndUsersEvents } from './firebase/adminContentAndUsersEvents';
import { bindAdminQuestionsAndFeaturesEvents } from './firebase/adminQuestionsAndFeaturesEvents';
import { bindAdminModerationAndVaultEvents } from './firebase/adminModerationAndVaultEvents';

export type { FirebaseCloudEventsDeps } from './firebase/types';

export function bindFirebaseCloudEvents(deps: FirebaseCloudEventsDeps): void {
  bindAuthAndRoleEvents(deps);
  bindExamPackAndNoticesEvents(deps);
  bindTopperAndMentorEvents(deps);
  bindAdminStudioEvents(deps);
  bindAdminAuthOtpEvents(deps);
  bindAdminContentAndUsersEvents(deps);
  bindAdminQuestionsAndFeaturesEvents(deps);
  bindAdminModerationAndVaultEvents(deps);
}

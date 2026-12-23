// Lazy PYQ bundle entry (jnvstPyqSets + generated under10PyqSets).
// Imported ONLY via dynamic import() (web chunk load in main.ts / admin sync)
// or compiled to portal-data/pyq_packs.js by scripts/build-portal.mjs for the
// Android portal — never statically imported, so neither boot path parses it.
import { JNVST_SET_A, JNVST_SET_B, JNVST_SET_9 } from './jnvstPyqSets';
import { UNDER10_PYQ_SETS } from './under10PyqSets';
import type { ExamPackPyqDataBundle } from './examTrackPacks';

export function getExamPackPyqDataBundle(): ExamPackPyqDataBundle {
  return { jnvstA: JNVST_SET_A, jnvstB: JNVST_SET_B, jnvst9: JNVST_SET_9, under10: UNDER10_PYQ_SETS };
}

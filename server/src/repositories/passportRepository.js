import { getOrCreatePassport, presentChallenges, recalculatePassport } from '../services/passportService.js';

export function createPassportRepository(models) {
  return Object.freeze({
    getByIdentity(identity) {
      return getOrCreatePassport(models, identity);
    },
    challenges() {
      return { data: presentChallenges() };
    },
    recalculate(identity) {
      return recalculatePassport(models, identity);
    },
  });
}

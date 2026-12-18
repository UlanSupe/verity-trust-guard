export { onPageChange, onInstall, dailySweep, scanConsumer } from './scan/handlers';
export {
  getTrustedContextAction, getPageTrustAction, listConflictsAction, recordVerdictAction, createFixTaskAction, applyFixAction,
} from './actions/rovo';
export { handler as uiResolver, bylineProperties } from './resolvers';
import { dealGuard as guard, onIssueChange as issueChange } from './actions/dealGuard';
// Forge passes its context as the 2nd argument: never let it stand in for the deps.
export const dealGuard = (event: { issue: { key: string } }) => guard(event);
export const onIssueChange = (event: Parameters<typeof issueChange>[0]) => issueChange(event);

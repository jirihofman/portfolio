import {
    getOptionalValue,
    getRecentUserActivity,
    getPublishedReleaseSummary,
    getCopilotPRsAccountWide,
    getCodexCoauthoredCommitsAccountWide,
    getCodexLabeledPRsAccountWide,
    getClaudeCoauthoredCommitsAccountWide,
    getClaudeLabeledPRsAccountWide,
} from "../data";
import { SiGithubcopilot } from 'react-icons/si';
import { SiClaude } from 'react-icons/si';
import { CodexIcon } from './codex-icon';

function joinWithAnd(items) {
    return items.flatMap((item, index) => index === 0 ? [item] : [' and ', item]);
}


export const RecentActivity = async ({ username }) => {

    const [recentUserActivity, publishedReleaseSummary] = await Promise.all([
        getOptionalValue(() => getRecentUserActivity(username), [], 'recent activity'),
        getOptionalValue(() => getPublishedReleaseSummary(username), null, 'release summary'),
    ]);
    const activitySummary = recentUserActivity.reduce((acc, activity) => {

        if (activity.type === 'PushEvent') {
            acc.commits = acc.commits || 0;
            acc.commits += activity.payload.size;
        } else if (activity.type === 'PullRequestReviewEvent') {
            acc.reviews = acc.reviews || 0;
            acc.reviews++;
        } else if (activity.type === 'IssueCommentEvent') {
            acc.commentsCreated = acc.commentsCreated || 0;
            acc.commentsCreated += activity.payload.action === 'created' ? 1 : 0;
            acc.commentsEdited = acc.commentsEdited || 0;
            acc.commentsEdited += activity.payload.action === 'edited' ? 1 : 0;
        } else if (activity.type === 'PullRequestEvent') {
            acc.prsOpened = acc.prsOpened || 0;
            acc.prsOpened += activity.payload.action === 'opened' ? 1 : 0;
            acc.prsMerged = acc.prsMerged || 0;
            acc.prsMerged += activity.payload.action === 'closed' && activity.payload.pull_request.merged ? 1 : 0;
        } else if (activity.type === 'CreateEvent') {
            if (activity.payload.ref_type === 'tag') {
                acc.tags = acc.tags || 0;
                acc.tags++;
            } else {
                acc.branches = acc.branches || 0;
                acc.branches++;
            }
        }

        acc[activity.type] = acc[activity.type] || 0;
        acc[activity.type]++;

        return acc;
    }, {});

    const activitySummaryString = Object.keys(activitySummary).map((key) => {
        const value = activitySummary[key];
        if (key === 'commits' && value) {
            return `pushed ${value} commit${value === 1 ? '' : 's'}`;
        } else if (key === 'reviews' && value) {
            return `reviewed ${value} PR${value === 1 ? '' : 's'}`;
        } else if (key === 'prsOpened' && value) {
            return `opened ${value} PR${value === 1 ? '' : 's'}`;
        } else if (key === 'prsMerged' && value) {
            return `merged ${value} PR${value === 1 ? '' : 's'}`;
        } else if (key === 'commentsCreated' && value) {
            return `made ${value} comment${value === 1 ? '' : 's'}`;
        // } else if (key === 'commentsEdited' && value) {
        // 	return `edited ${value} comment${value === 1 ? '' : 's'}`;
        } else if (key === 'branches' && value) {
            return `created ${value} branch${value === 1 ? '' : 'es'}`;
        } else if (key === 'tags' && value) {
            return `created ${value} tag${value === 1 ? '' : 's'}`;
        } else {
            return null;
        }
    }).filter(Boolean).join(', ');

    return (
        <div>
            <span className="text-sm">
                {activitySummaryString && 'Recent public output: ' + activitySummaryString + '.'}
            </span>
            {publishedReleaseSummary && <div className="text-sm">
                Published {publishedReleaseSummary.releaseCount} GitHub release{publishedReleaseSummary.releaseCount === 1 ? '' : 's'} across {publishedReleaseSummary.repositoryCount} public repositor{publishedReleaseSummary.repositoryCount === 1 ? 'y' : 'ies'}.
            </div>}
            {/* {JSON.stringify(recentUserActivity.map(a => a.payload?.review && Object.keys(a.payload?.review).join()), null, 4)} */}
            {/* {JSON.stringify(Object.keys(recentUserActivity[4]).join(), null, 4)} */}
            {/* {JSON.stringify(recentUserActivity.filter(a => a.type === 'PullRequestEvent')[2], null, 4)} */}
            {/* {JSON.stringify(activitySummary, null, 4)} */}
        </div>
    );
};

export const CopilotActivity = async ({ username, ownerPage = false }) => {
    const [copilotPRCount, codexCoauthoredCommitCount, codexLabeledPRCount, claudeCoauthoredCommitCount, claudeLabeledPRCount] = await Promise.all([
        getOptionalValue(() => getCopilotPRsAccountWide(username, { ownerPage }), null, 'getCopilotPRsAccountWide'),
        getOptionalValue(() => getCodexCoauthoredCommitsAccountWide(username, { ownerPage }), null, 'getCodexCoauthoredCommitsAccountWide'),
        getOptionalValue(() => getCodexLabeledPRsAccountWide(username, { ownerPage }), null, 'getCodexLabeledPRsAccountWide'),
        getOptionalValue(() => getClaudeCoauthoredCommitsAccountWide(username, { ownerPage }), null, 'getClaudeCoauthoredCommitsAccountWide'),
        getOptionalValue(() => getClaudeLabeledPRsAccountWide(username, { ownerPage }), null, 'getClaudeLabeledPRsAccountWide'),
    ]);

    const codexCount = (codexCoauthoredCommitCount ?? 0) + (codexLabeledPRCount ?? 0);
    const claudeCount = (claudeCoauthoredCommitCount ?? 0) + (claudeLabeledPRCount ?? 0);
    const codexIncomplete = codexCoauthoredCommitCount === null || codexLabeledPRCount === null;
    const claudeIncomplete = claudeCoauthoredCommitCount === null || claudeLabeledPRCount === null;

    const agentParts = [];

    if (copilotPRCount > 0) {
        agentParts.push(
            <span key="copilot" className="inline-flex items-center gap-1 mx-1">
                Copilot <SiGithubcopilot className="w-4 h-4 text-[#8534F3]" aria-label="GitHub Copilot icon" /> ({copilotPRCount} merged PR{copilotPRCount === 1 ? '' : 's'})
            </span>
        );
    }

    if (codexCount > 0) {
        agentParts.push(
            <span key="codex" className="inline-flex items-center gap-1 mx-1">
                Codex <CodexIcon className="w-4 h-4 text-cyan-300" /> ({codexIncomplete && 'at least '}{codexCount} contribution{codexCount === 1 ? '' : 's'})
            </span>
        );
    }

    if (claudeCount > 0) {
        agentParts.push(
            <span key="claude" className="inline-flex items-center gap-1 mx-1">
                Claude <SiClaude className="w-4 h-4 text-orange-300" aria-label="Claude icon" /> ({claudeIncomplete && 'at least '}{claudeCount} contribution{claudeCount === 1 ? '' : 's'})
            </span>
        );
    }

    if (agentParts.length === 0) return null;
    const agentSummary = joinWithAnd(agentParts);

    return (
        <div>
            <p className="text-sm max-w-3xl mx-auto leading-relaxed">
                AI-assisted delivery signals: {agentSummary}.
            </p>
        </div>
    );
};

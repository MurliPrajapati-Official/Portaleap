import { PLAN_CACHE_TTL_MS, PLAN_PRIORITY } from '../../config/constants';
const planCache = new Map();
export const getUserPlanFromDb = async (supabase, userId, userEmail) => {
    const cacheKey = `${userId}:${userEmail}`;
    const cached = planCache.get(cacheKey);
    const now = Date.now();
    if (cached && now < cached.expires) {
        return cached.plan;
    }
    try {
        const { data: memberWorkspaces } = await supabase
            .from('workspace_members')
            .select('workspace_id')
            .eq('email', userEmail)
            .eq('status', 'Active');
        const workspaceIds = memberWorkspaces?.map((m) => m.workspace_id) || [];
        const { data: ownedWorkspaces } = await supabase
            .from('workspaces')
            .select('id')
            .eq('owner_id', userId);
        if (ownedWorkspaces) {
            ownedWorkspaces.forEach((w) => {
                if (!workspaceIds.includes(w.id))
                    workspaceIds.push(w.id);
            });
        }
        if (workspaceIds.length === 0) {
            planCache.set(cacheKey, { plan: 'Free', expires: now + PLAN_CACHE_TTL_MS });
            return 'Free';
        }
        const { data: subs } = await supabase
            .from('workspace_subscriptions')
            .select('plan')
            .in('workspace_id', workspaceIds);
        if (!subs || subs.length === 0) {
            planCache.set(cacheKey, { plan: 'Free', expires: now + PLAN_CACHE_TTL_MS });
            return 'Free';
        }
        let highestPlan = 'Free';
        for (const sub of subs) {
            if ((PLAN_PRIORITY[sub.plan] || 0) > (PLAN_PRIORITY[highestPlan] || 0)) {
                highestPlan = sub.plan;
            }
        }
        planCache.set(cacheKey, { plan: highestPlan, expires: now + PLAN_CACHE_TTL_MS });
        return highestPlan;
    }
    catch (err) {
        console.error('Error fetching plan from DB in worker:', err);
        return 'Free';
    }
};

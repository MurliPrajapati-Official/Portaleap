import { Hono } from 'hono';
import { authMiddleware } from '../../middleware/auth';
import { workerRateLimiter } from '../../middleware/rateLimit';
import { getSupabaseClient } from '../../database/client';
import { sendError } from '../../lib/response';
const workspaceRoutes = new Hono();
// GET /api/workspaces - Fetch workspaces owned by or shared with active user
workspaceRoutes.get('/workspaces', workerRateLimiter(), authMiddleware, async (c) => {
    const user = c.get('user');
    const supabase = getSupabaseClient(c);
    try {
        const userEmail = user?.email || '';
        const userId = user?.id || '';
        let ownedWorkspaces = [];
        if (userId) {
            const { data: owned, error: ownedErr } = await supabase
                .from('workspaces')
                .select('*')
                .eq('owner_id', userId);
            if (ownedErr)
                console.warn('[Worker /workspaces] Owned error:', ownedErr);
            if (owned)
                ownedWorkspaces = owned;
        }
        let memberWorkspaces = [];
        if (userEmail) {
            const { data: memberships } = await supabase
                .from('workspace_members')
                .select('workspace_id')
                .eq('email', userEmail)
                .eq('status', 'Active');
            const ownedIds = new Set(ownedWorkspaces.map(w => w.id));
            const memberWsIds = (memberships || [])
                .map(m => m.workspace_id)
                .filter(id => !ownedIds.has(id));
            if (memberWsIds.length > 0) {
                const batchSize = 30;
                for (let i = 0; i < memberWsIds.length; i += batchSize) {
                    const chunk = memberWsIds.slice(i, i + batchSize);
                    const { data: chunkWs } = await supabase
                        .from('workspaces')
                        .select('*')
                        .in('id', chunk);
                    if (chunkWs)
                        memberWorkspaces.push(...chunkWs);
                }
            }
        }
        const allWorkspaces = [...ownedWorkspaces, ...memberWorkspaces];
        const uniqueMap = new Map();
        allWorkspaces.forEach(w => uniqueMap.set(w.id, w));
        return c.json(Array.from(uniqueMap.values()));
    }
    catch (err) {
        console.error('API /workspaces error:', err);
        return sendError(c, err?.message || 'Failed to fetch workspaces', 500);
    }
});
// GET /api/team - Fetch team members for a workspace
workspaceRoutes.get('/team', workerRateLimiter(), authMiddleware, async (c) => {
    const supabase = getSupabaseClient(c);
    const workspaceId = c.req.query('workspace_id');
    if (!workspaceId)
        return sendError(c, 'Missing workspace_id', 400);
    try {
        const { data, error } = await supabase.from('workspace_members').select('*').eq('workspace_id', workspaceId);
        if (error)
            throw error;
        return c.json(data || []);
    }
    catch (err) {
        return sendError(c, 'Failed to fetch team members', 500);
    }
});
// GET /api/activity - Fetch activity logs for a workspace
workspaceRoutes.get('/activity', workerRateLimiter(), authMiddleware, async (c) => {
    const supabase = getSupabaseClient(c);
    const workspaceId = c.req.query('workspace_id');
    if (!workspaceId)
        return sendError(c, 'Missing workspace_id', 400);
    try {
        const { data, error } = await supabase
            .from('activity_logs')
            .select('*')
            .eq('workspace_id', workspaceId)
            .order('timestamp', { ascending: false })
            .limit(50);
        if (error)
            throw error;
        return c.json(data || []);
    }
    catch (err) {
        return sendError(c, 'Failed to fetch activity logs', 500);
    }
});
export default workspaceRoutes;

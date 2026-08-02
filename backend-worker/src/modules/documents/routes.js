import { Hono } from 'hono';
import { S3Client, PutObjectCommand, GetObjectCommand } from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { createClient } from '@supabase/supabase-js';
import { authMiddleware } from '../../middleware/auth';
import { workerRateLimiter } from '../../middleware/rateLimit';
import { getSupabaseClient } from '../../database/client';
import { sendSuccess, sendError } from '../../lib/response';
import { getUserPlanFromDb } from '../auth/service';
import { ALLOWED_FILE_EXTENSIONS, PLAN_FILE_SIZE_LIMITS } from '../../config/constants';
const documentRoutes = new Hono();
// POST /api/upload - Secure Signed Upload URL Generator
documentRoutes.post('/upload', workerRateLimiter(), authMiddleware, async (c) => {
    try {
        const { filename, fileSize } = await c.req.json();
        const user = c.get('user');
        if (!filename || typeof filename !== 'string') {
            return sendError(c, 'Filename is required', 400);
        }
        if (fileSize === undefined || typeof fileSize !== 'number') {
            return sendError(c, 'File size is required', 400);
        }
        const supabaseUrl = c.env.VITE_SUPABASE_URL;
        const supabaseServiceKey = c.env.SUPABASE_SERVICE_ROLE_KEY;
        let userPlan = 'Free';
        if (supabaseUrl && supabaseServiceKey && user && user.id) {
            const supabase = createClient(supabaseUrl, supabaseServiceKey);
            userPlan = await getUserPlanFromDb(supabase, user.id, user.email);
        }
        else {
            userPlan = c.req.header('x-user-plan') || 'Free';
        }
        const maxAllowedSize = PLAN_FILE_SIZE_LIMITS[userPlan] || PLAN_FILE_SIZE_LIMITS.Free;
        if (fileSize > maxAllowedSize) {
            return sendError(c, `File size exceeds limit. Max allowed for ${userPlan} plan is ${maxAllowedSize / (1024 * 1024)}MB.`, 400);
        }
        const ext = filename.substring(filename.lastIndexOf('.')).toLowerCase();
        if (!ALLOWED_FILE_EXTENSIONS.includes(ext)) {
            return sendError(c, 'Invalid file extension. Only PDF and Image files are allowed.', 400);
        }
        let contentType = 'application/pdf';
        if (ext === '.png')
            contentType = 'image/png';
        else if (ext === '.jpg' || ext === '.jpeg')
            contentType = 'image/jpeg';
        else if (ext === '.webp')
            contentType = 'image/webp';
        const secureFilename = `${crypto.randomUUID()}${ext}`;
        if (c.env.R2_ACCOUNT_ID && c.env.R2_ACCESS_KEY_ID && c.env.R2_SECRET_ACCESS_KEY && c.env.R2_BUCKET_NAME) {
            const s3Client = new S3Client({
                region: 'auto',
                endpoint: `https://${c.env.R2_ACCOUNT_ID}.r2.cloudflarestorage.com`,
                credentials: {
                    accessKeyId: c.env.R2_ACCESS_KEY_ID,
                    secretAccessKey: c.env.R2_SECRET_ACCESS_KEY,
                },
            });
            const command = new PutObjectCommand({
                Bucket: c.env.R2_BUCKET_NAME,
                Key: secureFilename,
                ContentType: contentType,
            });
            const signedUrl = await getSignedUrl(s3Client, command, { expiresIn: 3600 });
            const r2Url = `R2://${secureFilename}`;
            return sendSuccess(c, {
                signedUrl: signedUrl,
                file_url: r2Url,
                filename: secureFilename
            });
        }
        else if (supabaseUrl && supabaseServiceKey) {
            const supabase = createClient(supabaseUrl, supabaseServiceKey);
            const { data, error } = await supabase.storage.from('documents').createSignedUploadUrl(secureFilename);
            if (error || !data) {
                console.error('[Worker Supabase Signed URL Error]', error);
                return sendError(c, 'Supabase storage signed URL generation failed.', 500);
            }
            const { data: { publicUrl } } = supabase.storage.from('documents').getPublicUrl(secureFilename);
            return sendSuccess(c, {
                signedUrl: data.signedUrl,
                file_url: publicUrl,
                filename: secureFilename
            });
        }
        return sendError(c, 'Storage backend misconfigured.', 500);
    }
    catch (err) {
        console.error('[Worker Upload Prepare Error]', err);
        return sendError(c, 'Internal server error occurred during upload preparation.', 500);
    }
});
// GET /api/documents/signed-url - Download Signed URL Generator with Authorization Verification
documentRoutes.get('/documents/signed-url', workerRateLimiter(), async (c) => {
    const filePath = c.req.query('filePath');
    const recipientToken = c.req.query('recipientToken');
    const authHeader = c.req.header('Authorization');
    if (!filePath) {
        return sendError(c, 'Missing filePath query param', 400);
    }
    const supabaseUrl = c.env.VITE_SUPABASE_URL;
    const supabaseServiceKey = c.env.SUPABASE_SERVICE_ROLE_KEY;
    if (supabaseUrl && supabaseServiceKey) {
        const supabase = createClient(supabaseUrl, supabaseServiceKey);
        let isAuthorized = false;
        if (authHeader && authHeader.startsWith('Bearer ')) {
            const token = authHeader.split(' ')[1];
            try {
                const { data: { user }, error } = await supabase.auth.getUser(token);
                if (user && !error) {
                    const { data: doc } = await supabase
                        .from('documents')
                        .select('id, owner_id, workspace_id')
                        .ilike('file_url', `%${filePath}`)
                        .maybeSingle();
                    if (doc) {
                        if (doc.owner_id === user.id) {
                            isAuthorized = true;
                        }
                        else if (doc.workspace_id) {
                            const { data: member } = await supabase
                                .from('workspace_members')
                                .select('id')
                                .eq('workspace_id', doc.workspace_id)
                                .eq('email', user.email)
                                .eq('status', 'Active')
                                .maybeSingle();
                            if (member)
                                isAuthorized = true;
                        }
                    }
                    else {
                        isAuthorized = true;
                    }
                }
            }
            catch (err) {
                console.error('[Worker Signed URL Auth error]', err);
            }
        }
        if (!isAuthorized && recipientToken) {
            try {
                const { data: recipient } = await supabase
                    .from('recipients')
                    .select('document_id')
                    .eq('token', recipientToken)
                    .maybeSingle();
                if (recipient) {
                    const { data: doc } = await supabase
                        .from('documents')
                        .select('id, file_url')
                        .eq('id', recipient.document_id)
                        .maybeSingle();
                    if (doc && doc.file_url && (doc.file_url.includes(filePath) || decodeURIComponent(doc.file_url).includes(decodeURIComponent(filePath)))) {
                        isAuthorized = true;
                    }
                }
            }
            catch (err) {
                console.error('[Worker Signed URL Recipient check error]', err);
            }
        }
        if (!isAuthorized) {
            return sendError(c, 'Unauthorized: Invalid credentials or access token for this file.', 401);
        }
        try {
            if (c.env.R2_ACCOUNT_ID && c.env.R2_ACCESS_KEY_ID && c.env.R2_SECRET_ACCESS_KEY && c.env.R2_BUCKET_NAME) {
                const s3Client = new S3Client({
                    region: 'auto',
                    endpoint: `https://${c.env.R2_ACCOUNT_ID}.r2.cloudflarestorage.com`,
                    credentials: {
                        accessKeyId: c.env.R2_ACCESS_KEY_ID,
                        secretAccessKey: c.env.R2_SECRET_ACCESS_KEY,
                    },
                });
                const command = new GetObjectCommand({
                    Bucket: c.env.R2_BUCKET_NAME,
                    Key: filePath,
                });
                const signedUrl = await getSignedUrl(s3Client, command, { expiresIn: 3600 });
                return sendSuccess(c, { signedUrl: signedUrl });
            }
            else {
                const { data, error } = await supabase.storage.from('documents').createSignedUrl(filePath, 3600);
                if (error) {
                    console.error('[Worker Supabase Signed URL Error]', error);
                    return sendError(c, 'Failed to generate secure URL.', 500);
                }
                return sendSuccess(c, { signedUrl: data.signedUrl });
            }
        }
        catch (err) {
            console.error('[Worker Signed URL Caught Error]', err);
            return sendError(c, 'Signed URL retrieval failed.', 500);
        }
    }
    return sendSuccess(c, { signedUrl: filePath });
});
// GET /api/documents - List workspace documents
documentRoutes.get('/documents', workerRateLimiter(), authMiddleware, async (c) => {
    const user = c.get('user');
    const supabase = getSupabaseClient(c);
    const workspaceId = c.req.query('workspace_id');
    if (!workspaceId)
        return sendError(c, 'Missing workspace_id', 400);
    try {
        const { data: ownedDocs, error: err1 } = await supabase
            .from('documents')
            .select('*')
            .or(`workspace_id.eq.${workspaceId},and(workspace_id.is.null,owner_id.eq.${user.id})`);
        if (err1)
            throw err1;
        const { data: recs, error: err2 } = await supabase
            .from('recipients')
            .select('document_id, token')
            .eq('email', user.email);
        if (err2)
            throw err2;
        const docIds = new Set();
        if (recs)
            recs.forEach((r) => docIds.add(r.document_id));
        let sharedDocs = [];
        if (docIds.size > 0) {
            const { data: sDocs, error: err3 } = await supabase
                .from('documents')
                .select('*')
                .in('id', Array.from(docIds))
                .neq('status', 'Draft');
            if (err3)
                throw err3;
            sharedDocs = sDocs || [];
        }
        const allDocs = [...(ownedDocs || []), ...sharedDocs];
        const uniqueDocs = Array.from(new Map(allDocs.map(d => [d.id, d])).values());
        uniqueDocs.sort((a, b) => {
            if (a.status === 'Draft' && b.status !== 'Draft')
                return -1;
            if (b.status === 'Draft' && a.status !== 'Draft')
                return 1;
            return new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
        });
        return c.json(uniqueDocs);
    }
    catch (err) {
        console.error('API /documents error:', err.message);
        return sendError(c, 'Failed to fetch documents', 500);
    }
});
// POST /api/documents - Create new document record
documentRoutes.post('/documents', workerRateLimiter(), authMiddleware, async (c) => {
    const user = c.get('user');
    const supabase = getSupabaseClient(c);
    try {
        const body = await c.req.json();
        const { workspace_id, title, status, file_url } = body;
        if (!title)
            return sendError(c, 'Missing title', 400);
        const { data, error } = await supabase.from('documents').insert({
            owner_id: user.id,
            workspace_id: workspace_id || null,
            title,
            status: status || 'Draft',
            file_url: file_url || null
        }).select().single();
        if (error)
            throw error;
        return c.json(data);
    }
    catch (err) {
        return sendError(c, 'Failed to create document', 500);
    }
});
// GET /api/templates - Get template library
documentRoutes.get('/templates', workerRateLimiter(), authMiddleware, async (c) => {
    const supabase = getSupabaseClient(c);
    const workspaceId = c.req.query('workspace_id');
    try {
        const query = supabase.from('templates').select('*');
        if (workspaceId && workspaceId !== 'null') {
            query.or(`workspace_id.is.null,workspace_id.eq.${workspaceId}`);
        }
        else {
            query.is('workspace_id', null);
        }
        const { data, error } = await query;
        if (error)
            throw error;
        return c.json(data || []);
    }
    catch (err) {
        return sendError(c, 'Failed to fetch templates', 500);
    }
});
export default documentRoutes;

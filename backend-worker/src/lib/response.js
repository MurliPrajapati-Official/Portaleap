export function sendSuccess(c, data, status = 200) {
    if (typeof data === 'object' && data !== null && !Array.isArray(data) && !('success' in data)) {
        return c.json({ success: true, ...data }, status);
    }
    return c.json(data, status);
}
export function sendError(c, message, status = 400, details) {
    return c.json({
        error: message,
        ...(details ? { details } : {})
    }, status);
}

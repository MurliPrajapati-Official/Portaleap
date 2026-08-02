import { sendError } from '../lib/response';
export const workerRateLimiter = () => {
    return async (c, next) => {
        const ip = c.req.header('CF-Connecting-IP') || '127.0.0.1';
        const limiter = c.env.MY_RATE_LIMITER;
        if (limiter) {
            try {
                const { success } = await limiter.limit({ key: ip });
                if (!success) {
                    c.header('Retry-After', '60');
                    return sendError(c, 'Too many requests. Rate limit exceeded.', 429);
                }
            }
            catch (err) {
                console.warn('[Rate Limiter Binding Error]', err);
            }
        }
        await next();
    };
};

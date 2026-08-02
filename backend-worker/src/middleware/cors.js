import { cors } from 'hono/cors';
export const configureCors = () => {
    return cors({
        origin: (origin, c) => {
            const allowedOrigin = c.env.ALLOWED_ORIGIN;
            if (!origin)
                return '';
            if (origin.startsWith('http://localhost:')) {
                return origin;
            }
            if (allowedOrigin) {
                const origins = allowedOrigin.split(',').map((o) => o.trim());
                if (origins.includes(origin)) {
                    return origin;
                }
            }
            return '';
        },
        allowMethods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
        allowHeaders: ['Content-Type', 'Authorization', 'x-user-plan'],
        exposeHeaders: ['Content-Length'],
        maxAge: 600,
        credentials: true,
    });
};

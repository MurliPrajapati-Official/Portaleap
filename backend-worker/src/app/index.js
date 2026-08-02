import { Hono } from 'hono';
import { secureHeaders } from 'hono/secure-headers';
import { configureCors } from '../middleware/cors';
import { globalErrorHandler } from '../middleware/errorHandler';
import { apiRouter } from './router';
export function createWorkerApp() {
    const app = new Hono();
    // Global Security Headers (Rule 7)
    app.use('*', secureHeaders());
    // Global Dynamic CORS (Rule 6)
    app.use('/*', configureCors());
    // Root health ping endpoint
    app.get('/', (c) => c.text('Portaleap Serverless Cloudflare Worker API is active!'));
    // Mount API router
    app.route('/', apiRouter);
    // Global Error Handler
    app.onError(globalErrorHandler);
    return app;
}

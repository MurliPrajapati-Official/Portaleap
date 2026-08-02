import { Hono } from 'hono';
import { Bindings, Variables } from './bindings';
import documentRoutes from '../modules/documents/routes';
import paymentRoutes from '../modules/payments/routes';
import notificationRoutes from '../modules/notifications/routes';
import workspaceRoutes from '../modules/workspaces/routes';

export const apiRouter = new Hono<{ Bindings: Bindings; Variables: Variables }>();

// Mount all modular feature routes under /api
apiRouter.route('/api', documentRoutes);
apiRouter.route('/api', paymentRoutes);
apiRouter.route('/api', notificationRoutes);
apiRouter.route('/api', workspaceRoutes);

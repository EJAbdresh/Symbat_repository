import 'dotenv/config';
import express, { type Request, type Response } from 'express';
import path from 'path';
import { createServer as createViteServer } from 'vite';
import { mysqlService } from './src/server/mysqlService.js';

const PORT = 3000;

async function startServer() {
  await mysqlService.initializePool();

  const app = express();
  app.use(express.json({ limit: '1mb' }));

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({ status: 'ok', service: 'MySQL AdminPro' });
  });

  app.get('/api/state', async (_req: Request, res: Response) => {
    try {
      const state = await mysqlService.getState();
      res.json(state);
    } catch (err) {
      res.status(500).json({
        error: err instanceof Error ? err.message : 'Сервер күйін алу сәтсіз аяқталды.',
      });
    }
  });

  app.post('/api/users', async (req: Request, res: Response) => {
    try {
      const result = await mysqlService.createUser(req.body);
      res.status(201).json(result);
    } catch (err) {
      res.status(400).json({
        error: err instanceof Error ? err.message : 'Пайдаланушыны қосу қатесі.',
      });
    }
  });

  app.patch('/api/users/:id', async (req: Request, res: Response) => {
    try {
      const result = await mysqlService.updateUser(req.params.id, req.body);
      res.json(result);
    } catch (err) {
      res.status(400).json({
        error: err instanceof Error ? err.message : 'Пайдаланушыны жаңарту қатесі.',
      });
    }
  });

  app.delete('/api/users/:id', async (req: Request, res: Response) => {
    try {
      const result = await mysqlService.deleteUser(req.params.id);
      res.json(result);
    } catch (err) {
      res.status(400).json({
        error: err instanceof Error ? err.message : 'Пайдаланушыны жою қатесі.',
      });
    }
  });

  app.put('/api/users/:id/limits', async (req: Request, res: Response) => {
    try {
      const result = await mysqlService.updateUserLimits(req.params.id, req.body);
      res.json(result);
    } catch (err) {
      res.status(400).json({
        error: err instanceof Error ? err.message : 'Ресурс шектеулерін сақтау қатесі.',
      });
    }
  });

  app.post('/api/privileges/grant', async (req: Request, res: Response) => {
    try {
      const result = await mysqlService.grantPrivileges(req.body);
      res.status(201).json(result);
    } catch (err) {
      res.status(400).json({
        error: err instanceof Error ? err.message : 'Құқық беру қатесі.',
      });
    }
  });

  app.delete('/api/privileges/:id', async (req: Request, res: Response) => {
    try {
      const result = await mysqlService.revokePrivilege(req.params.id);
      res.json(result);
    } catch (err) {
      res.status(400).json({
        error: err instanceof Error ? err.message : 'Құқықты қайтарып алу қатесі.',
      });
    }
  });

  app.post('/api/roles', async (req: Request, res: Response) => {
    try {
      const result = await mysqlService.createRole(req.body);
      res.status(201).json(result);
    } catch (err) {
      res.status(400).json({
        error: err instanceof Error ? err.message : 'Рөл жасау қатесі.',
      });
    }
  });

  app.patch('/api/roles/:id', async (req: Request, res: Response) => {
    try {
      const result = await mysqlService.updateRole(req.params.id, req.body);
      res.json(result);
    } catch (err) {
      res.status(400).json({
        error: err instanceof Error ? err.message : 'Рөлді жаңарту қатесі.',
      });
    }
  });

  app.delete('/api/roles/:id', async (req: Request, res: Response) => {
    try {
      const result = await mysqlService.deleteRole(req.params.id);
      res.json(result);
    } catch (err) {
      res.status(400).json({
        error: err instanceof Error ? err.message : 'Рөлді жою қатесі.',
      });
    }
  });

  app.post('/api/roles/:id/members', async (req: Request, res: Response) => {
    try {
      const { userId, action } = req.body as { userId: string; action: 'assign' | 'revoke' };
      const result = await mysqlService.assignRoleToUser(req.params.id, userId, action);
      res.json(result);
    } catch (err) {
      res.status(400).json({
        error: err instanceof Error ? err.message : 'Рөлді тағайындау қатесі.',
      });
    }
  });

  app.put('/api/variables', async (req: Request, res: Response) => {
    try {
      const result = await mysqlService.updateVariable(req.body);
      res.json(result);
    } catch (err) {
      res.status(400).json({
        error: err instanceof Error ? err.message : 'Айнымалыны жаңарту қатесі.',
      });
    }
  });

  app.post('/api/sql/execute', async (req: Request, res: Response) => {
    try {
      const { sql } = req.body as { sql: string };
      const result = await mysqlService.executeSql(sql || '');
      res.json(result);
    } catch (err) {
      res.status(500).json({
        error: err instanceof Error ? err.message : 'SQL сұрауын өңдеу қатесі.',
      });
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`MySQL AdminPro server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Server startup error:', err);
  process.exit(1);
});

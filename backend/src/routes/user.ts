import { Router } from 'express';
import { db } from '../services/db';
import { requireAuth } from '../middleware/auth';

const router = Router();

// GET /api/user/repos — get user's saved repos
router.get('/repos', requireAuth, (req, res) => {
  try {
    const repos = db.prepare(`
      SELECT * FROM user_repos 
      WHERE user_id = ?
      ORDER BY last_opened DESC
    `).all(req.userId);
    
    res.json({ repos });
  } catch (err: any) {
    console.error('Error fetching repos:', err);
    res.status(500).json({ error: err.message });
  }
});

// DELETE /api/user/repos/:id — remove saved repo
router.delete('/repos/:id', requireAuth, (req, res) => {
  try {
    const result = db.prepare(`
      DELETE FROM user_repos 
      WHERE id = ? AND user_id = ?
    `).run(req.params.id, req.userId);
    
    if (result.changes === 0) {
      return res.status(404).json({ error: 'Repo not found or not owned by user' });
    }
    
    res.json({ success: true });
  } catch (err: any) {
    console.error('Error deleting repo:', err);
    res.status(500).json({ error: err.message });
  }
});

// GET /api/user/chat-history — get chat history for repo
router.get('/chat-history', requireAuth, (req, res) => {
  try {
    const { repoUrl } = req.query;
    
    if (!repoUrl) {
      return res.status(400).json({ error: 'repoUrl is required' });
    }
    
    const messages = db.prepare(`
      SELECT role, content, created_at FROM chat_messages
      WHERE user_id = ? AND repo_url = ?
      ORDER BY created_at ASC
      LIMIT 100
    `).all(req.userId, repoUrl);
    
    res.json({ messages });
  } catch (err: any) {
    console.error('Error fetching chat history:', err);
    res.status(500).json({ error: err.message });
  }
});

// GET /api/user/act-history — get Act Mode history
router.get('/act-history', requireAuth, (req, res) => {
  try {
    const { repoUrl } = req.query;
    
    if (!repoUrl) {
      return res.status(400).json({ error: 'repoUrl is required' });
    }
    
    const history = db.prepare(`
      SELECT * FROM act_history
      WHERE user_id = ? AND repo_url = ?
      ORDER BY created_at DESC
      LIMIT 50
    `).all(req.userId, repoUrl);
    
    res.json({ history });
  } catch (err: any) {
    console.error('Error fetching act history:', err);
    res.status(500).json({ error: err.message });
  }
});

export default router;

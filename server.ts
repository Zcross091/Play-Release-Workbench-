import crypto from 'node:crypto';
import path from 'node:path';
import cookieParser from 'cookie-parser';
import dotenv from 'dotenv';
import express from 'express';
import { createServer as createViteServer } from 'vite';
import {
  SESSION_COOKIE_NAME,
  STATE_COOKIE_NAME,
  consumeOAuthState,
  createOAuthState,
  deleteSession,
  getRedirectUri,
  getSession,
  isAllowedRequestOrigin,
  isSafeRepoPath,
  isValidBranchName,
  isValidGitHubSegment,
  renderOAuthCallbackHtml,
  saveSession,
} from './server/oauthHelpers.ts';

dotenv.config();

const GITHUB_AUTHORIZE_URL = 'https://github.com/login/oauth/authorize';
const GITHUB_TOKEN_URL = 'https://github.com/login/oauth/access_token';
const GITHUB_API_BASE = 'https://api.github.com';
const GITHUB_SCOPE = 'repo read:user';

const MAX_IMPORT_TEXT_FILES = 60;
const MAX_IMPORT_FILE_BYTES = 100 * 1024;
const MAX_PUSH_FILES = 60;
const MAX_PUSH_CONTENT_BYTES = 128 * 1024;

const app = express();
// Nginx terminates TLS and forwards X-Forwarded-Proto: https.
app.set('trust proxy', 1);
app.use(express.json({ limit: '2mb' }));
app.use(cookieParser());

const BASE_COOKIE_OPTIONS = {
  httpOnly: true,
  secure: true,
  sameSite: 'none' as const,
  path: '/',
};

const STATE_COOKIE_BASE = {
  httpOnly: true,
  secure: true,
  sameSite: 'none' as const,
  path: '/auth/callback',
};

function githubHeaders(token: string): Record<string, string> {
  return {
    Authorization: `Bearer ${token}`,
    Accept: 'application/vnd.github+json',
    'X-GitHub-Api-Version': '2022-11-28',
    'User-Agent': 'PlayRelease-Workbench',
  };
}

function encodeGitHubPath(repoPath: string): string {
  return repoPath.split('/').map(encodeURIComponent).join('/');
}

app.get('/api/auth/url', (_req, res) => {
  const clientId = process.env['GITHUB_CLIENT_ID'];
  if (!clientId) {
    res.status(500).json({
      error: 'GITHUB_CLIENT_ID is not configured in Settings > Secrets.',
    });
    return;
  }

  const { state, nonce } = createOAuthState();
  res.cookie(STATE_COOKIE_NAME, nonce, {
    ...STATE_COOKIE_BASE,
    maxAge: 10 * 60 * 1000,
  });

  const params = new URLSearchParams({
    client_id: clientId,
    redirect_uri: getRedirectUri('/auth/callback'),
    response_type: 'code',
    scope: GITHUB_SCOPE,
    state,
  });
  res.json({ url: `${GITHUB_AUTHORIZE_URL}?${params.toString()}` });
});

app.get(['/auth/callback', '/auth/callback/'], async (req, res) => {
  const error = typeof req.query['error'] === 'string' ? req.query['error'] : undefined;
  const code = typeof req.query['code'] === 'string' ? req.query['code'] : undefined;
  const state = typeof req.query['state'] === 'string' ? req.query['state'] : undefined;
  const stateNonce = req.cookies?.[STATE_COOKIE_NAME] as string | undefined;

  res.clearCookie(STATE_COOKIE_NAME, STATE_COOKIE_BASE);

  if (error || !code || !consumeOAuthState(state, stateNonce)) {
    res
      .status(400)
      .type('html')
      .send(renderOAuthCallbackHtml(false, error || 'Invalid or expired OAuth state'));
    return;
  }

  const clientId = process.env['GITHUB_CLIENT_ID'] || '';
  const clientSecret = process.env['GITHUB_CLIENT_SECRET'] || '';
  if (!clientId || !clientSecret) {
    res
      .status(500)
      .type('html')
      .send(renderOAuthCallbackHtml(false, 'GitHub OAuth credentials are missing on the server.'));
    return;
  }

  try {
    const tokenResp = await fetch(GITHUB_TOKEN_URL, {
      method: 'POST',
      headers: {
        Accept: 'application/json',
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: new URLSearchParams({
        client_id: clientId,
        client_secret: clientSecret,
        code,
        redirect_uri: getRedirectUri('/auth/callback'),
      }),
    });

    const tokenData = (await tokenResp.json()) as { access_token?: string; error?: string };
    if (!tokenResp.ok || !tokenData.access_token) {
      throw new Error(tokenData.error || 'Token exchange failed');
    }

    const userResp = await fetch(`${GITHUB_API_BASE}/user`, {
      headers: githubHeaders(tokenData.access_token),
    });
    if (!userResp.ok) {
      throw new Error('Failed to load GitHub profile');
    }
    const userData = (await userResp.json()) as {
      login: string;
      name: string | null;
      avatar_url: string;
    };

    const sessionId = crypto.randomBytes(32).toString('hex');
    saveSession(sessionId, tokenData.access_token, {
      login: userData.login,
      name: userData.name ?? null,
      avatarUrl: userData.avatar_url,
    });

    res.cookie(SESSION_COOKIE_NAME, sessionId, {
      ...BASE_COOKIE_OPTIONS,
      maxAge: 7 * 24 * 60 * 60 * 1000,
    });
    res.type('html').send(renderOAuthCallbackHtml(true));
  } catch {
    res.status(500).type('html').send(renderOAuthCallbackHtml(false, 'Token exchange failed'));
  }
});

app.get('/api/auth/status', (req, res) => {
  const configured = Boolean(
    process.env['GITHUB_CLIENT_ID'] && process.env['GITHUB_CLIENT_SECRET']
  );
  const sid = req.cookies?.[SESSION_COOKIE_NAME] as string | undefined;
  const session = getSession(sid);
  res.json({
    configured,
    connected: Boolean(session),
    user: session?.user ?? null,
  });
});

app.post('/api/auth/logout', (req, res) => {
  if (!isAllowedRequestOrigin(req.headers.origin)) {
    res.status(403).json({ error: 'Forbidden origin' });
    return;
  }
  const sid = req.cookies?.[SESSION_COOKIE_NAME] as string | undefined;
  deleteSession(sid);
  res.clearCookie(SESSION_COOKIE_NAME, BASE_COOKIE_OPTIONS);
  res.json({ ok: true });
});

app.get('/api/github/repos', async (req, res) => {
  const sid = req.cookies?.[SESSION_COOKIE_NAME] as string | undefined;
  const session = getSession(sid);
  if (!session) {
    res.status(401).json({ error: 'Not signed in to GitHub.' });
    return;
  }

  try {
    const ghResp = await fetch(
      `${GITHUB_API_BASE}/user/repos?sort=updated&per_page=60&affiliation=owner,collaborator,organization_member`,
      { headers: githubHeaders(session.accessToken) }
    );
    if (!ghResp.ok) {
      res.status(ghResp.status).json({ error: 'Could not list GitHub repositories.' });
      return;
    }
    const rawRepos = (await ghResp.json()) as Array<{
      id: number;
      full_name: string;
      name: string;
      owner: { login: string };
      default_branch: string;
      private: boolean;
      description: string | null;
      updated_at: string;
      html_url: string;
    }>;

    res.json({
      repos: rawRepos.map((r) => ({
        id: r.id,
        fullName: r.full_name,
        name: r.name,
        owner: r.owner.login,
        defaultBranch: r.default_branch,
        isPrivate: r.private,
        description: r.description,
        updatedAt: r.updated_at,
        htmlUrl: r.html_url,
      })),
    });
  } catch {
    res.status(500).json({ error: 'Failed to reach GitHub API.' });
  }
});

app.post('/api/github/import', async (req, res) => {
  if (!isAllowedRequestOrigin(req.headers.origin)) {
    res.status(403).json({ error: 'Forbidden origin' });
    return;
  }
  const sid = req.cookies?.[SESSION_COOKIE_NAME] as string | undefined;
  const session = getSession(sid);
  if (!session) {
    res.status(401).json({ error: 'Not signed in to GitHub.' });
    return;
  }

  const { owner, repo, branch } = req.body as {
    owner?: unknown;
    repo?: unknown;
    branch?: unknown;
  };
  if (!isValidGitHubSegment(owner) || !isValidGitHubSegment(repo) || !isValidBranchName(branch)) {
    res.status(400).json({ error: 'Invalid repository owner, name, or branch.' });
    return;
  }

  try {
    const treeResp = await fetch(
      `${GITHUB_API_BASE}/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/git/trees/${encodeURIComponent(branch)}?recursive=1`,
      { headers: githubHeaders(session.accessToken) }
    );
    if (!treeResp.ok) {
      res.status(treeResp.status).json({ error: 'Could not read repository file tree.' });
      return;
    }

    const treeData = (await treeResp.json()) as {
      tree?: Array<{ path: string; type: string; size?: number }>;
    };
    const entries = (treeData.tree ?? []).filter((e) => e.type === 'blob');

    const candidateTextPaths = entries
      .filter((e) => {
        if (!isSafeRepoPath(e.path)) return false;
        if ((e.size ?? 0) > MAX_IMPORT_FILE_BYTES) return false;
        return (
          e.path === 'playrelease.yaml' ||
          e.path === 'playrelease.yml' ||
          ((e.path.includes('store/listings/') || e.path.includes('metadata/android/')) &&
            e.path.endsWith('.txt'))
        );
      })
      .slice(0, MAX_IMPORT_TEXT_FILES)
      .map((e) => e.path);

    const imagePaths = entries
      .filter(
        (e) =>
          isSafeRepoPath(e.path) &&
          (e.path.includes('store/images/') || e.path.includes('metadata/android/')) &&
          /\.(png|jpe?g|webp)$/i.test(e.path)
      )
      .slice(0, 60)
      .map((e) => ({ path: e.path, sizeBytes: e.size ?? 0 }));

    const files: Array<{ path: string; content: string }> = [];
    for (const filePath of candidateTextPaths) {
      const fileResp = await fetch(
        `${GITHUB_API_BASE}/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/contents/${encodeGitHubPath(filePath)}?ref=${encodeURIComponent(branch)}`,
        { headers: githubHeaders(session.accessToken) }
      );
      if (!fileResp.ok) continue;
      const fileJson = (await fileResp.json()) as { encoding?: string; content?: string };
      if (fileJson.encoding === 'base64' && typeof fileJson.content === 'string') {
        const decoded = Buffer.from(fileJson.content, 'base64').toString('utf8');
        files.push({ path: filePath, content: decoded });
      }
    }

    res.json({ files, imagePaths });
  } catch {
    res.status(500).json({ error: 'Failed to import files from GitHub.' });
  }
});

app.post('/api/github/push', async (req, res) => {
  if (!isAllowedRequestOrigin(req.headers.origin)) {
    res.status(403).json({ error: 'Forbidden origin' });
    return;
  }
  const sid = req.cookies?.[SESSION_COOKIE_NAME] as string | undefined;
  const session = getSession(sid);
  if (!session) {
    res.status(401).json({ error: 'Not signed in to GitHub.' });
    return;
  }

  const { owner, repo, branch, message, files } = req.body as {
    owner?: unknown;
    repo?: unknown;
    branch?: unknown;
    message?: unknown;
    files?: Array<{ path?: unknown; content?: unknown }>;
  };

  if (!isValidGitHubSegment(owner) || !isValidGitHubSegment(repo) || !isValidBranchName(branch)) {
    res.status(400).json({ error: 'Invalid repository owner, name, or branch.' });
    return;
  }
  if (!Array.isArray(files) || files.length === 0 || files.length > MAX_PUSH_FILES) {
    res.status(400).json({ error: `Provide between 1 and ${MAX_PUSH_FILES} files to commit.` });
    return;
  }

  const validatedFiles: Array<{ path: string; content: string }> = [];
  for (const f of files) {
    if (!isSafeRepoPath(f.path) || typeof f.content !== 'string') {
      res.status(400).json({ error: 'One or more file paths or contents are invalid.' });
      return;
    }
    if (Buffer.byteLength(f.content, 'utf8') > MAX_PUSH_CONTENT_BYTES) {
      res.status(400).json({ error: `File '${f.path}' exceeds the size limit.` });
      return;
    }
    validatedFiles.push({ path: f.path, content: f.content });
  }

  const commitMessage =
    typeof message === 'string' && message.trim().length > 0
      ? message.trim().slice(0, 140)
      : 'chore: add playrelease config and metadata';

  const baseRepoUrl = `${GITHUB_API_BASE}/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}`;
  const headers = {
    ...githubHeaders(session.accessToken),
    'Content-Type': 'application/json',
  };

  try {
    const refResp = await fetch(`${baseRepoUrl}/git/ref/heads/${encodeGitHubPath(branch)}`, {
      headers: githubHeaders(session.accessToken),
    });
    if (!refResp.ok) {
      res.status(refResp.status).json({ error: `Branch '${branch}' could not be loaded.` });
      return;
    }
    const refData = (await refResp.json()) as { object: { sha: string } };
    const latestCommitSha = refData.object.sha;

    const commitResp = await fetch(`${baseRepoUrl}/git/commits/${latestCommitSha}`, {
      headers: githubHeaders(session.accessToken),
    });
    if (!commitResp.ok) {
      res.status(commitResp.status).json({ error: 'Could not read latest commit metadata.' });
      return;
    }
    const commitData = (await commitResp.json()) as { tree: { sha: string } };
    const baseTreeSha = commitData.tree.sha;

    const treeEntries: Array<{ path: string; mode: string; type: string; sha: string }> = [];
    for (const file of validatedFiles) {
      const blobResp = await fetch(`${baseRepoUrl}/git/blobs`, {
        method: 'POST',
        headers,
        body: JSON.stringify({ content: file.content, encoding: 'utf-8' }),
      });
      if (!blobResp.ok) {
        res.status(blobResp.status).json({ error: `Failed to upload '${file.path}'.` });
        return;
      }
      const blob = (await blobResp.json()) as { sha: string };
      treeEntries.push({
        path: file.path,
        mode: '100644',
        type: 'blob',
        sha: blob.sha,
      });
    }

    const newTreeResp = await fetch(`${baseRepoUrl}/git/trees`, {
      method: 'POST',
      headers,
      body: JSON.stringify({ base_tree: baseTreeSha, tree: treeEntries }),
    });
    if (!newTreeResp.ok) {
      res.status(newTreeResp.status).json({ error: 'Failed to create GitHub commit tree.' });
      return;
    }
    const newTree = (await newTreeResp.json()) as { sha: string };

    const newCommitResp = await fetch(`${baseRepoUrl}/git/commits`, {
      method: 'POST',
      headers,
      body: JSON.stringify({
        message: commitMessage,
        tree: newTree.sha,
        parents: [latestCommitSha],
      }),
    });
    if (!newCommitResp.ok) {
      res.status(newCommitResp.status).json({ error: 'Failed to create GitHub commit.' });
      return;
    }
    const newCommit = (await newCommitResp.json()) as { sha: string; html_url: string };

    const updateRefResp = await fetch(
      `${baseRepoUrl}/git/refs/heads/${encodeGitHubPath(branch)}`,
      {
        method: 'PATCH',
        headers,
        body: JSON.stringify({ sha: newCommit.sha }),
      }
    );
    if (!updateRefResp.ok) {
      res.status(updateRefResp.status).json({ error: 'Failed to update branch pointer.' });
      return;
    }

    res.json({
      ok: true,
      commitSha: newCommit.sha.slice(0, 7),
      commitUrl: newCommit.html_url,
      fileCount: validatedFiles.length,
    });
  } catch {
    res.status(500).json({ error: 'Failed to commit changes to GitHub.' });
  }
});

async function startServer() {
  const port =
    process.env['NODE_ENV'] === 'production' ? Number(process.env['PORT'] || 3000) : 3000;
  if (process.env['NODE_ENV'] !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve('dist');
    app.use(express.static(distPath));
    app.get(/.*/, (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }
  app.listen(port, '0.0.0.0', () => {
    console.log(`Server listening on http://0.0.0.0:${port}`);
  });
}

startServer();

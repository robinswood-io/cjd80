import type { InsertDevelopmentRequest } from "@shared/schema";

interface GitHubIssueResponse {
  id?: number;
  number: number;
  html_url?: string;
  state?: GitHubIssueState;
  title?: string;
  labels?: Array<{ name?: string }>;
}

interface GitHubIssuePayload {
  title: string;
  body: string;
  labels: string[];
  state?: 'open' | 'closed';
}

interface GitHubErrorResponse {
  message: string;
  documentation_url?: string;
  errors?: Array<{ message: string }>;
}

type GitHubIssueState = 'open' | 'closed';

type GitHubIssueUpdatePayload = {
  title?: string;
  body?: string;
  labels?: string[];
  state?: GitHubIssueState;
};

function isPlainRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function parseGitHubIssueResponse(raw: unknown): GitHubIssueResponse | null {
  if (!isPlainRecord(raw)) return null;
  const id = raw['id'];
  const number = raw['number'];
  const htmlUrl = raw['html_url'];
  const state = raw['state'];
  const title = raw['title'];
  if (typeof number !== 'number') return null;
  const labelsRaw = Array.isArray(raw['labels']) ? raw['labels'] : undefined;
  const labels = labelsRaw
    ? labelsRaw.filter(isPlainRecord).map((item) => {
      const name = item['name'];
      return typeof name === 'string' ? { name } : {};
    })
    : undefined;
  return {
    ...(typeof id === 'number' ? { id } : {}),
    number,
    ...(typeof htmlUrl === 'string' ? { html_url: htmlUrl } : {}),
    ...(typeof state === 'string' ? { state: state === 'closed' ? 'closed' : 'open' } : {}),
    ...(typeof title === 'string' ? { title } : {}),
    ...(labels !== undefined ? { labels } : {}),
  };
}

function parseGitHubIssueStatusResponse(
  raw: unknown,
): { state: GitHubIssueState; labels: Array<{ name?: string }> } | null {
  if (!isPlainRecord(raw)) return null;
  const state = raw['state'];
  const labelsRaw = Array.isArray(raw['labels']) ? raw['labels'] : undefined;
  const labels = labelsRaw
    ? labelsRaw.filter(isPlainRecord).map((item) => {
      const name = item['name'];
      return typeof name === 'string' ? { name } : {};
    })
    : [];
  return {
    state: state === 'closed' ? 'closed' : 'open',
    labels,
  };
}

function parseGitHubErrorResponse(raw: unknown): GitHubErrorResponse {
  if (!isPlainRecord(raw)) return { message: typeof raw === 'string' ? raw : 'Unknown error' };
  const message = typeof raw['message'] === 'string' ? raw['message'] : 'Unknown GitHub error';
  const documentationUrl = typeof raw['documentation_url'] === 'string' ? raw['documentation_url'] : undefined;
  return {
    message,
    ...(documentationUrl !== undefined ? { documentation_url: documentationUrl } : {}),
  };
}

function resolveRepoOwner(): string {
  return process.env['GITHUB_REPO_OWNER'] || process.env['GITHUB_OWNER'] || "Aoleon";
}

function resolveRepoName(): string {
  return process.env['GITHUB_REPO_NAME'] || process.env['GITHUB_REPO'] || "cjd80";
}

function buildIssueBody(request: {
  description: string;
  type: string;
  priority: string;
  requestedBy: string;
  requestedByName: string;
}): string {
  return [
    `**Description:**`,
    request.description,
    ``,
    `**Type:** ${request.type === "bug" ? "🐛 Bug" : "✨ Fonctionnalité"}`,
    `**Priorité:** ${getPriorityEmoji(request.priority)} ${request.priority}`,
    `**Demandé par:** ${request.requestedByName} (${request.requestedBy})`,
    ``,
    `---`,
    `*Issue créée automatiquement depuis l'interface d'administration*`
  ].join('\n');
}

/**
 * Crée une issue GitHub à partir d'une demande de développement
 */
export async function createGitHubIssue(
  request: Omit<InsertDevelopmentRequest, 'priority'> & { priority: string },
): Promise<GitHubIssueResponse | null> {
  const token = process.env['GITHUB_TOKEN'];
  const repoOwner = resolveRepoOwner();
  const repoName = resolveRepoName();
  
  if (!token) {
    console.warn("[GitHub] GITHUB_TOKEN non configuré - création d'issue ignorée");
    return null;
  }
  
  if (!repoOwner || !repoName) {
    console.warn("[GitHub] GITHUB_REPO_OWNER ou GITHUB_REPO_NAME non configuré");
    return null;
  }

  try {
    // Debug: Vérifier d'abord si le repository existe
    console.log(`[GitHub] Test d'accès au repository ${repoOwner}/${repoName}`);
    const repoResponse = await fetch(`https://api.github.com/repos/${repoOwner}/${repoName}`, {
      headers: {
        'Authorization': `Bearer ${token}`,
        'Accept': 'application/vnd.github.v3+json',
      }
    });
    
    if (!repoResponse.ok) {
      const rawError: unknown = await repoResponse.json();
      const repoError = parseGitHubErrorResponse(rawError);
      console.error(`[GitHub] Erreur accès repository (${repoResponse.status}):`, repoError);
      return null;
    }
    
    console.log(`[GitHub] Repository accessible - procédure de création d'issue`);

    const labels = [
      request.type === "bug" ? "bug" : "enhancement",
      `priority-${request.priority}`
    ];

    const body = buildIssueBody(request);

    const issuePayload: GitHubIssuePayload = {
      title: request.title,
      body,
      labels
    };

    console.log(`[GitHub] Création issue avec payload:`, JSON.stringify(issuePayload, null, 2));

    const response = await fetch(`https://api.github.com/repos/${repoOwner}/${repoName}/issues`, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${token}`,
        'Accept': 'application/vnd.github.v3+json',
        'Content-Type': 'application/json',
        'User-Agent': 'Komuno-Bot/1.0'
      },
      body: JSON.stringify(issuePayload)
    });

    if (!response.ok) {
      const rawError: unknown = await response.json();
      const errorData = parseGitHubErrorResponse(rawError);
      console.error("[GitHub] Erreur création issue:", response.status, errorData);
      
      return null;
    }

    const rawIssue: unknown = await response.json();
    const issueData = parseGitHubIssueResponse(rawIssue);
    if (!issueData) return null;
    console.log(`[GitHub] Issue créée avec succès: #${issueData.number} - ${request.title}`);
    
    return issueData;
  } catch (error) {
    console.error("[GitHub] Erreur lors de la création de l'issue:", error);
    return null;
  }
}

/**
 * Synchronise le statut d'une issue GitHub avec une demande locale
 */
export async function syncGitHubIssueStatus(
  issueNumber: number,
): Promise<{ status: GitHubIssueState; closed: boolean; labels: string[] } | null> {
  const token = process.env['GITHUB_TOKEN'];
  const repoOwner = resolveRepoOwner();
  const repoName = resolveRepoName();
  
  if (!token || !repoOwner || !repoName) {
    return null;
  }

  try {
    const response = await fetch(`https://api.github.com/repos/${repoOwner}/${repoName}/issues/${issueNumber}`, {
      method: 'GET',
      headers: {
        'Authorization': `Bearer ${token}`,
        'Accept': 'application/vnd.github.v3+json',
      }
    });

    if (!response.ok) {
      console.error(`[GitHub] Erreur récupération issue #${issueNumber}:`, response.status);
      return null;
    }

    const rawIssue: unknown = await response.json();
    const issueData = parseGitHubIssueStatusResponse(rawIssue);
    if (!issueData) return null;
    const labels = issueData.labels
      .map((label) => label.name)
      .filter((labelName): labelName is string => Boolean(labelName));

    const normalizedState: GitHubIssueState = issueData.state;
    
    return {
      status: normalizedState,
      closed: normalizedState === "closed",
      labels,
    };
  } catch (error) {
    console.error(`[GitHub] Erreur synchronisation issue #${issueNumber}:`, error);
    return null;
  }
}

/**
 * Ferme une issue GitHub
 */
export async function closeGitHubIssue(issueNumber: number, reason?: string): Promise<boolean> {
  const token = process.env['GITHUB_TOKEN'];
  const repoOwner = resolveRepoOwner();
  const repoName = resolveRepoName();
  
  if (!token || !repoOwner || !repoName) {
    return false;
  }

  try {
    const payload: { state: GitHubIssueState; state_reason?: 'completed' | 'not_planned' } = {
      state: "closed"
    };

    if (reason) {
      payload.state_reason = reason === "completed" ? "completed" : "not_planned";
    }

    const response = await fetch(`https://api.github.com/repos/${repoOwner}/${repoName}/issues/${issueNumber}`, {
      method: 'PATCH',
      headers: {
        'Authorization': `Bearer ${token}`,
        'Accept': 'application/vnd.github.v3+json',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(payload)
    });

    if (!response.ok) {
      console.error(`[GitHub] Erreur fermeture issue #${issueNumber}:`, response.status);
      return false;
    }

    console.log(`[GitHub] Issue fermée: #${issueNumber}`);
    return true;
  } catch (error) {
    console.error(`[GitHub] Erreur fermeture issue #${issueNumber}:`, error);
    return false;
  }
}

/**
 * Ajoute un commentaire à une issue GitHub
 */
export async function addGitHubComment(issueNumber: number, comment: string): Promise<boolean> {
  const token = process.env['GITHUB_TOKEN'];
  const repoOwner = resolveRepoOwner();
  const repoName = resolveRepoName();
  
  if (!token || !repoOwner || !repoName) {
    return false;
  }

  try {
    const response = await fetch(`https://api.github.com/repos/${repoOwner}/${repoName}/issues/${issueNumber}/comments`, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${token}`,
        'Accept': 'application/vnd.github.v3+json',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ body: comment })
    });

    if (!response.ok) {
      console.error(`[GitHub] Erreur ajout commentaire issue #${issueNumber}:`, response.status);
      return false;
    }

    console.log(`[GitHub] Commentaire ajouté à l'issue #${issueNumber}`);
    return true;
  } catch (error) {
    console.error(`[GitHub] Erreur ajout commentaire issue #${issueNumber}:`, error);
    return false;
  }
}

/**
 * Met à jour le statut et les labels d'une issue GitHub
 */
export async function updateGitHubIssueStatus(
  issueNumber: number,
  state: GitHubIssueState,
  labels: string[],
): Promise<GitHubIssueResponse | null> {
  const token = process.env['GITHUB_TOKEN'];
  const repoOwner = resolveRepoOwner();
  const repoName = resolveRepoName();

  if (!token || !repoOwner || !repoName) {
    return null;
  }

  try {
    const payload: GitHubIssuePayload = {
      title: '',
      body: '',
      labels,
      state,
    };

    const response = await fetch(`https://api.github.com/repos/${repoOwner}/${repoName}/issues/${issueNumber}`, {
      method: 'PATCH',
      headers: {
        'Authorization': `Bearer ${token}`,
        'Accept': 'application/vnd.github.v3+json',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        state: payload.state,
        labels: payload.labels,
      }),
    });

    if (!response.ok) {
      const rawError: unknown = await response.json();
      const errorData = parseGitHubErrorResponse(rawError);
      console.error(`[GitHub] Erreur mise à jour issue #${issueNumber}:`, response.status, errorData);
      return null;
    }

    const rawIssue: unknown = await response.json();
    return parseGitHubIssueResponse(rawIssue);
  } catch (error) {
    console.error(`[GitHub] Erreur mise à jour issue #${issueNumber}:`, error);
    return null;
  }
}

/**
 * Met à jour le contenu d'une issue GitHub (titre, description, labels, statut)
 */
export async function updateGitHubIssueDetails(
  issueNumber: number,
  payload: GitHubIssueUpdatePayload,
): Promise<GitHubIssueResponse | null> {
  const token = process.env['GITHUB_TOKEN'];
  const repoOwner = resolveRepoOwner();
  const repoName = resolveRepoName();

  if (!token || !repoOwner || !repoName) {
    return null;
  }

  try {
    const updatePayload: GitHubIssueUpdatePayload = {
      ...(payload.title ? { title: payload.title } : {}),
      ...(payload.body ? { body: payload.body } : {}),
      ...(payload.labels ? { labels: payload.labels } : {}),
      ...(payload.state ? { state: payload.state } : {}),
    };

    const response = await fetch(`https://api.github.com/repos/${repoOwner}/${repoName}/issues/${issueNumber}`, {
      method: 'PATCH',
      headers: {
        'Authorization': `Bearer ${token}`,
        'Accept': 'application/vnd.github.v3+json',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(updatePayload),
    });

    if (!response.ok) {
      const rawError: unknown = await response.json();
      const errorData = parseGitHubErrorResponse(rawError);
      console.error(`[GitHub] Erreur mise à jour issue #${issueNumber}:`, response.status, errorData);
      return null;
    }

    const rawIssue: unknown = await response.json();
    return parseGitHubIssueResponse(rawIssue);
  } catch (error) {
    console.error(`[GitHub] Erreur mise à jour issue #${issueNumber}:`, error);
    return null;
  }
}

/**
 * Retourne l'emoji correspondant à la priorité
 */
function getPriorityEmoji(priority: string): string {
  switch (priority) {
    case "critical": return "🔥";
    case "high": return "🚨";
    case "medium": return "⚠️";
    case "low": return "ℹ️";
    default: return "📋";
  }
}

export interface GitHubProject {
  id: number;
  repo_name: string;
  stars: number;
  commits: number;
  description: string;
  languages: string[];
  url: string;
  last_updated: string;
}

export async function getGitHubProjects(): Promise<GitHubProject[]> {
  const apiUrl = process.env.INTERNAL_API_URL || process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000';
  const url = `${apiUrl}/api/v1/github/projects`;

  for (let i = 0; i < 3; i++) {
    try {
      const res = await fetch(url, {
        next: { revalidate: 300 },
      });
      
      if (!res.ok) throw new Error(`Status ${res.status}`);
      return await res.json();
    } catch (error) {
      console.warn(`Attempt ${i + 1} failed to fetch projects:`, error);
      if (i === 2) {
        // While refreshing the live page, failing keeps the last good copy.
        // At build time (no API) and in dev, render without projects instead.
        const refreshing =
          process.env.NODE_ENV === 'production' &&
          process.env.NEXT_PHASE !== 'phase-production-build';
        if (refreshing) throw error;
        return [];
      }
      await new Promise(r => setTimeout(r, 500));
    }
  }
  return [];
}

import { Project, uid } from "./types";

const PROJECTS_KEY = "avs.projects.v1";
const ACTIVE_KEY = "avs.activeProject.v1";

function readAll(): Project[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(PROJECTS_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writeAll(projects: Project[]) {
  try {
    window.localStorage.setItem(PROJECTS_KEY, JSON.stringify(projects));
  } catch {
    /* storage full ya blocked — app chalta rahe, bas save nahi hoga */
  }
}

export function listProjects(): Project[] {
  return readAll().sort((a, b) => b.updatedAt - a.updatedAt);
}

export function getProject(id: string | null): Project | null {
  if (!id) return null;
  return readAll().find((p) => p.id === id) ?? null;
}

export function getActiveProjectId(): string | null {
  if (typeof window === "undefined") return null;
  return window.localStorage.getItem(ACTIVE_KEY);
}

/**
 * Object URLs (uploaded files) memory me hote hain, localStorage me nahi — isliye
 * save karte waqt assetId hata dete hain. Reload ke baad woh scenes gradient
 * fallback pe dikhenge, khiudgi nahi.
 */
function persistable(project: Project): Project {
  return {
    ...project,
    background: project.background ?? "none",
    scenes: project.scenes.map((scene) => ({ ...scene, assetId: undefined, videoStart: undefined })),
  };
}

export function saveProject(project: Project) {
  const projects = readAll();
  const index = projects.findIndex((p) => p.id === project.id);
  const next = { ...persistable(project), updatedAt: Date.now() };
  if (index === -1) projects.push(next);
  else projects[index] = next;
  writeAll(projects);
  window.localStorage.setItem(ACTIVE_KEY, project.id);
  return next;
}

export function deleteProject(id: string) {
  const next = readAll().filter((p) => p.id !== id);
  writeAll(next);
  if (getActiveProjectId() === id) {
    window.localStorage.removeItem(ACTIVE_KEY);
  }
}

export function setActiveProject(id: string | null) {
  if (typeof window === "undefined") return;
  if (id) window.localStorage.setItem(ACTIVE_KEY, id);
  else window.localStorage.removeItem(ACTIVE_KEY);
}

export function projectToJson(project: Project): string {
  return JSON.stringify(persistable(project), null, 2);
}

export function projectFromJson(raw: string): Project {
  const parsed = JSON.parse(raw) as Project;
  if (!parsed || !Array.isArray(parsed.scenes)) throw new Error("BAD_PROJECT");
  return {
    ...parsed,
    background: parsed.background ?? "none",
    id: parsed.id || uid("p"),
    scenes: parsed.scenes.map((scene) => ({
      ...scene,
      transition: scene.transition ?? "fade",
      assetId: undefined,
      videoStart: undefined,
    })),
  };
}

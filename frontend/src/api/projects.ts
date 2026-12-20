import { requestData } from "./client";
import type { CreateProjectInput, Project } from "@/types/api";

/** GET /relayforge/projects */
export async function listProjects(): Promise<Project[]> {
  const data = await requestData<Project[] | null>({ url: "/projects", method: "GET" });
  return Array.isArray(data) ? data : [];
}

/** GET /relayforge/projects/:projectId */
export async function getProject(projectId: string): Promise<Project> {
  return requestData<Project>({ url: `/projects/${projectId}`, method: "GET" });
}

/** POST /relayforge/projects */
export async function createProject(input: CreateProjectInput): Promise<Project> {
  return requestData<Project>({
    url: "/projects",
    method: "POST",
    data: {
      name: input.name.trim(),
      description: input.description?.trim() ? input.description.trim() : null,
    },
  });
}

/** PUT /relayforge/projects/:projectId */
export async function updateProject(
  projectId: string,
  input: CreateProjectInput,
): Promise<Project> {
  return requestData<Project>({
    url: `/projects/${projectId}`,
    method: "PUT",
    data: {
      name: input.name.trim(),
      description: input.description?.trim() ? input.description.trim() : null,
    },
  });
}

/** DELETE /relayforge/projects/:projectId */
export async function deleteProject(projectId: string): Promise<void> {
  await requestData<unknown>({ url: `/projects/${projectId}`, method: "DELETE" });
}

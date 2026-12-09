import type { ArchiveStoreData } from "../types/archive";

export interface ServerAdminStatus {
  backendAvailable: boolean;
  envConfigured: boolean;
  needsSetup: boolean;
}

export async function fetchServerAdminStatus(): Promise<ServerAdminStatus> {
  try {
    const res = await fetch("/api/admin/status", { cache: "no-store" });
    if (!res.ok) {
      return { backendAvailable: false, envConfigured: false, needsSetup: false };
    }
    const ct = res.headers.get("content-type") || "";
    if (!ct.includes("application/json")) {
      return { backendAvailable: false, envConfigured: false, needsSetup: false };
    }
    const data = (await res.json()) as Partial<ServerAdminStatus>;
    return {
      backendAvailable: Boolean(data.backendAvailable),
      envConfigured: Boolean(data.envConfigured),
      needsSetup: Boolean(data.needsSetup),
    };
  } catch {
    return { backendAvailable: false, envConfigured: false, needsSetup: false };
  }
}

export async function setupServerAdminPassword(password: string): Promise<string> {
  const res = await fetch("/api/admin/setup", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ password }),
  });
  const data = (await res.json().catch(() => ({}))) as {
    token?: string;
    error?: string;
  };
  if (!res.ok || !data.token) {
    throw new Error(data.error || `Setup failed (HTTP ${res.status}).`);
  }
  return data.token;
}

export async function loginServerAdmin(password: string): Promise<string> {
  const res = await fetch("/api/admin/login", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ password }),
  });
  const data = (await res.json().catch(() => ({}))) as {
    token?: string;
    error?: string;
  };
  if (!res.ok || !data.token) {
    throw new Error(data.error || `Sign-in failed (HTTP ${res.status}).`);
  }
  return data.token;
}

export async function saveArchiveToServer(
  token: string,
  archive: ArchiveStoreData
): Promise<{ updatedAt: string }> {
  const res = await fetch("/api/admin/archive", {
    method: "PUT",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({ archive }),
  });
  const data = (await res.json().catch(() => ({}))) as {
    updatedAt?: string;
    error?: string;
  };
  if (!res.ok) {
    throw new Error(data.error || `Failed to save archive (HTTP ${res.status}).`);
  }
  return { updatedAt: data.updatedAt || new Date().toISOString() };
}

export async function saveDiscourseFilesToServer(
  token: string,
  files: Array<{ path: string; text?: string; base64?: string }>
): Promise<{ writtenPaths: string[] }> {
  const res = await fetch("/api/admin/discourse", {
    method: "PUT",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({ files }),
  });
  const data = (await res.json().catch(() => ({}))) as {
    writtenPaths?: string[];
    error?: string;
  };
  if (!res.ok) {
    throw new Error(
      data.error || `Failed to save discourse files (HTTP ${res.status}).`
    );
  }
  return { writtenPaths: data.writtenPaths ?? [] };
}

export async function deleteDiscourseFilesOnServer(
  token: string,
  paths: string[]
): Promise<{ deletedPaths: string[] }> {
  const res = await fetch("/api/admin/discourse", {
    method: "DELETE",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({ paths }),
  });
  const data = (await res.json().catch(() => ({}))) as {
    deletedPaths?: string[];
    error?: string;
  };
  if (!res.ok) {
    throw new Error(
      data.error || `Failed to delete discourse files (HTTP ${res.status}).`
    );
  }
  return { deletedPaths: data.deletedPaths ?? [] };
}

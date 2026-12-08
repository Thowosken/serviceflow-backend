
const API_URL = "http://127.0.0.1:8000/api/";

export function getToken() {
  return sessionStorage.getItem("serviceflow_token");
}

export function saveToken(token) {
  sessionStorage.setItem("serviceflow_token", token);
}

export function clearToken() {
  sessionStorage.removeItem("serviceflow_token");
}

export async function apiRequest(endpoint, options = {}) {
  const token = getToken();

  const headers = {
    ...options.headers,
  };

  if (!(options.body instanceof FormData) && options.body !== undefined) {
    headers["Content-Type"] = "application/json";
  }

  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  const response = await fetch(`${API_URL}${endpoint}`, {
    ...options,
    headers,
  });

  if (response.status === 204) {
    return null;
  }

  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    const message =
      typeof data.detail === "string"
        ? data.detail
        : JSON.stringify(data);

    throw new Error(message || "Erro ao comunicar com o servidor.");
  }

  return data;
}

export async function loginAPI(email, senha) {
  const data = await apiRequest("auth/login/", {
    method: "POST",
    body: JSON.stringify({ email, senha }),
  });

  saveToken(data.token);

  return data.usuario;
}

export async function getCurrentUser() {
  return apiRequest("auth/me/");
}

export async function logoutAPI() {
  try {
    await apiRequest("auth/logout/", {
      method: "POST",
    });
  } finally {
    clearToken();
  }
}
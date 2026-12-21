const API_BASE_URL = (import.meta.env.VITE_API_URL || 'http://localhost:8000').replace(/\/$/, '')
const TOKEN_STORAGE_KEY = 'spark_jwt_token'

export class ApiError extends Error {
  constructor(message, status, data = null) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.data = data
  }
}

export function getStoredToken() {
  return localStorage.getItem(TOKEN_STORAGE_KEY)
}

export function setStoredToken(token) {
  if (token) {
    localStorage.setItem(TOKEN_STORAGE_KEY, token)
  } else {
    localStorage.removeItem(TOKEN_STORAGE_KEY)
  }
}

export function getChatWebSocketUrl(matchId, token = getStoredToken()) {
  const wsBase = API_BASE_URL.replace(/^http/i, 'ws')
  const params = new URLSearchParams()
  if (token) {
    params.set('token', token)
  }
  return `${wsBase}/ws/chat/${matchId}?${params.toString()}`
}

async function request(path, { method = 'GET', body, token = getStoredToken(), params } = {}) {
  const url = new URL(`${API_BASE_URL}${path}`)
  if (params) {
    Object.entries(params).forEach(([key, value]) => {
      if (value !== undefined && value !== null && value !== '') {
        url.searchParams.set(key, String(value))
      }
    })
  }

  const headers = {}
  if (body !== undefined) {
    headers['Content-Type'] = 'application/json'
  }
  if (token) {
    headers.Authorization = `Bearer ${token}`
  }

  const response = await fetch(url.toString(), {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  })

  const text = await response.text()
  let data = null
  if (text) {
    try {
      data = JSON.parse(text)
    } catch {
      data = { detail: text }
    }
  }

  if (!response.ok) {
    const detail = Array.isArray(data?.detail)
      ? data.detail.map((err) => err.msg || String(err)).join(', ')
      : data?.detail || `Request failed (${response.status})`
    throw new ApiError(detail, response.status, data)
  }

  return data
}

export const api = {
  register: (payload) => request('/auth/register', { method: 'POST', body: payload, token: null }),
  login: (payload) => request('/auth/login', { method: 'POST', body: payload, token: null }),
  getMe: () => request('/users/me'),
  updateMe: (payload) => request('/users/me', { method: 'PUT', body: payload }),
  discover: (params) => request('/discover', { params }),
  swipe: (payload) => request('/swipe', { method: 'POST', body: payload }),
  getMatches: () => request('/matches'),
  getMatchMessages: (matchId, params) => request(`/matches/${matchId}/messages`, { params }),
  askMatchReply: (matchId) => request(`/matches/${matchId}/ai-reply`, { method: 'POST' }),
  talkToMatch: async (matchId, blob) => {
    const formData = new FormData()
    formData.append('file', blob, 'speech.webm')
    const token = getStoredToken()
    const res = await fetch(`${API_BASE_URL}/voice/talk/${matchId}`, {
      method: 'POST',
      headers: token ? { Authorization: `Bearer ${token}` } : {},
      body: formData,
    })
    const data = await res.json().catch(() => ({}))
    if (!res.ok) {
      throw new ApiError(data?.detail || `Voice call request failed (${res.status})`, res.status, data)
    }
    return data
  },
}

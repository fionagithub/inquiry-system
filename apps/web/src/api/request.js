import axios from 'axios'

export const API_BASE = ''

export function apiUrl(path) {
  return `${API_BASE}/api${String(path).startsWith('/') ? path : `/${path}`}`
}

const request = axios.create({
  baseURL: `${API_BASE}/api`,
  timeout: 8000,
})

request.interceptors.response.use(
  (response) => response.data,
  (error) => Promise.reject(error)
)

export default request

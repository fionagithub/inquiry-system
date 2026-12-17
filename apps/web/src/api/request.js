import axios from 'axios'

const DEFAULT_API_ORIGIN = import.meta.env.DEV
  ? ''
  : 'https://inquiry-api.543633378.workers.dev'

export const API_ORIGIN = import.meta.env.VITE_API_ORIGIN ?? DEFAULT_API_ORIGIN
export const API_BASE = API_ORIGIN ? `${API_ORIGIN}/api` : '/api'

export function apiUrl(path) {
  return `${API_BASE}${String(path).startsWith('/') ? path : `/${path}`}`
}

const request = axios.create({
  baseURL: API_BASE,
  timeout: 8000,
})

request.interceptors.response.use(
  (response) => response.data,
  (error) => Promise.reject(error)
)

export default request

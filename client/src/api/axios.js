import axios from 'axios'

let csrfToken = null
let csrfPromise = null

async function fetchCsrfToken(api) {
  if (csrfToken) return csrfToken
  if (!csrfPromise) {
    csrfPromise = api
      .get('/csrf-token')
      .then((res) => {
        csrfToken = res.data?.data?.csrfToken || null
        return csrfToken
      })
      .finally(() => {
        csrfPromise = null
      })
  }
  return csrfPromise
}

const api = axios.create({
  baseURL: '/api',
  withCredentials: true,
  headers: { 'Content-Type': 'application/json' },
})

api.interceptors.request.use(async (config) => {
  const method = (config.method || 'get').toLowerCase()
  if (['post', 'put', 'patch', 'delete'].includes(method)) {
    const token = csrfToken || (await fetchCsrfToken(api).catch(() => null))
    if (token) config.headers['XSRF-TOKEN'] = token
  }
  return config
})

api.interceptors.response.use(
  (res) => res,
  async (error) => {
    const data = error?.response?.data
    if (data?.error?.message) {
      error.message = data.error.message
      error.code = data.error.code
    }
    // Stale CSRF secret (e.g. after server restart): refresh token and retry once.
    if (
      error?.response?.status === 403 &&
      error?.code === 'CSRF_TOKEN_INVALID' &&
      error.config &&
      !error.config.__csrfRetried
    ) {
      csrfToken = null
      error.config.__csrfRetried = true
      const token = await fetchCsrfToken(api).catch(() => null)
      if (token) {
        error.config.headers['XSRF-TOKEN'] = token
        return api.request(error.config)
      }
    }
    return Promise.reject(error)
  },
)

export async function ensureCsrf() {
  return fetchCsrfToken(api)
}

export default api

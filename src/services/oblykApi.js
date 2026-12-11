import Jsona from 'jsona'
const apiBaseUrl = import.meta.env.VITE_OBLYK_API_BASE_URL

async function handleResponse (response, raw = false) {
  if (!response.ok) {
    const error = await response.json().catch(() => ({}))
    const httpError = new Error(error.message ?? error.error ?? `HTTP error: ${response.status}`)
    httpError.status = response.status
    throw httpError
  }

  // no body
  if (response.status === 204) {
    return null
  }
  const data = await response.json()

  // raw: plain JSON response (not JSON:API), returned as is
  return raw ? data : new Jsona().deserialize(data)
}

function buildQueryString (params) {
  const urlParams = new URLSearchParams()
  for (const key in params) {
    const value = params[key]
    if (value === undefined || value === null) {
      continue
    }

    // Arrays are sent as `key[]=value1&key[]=value2` (Rails convention)
    if (Array.isArray(value)) {
      for (const item of value) {
        urlParams.append(`${key}[]`, item)
      }
    } else {
      urlParams.append(key, value)
    }
  }
  return urlParams.size > 0 ? `?${urlParams}` : ''
}

async function request (endpoint, params = {}, options = {}) {
  const { raw = false, ...fetchOptions } = options
  const response = await fetch(`${apiBaseUrl}${endpoint}${buildQueryString(params)}`, { ...fetchOptions })
  return handleResponse(response, raw)
}

export const oblykApi = {
  get: (endpoint, params = {}, options = {}) =>
    request(endpoint, params, { ...options, method: 'GET' }),
}

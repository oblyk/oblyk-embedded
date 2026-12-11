const OBLYK_APP_URL = 'https://oblyk.org'

/**
 * @desc Return an absolute oblyk.org URL (API app_path are relative for some models)
 * @param {string} path
 * @return string
 */
export function oblykUrl (path) {
  if (!path) {
    return OBLYK_APP_URL
  }
  if (/^https?:\/\//.test(path)) {
    return path
  }
  return `${OBLYK_APP_URL}${path.startsWith('/') ? '' : '/'}${path}`
}

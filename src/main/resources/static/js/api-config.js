/**
 * Quantix Frontend API Configuration
 * Centralizes backend base URL resolution and cross-origin session credential handling.
 */
(function () {
    function normalizeBaseUrl(raw) {
        if (!raw || typeof raw !== 'string') return '';
        const trimmed = raw.trim().replace(/\/+$/, '');
        return trimmed;
    }

    function resolveInitialBaseUrl() {
        const runtimeCfg = window.__QUANTIX_RUNTIME_CONFIG__ || window.QUANTIX_CONFIG;
        if (runtimeCfg && runtimeCfg.apiBaseUrl) {
            return normalizeBaseUrl(runtimeCfg.apiBaseUrl);
        }
        const meta = document.querySelector('meta[name="quantix-api-base"]');
        if (meta && meta.getAttribute('content')) {
            return normalizeBaseUrl(meta.getAttribute('content'));
        }
        return '';
    }

    const apiBaseUrl = resolveInitialBaseUrl();
    window.QUANTIX_API_BASE_URL = apiBaseUrl;

    function isRelativeApiPath(urlStr) {
        return typeof urlStr === 'string' && (urlStr.startsWith('/api/') || urlStr === '/api' || urlStr.startsWith('api/'));
    }

    function resolveApiUrl(inputUrl) {
        if (typeof inputUrl !== 'string') return inputUrl;
        if (!isRelativeApiPath(inputUrl)) return inputUrl;
        const normalizedPath = inputUrl.startsWith('/') ? inputUrl : '/' + inputUrl;
        return apiBaseUrl ? apiBaseUrl + normalizedPath : normalizedPath;
    }

    function isPublicPage() {
        const path = (window.location.pathname || '/').toLowerCase();
        return path === '/' || path.endsWith('/index.html') || path.endsWith('/login.html') || path.endsWith('/register.html')
            || path === 'index.html' || path === 'login.html' || path === 'register.html';
    }

    const nativeFetch = window.fetch.bind(window);

    window.fetch = async function quantixFetch(resource, init) {
        let nextResource = resource;
        let nextInit = init ? { ...init } : {};
        let isApiCall = false;

        if (typeof resource === 'string') {
            if (isRelativeApiPath(resource)) {
                isApiCall = true;
                nextResource = resolveApiUrl(resource);
                if (!nextInit.credentials) {
                    nextInit.credentials = 'include';
                }
            }
        } else if (resource instanceof Request) {
            try {
                const reqUrl = new URL(resource.url, window.location.origin);
                if (reqUrl.origin === window.location.origin && reqUrl.pathname.startsWith('/api/')) {
                    isApiCall = true;
                    const resolved = resolveApiUrl(reqUrl.pathname + reqUrl.search);
                    nextResource = new Request(resolved, {
                        method: resource.method,
                        headers: resource.headers,
                        body: resource.body,
                        mode: apiBaseUrl ? 'cors' : resource.mode,
                        credentials: nextInit.credentials || 'include',
                        cache: resource.cache,
                        redirect: resource.redirect,
                        referrer: resource.referrer,
                        integrity: resource.integrity
                    });
                    nextInit = undefined;
                }
            } catch (_) {
                // Keep original Request if URL inspection fails
            }
        }

        const response = nextInit !== undefined
            ? await nativeFetch(nextResource, nextInit)
            : await nativeFetch(nextResource);

        if (isApiCall && response.status === 401 && !isPublicPage()) {
            const targetStr = typeof nextResource === 'string' ? nextResource : (nextResource?.url || '');
            if (!targetStr.includes('/api/auth/login') && !targetStr.includes('/api/auth/register') && !targetStr.includes('/api/auth/demo')) {
                window.location.href = '/login.html';
            }
        }

        return response;
    };

    window.QuantixApi = {
        getBaseUrl: () => apiBaseUrl,
        resolveUrl: resolveApiUrl,
        apiFetch: (path, options) => window.fetch(resolveApiUrl(path), { credentials: 'include', ...(options || {}) })
    };
})();


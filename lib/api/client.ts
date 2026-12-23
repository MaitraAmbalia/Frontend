import axios, { AxiosError, AxiosInstance, InternalAxiosRequestConfig } from 'axios';
import { clearSessionAndRedirect, ensureCurrentSession, getToken } from '../auth/token';

const API_BASE_URL = process.env.NEXT_PUBLIC_API_BASE_URL;

if (!API_BASE_URL) {
    throw new Error('NEXT_PUBLIC_API_BASE_URL is not defined in environment variables');
}

const clientOptions = {
    baseURL: API_BASE_URL,
    headers: {
        'Content-Type': 'application/json',
    },
    timeout: 30000, // 30 seconds (matches backend maxDuration)
};

// Only authenticated requests should be able to invalidate an existing session.
export const publicApiClient: AxiosInstance = axios.create(clientOptions);
const apiClient: AxiosInstance = axios.create(clientOptions);

// Request interceptor - attach JWT token
apiClient.interceptors.request.use(
    (config: InternalAxiosRequestConfig) => {
        const token = getToken();
        const boundAuthorization = config.headers.get('Authorization');
        if (typeof boundAuthorization === 'string' && boundAuthorization.startsWith('Bearer ')) {
            if (!ensureCurrentSession(boundAuthorization.slice(7))) {
                return Promise.reject(new axios.CanceledError('Session changed before request'));
            }
            // An explicit session-bound request must never be reassigned to a newer token.
            return config;
        }
        if (token) {
            config.headers.Authorization = `Bearer ${token}`;
        }
        return config;
    },
    (error) => {
        return Promise.reject(error);
    }
);

function requestSession(config: InternalAxiosRequestConfig): string | null {
    const authorization = config.headers.get('Authorization');
    return typeof authorization === 'string' && authorization.startsWith('Bearer ')
        ? authorization.slice(7) : null;
}

// Reject late results from a previous account before any caller consumes them.
apiClient.interceptors.response.use(
    (response) => {
        if (!ensureCurrentSession(requestSession(response.config))) {
            return Promise.reject(new axios.CanceledError('Session changed'));
        }
        return response;
    },
    (error: AxiosError) => {
        if (error.config && !ensureCurrentSession(requestSession(error.config))) {
            return Promise.reject(new axios.CanceledError('Session changed'));
        }
        // Handle different error scenarios
        if (error.response) {
            const status = error.response.status;

            switch (status) {
                case 401: {
                    const currentToken = getToken();
                    // A delayed response may belong to a previous session.
                    if (currentToken && error.config?.headers.get('Authorization') === `Bearer ${currentToken}`) {
                        clearSessionAndRedirect('/login?reason=session-expired');
                    }
                    break;
                }
                case 403:
                    // Forbidden - permission denied or deadline passed
                    console.error('Permission denied:', error.response.data);
                    break;
                case 429:
                    // Rate limit exceeded
                    console.error('Rate limit exceeded. Please try again later.');
                    break;
                case 500:
                case 502:
                case 503:
                case 504:
                    // Server errors
                    console.error('Server error. Please try again later.');
                    break;
            }
        } else if (error.request) {
            // Network error - no response received
            console.error('Network error. Please check your connection.');
        } else {
            console.error('Request error:', error.message);
        }

        return Promise.reject(error);
    }
);

export default apiClient;

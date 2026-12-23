import axios, { AxiosError, AxiosInstance, InternalAxiosRequestConfig } from 'axios';
import { getToken, removeToken } from '../auth/token';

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
        if (token && config.headers) {
            config.headers.Authorization = `Bearer ${token}`;
        }
        return config;
    },
    (error) => {
        return Promise.reject(error);
    }
);

// Response interceptor - handle errors
apiClient.interceptors.response.use(
    (response) => {
        return response;
    },
    (error: AxiosError) => {
        // Handle different error scenarios
        if (error.response) {
            const status = error.response.status;

            switch (status) {
                case 401: {
                    const currentToken = getToken();
                    // A delayed response may belong to a previous session.
                    if (currentToken && error.config?.headers.get('Authorization') === `Bearer ${currentToken}`) {
                        removeToken();
                        if (typeof window !== 'undefined') {
                            window.location.replace('/login?reason=session-expired');
                        }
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

import { publicApiClient } from './client';
import { AuthResponse } from '@/types';
import { ensureCurrentSession, getToken } from '../auth/token';
import { CanceledError } from 'axios';

/**
 * Login with Google ID token
 */
export const loginWithGoogle = async (idToken: string): Promise<AuthResponse> => {
    const sessionToken = getToken();
    const response = await publicApiClient.post<AuthResponse>('/auth/google', {
        credential: idToken,
    });

    if (!ensureCurrentSession(sessionToken)) {
        throw new CanceledError('Session changed');
    }
    // The auth store installs the token and profile together.

    return response.data;
};


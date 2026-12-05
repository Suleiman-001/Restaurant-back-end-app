import { useAppDispatch, useAppSelector } from '../app/hooks';
import {
    login, signup, logout, refreshUser,
    selectUser, selectAuthStatus, selectNotice,
} from './authSlice';
import type { PublicUser } from '../types/api';

// Same API the components already use. Return types are inferred:
// login() → Promise<PublicUser>, and it rejects with an ApiErrorPayload.
export function useAuth() {
    const dispatch = useAppDispatch();
    const user = useAppSelector(selectUser);
    const status = useAppSelector(selectAuthStatus);
    const notice = useAppSelector(selectNotice);

    return {
        user,
        notice,
        loading: status === 'loading',
        login: (username: string, password: string) => dispatch(login({ username, password })).unwrap(),
        signup: (username: string, email: string, password: string) =>
            dispatch(signup({ username, email, password })).unwrap(),
        logout: () => dispatch(logout()),
        refreshUser: () => dispatch(refreshUser()).unwrap(),
    };
}
// For components rendered inside <RequireAuth>: the user is guaranteed there, but TS
// can't see the route map. Check ONCE here, so pages get a plain PublicUser.
export function useCurrentUser(): PublicUser {
    const user = useAppSelector(selectUser);
    if (!user) throw new Error('useCurrentUser() must be used inside <RequireAuth>');
    return user;
}
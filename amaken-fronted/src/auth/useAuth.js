import { useDispatch, useSelector } from 'react-redux';
import {
    login, signup, logout, refreshUser,
    selectUser, selectAuthStatus, selectNotice,
} from './authSlice';

// Same API the components already use, so none of them need to change.
export function useAuth() {
    const dispatch = useDispatch();
    const user = useSelector(selectUser);
    const status = useSelector(selectAuthStatus);
    const notice = useSelector(selectNotice);

    return {
        user,
        notice,
        loading: status === 'loading',
        // .unwrap(): resolve with the payload, or THROW the rejectWithValue object,
        // so 'await login(...)' + try/catch works exactly as before
        login: (username, password) => dispatch(login({ username, password })).unwrap(),
        signup: (username, email, password) => dispatch(signup({ username, email, password })).unwrap(),
        logout: () => dispatch(logout()),
        refreshUser: () => dispatch(refreshUser()).unwrap(),
    };
}
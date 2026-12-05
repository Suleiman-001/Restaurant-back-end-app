import { useDispatch, useSelector } from 'react-redux';
import type { AppDispatch, RootState } from './store';

// Use these instead of the plain hooks: `state` is typed as RootState, and
// dispatch knows about thunks (so .unwrap() is typed).
export const useAppDispatch = useDispatch.withTypes<AppDispatch>();
export const useAppSelector = useSelector.withTypes<RootState>();
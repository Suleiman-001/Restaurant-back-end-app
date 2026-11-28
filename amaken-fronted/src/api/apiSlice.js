import { createApi } from '@reduxjs/toolkit/query/react';
import { api as request, ApiError } from './client';

// Adapter: RTK Query's contract → your client.js.
// Rule: never throw. Return { data } or { error }.
async function clientBaseQuery({ url, method = 'GET', body, params }) {
    const search = new URLSearchParams(
        Object.entries(params ?? {}).filter(([, v]) => v !== undefined && v !== '')
    ).toString();

    try {
        const data = await request(search ? `${url}?${search}` : url, {
            method,
            body: body === undefined ? undefined : JSON.stringify(body),
        });
        return { data };
    } catch (err) {
        if (err instanceof ApiError) {
            return { error: { status: err.status, message: err.message, details: err.details } };
        }
        console.error('Request failed:', err);
        return { error: { status: 'FETCH_ERROR', message: "Can't reach the server." } };
    }
}

// ── Tag helpers ──
// Paginated list: one tag per item + one for "the list as a whole"
const listTags = (type) => (result) =>
    result
        ? [
            ...result.data.map((item) => ({ type, id: item._id })),
            { type, id: 'LIST' },
        ]
        : [{ type, id: 'LIST' }]

// Signle item: tagged by the id the ARGUMENTS (available even if the request failed)
const itemTag = (type) => (result, error, arg) => [{ type, id: arg.id }];

// 'own' → /api/reservation/:id   (onwer-only, 404 for anyone else's)
// 'admin' → /api/reservation/admin/:id (staff permissions, checked by the backend)
const reservationUrl = (id, scope = 'own') =>
    `/api/reservation/${scope === 'admin' ? 'admin/' : ''}${encodeURIComponent(id)}`;

export const apiSlice = createApi({
    reducerPath: 'api',
    baseQuery: clientBaseQuery,
    tagTypes: ['Reservation', 'User'],
    refetchOnFocus: true,   // back to the tab → refresh what's on screen
    refetchOnReconnect: true,  // network back → same
    endpoints: (build) => ({
        getMyReservations: build.query({
            query: ({ page = 1, limit = 10 } = {}) => ({
                url: '/api/reservation',
                params: { page, limit },
            }),
            // Labels this cache entry. Unused for now, but next step's mutations
            // will "invalidate" these tags to make the list refetch automatically.
            providesTags: (result) =>
                result
                    ? [
                        ...result.data.map((r) => ({ type: 'Reservation', id: r._id })),
                        { type: 'Reservation', id: 'LIST' },
                    ]
                    : [{ type: 'Reservation', id: 'LIST' }],
        }),
        createReservation: build.mutation({
            query: (body) => ({ url: '/api/reservation', method: 'POST', body }),
            // A new item can shift every page of the date-sorted list to invalidate the whole list
            invalidatesTags: [{ type: 'Reservation', id: 'LIST' }],
        }),
        deleteReservation: build.mutation({
            query: ({ id, scope }) => ({ url: reservationUrl(id, scope), method: 'DELETE' }),
            // Deleting shifts every later item up one position → all pages change
            invalidatesTags: [{ type: 'Reservation', id: 'LIST' }],
        }),
        getReservation: build.query({
            query: ({ id, scope }) => ({ url: reservationUrl(id, scope) }),
            // 'own' and 'admin' are separate cache entries, but share this tag
            providesTags: itemTag('Reservation'),
        }),
        getStaffReservation: build.query({
            query: ({ page = 1, limit = 20, from, to } = {}) => ({
                url: '/api/reservation/staff',
                params: { page, limit, from, to },
            }),
            providesTags: listTags('Reservation'),
        }),
        updateReservation: build.mutation({
            query: ({ id, scope, ...body }) => ({
                url: reservationUrl(id, scope),
                method: 'PUT',
                body,
            }),
            // Contact edit: the item stays in place → refetch only pages containing it.
            // Slot edit: it can move anywhere in the date-sorted list → refetch the whole list.
            invalidatesTags: (result, error, { id, ...body }) =>
                'date' in body
                    ? [{ type: 'Reservation', id }, { type: 'Reservation', id: 'LIST' }]
                    : [{ type: 'Reservation', id }],
        }),

        // --Users--
        getUsers: build.query({
            query: ({ page = 1, limit = 20, q } = {}) => ({
                url: '/api/users',
                params: { page, limit, q },
            }),
            providesTags: listTags('User'),
        }),
        setUserRoles: build.mutation({
            query: ({ id, roles }) => ({
                url: `/api/user/${encodeURIComponent(id)}/roles`,
                method: 'PUT',
                body: { roles },
            }),
            invalidatesTags: (result, error, { id }) => [{ type: 'User', id }],
        })
    }),
});

export const {
    useGetMyReservationsQuery,
    useCreateReservationMutation,
    useDeleteReservationMutation,
    useGetReservationQuery,
    useGetStaffReservationQuery,
    useUpdateReservationMutation,
    useGetUsersQuery,
    useSetUserRolesMutation,
} = apiSlice;
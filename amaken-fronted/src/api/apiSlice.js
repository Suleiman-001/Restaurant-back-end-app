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

export const apiSlice = createApi({
    reducerPath: 'api',
    baseQuery: clientBaseQuery,
    tagTypes: ['Reservation'],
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
            query: (id) => ({ url: `/api/reservation/${encodeURIComponent(id)}`, method: 'DELETE' }),
            // Deleting shifts every later item up one position → all pages change
            invalidatesTags: [{ type: 'Reservation', id: 'LIST' }],
        }),
        getReservation: build.query({
            query: (id) => ({ url: `/api/reservation/${encodeURIComponent(id)}` }),
            providesTages: (result, error, id) => [{ type: 'Reservation', id }],
        }),
        updateReservation: build.mutation({
            query: ({ id, ...body }) => ({
                url: `/api/reservation/${encodeURIComponent(id)}`,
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
    }),
});

export const {
    useGetMyReservationsQuery,
    useCreateReservationMutation,
    useDeleteReservationMutation,
    useGetReservationQuery,
    useUpdateReservationMutation,
} = apiSlice;
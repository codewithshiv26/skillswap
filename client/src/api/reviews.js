import api from './axios';

export async function createReview(swapId, payload) {
  const { data } = await api.post(`/swaps/${swapId}/reviews`, payload);
  return data.data.review;
}

export async function updateReview(reviewId, payload) {
  const { data } = await api.patch(`/reviews/${reviewId}`, payload);
  return data.data.review;
}

export async function getUserReviews(userId, { page = 1, limit = 5 } = {}) {
  const { data } = await api.get(`/users/${userId}/reviews`, {
    params: { page, limit },
  });
  return {
    items: data.data.items,
    pagination: data.meta.pagination,
  };
}

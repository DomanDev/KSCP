import {
  apiClient,
} from "@/lib/apiClient";

export type CaregiverReview = {
  id: string;
  rating: number;
  comment: string | null;
  created_at: string;
};

export type CaregiverReviewRatingCount = {
  rating: number;
  count: number;
};

export type CaregiverReviewListResponse = {
  average_rating:
    | string
    | number
    | null;

  review_count: number;

  rating_counts:
    CaregiverReviewRatingCount[];

  reviews: CaregiverReview[];
};

export async function getMyCaregiverReviews() {
  return apiClient<
    CaregiverReviewListResponse
  >(
    "/api/caregivers/me/reviews?limit=100"
  );
}

export async function getAvailableCaregiverReviews(
  caregiverId: string
) {
  return apiClient<
    CaregiverReviewListResponse
  >(
    `/api/caregivers/available/${caregiverId}/reviews?limit=100`
  );
}
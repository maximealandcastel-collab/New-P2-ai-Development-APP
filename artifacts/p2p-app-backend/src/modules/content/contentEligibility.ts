import { ContentModel } from "./content.model";

const CURATED_US_ENGLISH_SOURCE =
  /\/p2p-app-videos\/(?:community|legs)\/\d+\.(?:mov|mp4)$/i;
const BULK_HEALTH_AI_SOURCE =
  /\/p2p-app-videos\/community\/health-ai\//i;

export async function applyFeedContentPolicy() {
  const [eligible, ineligible, review] = await Promise.all([
    ContentModel.updateMany(
      {
        contentType: "video",
        videoUrl: CURATED_US_ENGLISH_SOURCE,
      },
      {
        $set: {
          feedEligibility: "eligible",
          contentLanguage: "en-US",
          market: "US",
          themes: ["fitness"],
          eligibilityReason: "curated-us-english-library",
          classificationVersion: 1,
          classifiedAt: new Date(),
        },
      },
    ),
    ContentModel.updateMany(
      {
        contentType: "video",
        videoUrl: BULK_HEALTH_AI_SOURCE,
      },
      {
        $set: {
          feedEligibility: "ineligible",
          eligibilityReason: "bulk-library-not-approved-for-us-english-feed",
          classificationVersion: 1,
          classifiedAt: new Date(),
        },
      },
    ),
    ContentModel.updateMany(
      {
        contentType: "video",
        feedEligibility: { $exists: false },
        videoUrl: {
          $not: CURATED_US_ENGLISH_SOURCE,
        },
      },
      {
        $set: {
          feedEligibility: "review",
          eligibilityReason: "language-and-market-review-required",
          classificationVersion: 1,
          classifiedAt: new Date(),
        },
      },
    ),
  ]);

  console.log(
    `[ContentPolicy] eligible=${eligible.modifiedCount} ineligible=${ineligible.modifiedCount} review=${review.modifiedCount}`,
  );
}
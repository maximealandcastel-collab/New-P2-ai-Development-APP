import mongoose, { Schema } from "mongoose";
import { IUserPost } from "./userPost.interface";

const userPostSchema = new Schema<IUserPost>(
  {
    userId: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
    videoUrl: { type: String, default: '' },
    caption: { type: String, default: "" },
    beforeImageUrl: { type: String, default: "" },
    afterImageUrl:  { type: String, default: "" },
    isPublished: { type: Boolean, default: true },
    isActive:    { type: Boolean, default: true },
    likeCount:   { type: Number, default: 0 },
  },
  { timestamps: true },
);

export const UserPostModel =
  (mongoose.models.UserPost as mongoose.Model<IUserPost>) ||
  mongoose.model<IUserPost>("UserPost", userPostSchema);

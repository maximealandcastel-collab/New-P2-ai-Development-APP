import { Types } from "mongoose";

export interface IUserPost {
  userId: Types.ObjectId;
  caption: string;
  videoUrl?: string;
  beforeImageUrl: string;
  afterImageUrl: string;
  isPublished: boolean;
  isActive: boolean;
  likeCount: number;
  createdAt?: Date;
  updatedAt?: Date;
}

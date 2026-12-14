import { Types } from "mongoose";

export interface IUserPost {
  userId: Types.ObjectId;
  caption: string;
  beforeImageUrl: string;
  afterImageUrl: string;
  isPublished: boolean;
  isActive: boolean;
  likeCount: number;
  createdAt?: Date;
  updatedAt?: Date;
}

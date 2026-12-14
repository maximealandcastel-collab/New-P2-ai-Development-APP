import { Router } from "express";
import { memoryUpload } from "../../multer/multer";
import { guardRole } from "../../middlewares/roleGuard";
import { createUserPost, getUserPosts } from "./userPost.controller";

const router = Router();

// Public feed of community before/after posts
router.get("/", getUserPosts);

// Authenticated user submits before/after (photos kept in memory → GCS)
router.post(
  "/",
  guardRole(["user"]),
  memoryUpload.fields([
    { name: "beforeImage", maxCount: 1 },
    { name: "afterImage",  maxCount: 1 },
  ]),
  createUserPost,
);

export const UserPostRoutes = router;

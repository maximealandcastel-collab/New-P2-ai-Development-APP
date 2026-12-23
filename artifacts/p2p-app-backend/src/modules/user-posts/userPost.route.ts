import { Router } from "express";
import { memoryUpload } from "../../multer/multer";
import { guardRole } from "../../middlewares/roleGuard";
import { createUserPost, getUserPosts } from "./userPost.controller";

const router = Router();

// Public feed of community before/after posts
router.get("/", getUserPosts);

// Members and trainers share photos (photos kept in memory → GCS)
router.post(
  "/",
  guardRole(["user", "trainer"]),
  memoryUpload.fields([
    { name: "beforeImage", maxCount: 1 },
    { name: "afterImage",  maxCount: 1 },
  ]),
  createUserPost,
);

export const UserPostRoutes = router;

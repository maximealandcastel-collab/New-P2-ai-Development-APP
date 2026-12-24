import 'package:flutter/material.dart';
import 'package:get/get.dart';
import 'package:pler_to_pler_app/core/routes/app_routes.dart';
import 'package:pler_to_pler_app/core/utils/assets.gen.dart';
import 'package:pler_to_pler_app/features/community/presentation/screens/post_photo_video_screen.dart';
import 'package:pler_to_pler_app/features/user/workout_find/presentation/workout_find_screen.dart';

class NavFabModel {
  final String icon;
  final String label;
  final VoidCallback onTap;

  const NavFabModel({
    required this.icon,
    required this.label,
    required this.onTap,
  });

  static List<NavFabModel> get trainerFabItems => _items(P2PPostRole.trainer);
  static List<NavFabModel> get userFabItems => _items(P2PPostRole.user);

  static List<NavFabModel> _items(P2PPostRole role) => [
    if (role == P2PPostRole.user)
      NavFabModel(
        label: 'Find My Trainer',
        icon: Assets.icons.person.path,
        onTap: () => Get.toNamed(AppRoute.marketplaceScreen),
      ),
    NavFabModel(
      label: 'Generate Workout',
      icon: Assets.icons.exercise.path,
      onTap: () => Get.to(() => const WorkoutFinderFlow()),
    ),
    NavFabModel(
      label: 'Post Photo/Video',
      icon: Assets.icons.post.path,
      onTap: () => Get.to(() => PostPhotoVideoScreen(
        config: P2PPostComposerConfig(role: role),
      )),
    ),
  ];
}

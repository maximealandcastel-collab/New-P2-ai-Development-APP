import 'package:pler_to_pler_app/core/themes/app_typography.dart';
import 'package:flutter/material.dart';
import 'package:flutter_screenutil/flutter_screenutil.dart';
import 'package:get/get.dart';
import 'package:pler_to_pler_app/core/helpers/image_crop_helper.dart';
import 'package:pler_to_pler_app/core/helpers/photo_picker_helper.dart';
import 'package:pler_to_pler_app/core/utils/app_colors.dart';
import 'package:pler_to_pler_app/features/profile/presentation/controllers/profile_controller.dart';
import 'package:pler_to_pler_app/widgets/widgets.dart';

class ProfileFlexibleBackground extends StatelessWidget {
  const ProfileFlexibleBackground({
    super.key,
    this.showEditProfileButton = false,
    this.onEditProfileTap,
  });

  final bool showEditProfileButton;
  final VoidCallback? onEditProfileTap;

  @override
  Widget build(BuildContext context) {
    final controller = ProfileController.to;

    return CustomContainer(
      child: Obx(() {
        final user = controller.userData;
        final trainer = controller.trainerData;
        final displayName = trainer?.name ?? user?.fullName ?? '';
        final coverPhoto =
            trainer?.userId?.coverPhoto ??
            trainer?.userId?.coverPicture ??
            user?.coverPhoto;
        final profilePicture =
            trainer?.userId?.profilePicture ?? user?.profilePicture;

        return Stack(
          children: [
            Stack(
              children: [
                CustomNetworkImage(
                  height: 158.h,
                  fit: BoxFit.cover,
                  width: double.infinity,
                  imageFile: controller.selectedCoverPhoto,
                  imageUrl: coverPhoto,
                ),
                const Positioned.fill(
                  child: IgnorePointer(
                    child: DecoratedBox(
                      decoration: BoxDecoration(
                        gradient: LinearGradient(
                          begin: Alignment.topCenter,
                          end: Alignment.bottomCenter,
                          colors: [
                            Color(0x55000000),
                            Colors.transparent,
                            Color(0x66000000),
                          ],
                        ),
                      ),
                    ),
                  ),
                ),
                Positioned(
                  bottom: 12.h,
                  right: 16.w,
                  child: CustomContainer(
                    onTap: () {
                      final screenWidth = MediaQuery.sizeOf(context).width;
                      PhotoPickerHelper.showPickerAndCrop(
                        context: context,
                        cropConfig: ImageCropHelper.coverPhoto(
                          width: screenWidth,
                          height: 158.h,
                        ),
                        onCropped: controller.uploadCoverPhoto,
                      );
                    },
                    radiusAll: 12.r,
                    paddingVertical: 4.h,
                    paddingHorizontal: 14.r,
                    color: AppColors.textWhite.withValues(alpha: 0.8),
                    child: Row(
                      children: [
                        Icon(
                          Icons.camera_alt_outlined,
                          size: 16.r,
                          color: Colors.black,
                        ),
                        CustomText(
                          text: 'Edit cover',
                          color: Colors.black,
                          fontSize: 12.sp,
                          fontWeight: AppFontWeight.label,
                          left: 4.w,
                        ),
                      ],
                    ),
                  ),
                ),
              ],
            ),
            Positioned(
              top: 109.h,
              left: 18.w,
              right: 18.w,
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                mainAxisSize: MainAxisSize.min,
                children: [
                  Stack(
                    children: [
                      CustomContainer(
                        shape: BoxShape.circle,
                        color: Colors.white,
                        paddingAll: 4.h,
                        bordersColor: Theme.of(context).colorScheme.primary,
                        child: CustomNetworkImage(
                          height: 88.h,
                          width: 88.h,
                          boxShape: BoxShape.circle,
                          imageFile: controller.selectedProfilePicture,
                          imageUrl: profilePicture,
                        ),
                      ),
                      Positioned(
                        bottom: 0,
                        right: 2,
                        child: CustomContainer(
                          onTap: () {
                            PhotoPickerHelper.showPickerAndCrop(
                              context: context,
                              cropConfig: ImageCropHelper.profilePicture,
                              onCropped: controller.uploadProfilePicture,
                            );
                          },
                          shape: BoxShape.circle,
                          paddingAll: 8.r,
                          color: Theme.of(
                            context,
                          ).colorScheme.primary.withValues(alpha: 0.8),
                          child: Icon(
                            Icons.edit,
                            size: 14.r,
                            color: Colors.white,
                          ),
                        ),
                      ),
                    ],
                  ),
                  CustomText(
                    top: 6.h,
                    text: displayName,
                    maxline: 1,
                    fontSize: 24.sp,
                    fontWeight: FontWeight.w600,
                  ),
                ],
              ),
            ),
            if (showEditProfileButton)
              Positioned(
                bottom: 57.h,
                right: 16.w,
                child: CustomContainer(
                  onTap: onEditProfileTap,
                  radiusAll: 12.r,
                  paddingVertical: 6.h,
                  paddingHorizontal: 14.r,
                  color: AppColors.textWhite.withValues(alpha: 0.8),
                  child: Row(
                    children: [
                      Icon(
                        Icons.camera_alt_outlined,
                        size: 16.r,
                        color: Colors.black,
                      ),
                      CustomText(
                        text: 'Edit Profile',
                        color: Colors.black,
                        fontSize: 12.sp,
                        fontWeight: AppFontWeight.label,
                        left: 4.w,
                      ),
                    ],
                  ),
                ),
              ),
          ],
        );
      }),
    );
  }
}

import 'package:pler_to_pler_app/core/themes/app_typography.dart';
import 'package:pler_to_pler_app/core/themes/p2p_design_tokens.dart';
import 'package:pler_to_pler_app/core/services/tenant_brand_service.dart';
import 'package:flutter/material.dart';
import 'package:flutter_screenutil/flutter_screenutil.dart';
import 'package:get/get.dart';
import 'package:pler_to_pler_app/core/routes/app_routes.dart';
import 'package:pler_to_pler_app/core/utils/app_colors.dart';
import 'package:pler_to_pler_app/core/utils/assets.gen.dart';
import 'package:pler_to_pler_app/features/notification/presentation/controllers/notification_controller.dart';
import 'package:pler_to_pler_app/features/profile/presentation/controllers/profile_controller.dart';
import 'package:pler_to_pler_app/widgets/custom_container.dart';
import 'package:pler_to_pler_app/widgets/custom_network_image.dart';
import 'package:pler_to_pler_app/widgets/custom_text.dart';

class FeedAppBarSliver extends StatelessWidget {
  const FeedAppBarSliver({
    super.key,
    this.bottom,
    this.brandTitle,
    this.pinned = false,
    this.glassAccent,
  });

  final PreferredSizeWidget? bottom;
  final Widget? brandTitle;
  final bool pinned;
  final Color? glassAccent;

  /// Role from ProfileController — the same source lib/widgets/app_bar.dart
  /// uses, so the two app bars finally agree about who is looking at them.
  ///
  /// This used to route on `LoginController.to.isTrainer()`, which is
  /// `getRole() == 'trainer'` and therefore **excludes admins**. An admin
  /// tapping the avatar here landed on the subscriber profile, while the same
  /// tap on the dashboard bar took them to the trainer one. `isTrainer()`
  /// itself is left alone on purpose: anam_call_screen.dart uses it as a
  /// permission gate where "trainer, not admin" is the intended meaning.
  bool _isTrainer(ProfileController c) {
    final role = (c.userData?.role ?? '').toLowerCase();
    return role == 'trainer' || role == 'admin';
  }

  @override
  Widget build(BuildContext context) {
    final controller = ProfileController.to;
    final accent = glassAccent ?? TenantBrandService.to.primaryColor;
    final hasBottom = bottom != null;
    final greetingSize = hasBottom ? 16.sp : 18.sp;
    final subtitleSize = hasBottom ? 11.sp : 11.5.sp;
    final textScaler = MediaQuery.textScalerOf(context);
    final header = Row(
      crossAxisAlignment: CrossAxisAlignment.center,
      children: [
        if (brandTitle != null) ...[
          Expanded(child: brandTitle!),
          SizedBox(width: 8.w),
        ],
        Obx(() {
          final user = controller.userData;
          return GestureDetector(
            onTap: () {
              if (_isTrainer(controller)) {
                Get.toNamed(AppRoute.profileScreen);
              } else {
                Get.toNamed(AppRoute.userProfileScreen);
              }
            },
            child: Container(
              decoration: BoxDecoration(
                shape: BoxShape.circle,
                boxShadow: [
                  BoxShadow(
                    color: accent.withValues(alpha: 0.28),
                    blurRadius: 12,
                    offset: const Offset(0, 3),
                  ),
                ],
              ),
              child: CustomNetworkImage(
                key: ValueKey('${user?.profilePicture}_${user?.updatedAt}'),
                height: 44.r,
                width: 44.r,
                boxShape: BoxShape.circle,
                border: Border.all(
                  color: accent.withValues(alpha: 0.72),
                  width: 1.3,
                ),
                imageFile: controller.selectedProfilePicture,
                imageUrl: user?.profilePicture,
              ),
            ),
          );
        }),
        if (brandTitle == null) ...[
          SizedBox(width: 10.w),
          Expanded(
            child: Column(
              mainAxisSize: MainAxisSize.min,
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Obx(() {
                  return CustomText(
                    textAlign: TextAlign.start,
                    maxline: 1,
                    textOverflow: TextOverflow.ellipsis,
                    text: 'Hi ${controller.userData?.firstName?.isNotEmpty == true ? controller.userData!.firstName! : controller.userData?.preferredName?.isNotEmpty == true ? controller.userData!.preferredName! : "there"}!',
                    fontSize: greetingSize,
                    fontWeight: FontWeight.w400,
                  );
                }),
                Obx(() {
                  return CustomText(
                    top: 1.h,
                    text: _isTrainer(controller)
                        ? 'Let’s manage your clients.'
                        : 'Let’s crush today’s workout.',
                    textAlign: TextAlign.start,
                    maxline: 1,
                    textOverflow: TextOverflow.ellipsis,
                    fontSize: subtitleSize,
                    fontWeight: AppFontWeight.body,
                    color: const Color(0xFF6B7280),
                  );
                }),
              ],
            ),
          ),
        ] else
          SizedBox(width: 8.w),

        GestureDetector(
          behavior: HitTestBehavior.opaque,
          onTap: () => Get.toNamed(AppRoute.notificationsScreen),
          child: Obx(() {
            final unread = NotificationController.to.unreadCount;
            return Stack(
              clipBehavior: Clip.none,
              children: [
                Container(
                  padding: EdgeInsets.all(9.r),
                  decoration: P2PGlass.orb(),
                  child: Assets.icons.notification.svg(
                    height: 20.h,
                    width: 20.w,
                  ),
                ),
                if (unread > 0)
                  Positioned(
                    top: -2.h,
                    right: -2.w,
                    child: CustomContainer(
                      paddingHorizontal: unread > 9 ? 5.w : 0,
                      height: 16.r,
                      width: unread > 9 ? null : 16.r,
                      radiusAll: 10.r,
                      color: AppColors.error,
                      alignment: Alignment.center,
                      child: CustomText(
                        text: unread > 99 ? '99+' : '$unread',
                        fontSize: 9.sp,
                        fontWeight: AppFontWeight.section,
                        color: Colors.white,
                      ),
                    ),
                  ),
              ],
            );
          }),
        ),
      ],
    );
    return SliverAppBar(
      automaticallyImplyLeading: false,
      pinned: pinned,
      floating: true,
      snap: true,
      backgroundColor: Colors.transparent,
      scrolledUnderElevation: 0,
      shadowColor: Colors.transparent,
      surfaceTintColor: Colors.transparent,
      toolbarHeight: hasBottom
          ? (textScaler.scale(greetingSize) * 1.3 +
                  textScaler.scale(subtitleSize) * 1.3 +
                  9.h)
              .clamp(56.r, double.infinity)
              .toDouble()
          : kToolbarHeight,
      centerTitle: hasBottom ? false : null,
      titleSpacing: hasBottom ? 16.w : null,
      title: hasBottom ? header : null,
      flexibleSpace: hasBottom
          ? null
          : FlexibleSpaceBar(
              background: Padding(
                padding: EdgeInsets.fromLTRB(
                  16.w,
                  MediaQuery.paddingOf(context).top + 4.h,
                  16.w,
                  0,
                ),
                child: header,
              ),
            ),
      bottom: bottom,
    );
  }
}

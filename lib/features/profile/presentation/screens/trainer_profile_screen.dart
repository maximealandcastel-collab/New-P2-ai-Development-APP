import 'package:pler_to_pler_app/features/settings/presentation/account_surface.dart';
import 'package:pler_to_pler_app/features/profile/presentation/widgets/trainer_body_stats.dart';
import 'package:pler_to_pler_app/widgets/logout_dialog.dart';
import 'package:pler_to_pler_app/core/themes/brand_colors.dart';
import 'package:pler_to_pler_app/core/themes/app_typography.dart';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_screenutil/flutter_screenutil.dart';
import 'package:get/get.dart';
import 'package:pler_to_pler_app/core/extensions/app_extension.dart';
import 'package:pler_to_pler_app/core/routes/app_routes.dart';
import 'package:pler_to_pler_app/core/helpers/toast_message_helper.dart';
import 'package:pler_to_pler_app/features/bottom_nav_bar/presentation/controller/bottom_nav_bar_controller.dart';
import 'package:pler_to_pler_app/features/profile/presentation/controllers/profile_controller.dart';
import 'package:pler_to_pler_app/core/services/admin_mode_service.dart';
import 'package:pler_to_pler_app/features/profile/presentation/screens/user_profile_screen.dart';
import 'package:pler_to_pler_app/features/profile/presentation/screens/widgets/profile_flexible_background.dart';
import 'package:pler_to_pler_app/features/subscribe/data/models/trainer_details_model.dart';
import 'package:pler_to_pler_app/features/subscribe/presentation/screens/widgets/trainer_profile_shimmer.dart';
import 'package:pler_to_pler_app/widgets/widgets.dart';

class ProfileScreen extends StatelessWidget {
  const ProfileScreen({super.key});

  @override
  Widget build(BuildContext context) {
    // When admin is in User-mode toggle, show subscriber profile
    if (Get.isRegistered<AdminModeService>() &&
        AdminModeService.to.isAdmin &&
        AdminModeService.to.viewAsUser) {
      return const UserProfileScreen();
    }
    final controller = ProfileController.to;

    return Obx(() {
      final isLoading = controller.loadingState.isLoading;
      final trainer = controller.trainerData;

      return AccountInset(
        child: SliverScaffold(
          appBar: CustomSliverAppBar(
            safeArea: false,
            expandedHeight: 260.h,
            collapsedTitle: isLoading
                ? ''
                : trainer?.name ?? controller.userData?.fullName ?? '',
            foregroundColor: Colors.white,
            flexibleBackground: isLoading
                ? TrainerProfileShimmer.headerShimmer()
                : const ProfileFlexibleBackground(),
          ),
          bodyList: isLoading
              ? TrainerProfileShimmer.contentSlivers()
              : _buildSlivers(context, trainer, controller),
        ),
      );
    });
  }

  List<Widget> _buildSlivers(
    BuildContext context,
    TrainerDetailsModel? trainer,
    ProfileController controller,
  ) {
    final user = controller.userData;
    TrainerBodyStats currentStats() => TrainerBodyStats(
      gender: user?.gender,
      heightCm: user?.height,
      weightKg: user?.weight,
    );
    final summary = currentStats().summary;
    const accessCode = 'MAXP210';

    return [
      SizedBox(height: 14.h).asSliver,

      // ── Access Code Card ───────────────────────────────────────────────
      _AccessCodeCard(code: accessCode).asSliverWithPadding(horizontal: 18.w),
      SizedBox(height: 22.h).asSliver,

      // ── Business ─────────────────────────────────────────────
      _SectionHeader(title: 'Business').asSliver,
      SizedBox(height: 9.h).asSliver,
      _MenuSection(
        items: [
          _MenuItem(
            icon: Icons.attach_money_rounded,
            iconBg: BrandColors.of(context).soft,
            iconColor: BrandColors.of(context).dark,
            title: 'Earnings & Payouts',
            subtitle: 'Balance and transfers',
            onTap: () => Get.toNamed(AppRoute.earningsScreen),
          ),
          _MenuItem(
            icon: Icons.people_alt_rounded,
            iconBg: BrandColors.of(context).soft,
            iconColor: BrandColors.of(context).dark,
            title: 'Clients',
            subtitle: 'Roster and progress',
            // clientDetailsScreen is a single-client detail route whose binding
            // requires a ClientInvoiceModel argument; opening it with none threw
            // a TypeError. The clients *list* is the Clients tab.
            onTap: () {
              Get.until(
                (route) => route.settings.name == AppRoute.bottonNavBar,
              );
              final nav = BottomNavBarController.to;
              final clients = nav.clientsTabIndex;
              if (clients >= 0) nav.onChange(clients);
            },
          ),
          _MenuItem(
            icon: Icons.calendar_today_rounded,
            iconBg: BrandColors.of(context).soft,
            iconColor: BrandColors.of(context).primary,
            title: 'Sessions & Packages',
            subtitle: 'Manage your offerings',
            onTap: () => Get.toNamed(AppRoute.paymentRequestScreen),
          ),
          _MenuItem(
            icon: Icons.play_circle_filled_rounded,
            iconBg: BrandColors.of(context).soft,
            iconColor: BrandColors.of(context).dark,
            title: 'Library',
            subtitle: 'Videos and uploads',
            onTap: () => Get.toNamed(AppRoute.createContentScreen),
          ),
          _MenuItem(
            icon: Icons.smart_toy_rounded,
            iconBg: BrandColors.of(context).soft,
            iconColor: BrandColors.of(context).dark,
            title: 'AI coaching',
            subtitle: 'Coach and video chat settings',

            onTap: () => Get.toNamed(AppRoute.aiVideoChatConnectScreen),
          ),
          _MenuItem(
            icon: Icons.trending_up_rounded,
            iconBg: BrandColors.of(context).soft,
            iconColor: BrandColors.of(context).dark,
            title: 'Performance Analytics',
            subtitle: 'Trends and insights',
            badge: 'Coming soon',
            onTap: () => Get.snackbar(
              'Performance Analytics',
              'Performance analytics are not available yet.',
              snackPosition: SnackPosition.BOTTOM,
            ),
          ),
          _MenuItem(
            icon: Icons.receipt_long_rounded,
            iconBg: BrandColors.of(context).soft,
            iconColor: BrandColors.of(context).primary,
            title: 'Invoices & Statements',
            subtitle: 'Billing history',
            onTap: () => Get.toNamed(AppRoute.invoicesScreen),
          ),
        ],
      ).asSliverWithPadding(horizontal: 18.w),
      SizedBox(height: 22.h).asSliver,

      // ── Account & Support ──────────────────────────────────────────────
      _SectionHeader(title: 'Account & Support').asSliver,
      SizedBox(height: 9.h).asSliver,
      _MenuSection(
        items: [
          _MenuItem(
            icon: Icons.person_rounded,
            iconBg: BrandColors.of(context).soft,
            iconColor: BrandColors.of(context).dark,
            title: 'Profile & Trainer Info',
            subtitle: 'Bio and specialties',
            badge: 'Complete',
            onTap: () => Get.toNamed(AppRoute.profileInformationScreen),
          ),
          _MenuItem(
            icon: Icons.straighten_rounded,
            iconBg: BrandColors.of(context).soft,
            iconColor: BrandColors.of(context).primary,
            title: 'Body Stats',
            subtitle: summary.isEmpty ? 'Add your physical profile' : summary,
            onTap: () => Get.to(() => _BodyEditor(currentStats(), controller)),
          ),
          _MenuItem(
            icon: Icons.settings_rounded,
            iconBg: BrandColors.of(context).soft,
            iconColor: BrandColors.of(context).dark,
            title: 'Account & Settings',
            subtitle: 'Preferences and security',
            onTap: () => Get.toNamed(AppRoute.settingsScreen),
          ),
          _MenuItem(
            icon: Icons.headset_mic_rounded,
            iconBg: BrandColors.of(context).soft,
            iconColor: BrandColors.of(context).primary,
            title: 'Admin Support',
            subtitle: 'Contact our team',
            badge: 'Contact',
            onTap: () => Get.toNamed(AppRoute.adminSupportScreen),
          ),
        ],
      ).asSliverWithPadding(horizontal: 18.w),
      SizedBox(height: 22.h).asSliver,

      // ── Quick Actions ──────────────────────────────────────────────────
      _SectionHeader(title: 'Quick Actions').asSliver,
      SizedBox(height: 9.h).asSliver,
      _MenuSection(
        items: [
          _MenuItem(
            icon: Icons.edit_rounded,
            iconBg: BrandColors.of(context).soft,
            iconColor: BrandColors.of(context).dark,
            title: 'Edit Profile',
            subtitle: 'Update your photo and details',
            onTap: () => Get.toNamed(AppRoute.profileInformationScreen),
          ),
          _MenuItem(
            icon: Icons.lock_rounded,
            iconBg: BrandColors.of(context).soft,
            iconColor: BrandColors.of(context).dark,
            title: 'Change Password',
            subtitle: 'Update your account password',
            onTap: () => Get.toNamed(AppRoute.changePasswordScreen),
          ),
          _MenuItem(
            icon: Icons.logout_rounded,
            iconBg: BrandColors.of(context).soft,
            iconColor: const Color(0xFFE11D48),
            title: 'Logout',
            subtitle: 'Sign out of your account',
            onTap: () => showLogoutDialog(context),
          ),
        ],
      ).asSliverWithPadding(horizontal: 18.w),
      SizedBox(height: 48.h).asSliver,
    ];
  }
}

// ── Access Code Card ───────────────────────────────────────────────────────

class _AccessCodeCard extends StatelessWidget {
  final String code;
  const _AccessCodeCard({required this.code});

  @override
  Widget build(BuildContext context) {
    final b = BrandColors.of(context);
    return Material(
      color: b.soft,
      borderRadius: BorderRadius.circular(18),
      child: InkWell(
        borderRadius: BorderRadius.circular(18),
        onTap: () async {
          await Clipboard.setData(ClipboardData(text: code));
          ToastMessageHelper.show('Code copied');
        },
        child: Padding(
          padding: const EdgeInsets.symmetric(horizontal: 18, vertical: 14),
          child: Row(
            children: [
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      'ACCESS CODE',
                      style: TextStyle(
                        fontSize: 11,
                        letterSpacing: 1.3,
                        color: b.dark,
                        fontWeight: FontWeight.w600,
                      ),
                    ),
                    const SizedBox(height: 4),
                    Text(
                      code,
                      style: const TextStyle(
                        fontSize: 20,
                        fontWeight: FontWeight.w600,
                        letterSpacing: 1,
                      ),
                    ),
                  ],
                ),
              ),
              Icon(Icons.copy_rounded, size: 17, color: b.dark),
              const SizedBox(width: 6),
              Text(
                'Copy',
                style: TextStyle(color: b.dark, fontWeight: FontWeight.w600),
              ),
            ],
          ),
        ),
      ),
    );
  }
}

class _SectionHeader extends StatelessWidget {
  final String title;
  const _SectionHeader({required this.title});

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: EdgeInsets.symmetric(horizontal: 18.w),
      child: Text(
        title,
        style: TextStyle(
          fontSize: 18.sp,
          fontWeight: FontWeight.w600,
          color: const Color(0xFF20232B),
        ),
      ),
    );
  }
}

// ── Menu Section ───────────────────────────────────────────────────────────

class _MenuSection extends StatelessWidget {
  final List<_MenuItem> items;
  const _MenuSection({required this.items});

  @override
  Widget build(BuildContext context) {
    return Container(
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.circular(17.r),
        border: Border.all(color: const Color(0xFFEDEEF1)),
      ),
      clipBehavior: Clip.antiAlias,
      child: Column(
        children: items.asMap().entries.map((e) {
          final isLast = e.key == items.length - 1;
          return _MenuTile(item: e.value, isLast: isLast);
        }).toList(),
      ),
    );
  }
}

class _MenuTile extends StatelessWidget {
  final _MenuItem item;
  final bool isLast;
  const _MenuTile({required this.item, required this.isLast});

  @override
  Widget build(BuildContext context) {
    return Material(
      color: Colors.transparent,
      child: InkWell(
        onTap: item.onTap,
        child: Column(
          children: [
            ConstrainedBox(
              constraints: BoxConstraints(minHeight: 66),
              child: Padding(
                padding: EdgeInsets.symmetric(horizontal: 12.w, vertical: 9.h),
                child: Row(
                  children: [
                    Container(
                      width: 34.r,
                      height: 34.r,
                      decoration: BoxDecoration(
                        color: item.iconBg,
                        borderRadius: BorderRadius.circular(10.r),
                      ),
                      child: Icon(
                        item.icon,
                        color: item.iconColor,
                        size: 18.sp,
                      ),
                    ),
                    SizedBox(width: 11.w),
                    Expanded(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Text(
                            item.title,
                            maxLines: 2,
                            overflow: TextOverflow.ellipsis,
                            style: TextStyle(
                              fontSize: 14.sp,
                              fontWeight: AppFontWeight.label,
                              color: const Color(0xFF20232B),
                              height: 1.2,
                            ),
                          ),
                          SizedBox(height: 2.h),
                          Text(
                            item.subtitle,
                            maxLines: 2,
                            overflow: TextOverflow.ellipsis,
                            style: TextStyle(
                              fontSize: 12.sp,
                              fontWeight: AppFontWeight.body,
                              color: const Color(0xFF646975),
                              height: 1.3,
                            ),
                          ),
                        ],
                      ),
                    ),
                    if (item.badge != null &&
                        MediaQuery.sizeOf(context).width >= 375 &&
                        MediaQuery.textScalerOf(context).scale(10) <= 12) ...[
                      SizedBox(width: 5.w),
                      Container(
                        padding: EdgeInsets.symmetric(
                          horizontal: 7.w,
                          vertical: 3.h,
                        ),
                        decoration: BoxDecoration(
                          color: BrandColors.of(context).soft,
                          borderRadius: BorderRadius.circular(20.r),
                        ),
                        child: Text(
                          item.badge!,
                          maxLines: 1,
                          style: TextStyle(
                            fontSize: 9.sp,
                            fontWeight: AppFontWeight.label,
                            color: BrandColors.of(context).primary,
                          ),
                        ),
                      ),
                    ],
                    SizedBox(width: 4.w),
                    Icon(
                      Icons.chevron_right_rounded,
                      size: 18.sp,
                      color: const Color(0xFFB7BBC4),
                    ),
                  ],
                ),
              ),
            ),
            if (!isLast)
              Divider(
                height: 1,
                thickness: 1,
                indent: 57.w,
                color: const Color(0xFFF0F1F4),
              ),
          ],
        ),
      ),
    );
  }
}

class _MenuItem {
  final IconData icon;
  final Color iconBg, iconColor;
  final String title, subtitle;
  final String? badge;
  final VoidCallback onTap;
  const _MenuItem({
    required this.icon,
    required this.iconBg,
    required this.iconColor,
    required this.title,
    required this.subtitle,
    this.badge,
    required this.onTap,
  });
}

class _BodyEditor extends StatefulWidget {
  const _BodyEditor(this.stats, this.controller);
  final TrainerBodyStats stats;
  final ProfileController controller;

  @override
  State<_BodyEditor> createState() => _BodyEditorState();
}

class _BodyEditorState extends State<_BodyEditor> {
  @override
  Widget build(BuildContext context) => Obx(() {
    final busy = widget.controller.updateLoadingState.isLoading;
    return PopScope(
      canPop: !busy,
      child: Scaffold(
        backgroundColor: const Color(0xfff5f5f7),
        appBar: AppBar(title: const Text('Body Stats')),
        body: SafeArea(
          child: SingleChildScrollView(
            padding: const EdgeInsets.all(22),
            child: Center(
              child: ConstrainedBox(
                constraints: const BoxConstraints(maxWidth: 520),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.stretch,
                  children: [
                    const Text(
                      'Your Physical Profile',
                      style: TextStyle(
                        fontSize: 28,
                        fontWeight: FontWeight.w800,
                        color: Color(0xff111827),
                      ),
                    ),
                    const SizedBox(height: 24),
                    IgnorePointer(
                      ignoring: busy,
                      child: TrainerBodyFields(
                        stats: widget.stats,
                        onChanged: () => setState(() {}),
                      ),
                    ),
                    const SizedBox(height: 28),
                    FilledButton(
                      style: FilledButton.styleFrom(
                        backgroundColor: TrainerBodyFields.orange,
                        foregroundColor: Colors.white,
                        minimumSize: const Size(0, 56),
                      ),
                      onPressed: busy
                          ? null
                          : () => widget.controller.updateProfile(
                              updates: widget.stats.toProfile(),
                            ),
                      child: Text(busy ? 'Saving…' : 'Save changes'),
                    ),
                  ],
                ),
              ),
            ),
          ),
        ),
      ),
    );
  });
}

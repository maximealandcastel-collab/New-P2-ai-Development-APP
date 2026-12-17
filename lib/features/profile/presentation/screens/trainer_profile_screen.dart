import 'package:pler_to_pler_app/features/settings/presentation/account_surface.dart';
import 'package:pler_to_pler_app/features/profile/presentation/widgets/trainer_body_stats.dart';
import 'package:pler_to_pler_app/widgets/logout_dialog.dart';
import 'package:pler_to_pler_app/core/themes/brand_colors.dart';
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

      final name = trainer?.name?.trim() ?? '';
      return AccountInset(
        child: Scaffold(
          backgroundColor: Colors.white,
          body: SafeArea(
            child: CustomScrollView(
              slivers: [
                SliverLayoutBuilder(
                  builder: (context, geometry) => SliverAppBar(
                    primary: false,
                    pinned: true,
                    centerTitle: true,
                    automaticallyImplyLeading: false,
                    backgroundColor: Colors.white,
                    surfaceTintColor: Colors.transparent,
                    elevation: 0,
                    scrolledUnderElevation: 0,
                    leading: IconButton(
                      tooltip: 'Back',
                      onPressed: () => Navigator.maybePop(context),
                      icon: const Icon(
                        Icons.arrow_back_ios_new_rounded,
                        size: 19,
                        color: _ink,
                      ),
                    ),
                    title: Text(
                      geometry.scrollOffset < 235.h || name.isEmpty
                          ? 'Trainer Profile'
                          : name,
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                      style: _type(19, bold: true),
                    ),
                  ),
                ),
                SliverToBoxAdapter(
                  child: SizedBox(
                    height:
                        260.h + MediaQuery.textScalerOf(context).scale(21) - 21,
                    child: isLoading
                        ? TrainerProfileShimmer.headerShimmer()
                        : const ProfileFlexibleBackground(),
                  ),
                ),
                if (isLoading)
                  ...TrainerProfileShimmer.contentSlivers()
                else
                  ..._buildSlivers(context, trainer, controller),
              ],
            ),
          ),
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
      SizedBox(height: 6).asSliver,

      // ── Access Code Card ───────────────────────────────────────────────
      _AccessCodeCard(code: accessCode).asSliverWithPadding(horizontal: 12),
      SizedBox(height: 18).asSliver,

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
      ).asSliverWithPadding(horizontal: 12),
      SizedBox(height: 18).asSliver,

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

            onTap: () => Get.toNamed(AppRoute.adminSupportScreen),
          ),
        ],
      ).asSliverWithPadding(horizontal: 12),
      SizedBox(height: 18).asSliver,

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
      ).asSliverWithPadding(horizontal: 12),
      SizedBox(height: 48.h).asSliver,
    ];
  }
}

// ── Access Code Card ───────────────────────────────────────────────────────

const _ink = Color(0xff141621),
    _muted = Color(0xff555865),
    _orange = Color(0xffff7200);
TextStyle _type(double size, {bool bold = false, Color color = _ink}) =>
    TextStyle(
      inherit: false,
      fontFamily: 'P2PIntro',
      fontSize: size,
      fontWeight: bold ? FontWeight.w700 : FontWeight.w400,
      letterSpacing: -.25,
      height: 1.28,
      color: color,
    );

class _AccessCodeCard extends StatelessWidget {
  final String code;
  const _AccessCodeCard({required this.code});
  @override
  Widget build(BuildContext context) => Material(
    borderRadius: BorderRadius.circular(16),
    clipBehavior: Clip.antiAlias,
    color: Colors.white,
    child: Ink(
      decoration: BoxDecoration(
        gradient: const LinearGradient(
          colors: [Color(0xfffffaf6), Color(0xffffe6cd)],
        ),
        borderRadius: BorderRadius.circular(16),
        border: Border.all(color: const Color(0xffffd6af)),
      ),
      child: InkWell(
        onTap: () async {
          await Clipboard.setData(ClipboardData(text: code));
          ToastMessageHelper.show('Code copied');
        },
        child: Padding(
          padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 13),
          child: Row(
            children: [
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text('Access code', style: _type(12, color: _muted)),
                    const SizedBox(height: 3),
                    Text(code, style: _type(17, bold: true)),
                  ],
                ),
              ),
              const Icon(
                Icons.copy_rounded,
                color: Color(0xffaf4500),
                size: 17,
              ),
              const SizedBox(width: 6),
              Text(
                'Copy',
                style: _type(13, bold: true, color: const Color(0xffaf4500)),
              ),
            ],
          ),
        ),
      ),
    ),
  );
}

class _SectionHeader extends StatelessWidget {
  final String title;
  const _SectionHeader({required this.title});
  @override
  Widget build(BuildContext context) => Padding(
    padding: const EdgeInsets.symmetric(horizontal: 17),
    child: Text(title, style: _type(16, bold: true)),
  );
}

class _MenuSection extends StatelessWidget {
  final List<_MenuItem> items;
  const _MenuSection({required this.items});
  @override
  Widget build(BuildContext context) => Container(
    padding: const EdgeInsets.all(1),
    decoration: BoxDecoration(
      borderRadius: BorderRadius.circular(16),
      gradient: const LinearGradient(colors: [_ink, _orange]),
    ),
    child: Material(
      color: Colors.white,
      clipBehavior: Clip.antiAlias,
      borderRadius: BorderRadius.circular(15),
      child: Column(
        children: [
          for (final item in items) ...[
            if (item != items.first)
              const Divider(
                height: 1,
                indent: 59,
                endIndent: 13,
                color: Color(0xffe6e5e4),
              ),
            InkWell(
              onTap: item.onTap,
              child: Padding(
                padding: const EdgeInsets.symmetric(
                  horizontal: 11,
                  vertical: 9,
                ),
                child: Row(
                  children: [
                    Container(
                      width: 38,
                      height: 34,
                      decoration: BoxDecoration(
                        color: item.iconBg,
                        borderRadius: BorderRadius.circular(10),
                      ),
                      child: Icon(item.icon, color: item.iconColor, size: 21),
                    ),
                    const SizedBox(width: 10),
                    Expanded(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Text(item.title, style: _type(14.5, bold: true)),
                          const SizedBox(height: 2),
                          Wrap(
                            spacing: 7,
                            runSpacing: 2,
                            crossAxisAlignment: WrapCrossAlignment.center,
                            children: [
                              Text(
                                item.subtitle,
                                style: _type(12.5, color: _muted),
                              ),
                              if (item.badge != null)
                                Text(
                                  item.badge!,
                                  style: _type(
                                    11,
                                    color: const Color(0xffaa4200),
                                  ),
                                ),
                            ],
                          ),
                        ],
                      ),
                    ),
                    const SizedBox(width: 5),
                    const Icon(
                      Icons.arrow_forward_ios_rounded,
                      size: 14,
                      color: _orange,
                    ),
                  ],
                ),
              ),
            ),
          ],
        ],
      ),
    ),
  );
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
                        fontSize: 22,
                        fontWeight: FontWeight.w500,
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

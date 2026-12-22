import 'package:pler_to_pler_app/widgets/pearl_scaffold.dart';
import 'package:pler_to_pler_app/core/themes/p2p_design_tokens.dart';
import 'package:pler_to_pler_app/widgets/account_summary.dart';
import 'package:pler_to_pler_app/features/settings/presentation/account_surface.dart';
import 'package:pler_to_pler_app/features/profile/presentation/widgets/trainer_body_stats.dart';
import 'package:pler_to_pler_app/widgets/logout_dialog.dart';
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
  const ProfileScreen({super.key, this.menuClients});
  final VoidCallback? menuClients;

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

      if (menuClients != null) {
        return CustomScrollView(slivers: [
          if (isLoading) ...TrainerProfileShimmer.contentSlivers()
          else ..._buildSlivers(context, trainer, controller),
        ]);
      }
      final name = trainer?.name?.trim() ?? '';
      return AccountInset(
        child: PearlScaffold(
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
                        color: AccountSummary.ink,
                      ),
                    ),
                    title: Text(
                      geometry.scrollOffset < 235.h || name.isEmpty
                          ? 'Trainer Profile'
                          : name,
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                      style: AccountSummary.of(context).style(19, true),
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
    final menu = AccountSummary.of(context);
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
      menu
          .panel([
            menu.line(
              'Access code',
              accessCode,
              Icons.key_outlined,
              () async {
                await Clipboard.setData(const ClipboardData(text: accessCode));
                ToastMessageHelper.show('Code copied');
              },
              heading: true,
              trailing: Container(
                padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 6),
                decoration: P2PAccentPill.decoration(radius: 24),
                child: Row(mainAxisSize: MainAxisSize.min, children: [
                  const Icon(Icons.copy_rounded, color: Colors.white, size: 16),
                  const SizedBox(width: 5),
                  Text('Copy', style: menu.style(12, true, Colors.white)),
                ]),
              ),
            ),
          ])
          .asSliverWithPadding(horizontal: 9),
      menu
          .panel([
            menu.line(
              'Business',
              'Clients, sessions and earnings',
              Icons.business_center_outlined,
              null,
              heading: true,
            ),
            menu.line(
              'Earnings & Payouts',
              'Balance and transfers',
              Icons.attach_money_rounded,
              () => Get.toNamed(AppRoute.earningsScreen),
            ),
            menu.line(
              'Clients',
              'Roster and progress',
              Icons.people_alt_rounded,
              // clientDetailsScreen is a single-client detail route whose binding
              // requires a ClientInvoiceModel argument; opening it with none threw
              // a TypeError. The clients *list* is the Clients tab.
              () {
                if (menuClients != null) {
                  menuClients!();
                  return;
                }
                Get.until(
                  (route) => route.settings.name == AppRoute.bottonNavBar,
                );
                final nav = BottomNavBarController.to;
                final clients = nav.clientsTabIndex;
                if (clients >= 0) nav.onChange(clients);
              },
            ),
            menu.line(
              'Sessions & Packages',
              'Manage your offerings',
              Icons.calendar_today_rounded,
              () => Get.toNamed(AppRoute.paymentRequestScreen),
            ),
            menu.line(
              'Library',
              'Videos and uploads',
              Icons.play_circle_filled_rounded,
              () => Get.toNamed(AppRoute.createContentScreen),
            ),
            menu.line(
              'AI coaching',
              'Coach and video chat settings',
              Icons.smart_toy_rounded,

              () => Get.toNamed(AppRoute.aiVideoChatConnectScreen),
            ),
            menu.line(
              'Performance Analytics',
              'Trends and insights · Coming soon',
              Icons.trending_up_rounded,
              () => Get.snackbar(
                'Performance Analytics',
                'Performance analytics are not available yet.',
                snackPosition: SnackPosition.BOTTOM,
              ),
            ),
            menu.line(
              'Invoices & Statements',
              'Billing history',
              Icons.receipt_long_rounded,
              () => Get.toNamed(AppRoute.invoicesScreen),
            ),
          ])
          .asSliverWithPadding(horizontal: 9),
      menu
          .panel([
            menu.line(
              'Account & Support',
              'Your profile and preferences',
              Icons.person_outline,
              null,
              heading: true,
            ),
            menu.line(
              'Profile & Trainer Info',
              'Bio and specialties',
              Icons.person_rounded,

              () => Get.toNamed(AppRoute.profileInformationScreen),
            ),
            menu.line(
              'Body Stats',
              summary.isEmpty ? 'Add your physical profile' : summary,
              Icons.straighten_rounded,
              () => Get.to(() => _BodyEditor(currentStats(), controller)),
            ),
            menu.line(
              'Account & Settings',
              'Preferences and security',
              Icons.settings_rounded,
              () => Get.toNamed(AppRoute.settingsScreen),
            ),
            menu.line(
              'Admin Support',
              'Contact our team',
              Icons.headset_mic_rounded,

              () => Get.toNamed(AppRoute.adminSupportScreen),
            ),
          ])
          .asSliverWithPadding(horizontal: 9),
      menu
          .panel([
            menu.line(
              'Quick Actions',
              'Account shortcuts',
              Icons.bolt_outlined,
              null,
              heading: true,
            ),
            menu.line(
              'Edit Profile',
              'Update your photo and details',
              Icons.edit_rounded,
              () => Get.toNamed(AppRoute.profileInformationScreen),
            ),
            menu.line(
              'Change Password',
              'Update your account password',
              Icons.lock_rounded,
              () => Get.toNamed(AppRoute.changePasswordScreen),
            ),
            menu.line(
              'Logout',
              'Sign out of your account',
              Icons.logout_rounded,
              () => showLogoutDialog(context),
            ),
          ])
          .asSliverWithPadding(horizontal: 9),
      SizedBox(height: 48.h).asSliver,
    ];
  }
}

// ── Access Code Card ───────────────────────────────────────────────────────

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
      child: PearlScaffold(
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

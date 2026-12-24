import 'package:pler_to_pler_app/widgets/pearl_scaffold.dart';
import 'package:pler_to_pler_app/core/themes/p2p_design_tokens.dart';
import 'package:pler_to_pler_app/widgets/account_summary.dart';
import 'package:pler_to_pler_app/widgets/custom_network_image.dart';
import 'package:pler_to_pler_app/features/settings/presentation/account_surface.dart';
import 'package:pler_to_pler_app/widgets/logout_dialog.dart';

import 'package:flutter/material.dart';
import 'package:flutter_screenutil/flutter_screenutil.dart';
import 'package:pler_to_pler_app/core/themes/brand_colors.dart';
import 'package:pler_to_pler_app/core/themes/app_typography.dart';
import 'package:get/get.dart';
import 'package:pler_to_pler_app/core/routes/app_routes.dart';
import 'package:pler_to_pler_app/features/settings/presentation/children/account_details_screen.dart';
import 'package:pler_to_pler_app/features/settings/presentation/children/earnings_screen.dart';
import 'package:pler_to_pler_app/features/settings/presentation/children/invoices_screen.dart';
import 'package:pler_to_pler_app/core/helpers/toast_message_helper.dart';
import 'package:pler_to_pler_app/features/authentication/presentation/controllers/login_controller.dart';
import 'package:pler_to_pler_app/features/profile/presentation/controllers/profile_controller.dart';
import 'package:pler_to_pler_app/features/privacy/presentation/screens/legal_privacy_screen.dart';
import 'package:pler_to_pler_app/features/settings/presentation/widgets/confirmation_dialog.dart';

class SettingsScreen extends StatefulWidget {
  const SettingsScreen({super.key, this.embedded = false});
  final bool embedded;

  @override
  State<SettingsScreen> createState() => _SettingsScreenState();
}

class _SettingsScreenState extends State<SettingsScreen> {
  void _showLogoutDialog() => showLogoutDialog(context);

  void _showDeleteAccountDialog() {
    Get.dialog(
      ConfirmationDialog(
        icon: Icons.person_off,
        title: "Delete your account?",
        description:
            "Your account will be closed and sign-in disabled. Data is removed or retained according to our Privacy Policy. Deleting your account does not cancel Apple or Google subscriptions; cancel them in your device subscription settings.",
        confirmLabel: "Delete account",
        isDeleteAction: true,
        showCancel: true,
        // Was Get.back() only. The whole chain below already existed —
        // AuthService.deleteAccount -> AuthRepository -> DELETE
        // /api/v1/auth/account-delete, and that route is live on the backend —
        // but LoginController.deleteAccount() short-circuited to logout(), so
        // this button signed the user out and left the account intact.
        //
        // The failure path matters more than usual here: if the delete fails,
        // the user must be told, not quietly signed out believing their data is
        // gone. Apple has also required working account deletion since 2022, so
        // a no-op here is a store-review risk as well as a trust one.
        onConfirm: () async {
          Get.back();
          try {
            await LoginController.to.deleteAccount();
          } catch (e) {
            ToastMessageHelper.show(
              e.toString().replaceFirst('Exception: ', ''),
            );
          }
        },
      ),
    );
  }

  void profile() => Get.toNamed(AppRoute.profileInformationScreen);
  void alerts() => Get.toNamed(AppRoute.notificationsScreen);

  Widget identity(AccountSummary menu) {
    final u = ProfileController.to.userData;
    final name = [u?.firstName, u?.lastName]
        .whereType<String>()
        .map((v) => v.trim())
        .where((v) => v.isNotEmpty)
        .join(' ');
    final preferred = u?.preferredName?.trim() ?? '';
    final photo = u?.profilePicture;
    return menu.panel([
      menu.line(
        preferred.isEmpty ? (name.isEmpty ? 'My profile' : name) : preferred,
        u?.email ?? '',
        Icons.person_outline,
        profile,
        heading: true,
        leading: Container(
          width: 62,
          height: 62,
          clipBehavior: Clip.antiAlias,
          decoration: BoxDecoration(
            shape: BoxShape.circle,
            color: menu.tint,
            border: Border.all(color: menu.brand, width: 1.5),
          ),
          padding: const EdgeInsets.all(1.5),
          child: photo == null || photo.trim().isEmpty
              ? Icon(Icons.person_outline, color: menu.brand)
              : CustomNetworkImage(
                  imageUrl: photo,
                  width: 59,
                  height: 59,
                  boxShape: BoxShape.circle,
                  fit: BoxFit.cover,
                ),
        ),
      ),
    ]);
  }

  @override
  Widget build(BuildContext context) {
    final menu = AccountSummary.of(context);
    final locale = View.of(context).platformDispatcher.locale;
    final region = locale.countryCode;
    final hasProfile = Get.isRegistered<ProfileController>();
    void device() => showModalBottomSheet<void>(
      context: context,
      builder: (_) => const SafeArea(
        child: Padding(
          padding: EdgeInsets.all(24),
          child: Text(
            'Language and region follow your device settings. Open Settings on your device to change them.',
            style: TextStyle(fontSize: 16, height: 1.5),
          ),
        ),
      ),
    );
    final page = PearlScaffold(
        backgroundColor: Colors.white,
        body: SafeArea(
          child: Column(
            children: [
              if (!widget.embedded) Padding(
                padding: const EdgeInsets.fromLTRB(12, 4, 12, 6),
                child: Row(
                  children: [
                    menu.circle(
                      Icons.arrow_back_ios_new_rounded,
                      'Back',
                      () => Get.back(),
                    ),
                    Expanded(
                      child: Center(
                        child: Text('Settings', style: menu.style(21, true)),
                      ),
                    ),
                    menu.circle(
                      Icons.notifications_none_rounded,
                      'Notifications',
                      alerts,
                    ),
                  ],
                ),
              ),
              Expanded(
                child: ListView(
                  padding: const EdgeInsets.fromLTRB(9, 3, 9, 20),
                  children: [
                    if (hasProfile) Obx(() => identity(menu)),
                    menu.panel([
                      menu.line(
                        'Account',
                        'Manage your personal information',
                        Icons.person_outline,
                        profile,
                        heading: true,
                        trailing: Container(
                          padding: const EdgeInsets.symmetric(
                            horizontal: 10,
                            vertical: 5,
                          ),
                          decoration: P2PAccentPill.decoration(radius: 24),
                          child: Row(
                            mainAxisSize: MainAxisSize.min,
                            children: [
                              Icon(
                                Icons.edit_outlined,
                                size: 14,
                                color: Colors.white,
                              ),
                              Text(
                                ' Edit',
                                style: menu.style(12, true, Colors.white),
                              ),
                            ],
                          ),
                        ),
                      ),
                      if (hasProfile)
                        Obx(
                          () => menu.line(
                            'Email',
                            ProfileController.to.userData?.email ??
                                'Account email',
                            Icons.mail_outline,
                            profile,
                          ),
                        ),
                      menu.line(
                        'Password',
                        'Update your password',
                        Icons.lock_outline,
                        () => Get.toNamed(AppRoute.changePasswordScreen),
                      ),
                      menu.line(
                        'Personal Details',
                        'Name, phone, and profile information',
                        Icons.badge_outlined,
                        profile,
                      ),
                    ]),
                    menu.panel([
                      menu.line(
                        'App',
                        'Preferences and app experience',
                        Icons.settings_outlined,
                        null,
                        heading: true,
                      ),
                      menu.line(
                        'App Preferences',
                        'Account details and access',
                        Icons.phone_iphone_outlined,
                        () => Get.to(() => const AccountDetailsScreen()),
                      ),
                      menu.line(
                        'Workout & Health Preferences',
                        'Fitness goals and body measurements',
                        Icons.tune_rounded,
                        profile,
                      ),
                    ]),
                    menu.panel([
                      menu.line(
                        'Language & Region',
                        'Based on your device settings',
                        Icons.language,
                        null,
                        heading: true,
                      ),
                      menu.line(
                        'Language',
                        locale.languageCode == 'en'
                            ? 'English'
                            : locale.toLanguageTag(),
                        Icons.language,
                        device,
                      ),
                      menu.line(
                        'Region',
                        region == 'US'
                            ? 'United States'
                            : region ?? 'Device default',
                        Icons.location_on_outlined,
                        device,
                      ),
                      menu.line(
                        'Units',
                        'View height and weight in your profile',
                        Icons.straighten,
                        profile,
                      ),
                    ]),
                    menu.panel([
                      menu.line(
                        'Notifications',
                        'View your alerts',
                        Icons.notifications_none_rounded,
                        alerts,
                        heading: true,
                      ),
                    ]),
                    menu.panel([
                      menu.line(
                        'Payments & Security',
                        'Earnings, payouts, and account security',
                        Icons.account_balance_wallet_outlined,
                        null,
                        heading: true,
                      ),
                      if (LoginController.to.isTrainer())
                        menu.line(
                          'Earnings',
                          'Balance, payouts, and transfer history',
                          Icons.attach_money,
                          () => Get.to(() => const EarningsScreen()),
                        )
                      else
                        menu.line(
                          'Refill balance',
                          'Add funds for in-app purchases',
                          Icons.add_card_outlined,
                          () => Get.defaultDialog<void>(
                            title: 'Refill balance',
                            middleText: 'Balance refills are currently unavailable.',
                            textConfirm: 'Done',
                            onConfirm: () => Get.back<void>(),
                          ),
                        ),
                      menu.line(
                        'Connect Watch',
                        'Pair a device and sync your activity',
                        Icons.watch_outlined,
                        () => Get.toNamed(AppRoute.manageDevicesScreen),
                      ),
                      menu.line(
                        'Invoices',
                        'View your received and pending invoices',
                        Icons.receipt_long_outlined,
                        () => Get.to(() => const InvoicesScreen()),
                      ),
                      menu.line(
                        'Privacy & Security',
                        'Policies, terms, and account access',
                        Icons.shield_outlined,
                        () => setState(() => expanded = !expanded),
                        trailing: Icon(
                          expanded ? Icons.expand_less : Icons.expand_more,
                          color: menu.brand,
                        ),
                      ),
                      if (expanded) ...[
                        menu.line(
                          'Privacy Policy',
                          'How we use your data',
                          Icons.description_outlined,
                          () => Get.toNamed(
                            AppRoute.privacyPolicyScreen,
                            arguments: const {
                              'title': 'Privacy Policy',
                              'key': 'privacy',
                            },
                          ),
                        ),
                        menu.line(
                          'Terms of Service',
                          'Rules for using P2P',
                          Icons.article_outlined,
                          () => Get.to(
                            () => const LegalPrivacyScreen(
                              initialDocument: LegalDocument.terms,
                            ),
                          ),
                        ),
                        _SettingsRow(
                          title: 'Delete my account',
                          subtitle: 'Permanently delete your account',
                          icon: Icons.delete_outline_rounded,
                          color: const Color(0xFFE45252),
                          onTap: _showDeleteAccountDialog,
                        ),
                      ],
                    ]),
                    Row(
                      children: [
                        Expanded(
                          flex: 3,
                          child: OutlinedButton.icon(
                            style: OutlinedButton.styleFrom(
                              backgroundColor: menu.brand,
                              foregroundColor: Colors.white,
                              side: BorderSide(color: menu.brand),
                            ),
                            onPressed: _showLogoutDialog,
                            icon: const Icon(Icons.logout, size: 18),
                            label: Text(
                              'Log Out',
                              style: menu.style(12, true, Colors.white),
                            ),
                          ),
                        ),
                        Expanded(
                          flex: 2,
                          child: Text(
                            'App Version 5.1.0',
                            textAlign: TextAlign.end,
                            style: menu.style(
                              10.5,
                              false,
                              AccountSummary.muted,
                            ),
                          ),
                        ),
                      ],
                    ),
                  ],
                ),
              ),
            ],
          ),
        ),
      );
    return widget.embedded ? page : AccountInset(child: page);
  }

  bool expanded = false;
}

class _SettingsRow extends StatelessWidget {
  const _SettingsRow({
    required this.title,
    required this.subtitle,
    required this.icon,
    required this.color,
    required this.onTap,
    this.emphasizedSubtitle = false,
  });

  final String title, subtitle;
  final IconData icon;
  final Color color;
  final VoidCallback? onTap;
  final bool emphasizedSubtitle;

  @override
  Widget build(BuildContext context) => Material(
    color: Colors.white,
    borderRadius: BorderRadius.circular(12.r),
    child: InkWell(
      onTap: onTap,
      borderRadius: BorderRadius.circular(12.r),
      child: ConstrainedBox(
        constraints: BoxConstraints(minHeight: 58),
        child: Padding(
          padding: EdgeInsets.symmetric(horizontal: 10.w, vertical: 8.h),
          child: Row(
            children: [
              Container(
                width: 30.r,
                height: 30.r,
                decoration: BoxDecoration(
                  color: BrandColors.of(context).soft,
                  borderRadius: BorderRadius.circular(9.r),
                ),
                child: Icon(
                  icon,
                  size: 19.sp,
                  color: color == const Color(0xFFE45252)
                      ? color
                      : BrandColors.of(context).dark,
                ),
              ),
              SizedBox(width: 11.w),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      title,

                      style: TextStyle(
                        fontSize: 14.sp,
                        fontWeight: AppFontWeight.label,
                        color: const Color(0xFF20232B),
                      ),
                    ),
                    Text(
                      subtitle,

                      style: TextStyle(
                        fontSize: 12.sp,
                        fontWeight: emphasizedSubtitle
                            ? AppFontWeight.label
                            : AppFontWeight.body,
                        color: emphasizedSubtitle
                            ? const Color(0xFF20232B)
                            : const Color(0xFF626875),
                      ),
                    ),
                  ],
                ),
              ),
              SizedBox(width: 6.w),
              if (onTap == null)
                const Icon(
                  Icons.schedule_rounded,
                  size: 18,
                  color: Color(0xff737783),
                )
              else
                Icon(
                  Icons.chevron_right_rounded,
                  size: 18.sp,
                  color: const Color(0xFF8B919C),
                ),
            ],
          ),
        ),
      ),
    ),
  );
}

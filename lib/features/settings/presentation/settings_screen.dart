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
  const SettingsScreen({super.key});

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

  Widget identity() {
    final u = ProfileController.to.userData;
    final name = [u?.firstName, u?.lastName]
        .whereType<String>()
        .map((v) => v.trim())
        .where((v) => v.isNotEmpty)
        .join(' ');
    final preferred = u?.preferredName?.trim() ?? '';
    final photo = u?.profilePicture;
    return panel([
      line(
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
            color: peach,
            border: Border.all(color: orange, width: 1.5),
          ),
          padding: const EdgeInsets.all(1.5),
          child: photo == null || photo.trim().isEmpty
              ? const Icon(Icons.person_outline, color: orange)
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
    return AccountInset(
      child: Scaffold(
        backgroundColor: Colors.white,
        body: SafeArea(
          child: Column(
            children: [
              Padding(
                padding: const EdgeInsets.fromLTRB(12, 4, 12, 6),
                child: Row(
                  children: [
                    circle(
                      Icons.arrow_back_ios_new_rounded,
                      'Back',
                      () => Get.back(),
                    ),
                    Expanded(
                      child: Center(
                        child: Text('Settings', style: style(21, true)),
                      ),
                    ),
                    circle(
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
                    if (hasProfile) Obx(identity),
                    panel([
                      line(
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
                          decoration: BoxDecoration(
                            border: Border.all(color: orange),
                            borderRadius: BorderRadius.circular(24),
                          ),
                          child: Row(
                            mainAxisSize: MainAxisSize.min,
                            children: [
                              const Icon(
                                Icons.edit_outlined,
                                size: 14,
                                color: orange,
                              ),
                              Text(' Edit', style: style(12, true, accent)),
                            ],
                          ),
                        ),
                      ),
                      if (hasProfile)
                        Obx(
                          () => line(
                            'Email',
                            ProfileController.to.userData?.email ??
                                'Account email',
                            Icons.mail_outline,
                            profile,
                          ),
                        ),
                      line(
                        'Password',
                        'Update your password',
                        Icons.lock_outline,
                        () => Get.toNamed(AppRoute.changePasswordScreen),
                      ),
                      line(
                        'Personal Details',
                        'Name, phone, and profile information',
                        Icons.badge_outlined,
                        profile,
                      ),
                    ]),
                    panel([
                      line(
                        'App',
                        'Preferences and app experience',
                        Icons.settings_outlined,
                        null,
                        heading: true,
                      ),
                      line(
                        'App Preferences',
                        'Account details and access',
                        Icons.phone_iphone_outlined,
                        () => Get.to(() => const AccountDetailsScreen()),
                      ),
                      line(
                        'Workout & Health Preferences',
                        'Fitness goals and body measurements',
                        Icons.tune_rounded,
                        profile,
                      ),
                    ]),
                    panel([
                      line(
                        'Language & Region',
                        'Based on your device settings',
                        Icons.language,
                        null,
                        heading: true,
                      ),
                      line(
                        'Language',
                        locale.languageCode == 'en'
                            ? 'English'
                            : locale.toLanguageTag(),
                        Icons.language,
                        device,
                      ),
                      line(
                        'Region',
                        region == 'US'
                            ? 'United States'
                            : region ?? 'Device default',
                        Icons.location_on_outlined,
                        device,
                      ),
                      line(
                        'Units',
                        'View height and weight in your profile',
                        Icons.straighten,
                        profile,
                      ),
                    ]),
                    panel([
                      line(
                        'Notifications',
                        'View your alerts',
                        Icons.notifications_none_rounded,
                        alerts,
                        heading: true,
                      ),
                    ]),
                    panel([
                      line(
                        'Payments & Security',
                        'Earnings, payouts, and account security',
                        Icons.account_balance_wallet_outlined,
                        null,
                        heading: true,
                      ),
                      line(
                        'Earnings',
                        'Balance, payouts, and transfer history',
                        Icons.attach_money,
                        () => Get.to(() => const EarningsScreen()),
                      ),
                      line(
                        'Connect Watch',
                        'Pair a device and sync your activity',
                        Icons.watch_outlined,
                        () => Get.toNamed(AppRoute.manageDevicesScreen),
                      ),
                      line(
                        'Invoices',
                        'View your received and pending invoices',
                        Icons.receipt_long_outlined,
                        () => Get.to(() => const InvoicesScreen()),
                      ),
                      line(
                        'Privacy & Security',
                        'Policies, terms, and account access',
                        Icons.shield_outlined,
                        () => setState(() => expanded = !expanded),
                        trailing: Icon(
                          expanded ? Icons.expand_less : Icons.expand_more,
                          color: orange,
                        ),
                      ),
                      if (expanded) ...[
                        line(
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
                        line(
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
                              foregroundColor: accent,
                              side: const BorderSide(color: orange),
                            ),
                            onPressed: _showLogoutDialog,
                            icon: const Icon(Icons.logout, size: 18),
                            label: Text(
                              'Log Out',
                              style: style(12, true, accent),
                            ),
                          ),
                        ),
                        Expanded(
                          flex: 2,
                          child: Text(
                            'App Version 5.1.0',
                            textAlign: TextAlign.end,
                            style: style(10.5, false, muted),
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
      ),
    );
  }

  bool expanded = false;
}

const orange = Color(0xffff7800),
    accent = Color(0xffb64900),
    peach = Color(0xfffff2e6),
    ink = Color(0xff141621),
    muted = Color(0xff454957);
TextStyle style(double size, bool bold, [Color color = ink]) => TextStyle(
  inherit: false,
  fontFamily: 'P2PIntro',
  fontSize: size,
  fontWeight: bold ? FontWeight.w700 : FontWeight.w400,
  letterSpacing: -.25,
  height: 1.22,
  color: color,
);
Widget circle(IconData icon, String label, VoidCallback tap) => IconButton(
  tooltip: label,
  onPressed: tap,
  icon: Container(
    width: 34,
    height: 34,
    decoration: BoxDecoration(
      shape: BoxShape.circle,
      border: Border.all(color: ink),
    ),
    child: Icon(icon, color: orange, size: 20),
  ),
);
Widget panel(List<Widget> items) => Container(
  margin: const EdgeInsets.only(bottom: 9),
  padding: const EdgeInsets.all(1),
  decoration: BoxDecoration(
    borderRadius: BorderRadius.circular(16),
    gradient: const LinearGradient(colors: [ink, orange]),
    boxShadow: const [
      BoxShadow(color: Color(0x09000000), offset: Offset(0, 3), blurRadius: 9),
    ],
  ),
  child: Material(
    color: Colors.white,
    borderRadius: BorderRadius.circular(15),
    clipBehavior: Clip.antiAlias,
    child: Column(
      children: [
        for (int i = 0; i < items.length; i++) ...[
          if (i > 0)
            Divider(
              height: 1,
              thickness: .6,
              indent: i == 1 ? 14 : 63,
              endIndent: 14,
              color: const Color(0xffdadbe0),
            ),
          items[i],
        ],
      ],
    ),
  ),
);
Widget line(
  String title,
  String detail,
  IconData icon,
  VoidCallback? tap, {
  bool heading = false,
  Widget? leading,
  Widget? trailing,
}) => InkWell(
  onTap: tap,
  child: Container(
    constraints: const BoxConstraints(minHeight: 54),
    padding: const EdgeInsets.symmetric(horizontal: 11, vertical: 7),
    child: Row(
      children: [
        leading ??
            Container(
              width: 38,
              height: 32,
              decoration: BoxDecoration(
                color: heading ? Colors.transparent : peach,
                borderRadius: BorderRadius.circular(10),
              ),
              child: Icon(icon, size: heading ? 27 : 23, color: orange),
            ),
        const SizedBox(width: 10),
        Expanded(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(
                title,
                style: style(
                  leading != null
                      ? 18
                      : heading
                      ? 16
                      : 14.5,
                  true,
                ),
              ),
              if (detail.isNotEmpty) ...[
                const SizedBox(height: 2),
                Text(detail, style: style(12.5, false, muted)),
              ],
            ],
          ),
        ),
        if (tap != null) ...[
          const SizedBox(width: 5),
          trailing ??
              Icon(
                Icons.arrow_forward_ios_rounded,
                size: 15,
                color: leading == null ? orange : ink,
              ),
        ],
      ],
    ),
  ),
);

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

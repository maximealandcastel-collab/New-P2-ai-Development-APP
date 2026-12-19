import 'package:pler_to_pler_app/core/themes/brand_colors.dart';
import 'package:pler_to_pler_app/core/themes/app_typography.dart';
import 'package:flutter/foundation.dart';
import 'package:flutter/material.dart';
import 'package:pler_to_pler_app/core/themes/p2p_design_tokens.dart';
import 'package:get/get.dart';
import 'package:shared_preferences/shared_preferences.dart';

/// Tracks whether admin mode is active and which view (admin / user) to show.
///
/// ARCHITECTURE:
///   • authenticationState — handled by AuthService / AuthRepository
///   • accountRole         — set once at login (isAdmin stays true forever)
///   • activeDashboardMode — the ONLY thing that changes on toggle (viewAsUser)
///
class AdminModeService extends GetxController {
  static AdminModeService get to => Get.find();

  /// Global reactive flag — Obx anywhere can observe this without importing
  /// the full service. Stays false until activate() is called.
  static final RxBool isAdminActive = false.obs;

  static const _kPrefKey = 'adminDashboardMode'; // 'admin' | 'user'

  final _isAdmin = false.obs;
  // Default: User UX — admin sees what their customers see on first login.
  final _viewAsUser = true.obs;

  bool get isAdmin => _isAdmin.value;
  bool get viewAsUser => _viewAsUser.value;
  RxBool get viewAsUserRx => _viewAsUser;

  /// Called once when an admin account successfully authenticates.
  ///
  /// The SharedPreferences read happens BEFORE any Rx field is touched, and
  /// _isAdmin/_viewAsUser/isAdminActive are then set together, synchronously.
  /// Setting _isAdmin.value here and _viewAsUser.value later (after an
  /// `await`) fires two separate Obx rebuilds of BottomNavBarMain's Scaffold
  /// in quick succession -- the second rebuild lands while Scaffold's
  /// internal LayoutBuilder-deferred body attachment from the first rebuild
  /// hasn't finished, leaving one _ScaffoldSlot.body element stuck mid-layout
  /// and a second, empty one in its place (the app's body renders blank).
  Future<void> activate() async {
    bool viewAsUser = true;
    try {
      final prefs = await SharedPreferences.getInstance();
      final saved = prefs.getString(_kPrefKey) ?? 'user';
      viewAsUser = saved != 'admin';
    } catch (_) {
      viewAsUser = true;
    }

    _isAdmin.value = true;
    isAdminActive.value = true;
    _viewAsUser.value = viewAsUser;
    if (kDebugMode) {
      debugPrint(
        '[AdminMode] activated — mode: ${viewAsUser ? "user" : "admin"}',
      );
    }
  }

  void toggleView() => setViewAsUser(!_viewAsUser.value);

  Future<void> setViewAsUser(bool val) async {
    _viewAsUser.value = val;
    if (kDebugMode) {
      debugPrint('[AdminMode] setViewAsUser($val)');
    }
    try {
      final prefs = await SharedPreferences.getInstance();
      await prefs.setString(_kPrefKey, val ? 'user' : 'admin');
    } catch (_) {}
  }

  Future<void> deactivate() async {
    _isAdmin.value = false;
    _viewAsUser.value = true;
    isAdminActive.value = false;
    try {
      final prefs = await SharedPreferences.getInstance();
      await prefs.remove(_kPrefKey);
    } catch (_) {}
  }

  @override
  void onClose() {
    isAdminActive.value = false;
    super.onClose();
  }
}

class AdminModeSwitch extends StatelessWidget {
  const AdminModeSwitch({super.key});

  @override
  Widget build(BuildContext context) => Obx(() {
    if (!AdminModeService.isAdminActive.value ||
        !Get.isRegistered<AdminModeService>())
      return const SizedBox.shrink();
    final service = AdminModeService.to;
    if (!service.isAdmin) return const SizedBox.shrink();
    final user = service.viewAsUser;
    return Center(
      child: Padding(
        padding: const EdgeInsets.only(top: 2, bottom: 6),
        child: Material(
          color: const Color(0xff292829),
          borderRadius: BorderRadius.circular(28),
          elevation: 2,
          child: Padding(
            padding: const EdgeInsets.all(3),
            child: Row(
              mainAxisSize: MainAxisSize.min,
              children: [
                _pillButton(
                  context,
                  'Admin',
                  active: !user,
                  onTap: user ? () => service.setViewAsUser(false) : null,
                ),
                _pillButton(
                  context,
                  'User',
                  active: user,
                  onTap: user ? null : () => service.setViewAsUser(true),
                ),
              ],
            ),
          ),
        ),
      ),
    );
  });

  Widget _pillButton(
    BuildContext context,
    String label, {
    required bool active,
    VoidCallback? onTap,
  }) {
    return Semantics(
      selected: active,
      button: true,
      child: GestureDetector(
        behavior: HitTestBehavior.opaque,
        onTap: onTap,
        child: AnimatedContainer(
          duration: const Duration(milliseconds: 200),
          curve: Curves.easeInOut,
          constraints: BoxConstraints(
            minWidth: 78,
            minHeight: 44,
            maxWidth: (MediaQuery.sizeOf(context).width - 12) / 2,
          ),
          padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 7),
          decoration: active && P2PAccentPill.appliesToCurrentBrand
              ? P2PAccentPill.decoration(radius: 24)
              : BoxDecoration(
                  color: active
                      ? BrandColors.of(context).primary
                      : Colors.transparent,
                  borderRadius: BorderRadius.circular(24),
                ),
          child: Center(
            widthFactor: 1,
            heightFactor: 1,
            child: Text(
              label,
              textAlign: TextAlign.center,
              style: TextStyle(
                color: active ? Colors.white : Colors.white70,
                fontSize: 13,
                fontWeight: active
                    ? AppFontWeight.display
                    : AppFontWeight.emphasis,
              ),
            ),
          ),
        ),
      ),
    );
  }
}

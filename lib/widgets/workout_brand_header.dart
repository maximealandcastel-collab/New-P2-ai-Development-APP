import 'package:pler_to_pler_app/features/bottom_nav_bar/presentation/bottom_nav_bar.dart';
import 'package:pler_to_pler_app/features/profile/presentation/screens/trainer_profile_screen.dart';
import 'package:pler_to_pler_app/features/settings/presentation/settings_screen.dart';
import 'package:pler_to_pler_app/core/routes/app_routes.dart';
import 'package:pler_to_pler_app/widgets/account_summary.dart';
import 'package:get/get.dart';
import 'package:pler_to_pler_app/features/bottom_nav_bar/presentation/controller/bottom_nav_bar_controller.dart';
import 'package:pler_to_pler_app/features/bottom_nav_bar/data/models/nav_item_model.dart';
import 'package:flutter/material.dart';
import 'package:pler_to_pler_app/core/services/tenant_brand_service.dart';
import 'package:pler_to_pler_app/core/utils/constants/image_path.dart';
import 'package:pler_to_pler_app/features/gyms/presentation/widgets/tenant_image.dart';
import 'package:pler_to_pler_app/features/gyms/data/services/enterprise_service.dart';

class PlatformBrandHeader extends StatelessWidget {
  const PlatformBrandHeader({
    super.key,
    this.compact = false,
    this.besideSwitch = false,
  });
  final bool compact;
  final bool besideSwitch;
  @override
  Widget build(BuildContext context) => ValueListenableBuilder(
    valueListenable: EnterpriseService.instance.active,
    builder: (context, _, __) {
      final tenant = TenantBrandService.to;
      final logo = tenant.logoAssetPath ?? '';
      final glow = tenant.primaryColor.withValues(alpha: .48);
      final halo = BoxShadow(color: glow, blurRadius: compact ? 5 : 8);
      final identity = Padding(
        padding: EdgeInsets.symmetric(
          horizontal: besideSwitch ? 5 : 16,
          vertical: 5,
        ),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Row(
              children: [
                SizedBox.square(
                  dimension: compact ? 24 : 34,
                  child: DecoratedBox(
                    decoration: BoxDecoration(
                      shape: BoxShape.circle,
                      color: Colors.white,
                      boxShadow: [halo],
                    ),
                    child: TenantImage(
                      logo.isEmpty ? ImagePath.adminLogo : logo,
                      fit: BoxFit.contain,
                    ),
                  ),
                ),
                Container(
                  margin: EdgeInsets.symmetric(
                    horizontal: besideSwitch
                        ? 3
                        : compact
                        ? 7
                        : 9,
                  ),
                  width: 1.5,
                  height: compact ? 14 : 20,
                  decoration: BoxDecoration(
                    color: tenant.primaryColor,
                    boxShadow: [halo],
                  ),
                ),
                Flexible(
                  child: Text(
                    tenant.displayName,
                    maxLines: besideSwitch ? 3 : 1,
                    overflow: TextOverflow.ellipsis,
                    style: TextStyle(
                      decoration: TextDecoration.none,
                      fontSize: besideSwitch
                          ? 11
                          : compact
                          ? 13
                          : 16,
                      letterSpacing: -.3,
                      height: 1.15,
                      fontWeight: FontWeight.w600,
                      color: const Color(0xff161619),
                      shadows: [
                        Shadow(color: glow, blurRadius: compact ? 4 : 6),
                      ],
                    ),
                  ),
                ),
              ],
            ),
            const SizedBox(height: 3),
            Text(
              tenant.isWhiteLabeled
                  ? 'POWERED BY P2P FITTECH AI'
                  : 'POWERED BY',
              style: TextStyle(
                decoration: TextDecoration.none,
                fontSize: compact ? 8 : 9,
                fontWeight: FontWeight.w500,
                letterSpacing: besideSwitch ? .4 : 1.05,
                height: 1.15,
                color: const Color(0xff60636a),
              ),
            ),
          ],
        ),
      );
      final header = Semantics(
        button: true,
        label: 'Account menu',
        child: GestureDetector(
          behavior: HitTestBehavior.opaque,
          onTap: openBrandAccountMenu,
          child: ConstrainedBox(
            constraints: const BoxConstraints(minHeight: 44),
            child: identity,
          ),
        ),
      );
      // The member home already shows the complete gym identity below the greeting.
      if (compact ||
          !tenant.isWhiteLabeled ||
          !Get.isRegistered<BottomNavBarController>())
        return header;
      final tabs = BottomNavBarController.to;
      return Obx(() {
        final selected = tabs.selectedIndex;
        final items = tabs.navItems;
        final memberHome =
            items.any((item) => item.id == NavItemId.history) &&
            selected >= 0 &&
            selected < items.length &&
            items[selected].id == NavItemId.home;
        return memberHome ? const SizedBox.shrink() : header;
      });
    },
  );
}

RawDialogRoute<void>? _menuRoute;

void openBrandAccountMenu() {
  final existing = _menuRoute;
  if (existing != null && existing.isActive) {
    if (existing.isCurrent) {
      existing.navigator?.pop();
      return;
    }
    existing.navigator?.removeRoute(existing);
  }
  final shell = BottomNavBarMain.currentShell;
  final navigator = shell?.navigator;
  if (shell == null ||
      !shell.isActive ||
      navigator == null ||
      !Get.isRegistered<BottomNavBarController>())
    return;
  final tabs = BottomNavBarController.to;
  void go(NavItemId id) {
    if (!shell.isActive) return;
    final index = tabs.indexOfTab(id);
    if (index < 0) return;
    navigator.popUntil((route) => identical(route, shell) || route.isFirst);
    if (shell.isCurrent) tabs.onChange(index);
  }

  final route = RawDialogRoute<void>(
    barrierDismissible: true,
    barrierLabel: 'Close account menu',
    barrierColor: const Color(0x42000000),
    transitionDuration: const Duration(milliseconds: 200),
    transitionBuilder: (_, animation, __, child) => SizeTransition(
      axisAlignment: -1,
      sizeFactor: animation.drive(CurveTween(curve: Curves.easeOutCubic)),
      child: child,
    ),
    pageBuilder: (context, _, __) {
      final style = AccountSummary.of(context);
      return SafeArea(
        top: false,
        child: Align(
          alignment: Alignment.topLeft,
          child: FractionallySizedBox(
            heightFactor: .89,
            child: ConstrainedBox(
              constraints: const BoxConstraints(maxWidth: 480),
              child: Material(
                color: Colors.white,
                elevation: 10,
                borderRadius: const BorderRadius.vertical(
                  bottom: Radius.circular(22),
                ),
                clipBehavior: Clip.antiAlias,
                child: Column(
                  children: [
                    Wrap(
                      alignment: WrapAlignment.spaceBetween,
                      crossAxisAlignment: WrapCrossAlignment.center,
                      children: [
                        TextButton.icon(
                          icon: Icon(Icons.home_outlined, color: style.accent),
                          label: Text('Home', style: style.style(14, true)),
                          onPressed: () => go(NavItemId.home),
                        ),

                        TextButton.icon(
                          icon: Icon(
                            Icons.settings_outlined,
                            color: style.accent,
                          ),
                          label: Text('Settings', style: style.style(14, true)),
                          onPressed: () {
                            navigator.pop();
                            if (Get.currentRoute != AppRoute.settingsScreen) {
                              Get.toNamed(AppRoute.settingsScreen);
                            }
                          },
                        ),
                        IconButton(
                          tooltip: 'Close menu',
                          icon: const Icon(Icons.close),
                          onPressed: () => navigator.pop(),
                        ),
                      ],
                    ),
                    Expanded(
                      child: Obx(() {
                        final selection = tabs.selectedIndex;
                        if (selection >= 0 && tabs.clientsTabIndex >= 0) {
                          return ProfileScreen(
                            menuClients: () => go(NavItemId.clients),
                          );
                        }
                        return const SettingsScreen(embedded: true);
                      }),
                    ),
                  ],
                ),
              ),
            ),
          ),
        ),
      );
    },
  );
  _menuRoute = route;
  navigator.push(route).whenComplete(() {
    if (identical(_menuRoute, route)) _menuRoute = null;
  });
}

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
      final identity = Padding(
        padding: EdgeInsets.symmetric(
          horizontal: besideSwitch ? 5 : 16,
          vertical: 5,
        ),
        child: FittedBox(
          fit: BoxFit.scaleDown,
          alignment: Alignment.centerLeft,
          child: Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Row(
                mainAxisSize: MainAxisSize.min,
                children: [
                  SizedBox.square(
                    dimension: compact ? 23 : 30,
                    child: TenantImage(
                      logo.isEmpty ? ImagePath.adminLogo : logo,
                      fit: BoxFit.contain,
                    ),
                  ),
                  SizedBox(width: compact ? 5 : 7),
                  Text.rich(
                    tenant.isWhiteLabeled
                        ? TextSpan(
                            text: tenant.displayName,
                            style: const TextStyle(fontWeight: FontWeight.w600),
                          )
                        : TextSpan(
                            children: [
                              const TextSpan(
                                text: 'P2P ',
                                style: TextStyle(fontWeight: FontWeight.w700),
                              ),
                              const TextSpan(text: 'FitTech '),
                              TextSpan(
                                text: 'AI',
                                style: TextStyle(
                                  color: tenant.primaryColor,
                                  fontWeight: FontWeight.w600,
                                ),
                              ),
                            ],
                          ),
                    maxLines: 1,
                    style: TextStyle(
                      decoration: TextDecoration.none,
                      fontSize: compact ? 12.5 : 16,
                      fontWeight: FontWeight.w400,
                      letterSpacing: -.3,
                      height: 1.15,
                      color: const Color(0xff161619),
                    ),
                  ),
                ],
              ),
              const SizedBox(height: 3),
              Text(
                'POWERED BY P2P FITTECH AI',
                style: TextStyle(
                  decoration: TextDecoration.none,
                  fontSize: compact ? 6 : 7.25,
                  fontWeight: FontWeight.w500,
                  letterSpacing: compact ? 1.1 : 1.5,
                  height: 1.15,
                  color: const Color(0xff45464b),
                ),
              ),
            ],
          ),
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
      return header;
    },
  );
}

class HeaderHomeButton extends StatelessWidget {
  const HeaderHomeButton({super.key});

  @override
  Widget build(BuildContext context) {
    Widget line(double width) => Container(
      width: width,
      height: 2,
      decoration: BoxDecoration(
        color: const Color(0xff242426),
        borderRadius: BorderRadius.circular(1),
      ),
    );

    return Padding(
      padding: const EdgeInsets.only(left: 8),
      child: Tooltip(
        message: 'Account menu',
        excludeFromSemantics: true,
        child: Semantics(
          button: true,
          label: 'Account menu',
          child: Material(
            color: Colors.white,
            shape: const CircleBorder(),
            elevation: 2,
            shadowColor: const Color(0x30000000),
            surfaceTintColor: Colors.transparent,
            child: InkWell(
              customBorder: const CircleBorder(),
              onTap: openBrandAccountMenu,
              child: SizedBox.square(
                dimension: 44,
                child: Center(
                  child: Column(
                    mainAxisSize: MainAxisSize.min,
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [line(18), const SizedBox(height: 6), line(12)],
                  ),
                ),
              ),
            ),
          ),
        ),
      ),
    );
  }
}

void _openShellTab(NavItemId id) {
  final shell = BottomNavBarMain.currentShell;
  final navigator = shell?.navigator;
  if (shell == null || !shell.isActive || navigator == null ||
      !Get.isRegistered<BottomNavBarController>()) return;
  final tabs = BottomNavBarController.to;
  final index = tabs.indexOfTab(id);
  if (index < 0) return;
  navigator.popUntil((route) => identical(route, shell) || route.isFirst);
  if (shell.isCurrent) tabs.onChange(index);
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
                          onPressed: () => _openShellTab(NavItemId.home),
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
                            menuClients: () => _openShellTab(NavItemId.clients),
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

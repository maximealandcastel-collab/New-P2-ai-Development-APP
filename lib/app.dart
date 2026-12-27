import 'dart:async';
import 'package:pler_to_pler_app/core/services/admin_mode_service.dart';
import 'package:pler_to_pler_app/features/bottom_nav_bar/presentation/bottom_nav_bar.dart';
import 'package:pler_to_pler_app/features/splash/presentation/screens/splash_screen.dart';
import 'package:pler_to_pler_app/widgets/workout_brand_header.dart';
import 'package:flutter/material.dart';
import 'package:flutter_screenutil/flutter_screenutil.dart';
import 'package:get/get.dart';
import 'package:pler_to_pler_app/core/routes/app_routes.dart';
import 'package:pler_to_pler_app/core/themes/app_theme_data.dart';
import 'package:pler_to_pler_app/core/observers/reel_route_observer.dart';
import 'package:pler_to_pler_app/widgets/keyboard_dismiss_on_tap.dart';

class MyApp extends StatefulWidget {
  const MyApp({super.key});

  @override
  State<MyApp> createState() => _MyAppState();
}

class _MyAppState extends State<MyApp> with WidgetsBindingObserver {
  final _brand = _BrandObserver();
  final _reels = ReelRouteObserver();
  bool _showResumeCurtain = false;
  bool _curtainOpaque = false;
  bool _wasBackgrounded = false;
  Timer? _resumeHideTimer;
  Timer? _resumeUnmountTimer;

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addObserver(this);
  }

  @override
  void dispose() {
    WidgetsBinding.instance.removeObserver(this);
    _resumeHideTimer?.cancel();
    _resumeUnmountTimer?.cancel();
    super.dispose();
  }

  @override
  void didChangeAppLifecycleState(AppLifecycleState state) {
    if (state == AppLifecycleState.inactive ||
        state == AppLifecycleState.hidden ||
        state == AppLifecycleState.paused) {
      _resumeHideTimer?.cancel();
      _resumeUnmountTimer?.cancel();
      _wasBackgrounded = true;
      if (!_showResumeCurtain || !_curtainOpaque) {
        setState(() {
          _showResumeCurtain = true;
          _curtainOpaque = true;
        });
      }
    } else if (state == AppLifecycleState.resumed && _wasBackgrounded) {
      _wasBackgrounded = false;
      _resumeHideTimer?.cancel();
      _resumeUnmountTimer?.cancel();
      _resumeHideTimer = Timer(const Duration(milliseconds: 900), () {
        if (!mounted) return;
        setState(() => _curtainOpaque = false);
        _resumeUnmountTimer = Timer(const Duration(milliseconds: 340), () {
          if (!mounted) return;
          setState(() => _showResumeCurtain = false);
        });
      });
    }
  }

  @override
  Widget build(BuildContext context) {
    return ScreenUtilInit(
      designSize: const Size(375, 812),
      minTextAdapt: true,
      splitScreenMode: true,
      useInheritedMediaQuery: true,
      builder: (context, child) => GetMaterialApp(
        theme: AppThemeData.themeData,
        debugShowCheckedModeBanner: false,
        initialRoute: AppRoute.init,
        getPages: AppRoute.routes,
        unknownRoute: AppRoute.unknown,
        defaultTransition: Transition.cupertino,
        transitionDuration: const Duration(milliseconds: 200),
        navigatorObservers: [_reels, _brand],
        builder: (context, child) {
          final mediaQuery = MediaQuery.of(context);

          return MediaQuery(
            data: mediaQuery.copyWith(
              textScaler: _AppTextScaler(mediaQuery.textScaler),
            ),
            child: KeyboardDismissOnTap(
              child: ValueListenableBuilder<int>(
                valueListenable: _brand.mode,
                child: child,
                builder: (context, mode, navigator) => Stack(
                  children: [
                    ColoredBox(
                      color: Colors.white,
                      child: Column(
                        children: [
                          if (mode != 0)
                            SafeArea(
                              bottom: false,
                              child: _TopHeader(compact: mode == 1),
                            ),
                          Expanded(
                            key: const ValueKey('appNavigator'),
                            child: MediaQuery.removePadding(
                              context: context,
                              removeTop: mode != 0,
                              child: navigator ?? const SizedBox.shrink(),
                            ),
                          ),
                        ],
                      ),
                    ),
                    if (_showResumeCurtain)
                      Positioned.fill(
                        child: AnimatedOpacity(
                          opacity: _curtainOpaque ? 1.0 : 0.0,
                          duration: const Duration(milliseconds: 320),
                          curve: Curves.easeOut,
                          child: IgnorePointer(
                            ignoring: !_curtainOpaque,
                            child: const AppBrandCurtain(),
                          ),
                        ),
                      ),
                  ],
                ),
              ),
            ),
          );
        },
      ),
    );
  }
}

// Keep the same navigator mounted when the route changes. Modal sheets
// and dialogs inherit the page behind them.
class _BrandObserver extends NavigatorObserver {
  final mode = ValueNotifier<int>(0);
  @override
  void didChangeTop(Route<dynamic> topRoute, Route<dynamic>? previousTopRoute) {
    if (topRoute is! PageRoute) return;
    final name = topRoute.settings.name;
    final hidden =
        name == AppRoute.init ||
        name == AppRoute.videoPlayerScreen ||
        name == AppRoute.anamCallScreen ||
        topRoute.fullscreenDialog;
    final next = hidden
        ? 0
        : name == AppRoute.bottonNavBar
        ? 2
        : 1;
    WidgetsBinding.instance.addPostFrameCallback((_) => mode.value = next);
  }
}

class _TopHeader extends StatelessWidget {
  const _TopHeader({required this.compact});
  final bool compact;

  @override
  Widget build(BuildContext context) => Obx(() {
    final admin = AdminModeService.isAdminActive.value;
    return ValueListenableBuilder<bool>(
      valueListenable: BottomNavBarMain.homeAvailable,
      builder: (context, available, _) {
        if (!admin && !available) return PlatformBrandHeader(compact: compact);
        return LayoutBuilder(builder: (context, box) {
          final stackSwitch = admin &&
              (box.maxWidth < 350 || MediaQuery.textScalerOf(context).scale(12) > 14);
          final header = Row(
            children: [
              Expanded(
                child: Align(
                  alignment: Alignment.centerLeft,
                  child: PlatformBrandHeader(
                    compact: compact || admin,
                    besideSwitch: admin && !stackSwitch,
                  ),
                ),
              ),
              if (admin && !stackSwitch) const AdminModeSwitch(),
              if (admin && !stackSwitch)
                Expanded(child: Align(
                  alignment: Alignment.centerRight,
                  child: available ? const HeaderHomeButton() : const SizedBox.shrink(),
                ))
              else if (available)
                const HeaderHomeButton(),
            ],
          );
          if (!stackSwitch) return header;
          return Column(mainAxisSize: MainAxisSize.min, children: [
            header,
            const AdminModeSwitch(),
          ]);
        });
      },
    );
  });
}

/// Keep the existing scale for small labels. Gradually tighten larger type
/// before applying the device's accessibility scaling curve.
class _AppTextScaler extends TextScaler {
  const _AppTextScaler(this.system);

  final TextScaler system;

  @override
  double scale(double fontSize) {
    final progress = ((fontSize - 12) / 12).clamp(0.0, 1.0);
    return system.scale(fontSize * (.95 - .06 * progress));
  }

  @override
  double get textScaleFactor => scale(14) / 14;

  @override
  bool operator ==(Object other) =>
      other is _AppTextScaler && other.system == system;

  @override
  int get hashCode => system.hashCode;
}

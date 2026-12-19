import 'package:pler_to_pler_app/core/services/admin_mode_service.dart';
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

class _MyAppState extends State<MyApp> {
  final _brand = _BrandObserver();
  final _reels = ReelRouteObserver();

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
          final userTextScale = mediaQuery.textScaler.scale(1);

          return MediaQuery(
            data: mediaQuery.copyWith(
              // Apply the same subtle size reduction to every route, including
              // screens that still provide an explicit TextStyle font size.
              textScaler: TextScaler.linear(userTextScale * 0.95),
            ),
            child: KeyboardDismissOnTap(
              child: ValueListenableBuilder<int>(
                valueListenable: _brand.mode,
                child: child,
                builder: (context, mode, navigator) => ColoredBox(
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
    if (!AdminModeService.isAdminActive.value) {
      return PlatformBrandHeader(compact: compact);
    }
    return LayoutBuilder(builder: (context, box) {
      if (box.maxWidth < 310 || MediaQuery.textScalerOf(context).scale(12) > 14) {
        return Column(mainAxisSize: MainAxisSize.min, children: [
          const AdminModeSwitch(),
          PlatformBrandHeader(compact: compact),
        ]);
      }
      return const Row(children: [
        Expanded(child: PlatformBrandHeader(compact: true, besideSwitch: true)),
        AdminModeSwitch(),
        Spacer(),
      ]);
    });
  });
}

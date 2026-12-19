import 'package:pler_to_pler_app/core/themes/enterprise_gym_theme.dart';
import 'package:flutter/material.dart';
import 'package:flutter_screenutil/flutter_screenutil.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:get/get.dart';
import 'package:shared_preferences/shared_preferences.dart';

import 'package:pler_to_pler_app/features/admin/presentation/controllers/admin_dashboard_controller.dart';
import 'package:pler_to_pler_app/features/admin/presentation/screens/admin_dashboard_screen.dart';

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();

  setUp(() {
    SharedPreferences.setMockInitialValues({});
  });

  tearDown(Get.reset);

  test('signup chart fills gaps and includes the current UTC day', () {
    final days = signupDays(
      [
        DailySignup(date: '2026-12-10', count: 9),
        DailySignup(date: '2026-12-17', count: 3),
      ],
      7,
      DateTime.utc(2026, 12, 18, 23),
    );
    expect(days.first.$1, DateTime.utc(2026, 12, 12));
    expect(days.map((d) => d.$2), [0, 0, 0, 0, 0, 3, 0]);
  });
  testWidgets('dashboard controls follow the gym theme and filters', (
    tester,
  ) async {
    // The default 800x600 test surface is a tablet in landscape; ScreenUtil is
    // configured for a 375x812 phone, so leaving the default overflows the KPI
    // rows and masks the failure we actually care about with a RenderFlex error.
    tester.view.physicalSize = const Size(1080, 2400);
    tester.view.devicePixelRatio = 3.0;
    addTearDown(tester.view.reset);

    // No network in a widget test: loadAll()'s Dio calls fail and are swallowed
    // by the controller's own try/catch, leaving metrics null and withdrawals
    // empty. That is the first-paint state we want to exercise.
    Get.put(AdminDashboardController());

    await tester.pumpWidget(
      ScreenUtilInit(
        designSize: const Size(375, 812),
        builder: (_, __) => GetMaterialApp(
          theme: ThemeData(
            extensions: [EnterpriseGymTheme.fromColors(primary: Colors.blue)],
          ),
          home: const AdminDashboardScreen(),
        ),
      ),
    );
    await tester.pump();

    expect(
      tester.takeException(),
      isNull,
      reason:
          'ObxError or a sliver/box mismatch escaped during build or layout',
    );
    expect(
      find.byType(ErrorWidget),
      findsNothing,
      reason: 'a section built an ErrorWidget instead of its content',
    );

    // The screen really rendered, rather than passing by rendering nothing.
    expect(find.text('Admin Dashboard'), findsOneWidget);
    expect(find.text('P2P FitTech AI'), findsNothing);
    expect(find.text('Total Trainers'), findsWidgets);
    expect(
      tester
          .widget<Icon>(find.byIcon(Icons.workspace_premium_outlined).first)
          .color,
      EnterpriseGymTheme.fromColors(primary: Colors.blue).primaryBrandColor,
    );
    await tester.tap(find.text('Last 7 days'));
    await tester.pumpAndSettle();
    await tester.tap(find.text('Last 14 days').last);
    await tester.pumpAndSettle();
    expect(find.text('Last 14 days'), findsOneWidget);

    // The viewport is lazy, so the lower sections have not been built yet —
    // and it was the viewport/sliver contract that used to blow up. Scroll the
    // whole list so every sliver is forced through layout at least once.
    for (final title in ['Quick Actions', 'Trainer Management']) {
      await tester.scrollUntilVisible(
        find.text(title),
        400,
        scrollable: find.byType(Scrollable).first,
      );
      expect(
        tester.takeException(),
        isNull,
        reason: 'threw while building "$title"',
      );
      expect(find.text(title), findsOneWidget);
    }
    await tester.ensureVisible(find.text('Pending'));
    await tester.pumpAndSettle();
    await tester.tap(find.text('Pending'));
    await tester.pumpAndSettle();
    expect(find.text('Verified'), findsNothing);
    expect(find.text('Pending review'), findsOneWidget);
    expect(find.byType(ErrorWidget), findsNothing);
  });
}

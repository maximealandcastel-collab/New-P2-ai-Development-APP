import 'package:flutter/material.dart';
import 'package:flutter_screenutil/flutter_screenutil.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:pler_to_pler_app/core/themes/app_theme_data.dart';
import 'package:pler_to_pler_app/core/themes/enterprise_gym_theme.dart';
import 'package:pler_to_pler_app/core/themes/p2p_design_tokens.dart';

void main() {
  testWidgets(
    'Orange actions follow gym branding and leave unrelated fills alone',
    (tester) async {
      ScreenUtil.configure(
        designSize: const Size(375, 800),
        splitScreenMode: false,
        minTextAdapt: false,
        data: const MediaQueryData(size: Size(375, 800)),
      );
      final gym = EnterpriseGymTheme.fromColors(primary: Colors.green);
      for (final branded in [false, true]) {
        await tester.pumpWidget(
          MaterialApp(
            key: UniqueKey(),
            theme: branded
                ? AppThemeData.forBrand(
                    primaryColor: Colors.green,
                    scaffoldBackground: Colors.white,
                    gymTheme: gym,
                  )
                : AppThemeData.themeData,
            home: Scaffold(
              body: Column(
                children: [
                  ElevatedButton(onPressed: () {}, child: const Text('Admin')),
                  TextButton(
                    onPressed: () {},
                    style: TextButton.styleFrom(
                      backgroundColor: const Color(0xffffeee0),
                    ),
                    child: const Text('User'),
                  ),
                  const FilledButton(onPressed: null, child: Text('Disabled')),
                  FilledButton(
                    onPressed: () {},
                    style: FilledButton.styleFrom(backgroundColor: Colors.blue),
                    child: const Text('Blue'),
                  ),
                ],
              ),
            ),
          ),
        );
        final layers = tester
            .widgetList<Ink>(find.byType(Ink))
            .map((ink) => ink.decoration)
            .whereType<ShapeDecoration>()
            .map((d) => d.gradient);
        expect(
          layers,
          orderedEquals(
            List.filled(2, branded ? gym.ctaGradient : P2PGradients.primary),
          ),
        );
      }
    },
  );
}

import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:pler_to_pler_app/core/themes/enterprise_gym_theme.dart';
import 'package:pler_to_pler_app/widgets/account_summary.dart';

void main() {
  testWidgets('summary updates icon, border and action with the scoped gym', (
    tester,
  ) async {
    int taps = 0;
    for (final color in [Colors.blue, Colors.green, Colors.grey]) {
      final tokens = EnterpriseGymTheme.fromColors(primary: color);
      await tester.pumpWidget(
        MaterialApp(
          home: Theme(
            data: ThemeData(extensions: [tokens]),
            child: Scaffold(
              body: Builder(
                builder: (context) {
                  final menu = AccountSummary.of(context);
                  return menu.panel([
                    menu.line(
                      'Account',
                      'Preferences',
                      Icons.person_outline,
                      null,
                      heading: true,
                    ),
                    menu.line(
                      'Language',
                      'English',
                      Icons.language,
                      () => taps++,
                    ),
                  ]);
                },
              ),
            ),
          ),
        ),
      );
      await tester.pumpAndSettle();
      for (final icon in [
        Icons.language,
        Icons.person_outline,
        Icons.arrow_forward_ios_rounded,
      ]) {
        expect(
          tester.widget<Icon>(find.byIcon(icon)).color,
          tokens.primaryBrandColor,
        );
      }
      final frame = tester
          .widgetList<Container>(find.byType(Container))
          .map((c) => c.decoration)
          .whereType<BoxDecoration>()
          .firstWhere((d) => d.gradient != null);
      expect(frame.gradient!.colors.last, tokens.primaryBrandColor);
      await tester.tap(find.text('Language'));
      expect(tester.takeException(), isNull);
    }
    expect(taps, 3);
  });
}

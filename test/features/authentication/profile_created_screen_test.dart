import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:pler_to_pler_app/features/authentication/presentation/screens/profile_created_screen.dart';

void main() {
  for (final trainer in [false, true]) {
    testWidgets('Profile created, trainer=$trainer', (tester) async {
      var taps = 0;
      await tester.pumpWidget(
        MaterialApp(
          home: ProfileCreatedScreen(
            trainer: trainer,
            firstName: 'Alex',
            onContinue: () => taps++,
          ),
        ),
      );
      expect(
        find.textContaining('Welcome, Alex!', findRichText: true),
        findsOneWidget,
      );
      expect(
        find.text(trainer ? 'Coach clients' : 'Start training'),
        findsOneWidget,
      );
      final button = find.text('Go to My Dashboard →');
      await tester.ensureVisible(button);
      await tester.tap(button);
      expect(taps, 1);
    });
  }
  testWidgets('Preview offers the other role without dashboard access', (
    tester,
  ) async {
    await tester.pumpWidget(
      MaterialApp(
        home: ProfileCreatedScreen(
          trainer: true,
          preview: true,
          firstName: '',
          onContinue: () {},
        ),
      ),
    );
    expect(find.text('Preview member signup →'), findsOneWidget);
    expect(find.text('Go to My Dashboard →'), findsNothing);
  });
}

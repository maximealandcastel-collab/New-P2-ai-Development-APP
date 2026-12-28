import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:pler_to_pler_app/features/user/workout_find/presentation/workout_plan_style.dart';

void main() {
  testWidgets('compact plan wraps long labels and keeps every day visible', (tester) async {
    const longDay = 'Resistance-band horizontal and vertical back strength';
    await tester.pumpWidget(MaterialApp(home: Scaffold(
      body: MediaQuery(
        data: MediaQueryData(textScaler: TextScaler.linear(1.6)),
        child: SizedBox(width: 280, child: ListView(children: const [
          Wrap(children: [PlanBadge('30 min/session'), PlanBadge('Intermediate')]),
          PlanSchedule([longDay, 'Boxing conditioning', 'Recovery']),
        ])),
      ),
    )));
    expect(tester.takeException(), isNull);
    expect(find.text(longDay), findsOneWidget);
    for (final day in ['1', '2', '3']) {
      expect(find.text(day), findsOneWidget);
    }
  });

  testWidgets('only a ready workout action accepts taps', (tester) async {
    var taps = 0;
    Future<void> display({bool busy = false, bool enabled = true}) =>
        tester.pumpWidget(MaterialApp(home: Scaffold(body: PlanAction(
          label: 'Start Workout',
          busy: busy,
          onPressed: enabled ? () { taps++; } : null,
        ))));
    await display(enabled: false);
    await tester.tap(find.byType(TextButton));
    await display(busy: true);
    expect(find.byType(CircularProgressIndicator), findsOneWidget);
    await tester.tap(find.byType(TextButton));
    expect(taps, 0);
    await display();
    await tester.tap(find.byType(TextButton));
    expect(taps, 1);
  });
}

import 'package:pler_to_pler_app/features/gyms/data/models/enterprise_gym_model.dart';
import 'directory_fixture.dart';
import 'dart:convert';

import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:http/http.dart' as http;
import 'package:http/testing.dart';
import 'package:pler_to_pler_app/features/gyms/data/services/enterprise_service.dart';
import 'package:pler_to_pler_app/features/gyms/presentation/screens/gym_application_screen.dart';

void main() {
  late EnterpriseService directoryOriginal;
  setUp(() {
    directoryOriginal = EnterpriseService.instance;
    EnterpriseService.replaceForTesting(directoryFixtureService());
  });
  tearDown(() {
    EnterpriseService.replaceForTesting(directoryOriginal);
  });
  Future<void> tap(WidgetTester tester, Finder target, {double delta = 180}) async {
    tester.testTextInput.hide();
    await tester.pumpAndSettle();
    await tester.scrollUntilVisible(target, delta, scrollable: find.byType(Scrollable).first);
    await tester.pumpAndSettle();
    await tester.ensureVisible(target);
    await tester.pumpAndSettle();
    await tester.tap(target);
    await tester.pumpAndSettle();
  }

  Future<void> fill(WidgetTester tester, String key, String value) async {
    final target = find.byKey(ValueKey(key));
    await tester.scrollUntilVisible(target, 150, scrollable: find.byType(Scrollable).first);
    await tester.ensureVisible(target);
    await tester.enterText(target, value);
    tester.testTextInput.hide();
    await tester.pumpAndSettle();
  }

  Future<void> next(WidgetTester tester) => tap(tester, find.text('Continue ➜'));
  Future<void> boot(WidgetTester tester) async {
    tester.view.physicalSize = const Size(390, 844);
    tester.view.devicePixelRatio = 1;
    addTearDown(tester.view.resetPhysicalSize);
    addTearDown(tester.view.resetDevicePixelRatio);
    await tester.pumpWidget(const MaterialApp(home: GymApplicationScreen()));
    await tester.pumpAndSettle();
  }

  Future<void> choose(WidgetTester tester, String label, String value) async {
    await tap(tester, find.byKey(ValueKey('$label-null')));
    await tester.tap(find.text(value).last);
    await tester.pumpAndSettle();
  }

  testWidgets('gym demo previews one month locally without submitting', (tester) async {
    var calls = 0;
    EnterpriseService.replaceForTesting(
      EnterpriseService(
        baseUrl: 'https://example.test',
        client: MockClient((_) async {
          calls++;
          return http.Response('{}', 403);
        }),
      ),
    );
    await tester.pumpWidget(MaterialApp(home: GymApplicationScreen(onPreviewEnd: () {})));
    await next(tester);
    await next(tester);
    await tap(tester, find.byType(CheckboxListTile));
    await tap(tester, find.text('Finish gym preview ➜'));
    expect(find.text('Gym onboarded'), findsOneWidget);
    final code = tester.widget<Text>(find.textContaining('DEMO-')).data!;
    final input = find.byType(TextField);
    await tester.enterText(input, 'wrong');
    await tap(tester, find.text('Preview free month'));
    expect(find.textContaining('Enter the code shown'), findsOneWidget);
    await tester.enterText(input, code);
    await tap(tester, find.text('Preview free month'));
    expect(find.textContaining('Demo access until'), findsOneWidget);
    expect(calls, 0);
    expect(EnterpriseService.instance.active.value, isNull);
  });

  for (final tier in ['starter', 'pro']) {
    testWidgets('$tier preserves the brand and retries a pending application', (tester) async {
      var calls = 0;
      final service = EnterpriseService(
        baseUrl: 'https://example.test',
        client: MockClient((request) async {
          calls++;
          final body = jsonDecode(request.body);
          expect(body['gymName'], 'Iron City Fitness');
          expect(body['gymType'], 'CrossFit Affiliate');
          expect(body['shortCode'], 'ICF');
          expect(body['primaryColor'], '#E53E3E');
          expect(body['secondaryColor'], '#112233');
          expect(body['contactRole'], 'Director');
          expect(body['contactEmail'], 'alex@example.com');
          expect(body['tier'], tier);
          expect(body['authorizedRepresentative'], isTrue);
          expect(body.containsKey('tenantId'), isFalse);
          expect(body.containsKey('paymentStatus'), isFalse);
          if (calls == 1) return http.Response('{}', 503);
          return http.Response(
            jsonEncode({
              'success': true,
              'data': {'applicationId': 'partner-42', 'status': 'pending_review'},
            }),
            201,
          );
        }),
      );
      EnterpriseService.replaceForTesting(service);
      await boot(tester);
      await fill(tester, 'gymName', 'Iron City Fitness');
      await fill(tester, 'city', 'Austin');
      await fill(tester, 'state', 'TX');
      await choose(tester, 'Gym type', 'CrossFit Affiliate');
      await next(tester);
      await fill(tester, 'representativeName', 'Alex Johnson');
      await choose(tester, 'Your role', 'Director');
      await fill(tester, 'workEmail', 'alex@example.com');
      await fill(tester, 'phone', '5125550145');
      await next(tester);
      await tap(tester, find.bySemanticsLabel('Brand color #E53E3E'));
      await tap(tester, find.text('Customize colors and initials'));
      await fill(tester, 'Accent color hex', '#112233');
      await choose(tester, 'Gym plan', tier == 'starter' ? 'Starter' : 'Elite');
      await tap(tester, find.byType(CheckboxListTile));
      await tap(tester, find.text('Submit gym application ➜'));
      expect(find.textContaining('We couldn’t submit'), findsOneWidget);
      await tap(tester, find.text('Submit gym application ➜'));
      expect(find.text('Pending review'), findsOneWidget);
      expect(find.text('partner-42'), findsOneWidget);
      expect(find.text('Gym onboarded'), findsNothing);
      expect(find.textContaining('DEMO-'), findsNothing);
      expect(calls, 2);
      expect(service.active.value, isNull);
    });
  }

  testWidgets('existing branch and theme edits survive Back', (tester) async {
    final gym = EnterpriseGymModel.partners.firstWhere((g) => g.id == 'kmf_fitness_club');
    await tester.pumpWidget(MaterialApp(home: GymApplicationScreen(initialGym: gym)));
    await tester.pumpAndSettle();
    expect(
      tester.widget<TextFormField>(find.byKey(const ValueKey('gymName'))).controller!.text,
      gym.name,
    );
    await fill(tester, 'city', 'Levittown');
    await fill(tester, 'state', 'NY');
    await next(tester);
    await fill(tester, 'representativeName', 'Alex Johnson');
    await choose(tester, 'Your role', 'Manager');
    await fill(tester, 'workEmail', 'alex@example.com');
    await fill(tester, 'phone', '5125550145');
    await next(tester);
    await tap(tester, find.text('Customize colors and initials'));
    await fill(tester, 'Primary color hex', '#0056AB');
    await tester.drag(find.byType(ListView).first, const Offset(0, 1200));
    await tester.pumpAndSettle();
    await tap(tester, find.text('Back'));
    await next(tester);
    await tap(tester, find.text('Customize colors and initials'));
    final color = find.byKey(const ValueKey('Primary color hex'));
    await tester.ensureVisible(color);
    expect(tester.widget<TextFormField>(color).controller!.text, '#0056AB');
    expect(EnterpriseService.instance.active.value, isNull);
  });
}
